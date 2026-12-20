import {
  AccountingAccountMapping,
  AccountingPeriodLock,
  ClientInvoice,
  CoaAccount,
  CoaAccountType,
  FinanceTransaction,
  FixedAssetRecord,
  JournalEntry,
  JournalEntryLine,
  JournalSourceType,
  NormalBalance,
  PartInboundLog,
  PartReplacementLog,
  PayrollSlip,
  PurchaseRequest,
  SupplierPayable,
  TaxFilingRecord,
  VaultData,
} from '../types/vault';
import { generateId, generateNextSequenceNumber } from './storage';

export const DEFAULT_ACCOUNTING_MAPPING: AccountingAccountMapping = {
  cashBankCode: '1102',
  arCode: '1120',
  inputVatCode: '1130',
  inventoryCode: '1140',
  prepaidPph23Code: '1150',
  apCode: '2101',
  outputVatCode: '2110',
  retainedEarningsCode: '3201',
  revenueServiceCode: '4101',
  revenueProductCode: '4102',
  cogsCode: '5101',
  salaryExpenseCode: '6101',
  bopExpenseCode: '6102',
  opsExpenseCode: '6103',
  cashAccountMap: {},
};

export function resolveAccountingMapping(
  raw?: Partial<AccountingAccountMapping>
): AccountingAccountMapping {
  return {
    ...DEFAULT_ACCOUNTING_MAPPING,
    ...(raw ?? {}),
    cashAccountMap: { ...(raw?.cashAccountMap ?? {}) },
  };
}

export function isDateInLockedPeriod(
  entryDate: string,
  periods?: AccountingPeriodLock[]
): AccountingPeriodLock | null {
  if (!entryDate || !periods || periods.length === 0) return null;
  const ym = entryDate.slice(0, 7);
  return periods.find((p) => p.periodMonth === ym && p.status === 'Closed') ?? null;
}

export function isJournalActiveInLedger(entry: JournalEntry): boolean {
  return (
    entry.status === 'Posted' ||
    (entry.status === 'Void' && Boolean(entry.reversedByJournalId))
  );
}

export function getMonthLastDay(periodMonth: string): string {
  const [yStr, mStr] = periodMonth.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return `${periodMonth}-28`;
  const lastDay = new Date(y, m, 0).getDate();
  return `${yStr}-${mStr.padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
}

export function computePreviousDateRange(
  dateFrom: string,
  dateTo: string
): { prevFrom: string; prevTo: string } | null {
  if (!dateFrom || !dateTo) return null;
  const start = new Date(`${dateFrom}T00:00:00`);
  const end = new Date(`${dateTo}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return null;
  const spanDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
  const prevEnd = new Date(start.getTime() - 86400000);
  const prevStart = new Date(prevEnd.getTime() - (spanDays - 1) * 86400000);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { prevFrom: fmt(prevStart), prevTo: fmt(prevEnd) };
}

export interface CoaTemplateItem {
  code: string;
  name: string;
  type: CoaAccountType;
  normalBalance: NormalBalance;
  groupLabel: string;
  description: string;
}

export const STARTER_COA_TEMPLATE: CoaTemplateItem[] = [
  // Aset (1xxx)
  { code: '1101', name: 'Kas Kecil', type: 'asset', normalBalance: 'debit', groupLabel: 'Kas & Setara Kas', description: 'Kas operasional harian perusahaan.' },
  { code: '1102', name: 'Kas Bank Operasional', type: 'asset', normalBalance: 'debit', groupLabel: 'Kas & Setara Kas', description: 'Rekening bank utama untuk penerimaan & pembayaran.' },
  { code: '1120', name: 'Piutang Usaha', type: 'asset', normalBalance: 'debit', groupLabel: 'Piutang', description: 'Tagihan invoice klien yang belum lunas.' },
  { code: '1130', name: 'PPN Masukan', type: 'asset', normalBalance: 'debit', groupLabel: 'Pajak Dibayar Dimuka', description: 'Kredit pajak PPN dari faktur pembelian/supplier.' },
  { code: '1140', name: 'Persediaan Barang & Spare Part', type: 'asset', normalBalance: 'debit', groupLabel: 'Persediaan', description: 'Nilai stok gudang & spare part siap jual/pakai.' },
  { code: '1150', name: 'Uang Muka / PPh 23 Dibayar Dimuka', type: 'asset', normalBalance: 'debit', groupLabel: 'Pajak Dibayar Dimuka', description: 'Bukti potong PPh 23 yang dipotong oleh klien.' },
  { code: '1201', name: 'Peralatan & Aset Tetap IT', type: 'asset', normalBalance: 'debit', groupLabel: 'Aset Tetap', description: 'Laptop, server, perangkat kerja inventaris internal.' },
  { code: '1209', name: 'Akumulasi Penyusutan Aset Tetap', type: 'asset', normalBalance: 'credit', groupLabel: 'Aset Tetap', description: 'Kontra-aset akumulasi depresiasi peralatan.' },

  // Kewajiban (2xxx)
  { code: '2101', name: 'Hutang Usaha / Supplier', type: 'liability', normalBalance: 'credit', groupLabel: 'Kewajiban Jangka Pendek', description: 'Tagihan pembelian barang/jasa ke vendor yang belum dibayar.' },
  { code: '2110', name: 'PPN Keluaran', type: 'liability', normalBalance: 'credit', groupLabel: 'Hutang Pajak', description: 'PPN yang dipungut dari invoice penjualan ke klien.' },
  { code: '2111', name: 'Hutang PPh 21', type: 'liability', normalBalance: 'credit', groupLabel: 'Hutang Pajak', description: 'Potongan pajak penghasilan karyawan.' },
  { code: '2112', name: 'Hutang PPh 23', type: 'liability', normalBalance: 'credit', groupLabel: 'Hutang Pajak', description: 'Potongan PPh jasa pihak ketiga / sewa.' },
  { code: '2113', name: 'Hutang PPh Final 4(2) / Badan', type: 'liability', normalBalance: 'credit', groupLabel: 'Hutang Pajak', description: 'Kewajiban PPh final sewa/konstruksi atau PPh badan.' },
  { code: '2120', name: 'Hutang Gaji & Tunjangan', type: 'liability', normalBalance: 'credit', groupLabel: 'Kewajiban Jangka Pendek', description: 'Gaji & cashback KPI karyawan terutang.' },

  // Ekuitas (3xxx)
  { code: '3101', name: 'Modal Disetor', type: 'equity', normalBalance: 'credit', groupLabel: 'Ekuitas', description: 'Setoran modal awal pemilik / pemegang saham.' },
  { code: '3201', name: 'Laba Ditahan', type: 'equity', normalBalance: 'credit', groupLabel: 'Ekuitas', description: 'Akumulasi laba bersih periode sebelumnya.' },
  { code: '3301', name: 'Prive / Dividen', type: 'equity', normalBalance: 'debit', groupLabel: 'Ekuitas', description: 'Penarikan dana pemilik / pembagian dividen.' },

  // Pendapatan (4xxx)
  { code: '4101', name: 'Pendapatan Jasa IT & Managed Service', type: 'revenue', normalBalance: 'credit', groupLabel: 'Pendapatan Usaha', description: 'Pendapatan kontrak maintenance, layanan IT, dan proyek.' },
  { code: '4102', name: 'Pendapatan Penjualan Perangkat & Lisensi', type: 'revenue', normalBalance: 'credit', groupLabel: 'Pendapatan Usaha', description: 'Penjualan hardware, spare part, dan software.' },
  { code: '4201', name: 'Pendapatan Lain-Lain', type: 'revenue', normalBalance: 'credit', groupLabel: 'Pendapatan Non-Usaha', description: 'Bunga bank atau pendapatan insidental lainnya.' },

  // Beban / HPP (5xxx & 6xxx)
  { code: '5101', name: 'Harga Pokok Penjualan (HPP)', type: 'expense', normalBalance: 'debit', groupLabel: 'Harga Pokok', description: 'Biaya pokok barang/material/subkontraktor yang dijual.' },
  { code: '6101', name: 'Beban Gaji & Cashback KPI', type: 'expense', normalBalance: 'debit', groupLabel: 'Beban Operasional', description: 'Beban gaji pokok, tunjangan, lembur, dan insentif KPI.' },
  { code: '6102', name: 'Beban BOP Kunjungan & Transport', type: 'expense', normalBalance: 'debit', groupLabel: 'Beban Operasional', description: 'Biaya operasional teknisi kunjungan klien, tol, BBM, parkir.' },
  { code: '6103', name: 'Beban Operasional Umum & Kantor', type: 'expense', normalBalance: 'debit', groupLabel: 'Beban Operasional', description: 'Internet, listrik, sewa, perlengkapan kantor, & belanja PR.' },
  { code: '6104', name: 'Beban Administrasi Bank & Lain-Lain', type: 'expense', normalBalance: 'debit', groupLabel: 'Beban Lain-Lain', description: 'Biaya transfer, admin bank, dan selisih kecil.' },
  { code: '6105', name: 'Beban Penyusutan Aset Tetap', type: 'expense', normalBalance: 'debit', groupLabel: 'Beban Operasional', description: 'Alokasi depresiasi berkala atas peralatan & aset tetap IT.' },
];

