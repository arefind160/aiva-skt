import {
  ClientInvoice,
  CompanyEntity,
  FinanceAccount,
  FinanceTransaction,
  FinanceTransfer,
  PartReplacementLog,
  PayrollSlip,
  SupplierPayable,
  ThirdPartyWorkOrder,
} from '../types/vault';

export interface AccountMovementRow {
  id: string;
  date: string;
  accountId: string;
  direction: 'in' | 'out';
  amount: number;
  sourceType: 'Pemasukan Kas' | 'BOP / Pengeluaran' | 'Transfer Masuk' | 'Transfer Keluar' | 'Bayar Supplier';
  referenceNumber: string;
  title: string;
  counterparty: string;
}

export interface ComputedAccountLedger {
  account: FinanceAccount;
  totalIn: number;
  totalOut: number;
  currentBalance: number;
  movements: AccountMovementRow[];
}

export function computeAccountLedgers(
  accounts: FinanceAccount[],
  transactions: FinanceTransaction[],
  transfers: FinanceTransfer[],
  supplierPayables: SupplierPayable[],
  companies: CompanyEntity[] = []
): ComputedAccountLedger[] {
  const companyMap = new Map(companies.map((c) => [c.id, c.name]));
  const accountMap = new Map(accounts.map((a) => [a.id, a]));

  const rowsByAccount = new Map<string, AccountMovementRow[]>();
  for (const acc of accounts) {
    rowsByAccount.set(acc.id, []);
  }

  // 1. Settled FinanceTransactions linked to an account
  for (const tx of transactions) {
    if (!tx.bankAccountId || !rowsByAccount.has(tx.bankAccountId)) continue;
    const isSettled =
      tx.paymentStatus === 'Lunas' || tx.paymentStatus === 'Dibayar / Reimbursed';
    if (!isSettled || tx.totalAmount <= 0) continue;

    const isIncome = tx.type === 'Pemasukan / Tagihan Klien';
    rowsByAccount.get(tx.bankAccountId)!.push({
      id: `tx_${tx.id}`,
      date: tx.transactionDate,
      accountId: tx.bankAccountId,
      direction: isIncome ? 'in' : 'out',
      amount: tx.totalAmount,
      sourceType: isIncome ? 'Pemasukan Kas' : 'BOP / Pengeluaran',
      referenceNumber: tx.recordNumber,
      title: tx.title,
      counterparty: tx.companyId
        ? companyMap.get(tx.companyId) ?? 'Klien'
        : tx.picOrTechnician || 'Internal',
    });
  }

  // 2. Inter-account Transfers
  for (const trf of transfers) {
    if (rowsByAccount.has(trf.fromAccountId) && trf.amount + trf.adminFee > 0) {
      const destName = accountMap.get(trf.toAccountId)?.name ?? 'Rekening Tujuan';
      rowsByAccount.get(trf.fromAccountId)!.push({
        id: `trfout_${trf.id}`,
        date: trf.transferDate,
        accountId: trf.fromAccountId,
        direction: 'out',
        amount: trf.amount + (trf.adminFee || 0),
        sourceType: 'Transfer Keluar',
        referenceNumber: trf.transferNumber,
        title: `Transfer ke ${destName}${trf.adminFee > 0 ? ` (incl. biaya admin)` : ''}`,
        counterparty: destName,
      });
    }
    if (rowsByAccount.has(trf.toAccountId) && trf.amount > 0) {
      const srcName = accountMap.get(trf.fromAccountId)?.name ?? 'Rekening Asal';
      rowsByAccount.get(trf.toAccountId)!.push({
        id: `trfin_${trf.id}`,
        date: trf.transferDate,
        accountId: trf.toAccountId,
        direction: 'in',
        amount: trf.amount,
        sourceType: 'Transfer Masuk',
        referenceNumber: trf.transferNumber,
        title: `Terima Transfer dari ${srcName}`,
        counterparty: srcName,
      });
    }
  }

  // 3. Supplier AP Payments linked to an account
  for (const ap of supplierPayables) {
    for (const pm of ap.payments) {
      if (!pm.bankAccountId || !rowsByAccount.has(pm.bankAccountId) || pm.amount <= 0) continue;
      rowsByAccount.get(pm.bankAccountId)!.push({
        id: `appm_${pm.id}`,
        date: pm.paidAt,
        accountId: pm.bankAccountId,
        direction: 'out',
        amount: pm.amount,
        sourceType: 'Bayar Supplier',
        referenceNumber: ap.payableNumber,
        title: `Pembayaran Hutang ${ap.supplierInvoiceNo || ap.payableNumber}`,
        counterparty: ap.supplierName,
      });
    }
  }

  return accounts.map((account) => {
    const movements = (rowsByAccount.get(account.id) ?? []).sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    const totalIn = movements
      .filter((m) => m.direction === 'in')
      .reduce((s, m) => s + m.amount, 0);
    const totalOut = movements
      .filter((m) => m.direction === 'out')
      .reduce((s, m) => s + m.amount, 0);
    return {
      account,
      totalIn,
      totalOut,
      currentBalance: account.openingBalance + totalIn - totalOut,
      movements,
    };
  });
}

