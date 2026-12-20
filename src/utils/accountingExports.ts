import ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import { CoaAccount, JournalEntry } from '../types/vault';
import {
  appendSafeRows,
  applySheetColumnWidths,
  downloadExcelWorkbook,
} from './exceljsHelper';
import {
  CashFlowStatement,
  ChangesInEquityStatement,
  computeBalanceSheet,
  computeIncomeStatement,
  TrialBalanceRow,
} from './accountingHelpers';
import { formatCurrencyIdr } from './storage';

export interface FinancialPackageExportInput {
  companyName?: string;
  dateFrom: string;
  dateTo: string;
  prevDateRange?: { prevFrom: string; prevTo: string } | null;
  coa: CoaAccount[];
  journals: JournalEntry[];
  trialBalance: TrialBalanceRow[];
  incomeStatement: ReturnType<typeof computeIncomeStatement>;
  prevIncomeStatement?: ReturnType<typeof computeIncomeStatement> | null;
  balanceSheet: ReturnType<typeof computeBalanceSheet>;
  cashFlow: CashFlowStatement;
  equityChanges: ChangesInEquityStatement;
}

export async function exportFinancialPackageExcel(
  input: FinancialPackageExportInput
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const {
    companyName = 'PT. SKT Global Indonesia',
    dateFrom,
    dateTo,
    prevDateRange,
    coa,
    journals,
    trialBalance,
    incomeStatement,
    prevIncomeStatement,
    balanceSheet,
    cashFlow,
    equityChanges,
  } = input;

  // Sheet 1: Ringkasan
  const summaryRows: Array<Array<string | number>> = [
    ['PAKET LAPORAN KEUANGAN KORPORAT'],
    ['Entitas', companyName],
    ['Periode Laporan', `${dateFrom} s/d ${dateTo}`],
    ['Periode Pembanding', prevDateRange ? `${prevDateRange.prevFrom} s/d ${prevDateRange.prevTo}` : '-'],
    ['Diekspor Pada', new Date().toLocaleString('id-ID')],
    [],
    ['Indikator Utama', 'Nilai (IDR)'],
    ['Total Pendapatan', incomeStatement.totalRevenue],
    ['Harga Pokok Penjualan (HPP)', incomeStatement.cogs],
    ['Laba Kotor', incomeStatement.grossProfit],
    ['Beban Operasional', incomeStatement.operatingExpenses],
    ['Laba / Rugi Bersih', incomeStatement.netIncome],
    ['Total Aset', balanceSheet.totalAssets],
    ['Total Kewajiban', balanceSheet.totalLiabilities],
    ['Total Ekuitas (termasuk laba periode)', balanceSheet.totalEquityWithCurrent],
    ['Status Neraca', balanceSheet.isBalanced ? 'SEIMBANG' : 'TIDAK SEIMBANG'],
    ['Saldo Kas Akhir (Arus Kas)', cashFlow.endingCash],
  ];
  const wsSummary = wb.addWorksheet('Ringkasan');
  appendSafeRows(wsSummary, summaryRows);
  applySheetColumnWidths(wsSummary, [36, 24]);

  // Sheet 2: Neraca Saldo
  const tbRows: Array<Array<string | number>> = [
    ['Kode Akun', 'Nama Akun', 'Tipe', 'Debit Periode', 'Kredit Periode', 'Saldo Akhir Debit', 'Saldo Akhir Kredit'],
    ...trialBalance.map((r) => [
      r.code,
      r.name,
      r.type,
      r.debitTotal,
      r.creditTotal,
      r.endingDebit,
      r.endingCredit,
    ]),
    [
      '',
      'TOTAL',
      '',
      trialBalance.reduce((s, r) => s + r.debitTotal, 0),
      trialBalance.reduce((s, r) => s + r.creditTotal, 0),
      trialBalance.reduce((s, r) => s + r.endingDebit, 0),
      trialBalance.reduce((s, r) => s + r.endingCredit, 0),
    ],
  ];
  const wsTb = wb.addWorksheet('Neraca_Saldo');
  appendSafeRows(wsTb, tbRows);
  applySheetColumnWidths(wsTb, [12, 38, 12, 18, 18, 18, 18]);

  // Sheet 3: Laba Rugi (dengan pembanding)
  const plHeader = prevIncomeStatement
    ? ['Kode', 'Akun / Pos', 'Periode Ini (IDR)', 'Periode Sebelumnya (IDR)', 'Selisih (IDR)']
    : ['Kode', 'Akun / Pos', 'Periode Ini (IDR)'];
  const plPrevMap = new Map<string, number>();
  if (prevIncomeStatement) {
    for (const r of prevIncomeStatement.revenues) plPrevMap.set(r.code, r.creditTotal - r.debitTotal);
    for (const e of prevIncomeStatement.expenses) plPrevMap.set(e.code, e.debitTotal - e.creditTotal);
  }
  const makePlRow = (code: string, label: string, cur: number, prev?: number) =>
    prevIncomeStatement ? [code, label, cur, prev ?? 0, cur - (prev ?? 0)] : [code, label, cur];

  const plRows: Array<Array<string | number>> = [
    plHeader,
    ['', 'PENDAPATAN'],
    ...incomeStatement.revenues.map((r) =>
      makePlRow(r.code, r.name, r.creditTotal - r.debitTotal, plPrevMap.get(r.code))
    ),
    makePlRow('', 'Total Pendapatan', incomeStatement.totalRevenue, prevIncomeStatement?.totalRevenue),
    [],
    ['', 'HARGA POKOK PENJUALAN (HPP)'],
    ...incomeStatement.expenses
      .filter((e) => e.code.startsWith('5'))
      .map((e) => makePlRow(e.code, e.name, e.debitTotal - e.creditTotal, plPrevMap.get(e.code))),
    makePlRow('', 'Total HPP', incomeStatement.cogs, prevIncomeStatement?.cogs),
    makePlRow('', 'LABA KOTOR', incomeStatement.grossProfit, prevIncomeStatement?.grossProfit),
    [],
    ['', 'BEBAN OPERASIONAL'],
    ...incomeStatement.expenses
      .filter((e) => !e.code.startsWith('5'))
      .map((e) => makePlRow(e.code, e.name, e.debitTotal - e.creditTotal, plPrevMap.get(e.code))),
    makePlRow('', 'Total Beban Operasional', incomeStatement.operatingExpenses, prevIncomeStatement?.operatingExpenses),
    [],
    makePlRow('', 'LABA / (RUGI) BERSIH', incomeStatement.netIncome, prevIncomeStatement?.netIncome),
  ];
  const wsPl = wb.addWorksheet('Laba_Rugi');
  appendSafeRows(wsPl, plRows);
  applySheetColumnWidths(wsPl, [10, 40, 20, 22, 20]);

  // Sheet 4: Neraca Keuangan
  const bsRows: Array<Array<string | number>> = [
    ['Kelompok', 'Kode', 'Akun', 'Saldo (IDR)'],
    ['ASET', '', '', ''],
    ...balanceSheet.assets.map((a) => ['Aset', a.code, a.name, a.debitTotal - a.creditTotal]),
    ['TOTAL ASET', '', '', balanceSheet.totalAssets],
    [],
    ['KEWAJIBAN', '', '', ''],
    ...balanceSheet.liabilities.map((l) => ['Kewajiban', l.code, l.name, l.creditTotal - l.debitTotal]),
    ['TOTAL KEWAJIBAN', '', '', balanceSheet.totalLiabilities],
    [],
    ['EKUITAS', '', '', ''],
    ...balanceSheet.equity.map((e) => ['Ekuitas', e.code, e.name, e.creditTotal - e.debitTotal]),
    ['Ekuitas', '', 'Laba / (Rugi) Periode Berjalan', balanceSheet.currentPeriodIncome],
    ['TOTAL EKUITAS', '', '', balanceSheet.totalEquityWithCurrent],
    [],
    ['TOTAL KEWAJIBAN & EKUITAS', '', '', balanceSheet.totalLiabilitiesAndEquity],
  ];
  const wsBs = wb.addWorksheet('Neraca');
  appendSafeRows(wsBs, bsRows);
  applySheetColumnWidths(wsBs, [26, 10, 38, 20]);

  // Sheet 5: Arus Kas
  const cfRows: Array<Array<string | number>> = [
    ['Aktivitas / Keterangan', 'Jumlah (IDR)'],
    ['Saldo Kas & Bank Awal Periode', cashFlow.openingCash],
    [],
    ['AKTIVITAS OPERASI', ''],
    ...cashFlow.operatingItems.map((i) => [i.label, i.amount]),
    ['Arus Kas Bersih dari Aktivitas Operasi', cashFlow.netOperating],
    [],
    ['AKTIVITAS INVESTASI', ''],
    ...cashFlow.investingItems.map((i) => [i.label, i.amount]),
    ['Arus Kas Bersih dari Aktivitas Investasi', cashFlow.netInvesting],
    [],
    ['AKTIVITAS PENDANAAN', ''],
    ...cashFlow.financingItems.map((i) => [i.label, i.amount]),
    ['Arus Kas Bersih dari Aktivitas Pendanaan', cashFlow.netFinancing],
    [],
    ['Kenaikan / (Penurunan) Bersih Kas', cashFlow.netChange],
    ['Saldo Kas & Bank Akhir Periode', cashFlow.endingCash],
  ];
  const wsCf = wb.addWorksheet('Arus_Kas');
  appendSafeRows(wsCf, cfRows);
  applySheetColumnWidths(wsCf, [44, 22]);

  // Sheet 6: Perubahan Ekuitas
  const eqRows: Array<Array<string | number>> = [
    ['Keterangan', 'Modal Disetor', 'Laba Ditahan', 'Ekuitas Lain / Prive', 'Total Ekuitas'],
    [
      'Saldo Awal Periode',
      equityChanges.beginningCapital,
      equityChanges.beginningRetainedEarnings,
      equityChanges.beginningOtherEquity,
      equityChanges.beginningTotal,
    ],
    ['Tambahan Modal Periode Ini', equityChanges.capitalAdded, 0, 0, equityChanges.capitalAdded],
    ['Laba / (Rugi) Bersih Periode Ini', 0, equityChanges.netIncomePeriod, 0, equityChanges.netIncomePeriod],
    ['Prive / Dividen Periode Ini', 0, 0, equityChanges.drawingsDividends, equityChanges.drawingsDividends],
    [
      'Saldo Akhir Periode',
      equityChanges.endingCapital,
      equityChanges.endingRetainedEarnings,
      equityChanges.endingOtherEquity,
      equityChanges.endingTotal,
    ],
  ];
  const wsEq = wb.addWorksheet('Perubahan_Ekuitas');
  appendSafeRows(wsEq, eqRows);
  applySheetColumnWidths(wsEq, [34, 18, 18, 20, 18]);

  // Sheet 7: Jurnal Umum (terfilter periode)
  const scopedJournals = journals
    .filter((j) => (!dateFrom || j.entryDate >= dateFrom) && (!dateTo || j.entryDate <= dateTo))
    .sort((a, b) => a.entryDate.localeCompare(b.entryDate) || a.journalNumber.localeCompare(b.journalNumber));
  const jrnRows: Array<Array<string | number>> = [
    ['No Jurnal', 'Tanggal', 'Status', 'Sumber', 'Referensi', 'Kode Akun', 'Nama Akun', 'Keterangan', 'Debit', 'Kredit'],
  ];
  for (const j of scopedJournals) {
    for (const l of j.lines) {
      jrnRows.push([
        j.journalNumber,
        j.entryDate,
        j.status,
        j.sourceType,
        j.sourceRef,
        l.accountCode,
        l.accountName,
        l.description || j.description,
        l.debit,
        l.credit,
      ]);
    }
  }
  const wsJrn = wb.addWorksheet('Jurnal_Umum');
  appendSafeRows(wsJrn, jrnRows);
  applySheetColumnWidths(wsJrn, [14, 12, 14, 16, 16, 10, 28, 36, 16, 16]);

  // Sheet 8: Bagan Akun (COA)
  const coaRows: Array<Array<string | number>> = [
    ['Kode', 'Nama Akun', 'Tipe', 'Saldo Normal', 'Kelompok', 'Status'],
    ...coa.map((a) => [a.code, a.name, a.type, a.normalBalance, a.groupLabel, a.isActive ? 'Aktif' : 'Nonaktif']),
  ];
  const wsCoa = wb.addWorksheet('COA');
  appendSafeRows(wsCoa, coaRows);
  applySheetColumnWidths(wsCoa, [10, 36, 12, 12, 24, 10]);

  await downloadExcelWorkbook(wb, `Paket_Laporan_Keuangan_${dateFrom}_sd_${dateTo}.xlsx`);
}