export function buildStarterCoaAccounts(existing: CoaAccount[]): CoaAccount[] {
  const now = new Date().toISOString();
  const existingCodes = new Set(existing.map((a) => a.code.trim()));
  const additions: CoaAccount[] = [];
  for (const item of STARTER_COA_TEMPLATE) {
    if (existingCodes.has(item.code)) continue;
    additions.push({
      id: generateId('coa'),
      code: item.code,
      name: item.name,
      type: item.type,
      normalBalance: item.normalBalance,
      groupLabel: item.groupLabel,
      isSystem: true,
      isActive: true,
      description: item.description,
      createdAt: now,
      updatedAt: now,
    });
  }
  return [...existing, ...additions].sort((a, b) => a.code.localeCompare(b.code));
}

function findAccountByCode(accounts: CoaAccount[], code: string): CoaAccount | undefined {
  return accounts.find((a) => a.code === code) ?? undefined;
}

function roundMoney(v: number): number {
  return Math.round((Number(v) || 0) * 100) / 100;
}

export function buildBalancedLines(
  rawLines: Array<{ account?: CoaAccount; fallbackCode: string; fallbackName: string; description: string; debit: number; credit: number }>
): JournalEntryLine[] {
  return rawLines
    .filter((l) => l.debit > 0.005 || l.credit > 0.005)
    .map((l) => ({
      id: generateId('jln'),
      accountId: l.account?.id ?? `auto-${l.fallbackCode}`,
      accountCode: l.account?.code ?? l.fallbackCode,
      accountName: l.account?.name ?? l.fallbackName,
      description: l.description,
      debit: roundMoney(l.debit),
      credit: roundMoney(l.credit),
    }));
}

export interface AutoPostPreview {
  entries: JournalEntry[];
  countsBySource: Record<JournalSourceType, number>;
  skippedLockedCount: number;
}

/**
 * Generates balanced double-entry journal entries from existing vault modules
 * without duplicating records already linked via (sourceType, sourceId).
 * Respects configured Account Mapping, per-bank COA routing, revenue splits,
 * inventory inbound/COGS, and locked accounting periods.
 */