export type AgingBucketKey = 'current' | 'days1_30' | 'days31_60' | 'over60';

export interface ArAgingItem {
  invoice: ClientInvoice;
  companyName: string;
  remaining: number;
  daysOverdue: number;
  bucket: AgingBucketKey;
}

export interface ArAgingSummary {
  items: ArAgingItem[];
  totals: Record<AgingBucketKey, number>;
  counts: Record<AgingBucketKey, number>;
  totalOutstanding: number;
  byCompany: {
    companyId: string;
    companyName: string;
    current: number;
    days1_30: number;
    days31_60: number;
    over60: number;
    total: number;
  }[];
}

export function computeArAging(
  invoices: ClientInvoice[],
  companies: CompanyEntity[],
  referenceDateStr = new Date().toISOString().slice(0, 10)
): ArAgingSummary {
  const companyMap = new Map(companies.map((c) => [c.id, c.name]));
  const refMs = new Date(`${referenceDateStr}T00:00:00`).getTime();

  const totals: Record<AgingBucketKey, number> = {
    current: 0,
    days1_30: 0,
    days31_60: 0,
    over60: 0,
  };
  const counts: Record<AgingBucketKey, number> = {
    current: 0,
    days1_30: 0,
    days31_60: 0,
    over60: 0,
  };

  const items: ArAgingItem[] = [];
  const companyBuckets = new Map<
    string,
    {
      companyId: string;
      companyName: string;
      current: number;
      days1_30: number;
      days31_60: number;
      over60: number;
      total: number;
    }
  >();

  for (const inv of invoices) {
    if (inv.status === 'Draft' || inv.status === 'Dibatalkan') continue;
    const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
    if (remaining <= 0) continue;

    const dueMs = inv.dueDate ? new Date(`${inv.dueDate}T00:00:00`).getTime() : refMs;
    const diffDays = Math.floor((refMs - dueMs) / (1000 * 60 * 60 * 24));
    const daysOverdue = Math.max(0, diffDays);

    let bucket: AgingBucketKey = 'current';
    if (daysOverdue >= 1 && daysOverdue <= 30) bucket = 'days1_30';
    else if (daysOverdue >= 31 && daysOverdue <= 60) bucket = 'days31_60';
    else if (daysOverdue > 60) bucket = 'over60';

    const compKey = inv.companyId ?? 'unassigned';
    const companyName = inv.companyId ? companyMap.get(inv.companyId) ?? 'Klien Umum' : 'Klien Umum';

    totals[bucket] += remaining;
    counts[bucket] += 1;
    items.push({ invoice: inv, companyName, remaining, daysOverdue, bucket });

    const curComp = companyBuckets.get(compKey) ?? {
      companyId: compKey,
      companyName,
      current: 0,
      days1_30: 0,
      days31_60: 0,
      over60: 0,
      total: 0,
    };
    curComp[bucket] += remaining;
    curComp.total += remaining;
    companyBuckets.set(compKey, curComp);
  }

  items.sort((a, b) => b.daysOverdue - a.daysOverdue || b.remaining - a.remaining);
  const byCompany = Array.from(companyBuckets.values()).sort((a, b) => b.total - a.total);
  const totalOutstanding =
    totals.current + totals.days1_30 + totals.days31_60 + totals.over60;

  return { items, totals, counts, totalOutstanding, byCompany };
}