export function exportFinancialPackagePdf(input: FinancialPackageExportInput): void {
  const {
    companyName = 'PT. SKT Global Indonesia',
    dateFrom,
    dateTo,
    incomeStatement,
    balanceSheet,
    cashFlow,
    equityChanges,
  } = input;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentW = pageW - margin * 2;
  let y = 0;

  const drawHeader = (sectionTitle: string) => {
    doc.setFillColor(18, 18, 22);
    doc.rect(0, 0, pageW, 24, 'F');
    doc.setFillColor(217, 164, 6);
    doc.rect(0, 24, pageW, 1.2, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(companyName.toUpperCase(), margin, 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(220, 220, 228);
    doc.text(`LAPORAN KEUANGAN — ${sectionTitle}`, margin, 18);
    doc.text(`Periode: ${dateFrom} s/d ${dateTo}`, pageW - margin, 18, { align: 'right' });
    y = 33;
  };

  const ensureSpace = (needed: number, sectionTitle: string) => {
    if (y + needed > pageH - 18) {
      doc.addPage();
      drawHeader(sectionTitle);
    }
  };

  const writeSectionHeading = (title: string) => {
    doc.setFillColor(244, 244, 246);
    doc.rect(margin, y - 4, contentW, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(24, 24, 27);
    doc.text(title, margin + 2, y + 0.5);
    y += 7;
  };

  const writeRow = (label: string, value: string, bold = false, indent = 2) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(9);
    doc.setTextColor(bold ? 24 : 55, bold ? 24 : 65, bold ? 27 : 81);
    const trimmed = label.length > 68 ? `${label.slice(0, 66)}…` : label;
    doc.text(trimmed, margin + indent, y);
    doc.text(value, pageW - margin - 2, y, { align: 'right' });
    y += 5.4;
  };

  // Page 1: Laba Rugi
  drawHeader('LABA RUGI (INCOME STATEMENT)');
  writeSectionHeading('PENDAPATAN');
  for (const r of incomeStatement.revenues) {
    ensureSpace(8, 'LABA RUGI (LANJUTAN)');
    writeRow(`${r.code} — ${r.name}`, formatCurrencyIdr(r.creditTotal - r.debitTotal));
  }
  writeRow('Total Pendapatan', formatCurrencyIdr(incomeStatement.totalRevenue), true);
  y += 2;

  writeSectionHeading('HARGA POKOK PENJUALAN (HPP)');
  for (const e of incomeStatement.expenses.filter((x) => x.code.startsWith('5'))) {
    ensureSpace(8, 'LABA RUGI (LANJUTAN)');
    writeRow(`${e.code} — ${e.name}`, formatCurrencyIdr(e.debitTotal - e.creditTotal));
  }
  writeRow('Total HPP', formatCurrencyIdr(incomeStatement.cogs), true);
  writeRow('LABA KOTOR', formatCurrencyIdr(incomeStatement.grossProfit), true);
  y += 2;

  writeSectionHeading('BEBAN OPERASIONAL');
  for (const e of incomeStatement.expenses.filter((x) => !x.code.startsWith('5'))) {
    ensureSpace(8, 'LABA RUGI (LANJUTAN)');
    writeRow(`${e.code} — ${e.name}`, formatCurrencyIdr(e.debitTotal - e.creditTotal));
  }
  writeRow('Total Beban Operasional', formatCurrencyIdr(incomeStatement.operatingExpenses), true);
  y += 3;
  doc.setDrawColor(217, 164, 6);
  doc.line(margin, y - 3, pageW - margin, y - 3);
  writeRow('LABA / (RUGI) BERSIH PERIODE', formatCurrencyIdr(incomeStatement.netIncome), true);

  // Page 2: Neraca
  doc.addPage();
  drawHeader('NERACA KEUANGAN (BALANCE SHEET)');
  writeSectionHeading('ASET');
  for (const a of balanceSheet.assets) {
    ensureSpace(8, 'NERACA KEUANGAN (LANJUTAN)');
    writeRow(`${a.code} — ${a.name}`, formatCurrencyIdr(a.debitTotal - a.creditTotal));
  }
  writeRow('TOTAL ASET', formatCurrencyIdr(balanceSheet.totalAssets), true);
  y += 3;

  writeSectionHeading('KEWAJIBAN');
  for (const l of balanceSheet.liabilities) {
    ensureSpace(8, 'NERACA KEUANGAN (LANJUTAN)');
    writeRow(`${l.code} — ${l.name}`, formatCurrencyIdr(l.creditTotal - l.debitTotal));
  }
  writeRow('TOTAL KEWAJIBAN', formatCurrencyIdr(balanceSheet.totalLiabilities), true);
  y += 3;

  writeSectionHeading('EKUITAS');
  for (const eq of balanceSheet.equity) {
    ensureSpace(8, 'NERACA KEUANGAN (LANJUTAN)');
    writeRow(`${eq.code} — ${eq.name}`, formatCurrencyIdr(eq.creditTotal - eq.debitTotal));
  }
  writeRow('Laba / (Rugi) Periode Berjalan', formatCurrencyIdr(balanceSheet.currentPeriodIncome));
  writeRow('TOTAL EKUITAS', formatCurrencyIdr(balanceSheet.totalEquityWithCurrent), true);
  y += 3;
  doc.setDrawColor(217, 164, 6);
  doc.line(margin, y - 3, pageW - margin, y - 3);
  writeRow(
    `TOTAL KEWAJIBAN & EKUITAS (${balanceSheet.isBalanced ? 'SEIMBANG' : 'SELISIH'})`,
    formatCurrencyIdr(balanceSheet.totalLiabilitiesAndEquity),
    true
  );

  // Page 3: Arus Kas & Perubahan Ekuitas
  doc.addPage();
  drawHeader('ARUS KAS & PERUBAHAN EKUITAS');
  writeSectionHeading('LAPORAN ARUS KAS');
  writeRow('Saldo Kas & Bank Awal Periode', formatCurrencyIdr(cashFlow.openingCash), true);
  y += 1;
  writeRow('Aktivitas Operasi', '', true, 2);
  for (const item of cashFlow.operatingItems) {
    ensureSpace(8, 'ARUS KAS (LANJUTAN)');
    writeRow(item.label, formatCurrencyIdr(item.amount), false, 6);
  }
  writeRow('Arus Kas Bersih Operasi', formatCurrencyIdr(cashFlow.netOperating), true, 4);

  if (cashFlow.investingItems.length > 0) {
    writeRow('Aktivitas Investasi', '', true, 2);
    for (const item of cashFlow.investingItems) {
      writeRow(item.label, formatCurrencyIdr(item.amount), false, 6);
    }
    writeRow('Arus Kas Bersih Investasi', formatCurrencyIdr(cashFlow.netInvesting), true, 4);
  }

  if (cashFlow.financingItems.length > 0) {
    writeRow('Aktivitas Pendanaan', '', true, 2);
    for (const item of cashFlow.financingItems) {
      writeRow(item.label, formatCurrencyIdr(item.amount), false, 6);
    }
    writeRow('Arus Kas Bersih Pendanaan', formatCurrencyIdr(cashFlow.netFinancing), true, 4);
  }

  writeRow('Kenaikan / (Penurunan) Bersih Kas', formatCurrencyIdr(cashFlow.netChange), true);
  writeRow('Saldo Kas & Bank Akhir Periode', formatCurrencyIdr(cashFlow.endingCash), true);

  y += 6;
  ensureSpace(45, 'PERUBAHAN EKUITAS');
  writeSectionHeading('LAPORAN PERUBAHAN EKUITAS');
  writeRow('Saldo Ekuitas Awal Periode', formatCurrencyIdr(equityChanges.beginningTotal), true);
  writeRow('  Modal Disetor Awal', formatCurrencyIdr(equityChanges.beginningCapital), false, 4);
  writeRow('  Laba Ditahan Awal', formatCurrencyIdr(equityChanges.beginningRetainedEarnings), false, 4);
  writeRow('Tambahan Modal Periode Ini', formatCurrencyIdr(equityChanges.capitalAdded), false, 4);
  writeRow('Laba / (Rugi) Bersih Periode Ini', formatCurrencyIdr(equityChanges.netIncomePeriod), false, 4);
  writeRow('Prive / Dividen Periode Ini', formatCurrencyIdr(equityChanges.drawingsDividends), false, 4);
  y += 2;
  doc.setDrawColor(217, 164, 6);
  doc.line(margin, y - 3, pageW - margin, y - 3);
  writeRow('SALDO EKUITAS AKHIR PERIODE', formatCurrencyIdr(equityChanges.endingTotal), true);

  // Page Footers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(115, 115, 125);
    doc.text(
      `Dicetak dari AIVA SKT · ${new Date().toLocaleString('id-ID')}`,
      margin,
      pageH - 8
    );
    doc.text(`Halaman ${p} / ${totalPages}`, pageW - margin, pageH - 8, { align: 'right' });
  }

  doc.save(`Laporan_Keuangan_${dateFrom}_sd_${dateTo}.pdf`);
}