export function generateAutoJournalsFromVault(
  vault: VaultData,
  coaInput: CoaAccount[],
  existingJournals: JournalEntry[],
  actorName: string
): AutoPostPreview {
  const coa = coaInput.length > 0 ? coaInput : buildStarterCoaAccounts([]);
  const mapping = resolveAccountingMapping(vault.accountingMapping);
  const lockedPeriods = vault.accountingPeriods ?? [];

  const postedKeys = new Set(
    existingJournals
      .filter((j) => j.sourceId)
      .map((j) => `${j.sourceType}:${j.sourceId}`)
  );
  const existingNumbers = existingJournals.map((j) => j.journalNumber);
  const now = new Date().toISOString();

  const entries: JournalEntry[] = [];
  let skippedLockedCount = 0;
  const countsBySource: Record<JournalSourceType, number> = {
    manual: 0,
    invoice: 0,
    invoice_payment: 0,
    payable: 0,
    payable_payment: 0,
    finance_tx: 0,
    purchase_request: 0,
    payroll: 0,
    inventory_inbound: 0,
    inventory_cogs: 0,
    opening_balance: 0,
    closing: 0,
    reversal: 0,
    depreciation: 0,
    bank_adjustment: 0,
    recurring: 0,
    fx_revaluation: 0,
  };

  const pushEntry = (
    sourceType: JournalSourceType,
    sourceId: string,
    sourceRef: string,
    entryDate: string,
    description: string,
    lines: JournalEntryLine[]
  ) => {
    const key = `${sourceType}:${sourceId}`;
    if (postedKeys.has(key)) return;
    if (lines.length < 2) return;
    const resolvedDate = entryDate || now.slice(0, 10);
    if (isDateInLockedPeriod(resolvedDate, lockedPeriods)) {
      skippedLockedCount += 1;
      return;
    }
    const totalDebit = roundMoney(lines.reduce((s, l) => s + l.debit, 0));
    const totalCredit = roundMoney(lines.reduce((s, l) => s + l.credit, 0));
    if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 1) return;

    const journalNumber = generateNextSequenceNumber(
      'JRN-',
      [...existingNumbers, ...entries.map((e) => e.journalNumber)]
    );
    entries.push({
      id: generateId('jrn'),
      journalNumber,
      entryDate: resolvedDate,
      description,
      sourceType,
      sourceId,
      sourceRef,
      lines,
      totalDebit,
      totalCredit,
      status: 'Posted',
      createdBy: actorName,
      approvedBy: actorName,
      approvedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    postedKeys.add(key);
    countsBySource[sourceType] += 1;
  };

  const resolveCashAcc = (bankAccountId?: string | null) => {
    const mappedCode = bankAccountId ? mapping.cashAccountMap[bankAccountId] : undefined;
    const code = mappedCode || mapping.cashBankCode;
    return { acc: findAccountByCode(coa, code), code };
  };

  const accCashDefault = findAccountByCode(coa, mapping.cashBankCode);
  const accAr = findAccountByCode(coa, mapping.arCode);
  const accInputVat = findAccountByCode(coa, mapping.inputVatCode);
  const accInventory = findAccountByCode(coa, mapping.inventoryCode);
  const accPrepaidPph23 = findAccountByCode(coa, mapping.prepaidPph23Code);
  const accAp = findAccountByCode(coa, mapping.apCode);
  const accOutputVat = findAccountByCode(coa, mapping.outputVatCode);
  const accRevService = findAccountByCode(coa, mapping.revenueServiceCode);
  const accRevProduct = findAccountByCode(coa, mapping.revenueProductCode);
  const accCogs = findAccountByCode(coa, mapping.cogsCode);
  const accSalaryExp = findAccountByCode(coa, mapping.salaryExpenseCode);
  const accBopExp = findAccountByCode(coa, mapping.bopExpenseCode);
  const accOpsExp = findAccountByCode(coa, mapping.opsExpenseCode);

  // 1. Client Invoices (Recognition with Service vs Product revenue split + Payments)
  for (const inv of vault.clientInvoices as ClientInvoice[]) {
    if (inv.status === 'Draft' || inv.status === 'Dibatalkan') continue;
    const subtotalAfterDisc = roundMoney(
      Math.max(0, (inv.subtotal || 0) - (inv.discountAmount || 0) + (inv.handlingFee || 0))
    );
    const ppn = roundMoney(inv.taxAmount || 0);
    const pph = roundMoney(inv.pphAmount || 0);
    const netReceivable = roundMoney(inv.totalAmount || subtotalAfterDisc + ppn - pph);
    const totalRevenue = Math.max(0, roundMoney(netReceivable + pph - ppn));

    let productShare = 0;
    let serviceShare = 0;
    for (const item of inv.items || []) {
      const lineTotal = Math.max(0, (Number(item.qty) || 0) * (Number(item.unitPrice) || 0));
      if (item.itemType === 'Spare Part / Hardware' || item.itemType === 'Lisensi') {
        productShare += lineTotal;
      } else {
        serviceShare += lineTotal;
      }
    }
    const itemSum = productShare + serviceShare;
    const revProductAmt =
      itemSum > 0 && productShare > 0
        ? roundMoney((productShare / itemSum) * totalRevenue)
        : 0;
    const revServiceAmt = roundMoney(Math.max(0, totalRevenue - revProductAmt));

    const invLines = buildBalancedLines([
      {
        account: accAr,
        fallbackCode: mapping.arCode,
        fallbackName: 'Piutang Usaha',
        description: `Piutang ${inv.invoiceNumber}`,
        debit: netReceivable,
        credit: 0,
      },
      {
        account: accPrepaidPph23,
        fallbackCode: '1150',
        fallbackName: 'Uang Muka / PPh 23 Dibayar Dimuka',
        description: `PPh 23 dipotong klien ${inv.invoiceNumber}`,
        debit: pph,
        credit: 0,
      },
      {
        account: accRevService,
        fallbackCode: mapping.revenueServiceCode,
        fallbackName: 'Pendapatan Jasa IT & Managed Service',
        description: `Pendapatan Jasa ${inv.invoiceNumber}`,
        debit: 0,
        credit: revServiceAmt,
      },
      {
        account: accRevProduct,
        fallbackCode: mapping.revenueProductCode,
        fallbackName: 'Pendapatan Penjualan Perangkat & Lisensi',
        description: `Pendapatan Produk/Lisensi ${inv.invoiceNumber}`,
        debit: 0,
        credit: revProductAmt,
      },
      {
        account: accOutputVat,
        fallbackCode: mapping.outputVatCode,
        fallbackName: 'PPN Keluaran',
        description: `PPN Keluaran ${inv.invoiceNumber}`,
        debit: 0,
        credit: ppn,
      },
    ]);
    pushEntry(
      'invoice',
      inv.id,
      inv.invoiceNumber,
      inv.issueDate,
      `Pengakuan Invoice ${inv.invoiceNumber}: ${inv.title}`,
      invLines
    );

    // Individual payments (routed to mapped FinanceAccount COA if configured)
    for (const pay of inv.payments || []) {
      if ((pay.amount || 0) <= 0) continue;
      const cashInfo = resolveCashAcc(pay.bankAccountId);
      const payLines = buildBalancedLines([
        {
          account: cashInfo.acc,
          fallbackCode: cashInfo.code,
          fallbackName: 'Kas Bank Operasional',
          description: `Penerimaan bayar ${inv.invoiceNumber}`,
          debit: pay.amount,
          credit: 0,
        },
        {
          account: accAr,
          fallbackCode: mapping.arCode,
          fallbackName: 'Piutang Usaha',
          description: `Pelunasan piutang ${inv.invoiceNumber}`,
          debit: 0,
          credit: pay.amount,
        },
      ]);
      pushEntry(
        'invoice_payment',
        pay.id,
        inv.invoiceNumber,
        (pay.paidAt || inv.issueDate).slice(0, 10),
        `Pembayaran Invoice ${inv.invoiceNumber} (${pay.method})`,
        payLines
      );
    }
  }

  // 2. Supplier Payables (AP + Payments)
  const apLinkedInboundIds = new Set<string>();
  for (const ap of vault.supplierPayables as SupplierPayable[]) {
    if (ap.linkedInboundId) apLinkedInboundIds.add(ap.linkedInboundId);
    const taxAmt = roundMoney(ap.taxAmount || 0);
    const totalAmt = roundMoney(ap.totalAmount || 0);
    const baseAmt = roundMoney(Math.max(0, totalAmt - taxAmt));
    const isInventoryBill = Boolean(ap.linkedInboundId);

    const apLines = buildBalancedLines([
      {
        account: isInventoryBill ? accInventory : accCogs,
        fallbackCode: isInventoryBill ? mapping.inventoryCode : mapping.cogsCode,
        fallbackName: isInventoryBill
          ? 'Persediaan Barang & Spare Part'
          : 'Harga Pokok Penjualan (HPP)',
        description: `Pembelian ${ap.supplierName}`,
        debit: baseAmt,
        credit: 0,
      },
      {
        account: accInputVat,
        fallbackCode: mapping.inputVatCode,
        fallbackName: 'PPN Masukan',
        description: `PPN Masukan ${ap.supplierInvoiceNo || ap.payableNumber}`,
        debit: taxAmt,
        credit: 0,
      },
      {
        account: accAp,
        fallbackCode: mapping.apCode,
        fallbackName: 'Hutang Usaha / Supplier',
        description: `Hutang supplier ${ap.supplierName}`,
        debit: 0,
        credit: totalAmt,
      },
    ]);
    pushEntry(
      'payable',
      ap.id,
      ap.payableNumber,
      ap.billDate,
      `Pengakuan Hutang Supplier ${ap.payableNumber}: ${ap.supplierName}`,
      apLines
    );

    for (const pay of ap.payments || []) {
      if ((pay.amount || 0) <= 0) continue;
      const cashInfo = resolveCashAcc(pay.bankAccountId);
      const apPayLines = buildBalancedLines([
        {
          account: accAp,
          fallbackCode: mapping.apCode,
          fallbackName: 'Hutang Usaha / Supplier',
          description: `Pembayaran AP ${ap.payableNumber}`,
          debit: pay.amount,
          credit: 0,
        },
        {
          account: cashInfo.acc,
          fallbackCode: cashInfo.code,
          fallbackName: 'Kas Bank Operasional',
          description: `Kas keluar AP ${ap.payableNumber}`,
          debit: 0,
          credit: pay.amount,
        },
      ]);
      pushEntry(
        'payable_payment',
        pay.id,
        ap.payableNumber,
        (pay.paidAt || ap.billDate).slice(0, 10),
        `Pelunasan Hutang Supplier ${ap.payableNumber}`,
        apPayLines
      );
    }
  }

  // 3. Completed Purchase Requests (if not already linked via finance_tx)
  const prLinkedTxIds = new Set(
    vault.purchaseRequests
      .map((p) => p.convertedTransactionId)
      .filter((id): id is string => Boolean(id))
  );

  for (const pr of vault.purchaseRequests as PurchaseRequest[]) {
    if (pr.status !== 'Sudah Dibeli') continue;
    const totalPaid = roundMoney(pr.actualPurchaseAmount ?? pr.totalEstimate ?? 0);
    const taxAmt = roundMoney(pr.purchaseTaxAmount ?? 0);
    const baseAmt = roundMoney(Math.max(0, totalPaid - taxAmt));
    if (totalPaid <= 0) continue;

    const prLines = buildBalancedLines([
      {
        account: accOpsExp,
        fallbackCode: '6103',
        fallbackName: 'Beban Operasional Umum & Kantor',
        description: `Realisasi PR ${pr.prNumber}: ${pr.purpose}`,
        debit: baseAmt,
        credit: 0,
      },
      {
        account: accInputVat,
        fallbackCode: '1130',
        fallbackName: 'PPN Masukan',
        description: `PPN Masukan ${pr.purchaseInvoiceNumber || pr.prNumber}`,
        debit: taxAmt,
        credit: 0,
      },
      {
        account: accCashDefault,
        fallbackCode: mapping.cashBankCode,
        fallbackName: 'Kas Bank Operasional',
        description: `Pencairan kas PR ${pr.prNumber}`,
        debit: 0,
        credit: totalPaid,
      },
    ]);
    pushEntry(
      'purchase_request',
      pr.id,
      pr.prNumber,
      (pr.purchaseCompletedAt || pr.updatedAt || pr.requestDate).slice(0, 10),
      `Realisasi Pembelian PR ${pr.prNumber}${pr.purchaseInvoiceNumber ? ` (Nota: ${pr.purchaseInvoiceNumber})` : ''}`,
      prLines
    );
  }

  // 4. General Finance Transactions (BOP & General Cash, skipping PR-linked duplicates & Invoice payments)
  for (const tx of vault.financeTransactions as FinanceTransaction[]) {
    if (prLinkedTxIds.has(tx.id)) continue;
    if ((tx.totalAmount || 0) <= 0) continue;
    const isIncome = tx.type === 'Pemasukan / Tagihan Klien';
    if (isIncome) continue; // Invoices already tracked cleanly above

    const expAcc = tx.type === 'BOP Kunjungan' ? accBopExp : accOpsExp;
    const cashInfo = resolveCashAcc(tx.bankAccountId);
    const txLines = buildBalancedLines([
      {
        account: expAcc,
        fallbackCode: tx.type === 'BOP Kunjungan' ? mapping.bopExpenseCode : mapping.opsExpenseCode,
        fallbackName:
          tx.type === 'BOP Kunjungan'
            ? 'Beban BOP Kunjungan & Transport'
            : 'Beban Operasional Umum & Kantor',
        description: tx.title,
        debit: tx.totalAmount,
        credit: 0,
      },
      {
        account: cashInfo.acc,
        fallbackCode: cashInfo.code,
        fallbackName: 'Kas Bank Operasional',
        description: `Kas keluar ${tx.recordNumber}`,
        debit: 0,
        credit: tx.totalAmount,
      },
    ]);
    pushEntry(
      'finance_tx',
      tx.id,
      tx.recordNumber,
      tx.transactionDate,
      `${tx.type}: ${tx.title}`,
      txLines
    );
  }

  // 5. Payroll Slips (Released/Paid)
  for (const slip of vault.payrollSlips as PayrollSlip[]) {
    if (slip.status === 'Draft') continue;
    const net = roundMoney(slip.netSalary || 0);
    if (net <= 0) continue;
    const payLines = buildBalancedLines([
      {
        account: accSalaryExp,
        fallbackCode: mapping.salaryExpenseCode,
        fallbackName: 'Beban Gaji & Cashback KPI',
        description: `Gaji ${slip.employeeName} (${slip.periodMonth})`,
        debit: net,
        credit: 0,
      },
      {
        account: accCashDefault,
        fallbackCode: mapping.cashBankCode,
        fallbackName: 'Kas Bank Operasional',
        description: `Pembayaran gaji ${slip.slipNumber}`,
        debit: 0,
        credit: net,
      },
    ]);
    pushEntry(
      'payroll',
      slip.id,
      slip.slipNumber,
      (slip.releasedAt || slip.createdAt).slice(0, 10),
      `Payroll ${slip.periodMonth}: ${slip.employeeName}`,
      payLines
    );
  }

  // 6. Inventory Inbound (not already covered by a Supplier Payable)
  for (const inb of (vault.partInboundLogs ?? []) as PartInboundLog[]) {
    if (apLinkedInboundIds.has(inb.id)) continue;
    const total = roundMoney((Number(inb.qty) || 0) * (Number(inb.unitPrice) || 0));
    if (total <= 0) continue;
    const inbLines = buildBalancedLines([
      {
        account: accInventory,
        fallbackCode: mapping.inventoryCode,
        fallbackName: 'Persediaan Barang & Spare Part',
        description: `Stok masuk ${inb.partName} (${inb.qty} unit)`,
        debit: total,
        credit: 0,
      },
      {
        account: accAp,
        fallbackCode: mapping.apCode,
        fallbackName: 'Hutang Usaha / Supplier',
        description: `Pembelian stok dari ${inb.supplierName || 'Supplier'}`,
        debit: 0,
        credit: total,
      },
    ]);
    pushEntry(
      'inventory_inbound',
      inb.id,
      inb.invoiceNo || inb.partCode,
      (inb.purchaseDate || inb.createdAt).slice(0, 10),
      `Persediaan Masuk: ${inb.partName} (${inb.qty}x)`,
      inbLines
    );
  }

  // 7. Inventory Outbound / Replacement Logs (COGS recognition)
  for (const rep of (vault.partReplacementLogs ?? []) as PartReplacementLog[]) {
    const unitCost = Number(rep.costPrice) || 0;
    const totalCost = roundMoney((Number(rep.qty) || 0) * unitCost);
    if (totalCost <= 0) continue;
    const cogsLines = buildBalancedLines([
      {
        account: accCogs,
        fallbackCode: mapping.cogsCode,
        fallbackName: 'Harga Pokok Penjualan (HPP)',
        description: `HPP pemakaian ${rep.partName} (${rep.qty} unit)`,
        debit: totalCost,
        credit: 0,
      },
      {
        account: accInventory,
        fallbackCode: mapping.inventoryCode,
        fallbackName: 'Persediaan Barang & Spare Part',
        description: `Pengurangan stok ${rep.partCode || rep.partName}`,
        debit: 0,
        credit: totalCost,
      },
    ]);
    pushEntry(
      'inventory_cogs',
      rep.id,
      rep.invoiceNumber || rep.partCode,
      (rep.replacementDate || rep.createdAt).slice(0, 10),
      `HPP Pemakaian Part: ${rep.partName} (${rep.qty}x)`,
      cogsLines
    );
  }

  return { entries, countsBySource, skippedLockedCount };
}

export function buildReversalJournal(
  original: JournalEntry,
  existingNumbers: string[],
  actorName: string,
  reason: string,
  reversalDate: string
): JournalEntry {
  const now = new Date().toISOString();
  const journalNumber = generateNextSequenceNumber('JRN-', existingNumbers);
  const reversedLines: JournalEntryLine[] = original.lines.map((line) => ({
    id: generateId('jln'),
    accountId: line.accountId,
    accountCode: line.accountCode,
    accountName: line.accountName,
    description: `Pembalik ${original.journalNumber}: ${line.description || original.description}`,
    debit: roundMoney(line.credit),
    credit: roundMoney(line.debit),
  }));
  const totalDebit = roundMoney(reversedLines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = roundMoney(reversedLines.reduce((s, l) => s + l.credit, 0));

  return {
    id: generateId('jrn'),
    journalNumber,
    entryDate: reversalDate || now.slice(0, 10),
    description: `Jurnal Pembalik atas ${original.journalNumber} — ${reason || original.description}`,
    sourceType: 'reversal',
    sourceId: original.id,
    sourceRef: original.journalNumber,
    lines: reversedLines,
    totalDebit,
    totalCredit,
    status: 'Posted',
    createdBy: actorName,
    approvedBy: actorName,
    approvedAt: now,
    reversalOfJournalId: original.id,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildClosingJournal(
  periodMonth: string,
  coa: CoaAccount[],
  journals: JournalEntry[],
  retainedEarningsCode: string,
  existingNumbers: string[],
  actorName: string
): { journal: JournalEntry | null; netIncome: number } {
  const dateFrom = `${periodMonth}-01`;
  const dateTo = getMonthLastDay(periodMonth);
  const tb = computeTrialBalance(
    coa,
    journals.filter((j) => j.sourceType !== 'closing'),
    dateFrom,
    dateTo
  );
  const income = computeIncomeStatement(tb);
  const revAndExp = [...income.revenues, ...income.expenses];
  if (revAndExp.length === 0) {
    return { journal: null, netIncome: 0 };
  }

  const reAccount = findAccountByCode(coa, retainedEarningsCode);
  const rawLines: Array<{
    account?: CoaAccount;
    fallbackCode: string;
    fallbackName: string;
    description: string;
    debit: number;
    credit: number;
  }> = [];

  for (const r of income.revenues) {
    const netCredit = roundMoney(r.creditTotal - r.debitTotal);
    if (Math.abs(netCredit) < 0.01) continue;
    rawLines.push({
      account: findAccountByCode(coa, r.code),
      fallbackCode: r.code,
      fallbackName: r.name,
      description: `Tutup buku pendapatan ${periodMonth}`,
      debit: netCredit > 0 ? netCredit : 0,
      credit: netCredit < 0 ? Math.abs(netCredit) : 0,
    });
  }

  for (const e of income.expenses) {
    const netDebit = roundMoney(e.debitTotal - e.creditTotal);
    if (Math.abs(netDebit) < 0.01) continue;
    rawLines.push({
      account: findAccountByCode(coa, e.code),
      fallbackCode: e.code,
      fallbackName: e.name,
      description: `Tutup buku beban ${periodMonth}`,
      debit: netDebit < 0 ? Math.abs(netDebit) : 0,
      credit: netDebit > 0 ? netDebit : 0,
    });
  }

  const netIncome = income.netIncome;
  if (Math.abs(netIncome) >= 0.01) {
    rawLines.push({
      account: reAccount,
      fallbackCode: retainedEarningsCode,
      fallbackName: 'Laba Ditahan',
      description: netIncome >= 0 ? `Laba bersih ${periodMonth}` : `Rugi bersih ${periodMonth}`,
      debit: netIncome < 0 ? Math.abs(netIncome) : 0,
      credit: netIncome > 0 ? netIncome : 0,
    });
  }

  const lines = buildBalancedLines(rawLines);
  if (lines.length < 2) {
    return { journal: null, netIncome };
  }

  const now = new Date().toISOString();
  const journalNumber = generateNextSequenceNumber('JRN-', existingNumbers);
  const totalDebit = roundMoney(lines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = roundMoney(lines.reduce((s, l) => s + l.credit, 0));

  return {
    netIncome,
    journal: {
      id: generateId('jrn'),
      journalNumber,
      entryDate: dateTo,
      description: `Jurnal Penutup Periode ${periodMonth} (ke ${retainedEarningsCode})`,
      sourceType: 'closing',
      sourceId: `close-${periodMonth}`,
      sourceRef: `CLOSE-${periodMonth}`,
      lines,
      totalDebit,
      totalCredit,
      status: 'Posted',
      createdBy: actorName,
      approvedBy: actorName,
      approvedAt: now,
      createdAt: now,
      updatedAt: now,
    },
  };
}

export interface TrialBalanceRow {
  accountId: string;
  code: string;
  name: string;
  type: CoaAccountType;
  normalBalance: NormalBalance;
  debitTotal: number;
  creditTotal: number;
  endingDebit: number;
  endingCredit: number;
}

export function computeTrialBalance(
  coa: CoaAccount[],
  journals: JournalEntry[],
  dateFrom?: string,
  dateTo?: string
): TrialBalanceRow[] {
  const byCode = new Map<string, TrialBalanceRow>();
  for (const acc of coa) {
    byCode.set(acc.code, {
      accountId: acc.id,
      code: acc.code,
      name: acc.name,
      type: acc.type,
      normalBalance: acc.normalBalance,
      debitTotal: 0,
      creditTotal: 0,
      endingDebit: 0,
      endingCredit: 0,
    });
  }

  for (const j of journals) {
    if (!isJournalActiveInLedger(j)) continue;
    if (dateFrom && j.entryDate < dateFrom) continue;
    if (dateTo && j.entryDate > dateTo) continue;
    for (const line of j.lines) {
      let row = byCode.get(line.accountCode);
      if (!row) {
        const inferredType: CoaAccountType = line.accountCode.startsWith('1')
          ? 'asset'
          : line.accountCode.startsWith('2')
            ? 'liability'
            : line.accountCode.startsWith('3')
              ? 'equity'
              : line.accountCode.startsWith('4')
                ? 'revenue'
                : 'expense';
        row = {
          accountId: line.accountId,
          code: line.accountCode,
          name: line.accountName,
          type: inferredType,
          normalBalance: inferredType === 'asset' || inferredType === 'expense' ? 'debit' : 'credit',
          debitTotal: 0,
          creditTotal: 0,
          endingDebit: 0,
          endingCredit: 0,
        };
        byCode.set(line.accountCode, row);
      }
      row.debitTotal = roundMoney(row.debitTotal + line.debit);
      row.creditTotal = roundMoney(row.creditTotal + line.credit);
    }
  }

  return Array.from(byCode.values())
    .map((r) => {
      const net = roundMoney(r.debitTotal - r.creditTotal);
      return {
        ...r,
        endingDebit: net > 0 ? net : 0,
        endingCredit: net < 0 ? Math.abs(net) : 0,
      };
    })
    .filter((r) => r.debitTotal > 0 || r.creditTotal > 0)
    .sort((a, b) => a.code.localeCompare(b.code));
}

export interface GeneralLedgerRow {
  journalId: string;
  journalNumber: string;
  entryDate: string;
  description: string;
  sourceRef: string;
  debit: number;
  credit: number;
  runningBalance: number;
}

export function computeGeneralLedger(
  account: CoaAccount | undefined,
  journals: JournalEntry[],
  dateFrom?: string,
  dateTo?: string
): GeneralLedgerRow[] {
  if (!account) return [];
  const filtered = journals
    .filter(isJournalActiveInLedger)
    .filter((j) => !dateFrom || j.entryDate >= dateFrom)
    .filter((j) => !dateTo || j.entryDate <= dateTo)
    .sort((a, b) => a.entryDate.localeCompare(b.entryDate) || a.journalNumber.localeCompare(b.journalNumber));

  const rows: GeneralLedgerRow[] = [];
  let running = 0;

  for (const j of filtered) {
    for (const line of j.lines) {
      if (line.accountCode !== account.code && line.accountId !== account.id) continue;
      if (account.normalBalance === 'debit') {
        running = roundMoney(running + line.debit - line.credit);
      } else {
        running = roundMoney(running + line.credit - line.debit);
      }
      rows.push({
        journalId: j.id,
        journalNumber: j.journalNumber,
        entryDate: j.entryDate,
        description: line.description || j.description,
        sourceRef: j.sourceRef,
        debit: line.debit,
        credit: line.credit,
        runningBalance: running,
      });
    }
  }
  return rows;
}

export function computeIncomeStatement(trialBalance: TrialBalanceRow[]) {
  const revenues = trialBalance.filter((r) => r.type === 'revenue');
  const expenses = trialBalance.filter((r) => r.type === 'expense');
  const totalRevenue = roundMoney(revenues.reduce((s, r) => s + (r.creditTotal - r.debitTotal), 0));
  const cogs = roundMoney(
    expenses
      .filter((r) => r.code.startsWith('5'))
      .reduce((s, r) => s + (r.debitTotal - r.creditTotal), 0)
  );
  const operatingExpenses = roundMoney(
    expenses
      .filter((r) => !r.code.startsWith('5'))
      .reduce((s, r) => s + (r.debitTotal - r.creditTotal), 0)
  );
  const grossProfit = roundMoney(totalRevenue - cogs);
  const netIncome = roundMoney(grossProfit - operatingExpenses);
  return { revenues, expenses, totalRevenue, cogs, grossProfit, operatingExpenses, netIncome };
}

export function computeBalanceSheet(trialBalance: TrialBalanceRow[]) {
  const assets = trialBalance.filter((r) => r.type === 'asset');
  const liabilities = trialBalance.filter((r) => r.type === 'liability');
  const equity = trialBalance.filter((r) => r.type === 'equity');
  const totalAssets = roundMoney(assets.reduce((s, r) => s + (r.debitTotal - r.creditTotal), 0));
  const totalLiabilities = roundMoney(liabilities.reduce((s, r) => s + (r.creditTotal - r.debitTotal), 0));
  const totalEquityBase = roundMoney(equity.reduce((s, r) => s + (r.creditTotal - r.debitTotal), 0));
  const { netIncome } = computeIncomeStatement(trialBalance);
  const totalEquityWithCurrent = roundMoney(totalEquityBase + netIncome);
  const totalLiabilitiesAndEquity = roundMoney(totalLiabilities + totalEquityWithCurrent);
  return {
    assets,
    liabilities,
    equity,
    totalAssets,
    totalLiabilities,
    totalEquityBase,
    currentPeriodIncome: netIncome,
    totalEquityWithCurrent,
    totalLiabilitiesAndEquity,
    isBalanced: Math.abs(totalAssets - totalLiabilitiesAndEquity) <= 1,
  };
}

export interface CashFlowLineItem {
  label: string;
  amount: number; // positive = inflow, negative = outflow
}

export interface CashFlowStatement {
  openingCash: number;
  operatingItems: CashFlowLineItem[];
  investingItems: CashFlowLineItem[];
  financingItems: CashFlowLineItem[];
  netOperating: number;
  netInvesting: number;
  netFinancing: number;
  netChange: number;
  endingCash: number;
}

export function computeCashFlowStatement(
  coa: CoaAccount[],
  journals: JournalEntry[],
  dateFrom?: string,
  dateTo?: string,
  mapping?: AccountingAccountMapping
): CashFlowStatement {
  const cashCodes = new Set<string>(['1101', '1102']);
  for (const a of coa) {
    if (a.type === 'asset' && /kas|bank/i.test(`${a.groupLabel} ${a.name}`)) {
      cashCodes.add(a.code);
    }
  }
  if (mapping) {
    if (mapping.cashBankCode) cashCodes.add(mapping.cashBankCode);
    for (const c of Object.values(mapping.cashAccountMap ?? {})) {
      if (c) cashCodes.add(c);
    }
  }

  let openingCash = 0;
  const opMap = new Map<string, number>();
  const invMap = new Map<string, number>();
  const finMap = new Map<string, number>();

  for (const j of journals) {
    if (!isJournalActiveInLedger(j)) continue;
    if (j.sourceType === 'closing') continue;
    if (dateTo && j.entryDate > dateTo) continue;

    let cashDelta = 0;
    const counterparts: JournalEntryLine[] = [];
    for (const line of j.lines) {
      if (cashCodes.has(line.accountCode)) {
        cashDelta += line.debit - line.credit;
      } else {
        counterparts.push(line);
      }
    }
    cashDelta = roundMoney(cashDelta);
    if (Math.abs(cashDelta) < 0.01) continue;

    if (dateFrom && j.entryDate < dateFrom) {
      openingCash = roundMoney(openingCash + cashDelta);
      continue;
    }

    if (j.sourceType === 'opening_balance') {
      openingCash = roundMoney(openingCash + cashDelta);
      continue;
    }

    // Classify cash flow bucket from counterpart account codes
    let targetMap = opMap;
    let bucketLabel = '';
    const primary = counterparts[0];
    if (primary) {
      if (primary.accountCode.startsWith('12')) {
        targetMap = invMap;
        bucketLabel = primary.accountName;
      } else if (primary.accountCode.startsWith('3')) {
        targetMap = finMap;
        bucketLabel = primary.accountName;
      } else {
        targetMap = opMap;
        if (j.sourceType === 'invoice_payment') bucketLabel = 'Penerimaan Pembayaran Piutang Klien';
        else if (j.sourceType === 'payable_payment') bucketLabel = 'Pembayaran Hutang Supplier (AP)';
        else if (j.sourceType === 'payroll') bucketLabel = 'Pembayaran Gaji & Payroll';
        else if (j.sourceType === 'finance_tx') bucketLabel = 'Biaya BOP & Operasional Kas';
        else if (j.sourceType === 'purchase_request') bucketLabel = 'Realisasi Pembelian (PR)';
        else bucketLabel = primary.accountName || 'Aktivitas Operasional Lainnya';
      }
    } else {
      bucketLabel = 'Aktivitas Kas Lainnya';
    }

    targetMap.set(bucketLabel, roundMoney((targetMap.get(bucketLabel) ?? 0) + cashDelta));
  }

  const toRows = (m: Map<string, number>) =>
    Array.from(m.entries())
      .map(([label, amount]) => ({ label, amount: roundMoney(amount) }))
      .filter((r) => Math.abs(r.amount) >= 0.01);

  const operatingItems = toRows(opMap);
  const investingItems = toRows(invMap);
  const financingItems = toRows(finMap);

  const netOperating = roundMoney(operatingItems.reduce((s, r) => s + r.amount, 0));
  const netInvesting = roundMoney(investingItems.reduce((s, r) => s + r.amount, 0));
  const netFinancing = roundMoney(financingItems.reduce((s, r) => s + r.amount, 0));
  const netChange = roundMoney(netOperating + netInvesting + netFinancing);
  const endingCash = roundMoney(openingCash + netChange);

  return {
    openingCash,
    operatingItems,
    investingItems,
    financingItems,
    netOperating,
    netInvesting,
    netFinancing,
    netChange,
    endingCash,
  };
}

export interface ChangesInEquityStatement {
  beginningCapital: number;
  beginningRetainedEarnings: number;
  beginningOtherEquity: number;
  beginningTotal: number;
  capitalAdded: number;
  netIncomePeriod: number;
  drawingsDividends: number;
  endingCapital: number;
  endingRetainedEarnings: number;
  endingOtherEquity: number;
  endingTotal: number;
}

export function computeChangesInEquity(
  coa: CoaAccount[],
  journals: JournalEntry[],
  dateFrom?: string,
  dateTo?: string
): ChangesInEquityStatement {
  const beforeDay = (() => {
    if (!dateFrom) return '';
    const d = new Date(`${dateFrom}T00:00:00`);
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  const tbBefore = beforeDay ? computeTrialBalance(coa, journals, '', beforeDay) : [];
  const tbPeriod = computeTrialBalance(
    coa,
    journals.filter((j) => j.sourceType !== 'closing'),
    dateFrom,
    dateTo
  );

  const sumEquity = (rows: TrialBalanceRow[], pred: (r: TrialBalanceRow) => boolean) =>
    roundMoney(rows.filter((r) => r.type === 'equity' && pred(r)).reduce((s, r) => s + (r.creditTotal - r.debitTotal), 0));

  const isCapital = (r: TrialBalanceRow) => r.code.startsWith('31');
  const isRetained = (r: TrialBalanceRow) => r.code.startsWith('32');
  const isDrawing = (r: TrialBalanceRow) => r.code.startsWith('33');

  const priorNetIncome = beforeDay ? computeIncomeStatement(tbBefore).netIncome : 0;
  const beginningCapital = sumEquity(tbBefore, isCapital);
  const beginningRetainedEarnings = roundMoney(sumEquity(tbBefore, isRetained) + priorNetIncome);
  const beginningOtherEquity = sumEquity(tbBefore, (r) => !isCapital(r) && !isRetained(r));
  const beginningTotal = roundMoney(beginningCapital + beginningRetainedEarnings + beginningOtherEquity);

  const capitalAdded = sumEquity(tbPeriod, isCapital);
  const drawingsDividends = sumEquity(tbPeriod, isDrawing); // typically negative (debit)
  const netIncomePeriod = computeIncomeStatement(tbPeriod).netIncome;

  const endingCapital = roundMoney(beginningCapital + capitalAdded);
  const endingRetainedEarnings = roundMoney(beginningRetainedEarnings + netIncomePeriod);
  const endingOtherEquity = roundMoney(beginningOtherEquity + drawingsDividends);
  const endingTotal = roundMoney(endingCapital + endingRetainedEarnings + endingOtherEquity);

  return {
    beginningCapital,
    beginningRetainedEarnings,
    beginningOtherEquity,
    beginningTotal,
    capitalAdded,
    netIncomePeriod,
    drawingsDividends,
    endingCapital,
    endingRetainedEarnings,
    endingOtherEquity,
    endingTotal,
  };
}

export interface MonthlyTaxSummary {
  periodMonth: string;
  vatOutInvoices: Array<{
    id: string;
    ref: string;
    date: string;
    dpp: number;
    tax: number;
    title: string;
    taxInvoiceNumber: string;
    withholdingSlipNo: string;
  }>;
  vatInPayables: Array<{
    id: string;
    kind: 'ap' | 'pr';
    ref: string;
    date: string;
    dpp: number;
    tax: number;
    source: string;
    taxInvoiceNumber: string;
  }>;
  pph23FromInvoices: Array<{
    id: string;
    ref: string;
    date: string;
    dpp: number;
    tax: number;
    title: string;
    withholdingSlipNo: string;
  }>;
  totalVatOut: number;
  totalVatIn: number;
  netVatPayable: number; // positive = Kurang Bayar, negative = Lebih Bayar
  totalPph23: number;
  totalDppOut: number;
  totalDppIn: number;
  filedRecords: TaxFilingRecord[];
}

export function computeMonthlyTaxSummary(
  vault: VaultData,
  periodMonth: string // YYYY-MM or 'all'
): MonthlyTaxSummary {
  const matchPeriod = (dateStr: string) =>
    periodMonth === 'all' || (dateStr || '').startsWith(periodMonth);

  const vatOutInvoices = vault.clientInvoices
    .filter((i) => i.status !== 'Draft' && i.status !== 'Dibatalkan' && matchPeriod(i.issueDate))
    .filter((i) => (i.taxAmount || 0) > 0)
    .map((i) => ({
      id: i.id,
      ref: i.invoiceNumber,
      date: i.issueDate,
      dpp: roundMoney(Math.max(0, (i.subtotal || 0) - (i.discountAmount || 0))),
      tax: roundMoney(i.taxAmount || 0),
      title: i.title,
      taxInvoiceNumber: i.taxInvoiceNumber || '',
      withholdingSlipNo: i.withholdingSlipNo || '',
    }));

  const pph23FromInvoices = vault.clientInvoices
    .filter((i) => i.status !== 'Draft' && i.status !== 'Dibatalkan' && matchPeriod(i.issueDate))
    .filter((i) => (i.pphAmount || 0) > 0)
    .map((i) => ({
      id: i.id,
      ref: i.invoiceNumber,
      date: i.issueDate,
      dpp: roundMoney(Math.max(0, (i.subtotal || 0) - (i.discountAmount || 0))),
      tax: roundMoney(i.pphAmount || 0),
      title: i.title,
      withholdingSlipNo: i.withholdingSlipNo || '',
    }));

  const vatInFromAp = vault.supplierPayables
    .filter((ap) => matchPeriod(ap.billDate))
    .filter((ap) => (ap.taxAmount || 0) > 0)
    .map((ap) => ({
      id: ap.id,
      kind: 'ap' as const,
      ref: ap.supplierInvoiceNo || ap.payableNumber,
      date: ap.billDate,
      dpp: roundMoney(ap.subtotal || Math.max(0, ap.totalAmount - ap.taxAmount)),
      tax: roundMoney(ap.taxAmount || 0),
      source: ap.supplierName,
      taxInvoiceNumber: ap.taxInvoiceNumber || '',
    }));

  const vatInFromPr = vault.purchaseRequests
    .filter((pr) => pr.status === 'Sudah Dibeli' && matchPeriod((pr.purchaseCompletedAt || pr.requestDate).slice(0, 10)))
    .filter((pr) => (pr.purchaseTaxAmount || 0) > 0)
    .map((pr) => ({
      id: pr.id,
      kind: 'pr' as const,
      ref: pr.purchaseInvoiceNumber || pr.prNumber,
      date: (pr.purchaseCompletedAt || pr.requestDate).slice(0, 10),
      dpp: roundMoney(Math.max(0, (pr.actualPurchaseAmount ?? pr.totalEstimate) - (pr.purchaseTaxAmount ?? 0))),
      tax: roundMoney(pr.purchaseTaxAmount ?? 0),
      source: pr.preferredSupplierName || pr.requesterName,
      taxInvoiceNumber: pr.taxInvoiceNumber || '',
    }));

  const vatInPayables = [...vatInFromAp, ...vatInFromPr].sort((a, b) => b.date.localeCompare(a.date));

  const totalVatOut = roundMoney(vatOutInvoices.reduce((s, x) => s + x.tax, 0));
  const totalVatIn = roundMoney(vatInPayables.reduce((s, x) => s + x.tax, 0));
  const totalPph23 = roundMoney(pph23FromInvoices.reduce((s, x) => s + x.tax, 0));
  const totalDppOut = roundMoney(vatOutInvoices.reduce((s, x) => s + x.dpp, 0));
  const totalDppIn = roundMoney(vatInPayables.reduce((s, x) => s + x.dpp, 0));
  const netVatPayable = roundMoney(totalVatOut - totalVatIn);

  const filedRecords = (vault.taxFilings ?? []).filter(
    (f) => periodMonth === 'all' || f.periodMonth === periodMonth
  );

  return {
    periodMonth,
    vatOutInvoices,
    vatInPayables,
    pph23FromInvoices,
    totalVatOut,
    totalVatIn,
    netVatPayable,
    totalPph23,
    totalDppOut,
    totalDppIn,
    filedRecords,
  };
}

export function exportCsvRows(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escapeCell = (val: string | number) => {
    const raw = val ?? '';
    let s = String(raw);
    if (typeof raw === 'string' && /^[=+\-@\t\r]/.test(s)) {
      s = `'${s}`;
    }
    if (/[",\n\r;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface DepreciationScheduleRow {
  monthIndex: number; // 1..usefulLifeMonths
  periodMonth: string; // YYYY-MM
  depreciationAmount: number;
  accumulatedDepreciation: number;
  bookValue: number;
}

function addMonthsToYm(ym: string, offset: number): string {
  const [yStr, mStr] = ym.split('-');
  const d = new Date(Number(yStr) || 2026, (Number(mStr) || 1) - 1 + offset, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function buildDepreciationSchedule(asset: FixedAssetRecord): DepreciationScheduleRow[] {
  const cost = Math.max(0, Number(asset.acquisitionCost) || 0);
  const salvage = Math.min(cost, Math.max(0, Number(asset.salvageValue) || 0));
  const months = Math.max(1, Math.round(Number(asset.usefulLifeMonths) || 1));
  const depreciableBase = Math.max(0, cost - salvage);
  if (depreciableBase <= 0) return [];

  const startYm = (asset.acquisitionDate || '2026-01-01').slice(0, 7);
  const rows: DepreciationScheduleRow[] = [];
  let accumulated = 0;
  let bookValue = cost;

  if (asset.method === 'double_declining') {
    const monthlyRate = 2 / months;
    for (let i = 0; i < months; i += 1) {
      let dep = roundMoney(bookValue * monthlyRate);
      if (i === months - 1 || bookValue - dep < salvage) {
        dep = roundMoney(Math.max(0, bookValue - salvage));
      }
      accumulated = roundMoney(accumulated + dep);
      bookValue = roundMoney(cost - accumulated);
      rows.push({
        monthIndex: i + 1,
        periodMonth: addMonthsToYm(startYm, i),
        depreciationAmount: dep,
        accumulatedDepreciation: accumulated,
        bookValue,
      });
      if (bookValue <= salvage + 0.01) break;
    }
  } else {
    const straightMonthly = roundMoney(depreciableBase / months);
    for (let i = 0; i < months; i += 1) {
      const dep =
        i === months - 1
          ? roundMoney(Math.max(0, depreciableBase - accumulated))
          : straightMonthly;
      accumulated = roundMoney(accumulated + dep);
      bookValue = roundMoney(cost - accumulated);
      rows.push({
        monthIndex: i + 1,
        periodMonth: addMonthsToYm(startYm, i),
        depreciationAmount: dep,
        accumulatedDepreciation: accumulated,
        bookValue,
      });
    }
  }
  return rows;
}

export function getAssetDepreciationSummary(asset: FixedAssetRecord, asOfMonth: string) {
  const schedule = buildDepreciationSchedule(asset);
  const currentRow = schedule.find((r) => r.periodMonth === asOfMonth);
  const postedRows = schedule.filter((r) => r.periodMonth <= asOfMonth);
  const accumulated =
    postedRows.length > 0 ? postedRows[postedRows.length - 1].accumulatedDepreciation : 0;
  const bookValue = roundMoney(Math.max(asset.salvageValue || 0, asset.acquisitionCost - accumulated));
  return {
    monthlyAmount: currentRow?.depreciationAmount ?? 0,
    accumulatedDepreciation: accumulated,
    bookValue,
    schedule,
  };
}

export function buildDepreciationJournalsForMonth(
  assets: FixedAssetRecord[],
  periodMonth: string,
  coa: CoaAccount[],
  existingJournals: JournalEntry[],
  actorName: string
): JournalEntry[] {
  const postedKeys = new Set(
    existingJournals
      .filter((j) => j.sourceType === 'depreciation' && j.sourceId)
      .map((j) => j.sourceId as string)
  );
  const existingNumbers = existingJournals.map((j) => j.journalNumber);
  const entryDate = getMonthLastDay(periodMonth);
  const now = new Date().toISOString();
  const created: JournalEntry[] = [];

  for (const asset of assets) {
    if (asset.status !== 'Aktif') continue;
    const key = `${asset.id}:${periodMonth}`;
    if (postedKeys.has(key)) continue;
    const { monthlyAmount } = getAssetDepreciationSummary(asset, periodMonth);
    if (monthlyAmount <= 0) continue;

    const expAcc = findAccountByCode(coa, asset.expenseAccountCode || '6105');
    const accDepAcc = findAccountByCode(coa, asset.accumulatedAccountCode || '1209');
    const lines = buildBalancedLines([
      {
        account: expAcc,
        fallbackCode: asset.expenseAccountCode || '6105',
        fallbackName: 'Beban Penyusutan Aset Tetap',
        description: `Penyusutan ${asset.name} (${periodMonth})`,
        debit: monthlyAmount,
        credit: 0,
      },
      {
        account: accDepAcc,
        fallbackCode: asset.accumulatedAccountCode || '1209',
        fallbackName: 'Akumulasi Penyusutan Aset Tetap',
        description: `Akumulasi depresiasi ${asset.assetCode} (${periodMonth})`,
        debit: 0,
        credit: monthlyAmount,
      },
    ]);
    if (lines.length < 2) continue;

    const journalNumber = generateNextSequenceNumber(
      'JRN-',
      [...existingNumbers, ...created.map((e) => e.journalNumber)]
    );
    created.push({
      id: generateId('jrn'),
      journalNumber,
      entryDate,
      description: `Penyusutan Aset Tetap ${periodMonth}: ${asset.assetCode} — ${asset.name}`,
      sourceType: 'depreciation',
      sourceId: key,
      sourceRef: asset.assetCode,
      lines,
      totalDebit: monthlyAmount,
      totalCredit: monthlyAmount,
      status: 'Posted',
      createdBy: actorName,
      approvedBy: actorName,
      approvedAt: now,
      createdAt: now,
      updatedAt: now,
    });
  }

  return created;
}