export interface ProfitLossAndVatReport {
  startDate: string;
  endDate: string;
  partSalesRevenue: number;
  serviceInvoiceRevenue: number;
  otherIncomeRevenue: number;
  totalRevenue: number;
  partCogs: number;
  grossProfit: number;
  bopExpenses: number;
  operationalExpenses: number;
  subkonExpenses: number;
  kpiCashbackExpenses: number;
  payrollExpenses: number;
  totalExpenses: number;
  netProfit: number;
  ppnKeluaranDpp: number;
  ppnKeluaranTotal: number;
  ppnMasukanDpp: number;
  ppnMasukanTotal: number;
  netPpnPayable: number;
  outputTaxInvoices: ClientInvoice[];
  inputTaxPayables: SupplierPayable[];
  collectedPaymentsPeriod: number;
  paidSupplierPeriod: number;
}

function inDateRange(dateStr: string | undefined, startDate: string, endDate: string): boolean {
  if (!dateStr) return false;
  const d = dateStr.slice(0, 10);
  if (startDate && d < startDate) return false;
  if (endDate && d > endDate) return false;
  return true;
}

export function computeProfitLossAndVat({
  startDate,
  endDate,
  activeCompanyId,
  replacementLogs,
  clientInvoices,
  financeTransactions,
  supplierPayables,
  payrollSlips,
  thirdPartyWorkOrders = [],
}: {
  startDate: string;
  endDate: string;
  activeCompanyId: string;
  replacementLogs: PartReplacementLog[];
  clientInvoices: ClientInvoice[];
  financeTransactions: FinanceTransaction[];
  supplierPayables: SupplierPayable[];
  payrollSlips: PayrollSlip[];
  thirdPartyWorkOrders?: ThirdPartyWorkOrder[];
}): ProfitLossAndVatReport {
  const scopedRepl = replacementLogs.filter(
    (l) =>
      (activeCompanyId === 'all' || l.companyId === activeCompanyId) &&
      inDateRange(l.replacementDate, startDate, endDate)
  );
  const partSalesRevenue = scopedRepl
    .filter((l) => !l.invoiceId)
    .reduce((s, l) => s + l.qty * (l.sellingPrice ?? 0), 0);
  const partCogs = scopedRepl.reduce((s, l) => s + l.qty * (l.costPrice ?? 0), 0);

  const scopedInvoices = clientInvoices.filter(
    (inv) =>
      inv.status !== 'Draft' &&
      inv.status !== 'Dibatalkan' &&
      (activeCompanyId === 'all' || inv.companyId === activeCompanyId) &&
      inDateRange(inv.issueDate, startDate, endDate)
  );

  const serviceInvoiceRevenue = scopedInvoices.reduce(
    (s, inv) => s + Math.max(0, (inv.subtotal || 0) - (inv.discountAmount || 0)),
    0
  );

  const invoiceNoSet = new Set(clientInvoices.map((i) => i.invoiceNumber));
  const scopedFinTx = financeTransactions.filter(
    (ft) =>
      (activeCompanyId === 'all' || ft.companyId === activeCompanyId) &&
      inDateRange(ft.transactionDate, startDate, endDate)
  );

  const otherIncomeRevenue = scopedFinTx
    .filter(
      (ft) =>
        ft.type === 'Pemasukan / Tagihan Klien' &&
        !invoiceNoSet.has(ft.recordNumber) &&
        !ft.recordNumber.startsWith('KAS-INV-')
    )
    .reduce((s, ft) => s + (ft.totalAmount || 0), 0);

  const totalRevenue = partSalesRevenue + serviceInvoiceRevenue + otherIncomeRevenue;
  const grossProfit = totalRevenue - partCogs;

  const bopExpenses = scopedFinTx
    .filter((ft) => ft.type === 'BOP Kunjungan')
    .reduce((s, ft) => s + (ft.totalAmount || 0), 0);

  const kpiCashbackExpenses = scopedFinTx
    .filter(
      (ft) =>
        ft.type === 'Operasional Umum' && ft.recordNumber.startsWith('KAS-KPI-')
    )
    .reduce((s, ft) => s + (ft.totalAmount || 0), 0);

  const operationalExpenses = scopedFinTx
    .filter(
      (ft) =>
        ft.type === 'Operasional Umum' &&
        !ft.recordNumber.startsWith('KAS-KPI-') &&
        !ft.recordNumber.startsWith('KAS-PAY-')
    )
    .reduce((s, ft) => s + (ft.totalAmount || 0), 0);

  // Subkon / Layanan Pihak Ketiga (dihitung berdasarkan SPK selesai / UAT / sudah ditagih AP agar tidak double-count dengan KAS-PAY-)
  const subkonExpenses = thirdPartyWorkOrders
    .filter((wo) => {
      if (wo.status === 'Draft' || wo.status === 'Dibatalkan') return false;
      const isRecognized =
        wo.status === 'Selesai' ||
        wo.status === 'UAT / Verifikasi SKT' ||
        Boolean(wo.linkedPayableId);
      if (!isRecognized) return false;
      if (activeCompanyId !== 'all' && wo.companyId !== activeCompanyId) return false;
      const refDate = wo.actualCompletionDate || wo.issueDate;
      return inDateRange(refDate, startDate, endDate);
    })
    .reduce((s, wo) => s + (wo.subtotalCost || 0), 0);

  const releasedPayroll = payrollSlips.filter((slip) => {
    if (slip.status !== 'Dirilis (Lunas)') return false;
    const slipDate = slip.releasedAt ? slip.releasedAt.slice(0, 10) : `${slip.periodMonth}-28`;
    return inDateRange(slipDate, startDate, endDate);
  });
  const payrollExpenses =
    activeCompanyId === 'all'
      ? releasedPayroll.reduce((s, slip) => s + (slip.netSalary || 0), 0)
      : 0;

  const totalExpenses =
    bopExpenses + operationalExpenses + subkonExpenses + kpiCashbackExpenses + payrollExpenses;
  const netProfit = grossProfit - totalExpenses;

  const outputTaxInvoices = scopedInvoices.filter((inv) => inv.taxAmount > 0);
  const ppnKeluaranDpp = outputTaxInvoices.reduce(
    (s, inv) => s + Math.max(0, (inv.subtotal || 0) - (inv.discountAmount || 0)),
    0
  );
  const ppnKeluaranTotal = outputTaxInvoices.reduce(
    (s, inv) => s + (inv.taxAmount || 0),
    0
  );

  const scopedPayables =
    activeCompanyId === 'all'
      ? supplierPayables.filter((ap) => inDateRange(ap.billDate, startDate, endDate))
      : [];
  const inputTaxPayables = scopedPayables.filter((ap) => ap.taxAmount > 0);
  const ppnMasukanDpp = inputTaxPayables.reduce((s, ap) => s + (ap.subtotal || 0), 0);
  const ppnMasukanTotal = inputTaxPayables.reduce((s, ap) => s + (ap.taxAmount || 0), 0);
  const netPpnPayable = ppnKeluaranTotal - ppnMasukanTotal;

  const collectedPaymentsPeriod = clientInvoices
    .filter((inv) => activeCompanyId === 'all' || inv.companyId === activeCompanyId)
    .flatMap((inv) => inv.payments)
    .filter((pm) => inDateRange(pm.paidAt, startDate, endDate))
    .reduce((s, pm) => s + (pm.amount || 0), 0);

  const paidSupplierPeriod =
    activeCompanyId === 'all'
      ? supplierPayables
          .flatMap((ap) => ap.payments)
          .filter((pm) => inDateRange(pm.paidAt, startDate, endDate))
          .reduce((s, pm) => s + (pm.amount || 0), 0)
      : 0;

  return {
    startDate,
    endDate,
    partSalesRevenue,
    serviceInvoiceRevenue,
    otherIncomeRevenue,
    totalRevenue,
    partCogs,
    grossProfit,
    bopExpenses,
    operationalExpenses,
    subkonExpenses,
    kpiCashbackExpenses,
    payrollExpenses,
    totalExpenses,
    netProfit,
    ppnKeluaranDpp,
    ppnKeluaranTotal,
    ppnMasukanDpp,
    ppnMasukanTotal,
    netPpnPayable,
    outputTaxInvoices,
    inputTaxPayables,
    collectedPaymentsPeriod,
    paidSupplierPeriod,
  };
}
