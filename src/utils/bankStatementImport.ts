import ExcelJS from 'exceljs';
import { BankStatementLine } from '../types/vault';
import {
  appendSafeRows,
  applySheetColumnWidths,
  downloadExcelWorkbook,
  readSpreadsheetToMatrix,
} from './exceljsHelper';
import { generateId } from './storage';

function parseFlexibleNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const s = String(val ?? '').trim();
  if (!s) return 0;
  // Remove currency symbols and spaces
  let cleaned = s.replace(/rp\.?\s*/gi, '').replace(/\s+/g, '');
  // Handle Indonesian format 1.250.000,50 vs US format 1,250,000.50
  if (cleaned.includes(',') && cleaned.includes('.')) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (cleaned.includes(',') && !cleaned.includes('.')) {
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      cleaned = cleaned.replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  }
  const num = Number(cleaned.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(num) ? num : 0;
}

function parseFlexibleDate(val: unknown): string {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return `${val.getFullYear()}-${String(val.getMonth() + 1).padStart(2, '0')}-${String(val.getDate()).padStart(2, '0')}`;
  }
  if (typeof val === 'number' && val > 25000 && val < 80000) {
    // Excel serial date
    const epoch = new Date(Date.UTC(1899, 11, 30));
    epoch.setUTCDate(epoch.getUTCDate() + Math.floor(val));
    return `${epoch.getUTCFullYear()}-${String(epoch.getUTCMonth() + 1).padStart(2, '0')}-${String(epoch.getUTCDate()).padStart(2, '0')}`;
  }
  const s = String(val ?? '').trim();
  if (!s) return new Date().toISOString().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
  if (dmy) {
    const d = dmy[1].padStart(2, '0');
    const m = dmy[2].padStart(2, '0');
    const y = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${y}-${m}-${d}`;
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
  }
  return new Date().toISOString().slice(0, 10);
}

function findHeaderIndex(headers: string[], patterns: RegExp[]): number {
  return headers.findIndex((h) => patterns.some((p) => p.test(h)));
}

export async function downloadBankStatementTemplate(): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Mutasi_Bank');
  appendSafeRows(ws, [
    ['Tanggal', 'Keterangan', 'Referensi', 'Debit (Keluar)', 'Kredit (Masuk)', 'Saldo'],
    ['2026-12-01', 'Biaya Admin Bank Bulanan', 'ADM-202612', 25000, 0, 9975000],
    ['2026-12-02', 'Pembayaran Invoice Klien Contoh', 'INV-0001', 0, 5500000, 15475000],
    ['2026-12-05', 'Bunga Rekening Koran', 'INT-202612', 0, 12500, 15487500],
  ]);
  applySheetColumnWidths(ws, [14, 36, 16, 16, 16, 18]);
  await downloadExcelWorkbook(wb, 'Template_Mutasi_Rekening_Koran.xlsx');
}

export async function parseBankStatementFile(
  file: File,
  financeAccountId: string,
  importedBy: string
): Promise<BankStatementLine[]> {
  const { matrix } = await readSpreadsheetToMatrix(file);
  if (matrix.length < 2) return [];

  // Detect header row in first 5 rows
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(5, matrix.length); i += 1) {
    const joined = (matrix[i] ?? []).map((c) => String(c).toLowerCase()).join(' ');
    if (/tanggal|date|tgl|keterangan|description|mutasi|debit|kredit/.test(joined)) {
      headerRowIdx = i;
      break;
    }
  }

  const headers = (matrix[headerRowIdx] ?? []).map((c) => String(c ?? '').trim().toLowerCase());
  const dateIdx = findHeaderIndex(headers, [/tanggal|tgl|date/]);
  const descIdx = findHeaderIndex(headers, [/keterangan|uraian|description|berita|memo/]);
  const refIdx = findHeaderIndex(headers, [/referensi|ref|no\.?\s*bukti|trace/]);
  const debitIdx = findHeaderIndex(headers, [/debit|keluar|out|withdrawal|db\b/]);
  const creditIdx = findHeaderIndex(headers, [/kredit|credit|masuk|in\b|deposit|cr\b/]);
  const amountIdx = findHeaderIndex(headers, [/jumlah|nominal|amount|mutasi/]);
  const balIdx = findHeaderIndex(headers, [/saldo|balance/]);

  const now = new Date().toISOString();
  const results: BankStatementLine[] = [];

  for (let i = headerRowIdx + 1; i < matrix.length; i += 1) {
    const row = matrix[i] ?? [];
    if (row.every((c) => String(c ?? '').trim() === '')) continue;

    let amount = 0;
    if (debitIdx >= 0 || creditIdx >= 0) {
      const deb = debitIdx >= 0 ? Math.abs(parseFlexibleNumber(row[debitIdx])) : 0;
      const cred = creditIdx >= 0 ? Math.abs(parseFlexibleNumber(row[creditIdx])) : 0;
      amount = Math.round((cred - deb) * 100) / 100;
    } else if (amountIdx >= 0) {
      amount = Math.round(parseFlexibleNumber(row[amountIdx]) * 100) / 100;
    }

    if (Math.abs(amount) < 0.01) continue;

    const desc = descIdx >= 0 ? String(row[descIdx] ?? '').trim() : String(row[1] ?? '').trim();
    const ref = refIdx >= 0 ? String(row[refIdx] ?? '').trim() : '';
    const balRaw = balIdx >= 0 ? row[balIdx] : '';
    const runningBalance =
      balIdx >= 0 && String(balRaw ?? '').trim() !== '' ? parseFlexibleNumber(balRaw) : null;

    results.push({
      id: generateId('bst'),
      financeAccountId,
      transactionDate: parseFlexibleDate(dateIdx >= 0 ? row[dateIdx] : row[0]),
      description: desc || 'Transaksi Mutasi Bank',
      referenceNo: ref,
      amount,
      runningBalance,
      matchStatus: 'unmatched',
      matchedJournalId: null,
      importedAt: now,
      importedBy,
    });
  }

  return results;
}
