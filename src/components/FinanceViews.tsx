import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  ClientBranch,
  ClientInvoice,
  CompanyEntity,
  FINANCE_BOP_CATEGORIES,
  FINANCE_PAYMENT_STATUSES,
  FINANCE_TRANSACTION_TYPES,
  FinanceAccount,
  FinanceBopCategory,
  FinancePaymentStatus,
  FinanceTransaction,
  FinanceTransactionType,
  FinanceTransfer,
  MaintenanceRecord,
  PartInboundLog,
  PartReplacementLog,
  PayrollSlip,
  ServiceProject,
  ServiceReport,
  SupplierPayable,
  ThirdPartyWorkOrder,
  VendorContract,
} from '../types/vault';
import { computeAccountLedgers, computeProfitLossAndVat } from '../utils/financeHelpers';
import { useI18n } from '../utils/i18n';
import { formatCurrencyIdr } from '../utils/storage';
import { InlineClientFilter } from './InlineClientFilter';

const STATUS_COLOR: Record<FinancePaymentStatus, string> = {
  Diajukan: 'text-amber-700 dark:text-amber-400',
  Disetujui: 'text-brand-700 dark:text-brand-400',
  'Menunggu Pembayaran': 'text-amber-700 dark:text-amber-400',
  'Dibayar / Reimbursed': 'text-emerald-700 dark:text-emerald-400',
  Lunas: 'text-emerald-700 dark:text-emerald-400',
};

function exportFinanceCsv(
  transactions: FinanceTransaction[],
  companyMap: Map<string, string>,
  filenamePrefix: string
) {
  const esc = (v: string) => {
    const s = v ?? '';
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const headers = [
    'Nomor',
    'Tanggal',
    'Jenis',
    'Kategori',
    'Judul / Keterangan',
    'Perusahaan Klien',
    'Teknisi / PIC',
    'Tagih ke Klien',
    'Metode Bayar',
    'Status',
    'Total Nominal (IDR)',
    'Rincian Item',
  ];
  const rows = transactions.map((t) => [
    t.recordNumber,
    t.transactionDate,
    t.type,
    t.category,
    t.title,
    t.companyId ? companyMap.get(t.companyId) ?? 'Umum' : 'Internal / Umum',
    t.picOrTechnician,
    t.isBillableToClient ? 'Ya (Billable)' : 'Tidak (Internal)',
    t.paymentMethod,
    t.paymentStatus,
    String(t.totalAmount),
    t.items.map((it) => `${it.description} (${it.qty}x ${it.unitAmount})`).join('; '),
  ]);
  const csv =
    '\uFEFF' +
    [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ============================================================================
 * 1. RINGKASAN LABA & ARUS KAS (fin_overview)
 * ========================================================================== */
export function FinanceOverviewView({
  transactions,
  companies,
  partInboundLogs,
  replacementLogs,
  vendorContracts,
  serviceProjects,
  accounts = [],
  transfers = [],
  supplierPayables = [],
  clientInvoices = [],
  payrollSlips = [],
  thirdPartyWorkOrders = [],
  activeCompanyId,
  onChangeActiveCompany,
  onAddNewFinance,
  onNavigateTab,
}: {
  transactions: FinanceTransaction[];
  companies: CompanyEntity[];
  partInboundLogs: PartInboundLog[];
  replacementLogs: PartReplacementLog[];
  vendorContracts: VendorContract[];
  serviceProjects: ServiceProject[];
  accounts?: FinanceAccount[];
  transfers?: FinanceTransfer[];
  supplierPayables?: SupplierPayable[];
  clientInvoices?: ClientInvoice[];
  payrollSlips?: PayrollSlip[];
  thirdPartyWorkOrders?: ThirdPartyWorkOrder[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  onAddNewFinance: (defaultType?: FinanceTransactionType) => void;
  onNavigateTab: (
    page:
      | 'fin_bop'
      | 'fin_ledger'
      | 'fin_accounts'
      | 'fin_payables'
      | 'fin_reports'
      | 'fin_accounting'
      | 'fin_acc_tax'
      | 'fin_invoices'
  ) => void;
}) {
  const { t } = useI18n();
  const scopedTransactions = useMemo(
    () =>
      activeCompanyId === 'all'
        ? transactions
        : transactions.filter((t) => t.companyId === activeCompanyId),
    [transactions, activeCompanyId]
  );

  const scopedContracts = useMemo(
    () =>
      activeCompanyId === 'all'
        ? vendorContracts
        : vendorContracts.filter((c) => c.companyId === activeCompanyId),
    [vendorContracts, activeCompanyId]
  );

  const scopedProjects = useMemo(
    () =>
      activeCompanyId === 'all'
        ? serviceProjects
        : serviceProjects.filter((p) => p.companyId === activeCompanyId),
    [serviceProjects, activeCompanyId]
  );

  const plSummary = useMemo(
    () =>
      computeProfitLossAndVat({
        startDate: '',
        endDate: '',
        activeCompanyId,
        replacementLogs,
        clientInvoices,
        financeTransactions: transactions,
        supplierPayables,
        payrollSlips,
        thirdPartyWorkOrders,
      }),
    [
      activeCompanyId,
      replacementLogs,
      clientInvoices,
      transactions,
      supplierPayables,
      payrollSlips,
      thirdPartyWorkOrders,
    ]
  );

  const summary = useMemo(() => {
    const inboundSpendTotal = partInboundLogs.reduce(
      (sum, l) => sum + l.qty * (l.unitPrice ?? 0),
      0
    );

    const bopRecords = scopedTransactions.filter((t) => t.type === 'BOP Kunjungan');
    const pendingBop = bopRecords
      .filter((t) => t.paymentStatus === 'Diajukan' || t.paymentStatus === 'Disetujui')
      .reduce((sum, t) => sum + (t.totalAmount || 0), 0);
    const billableBop = bopRecords
      .filter((t) => t.isBillableToClient)
      .reduce((sum, t) => sum + (t.totalAmount || 0), 0);

    const activeContractMonthly = scopedContracts
      .filter((c) => c.status !== 'Berakhir')
      .reduce((sum, c) => sum + (c.monthlyFee || 0), 0);
    const totalProjectPipeline = scopedProjects.reduce(
      (sum, p) => sum + (p.budgetEstimate || 0),
      0
    );

    return {
      partSalesTotal: plSummary.partSalesRevenue,
      serviceRevenueTotal: plSummary.serviceInvoiceRevenue + plSummary.otherIncomeRevenue,
      totalRevenue: plSummary.totalRevenue,
      partCostTotal: plSummary.partCogs,
      inboundSpendTotal,
      totalBop: plSummary.bopExpenses,
      pendingBop,
      billableBop,
      totalOps:
        plSummary.operationalExpenses +
        plSummary.subkonExpenses +
        plSummary.kpiCashbackExpenses +
        plSummary.payrollExpenses,
      totalExpenses: plSummary.totalExpenses,
      netOperationalProfit: plSummary.netProfit,
      activeContractMonthly,
      totalProjectPipeline,
    };
  }, [plSummary, scopedTransactions, partInboundLogs, scopedContracts, scopedProjects]);

  const bopByCategory = useMemo(() => {
    const map = new Map<FinanceBopCategory, { count: number; total: number }>();
    for (const t of scopedTransactions) {
      if (t.type === 'Pemasukan / Tagihan Klien') continue;
      const cur = map.get(t.category) ?? { count: 0, total: 0 };
      map.set(t.category, { count: cur.count + 1, total: cur.total + (t.totalAmount || 0) });
    }
    return Array.from(map.entries())
      .map(([category, val]) => ({ category, ...val }))
      .sort((a, b) => b.total - a.total);
  }, [scopedTransactions]);

  const companyProfitRows = useMemo(() => {
    const invoiceNoSet = new Set(clientInvoices.map((i) => i.invoiceNumber));
    return companies
      .filter((c) => activeCompanyId === 'all' || c.id === activeCompanyId)
      .map((cmp) => {
        const cmpRepl = replacementLogs.filter((l) => l.companyId === cmp.id);
        const partSales = cmpRepl
          .filter((l) => !l.invoiceId)
          .reduce((s, l) => s + l.qty * (l.sellingPrice ?? 0), 0);
        const partCost = cmpRepl.reduce((s, l) => s + l.qty * (l.costPrice ?? 0), 0);

        const cmpInvoices = clientInvoices.filter(
          (inv) =>
            inv.companyId === cmp.id &&
            inv.status !== 'Draft' &&
            inv.status !== 'Dibatalkan'
        );
        const invoiceBilled = cmpInvoices.reduce(
          (s, inv) => s + Math.max(0, (inv.subtotal || 0) - (inv.discountAmount || 0)),
          0
        );

        const cmpFin = transactions.filter((t) => t.companyId === cmp.id);
        const otherIncomeBilled = cmpFin
          .filter(
            (t) =>
              t.type === 'Pemasukan / Tagihan Klien' &&
              !invoiceNoSet.has(t.recordNumber) &&
              !t.recordNumber.startsWith('KAS-INV-')
          )
          .reduce((s, t) => s + (t.totalAmount || 0), 0);

        const serviceBilled = invoiceBilled + otherIncomeBilled;
        const bopCost = cmpFin
          .filter((t) => t.type === 'BOP Kunjungan' || t.type === 'Operasional Umum')
          .reduce((s, t) => s + (t.totalAmount || 0), 0);

        const netMargin = partSales + serviceBilled - partCost - bopCost;
        return {
          company: cmp,
          partSales,
          partCost,
          serviceBilled,
          bopCost,
          netMargin,
        };
      });
  }, [companies, replacementLogs, clientInvoices, transactions, activeCompanyId]);

  const accountLedgers = useMemo(
    () =>
      computeAccountLedgers(accounts, transactions, transfers, supplierPayables, companies),
    [accounts, transactions, transfers, supplierPayables, companies]
  );

  const totalCashBalance = useMemo(
    () =>
      accountLedgers
        .filter((l) => l.account.isActive)
        .reduce((s, l) => s + l.currentBalance, 0),
    [accountLedgers]
  );

  const outstandingPayables = useMemo(
    () =>
      supplierPayables
        .filter((ap) => ap.status !== 'Lunas')
        .reduce((s, ap) => s + Math.max(0, ap.totalAmount - ap.paidAmount), 0),
    [supplierPayables]
  );

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Portal Finance & Akuntansi', 'Finance & Accounting Portal')}</span>
              <span aria-hidden="true">·</span>
              <span>{t('Konsolidasi Arus Kas, Margin Part & Biaya Kunjungan', 'Cash Flow, Parts Margin & Field Cost Consolidation')}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Ringkasan Laba & Arus Kas Operasional', 'Profit & Operational Cash Flow Overview')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Rekap otomatis pendapatan jual spare part, tagihan jasa klien, HPP pembelian, dan potongan BOP pelaksanaan kunjungan teknisi.',
                'Automated summary of spare part sales, client billing, procurement COGS, and technician field visit expenses.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <InlineClientFilter
              companies={companies}
              value={activeCompanyId}
              onChange={onChangeActiveCompany}
            />
            <button
              type="button"
              onClick={() => onNavigateTab('fin_acc_tax')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 whitespace-nowrap"
            >
              {t('Pajak (PPN & PPh)', 'Tax (VAT & WHT)')}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('fin_reports')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 whitespace-nowrap"
            >
              {t('Laba Rugi & Pajak PPN', 'P&L & VAT Reports')}
            </button>
            <button
              type="button"
              onClick={() => onAddNewFinance('BOP Kunjungan')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              {t('Catat BOP Kunjungan', 'Record Field Expense')}
            </button>
          </div>
        </div>

        {/* Treasury & Payables Summary Strip */}
        {accounts.length > 0 && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 lg:col-span-8 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {t('Total Likuiditas Rekening Kas & Bank Aktif', 'Total Active Cash & Bank Liquidity')}
                  </div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatCurrencyIdr(totalCashBalance)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('fin_accounts')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
                >
                  Kelola Rekening &amp; Transfer
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {accountLedgers
                  .filter((l) => l.account.isActive)
                  .slice(0, 3)
                  .map((led) => (
                    <div
                      key={led.account.id}
                      className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/60"
                    >
                      <div className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        {led.account.name}
                      </div>
                      <div className="mt-1 text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatCurrencyIdr(led.currentBalance)}
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 lg:col-span-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Hutang Supplier Belum Lunas (AP)
                </div>
                <div className="mt-1 text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                  {formatCurrencyIdr(outstandingPayables)}
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {supplierPayables.filter((ap) => ap.status !== 'Lunas').length} tagihan supplier aktif
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('fin_payables')}
                className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
              >
                Buka Hutang AP &amp; Aging Piutang
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Primary KPI Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Omzet Jual Part &amp; Tagihan Jasa
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(summary.totalRevenue)}
            </div>
            <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              Part BAIT: <span className="tabular-nums">{formatCurrencyIdr(summary.partSalesTotal)}</span> · Jasa/Inv:{' '}
              <span className="tabular-nums">{formatCurrencyIdr(summary.serviceRevenueTotal)}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Total BOP, Ops &amp; Payroll
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {formatCurrencyIdr(summary.totalExpenses)}
            </div>
            <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              Menunggu Reimburse/Bayar:{' '}
              <span className="font-medium tabular-nums">{formatCurrencyIdr(summary.pendingBop)}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              HPP Modal Part Terpakai
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(summary.partCostTotal)}
            </div>
            <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              Total Belanja Stok Masuk:{' '}
              <span className="tabular-nums">{formatCurrencyIdr(summary.inboundSpendTotal)}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Estimasi Laba Bersih Layanan
            </div>
            <div
              className={`mt-2 text-2xl font-semibold tabular-nums ${
                summary.netOperationalProfit >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {formatCurrencyIdr(summary.netOperationalProfit)}
            </div>
            <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              Setelah HPP Part, BOP, Ops, KPI &amp; Payroll
            </div>
          </div>
        </div>

        {/* Two-column Analytics */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Client Profitability Table */}
          <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-8 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Profitabilitas Bersih per Perusahaan Klien
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Menghitung selisih omzet part &amp; tagihan jasa dikurangi HPP part dan BOP kunjungan lapangan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('fin_ledger')}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
              >
                Kelola Tagihan &amp; Kas
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {companyProfitRows.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-600">
                Belum ada perusahaan klien terdaftar.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-zinc-200 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:text-zinc-400">
                    <tr>
                      <th className="py-2.5 pr-4">Perusahaan Klien</th>
                      <th className="py-2.5 pr-4 text-right">Jual Part</th>
                      <th className="py-2.5 pr-4 text-right">HPP Part</th>
                      <th className="py-2.5 pr-4 text-right">Tagihan Jasa</th>
                      <th className="py-2.5 pr-4 text-right">BOP &amp; Ops</th>
                      <th className="py-2.5 text-right">Margin Bersih</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {companyProfitRows.map((row) => (
                      <tr key={row.company.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                        <td className="py-3 pr-4">
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            {row.company.name}
                          </div>
                          <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                            {row.company.code || 'KLIEN'}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-right text-xs tabular-nums text-zinc-800 dark:text-zinc-200">
                          {formatCurrencyIdr(row.partSales)}
                        </td>
                        <td className="py-3 pr-4 text-right text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          {formatCurrencyIdr(row.partCost)}
                        </td>
                        <td className="py-3 pr-4 text-right text-xs tabular-nums text-brand-700 dark:text-brand-400">
                          {formatCurrencyIdr(row.serviceBilled)}
                        </td>
                        <td className="py-3 pr-4 text-right text-xs tabular-nums text-amber-700 dark:text-amber-400">
                          {formatCurrencyIdr(row.bopCost)}
                        </td>
                        <td
                          className={`py-3 text-right text-xs font-semibold tabular-nums ${
                            row.netMargin >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {formatCurrencyIdr(row.netMargin)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* BOP Category Breakdown & Recurring Pipeline */}
          <div className="space-y-6 lg:col-span-4">
            <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Porsi Pengeluaran &amp; BOP
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab('fin_bop')}
                  className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
                >
                  Lihat BOP
                </button>
              </div>

              {bopByCategory.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Belum ada catatan pengeluaran BOP.
                </p>
              ) : (
                <div className="space-y-3">
                  {bopByCategory.map((row) => (
                    <div
                      key={row.category}
                      className="flex items-center justify-between border-b border-zinc-100 pb-2.5 text-xs last:border-0 last:pb-0 dark:border-zinc-800"
                    >
                      <div>
                        <div className="font-medium text-zinc-900 dark:text-zinc-100">
                          {row.category}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {row.count} transaksi
                        </div>
                      </div>
                      <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatCurrencyIdr(row.total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Potensi Pendapatan Kontrak &amp; Project
              </h2>
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Kontrak MSP Aktif / Bulan</span>
                  <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                    {formatCurrencyIdr(summary.activeContractMonthly)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Pipeline Service Project</span>
                  <span className="font-semibold tabular-nums text-brand-700 dark:text-brand-400">
                    {formatCurrencyIdr(summary.totalProjectPipeline)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
                  <span className="text-slate-600 dark:text-slate-400">BOP Bisa Ditagihkan (Rebillable)</span>
                  <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatCurrencyIdr(summary.billableBop)}
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. BOP KUNJUNGAN & LAPANGAN (fin_bop)
 * ========================================================================== */
export function FinanceBopView({
  transactions,
  companies,
  branches,
  projects,
  maintenanceRecords,
  reports,
  activeCompanyId,
  onChangeActiveCompany,
  onAddNewBop,
  onEdit,
  onDelete,
  onChangeStatus,
}: {
  transactions: FinanceTransaction[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  projects: ServiceProject[];
  maintenanceRecords: MaintenanceRecord[];
  reports: ServiceReport[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  onAddNewBop: () => void;
  onEdit: (tx: FinanceTransaction) => void;
  onDelete: (txId: string) => void;
  onChangeStatus: (txId: string, status: FinancePaymentStatus) => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FinanceBopCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<FinancePaymentStatus | 'all'>('all');
  const [billableFilter, setBillableFilter] = useState<'all' | 'billable' | 'internal'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);
  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b.name])), [branches]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const maintMap = useMemo(() => new Map(maintenanceRecords.map((m) => [m.id, m])), [maintenanceRecords]);
  const reportMap = useMemo(() => new Map(reports.map((r) => [r.id, r])), [reports]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (t.type !== 'BOP Kunjungan') return false;
      if (activeCompanyId !== 'all' && t.companyId !== activeCompanyId) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && t.paymentStatus !== statusFilter) return false;
      if (billableFilter === 'billable' && !t.isBillableToClient) return false;
      if (billableFilter === 'internal' && t.isBillableToClient) return false;
      if (q) {
        const compName = t.companyId ? companyMap.get(t.companyId) ?? '' : '';
        const itemText = t.items.map((i) => i.description).join(' ');
        const hay = [t.recordNumber, t.title, t.picOrTechnician, compName, itemText]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    transactions,
    activeCompanyId,
    categoryFilter,
    statusFilter,
    billableFilter,
    search,
    companyMap,
  ]);

  const selectedTx = useMemo(
    () => filtered.find((t) => t.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  const stats = useMemo(() => {
    const total = filtered.reduce((s, t) => s + (t.totalAmount || 0), 0);
    const pending = filtered
      .filter((t) => t.paymentStatus === 'Diajukan' || t.paymentStatus === 'Disetujui')
      .reduce((s, t) => s + (t.totalAmount || 0), 0);
    const reimbursed = filtered
      .filter((t) => t.paymentStatus === 'Dibayar / Reimbursed' || t.paymentStatus === 'Lunas')
      .reduce((s, t) => s + (t.totalAmount || 0), 0);
    const billable = filtered
      .filter((t) => t.isBillableToClient)
      .reduce((s, t) => s + (t.totalAmount || 0), 0);
    return { total, pending, reimbursed, billable };
  }, [filtered]);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Finance & BOP', 'Finance & Field Expenses')}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{filtered.length} {t('Pengajuan BOP Kunjungan', 'Field Expense Entries')}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('BOP Pelaksanaan Kunjungan & Lapangan', 'Field Visit Operational Expenses (BOP)')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Catat biaya BBM, tol, parkir, uang makan teknisi, penginapan, hingga material habis pakai per kunjungan klien atau project.',
                'Track fuel, tolls, parking, meals, lodging, and consumables per client visit or project.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportFinanceCsv(filtered, companyMap, 'vaultaset-bop-kunjungan')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              {t('Ekspor CSV', 'Export CSV')}
            </button>
            <button
              type="button"
              onClick={onAddNewBop}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              {t('Catat BOP Kunjungan', 'Record Field Expense')}
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total BOP Tercatat</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(stats.total)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Diajukan / Belum Cair</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {formatCurrencyIdr(stats.pending)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Sudah Dibayar / Reimbursed</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatCurrencyIdr(stats.reimbursed)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Ditagihkan ke Klien</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {formatCurrencyIdr(stats.billable)}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor BOP, kegiatan kunjungan, teknisi, atau rincian biaya..."
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>

            <InlineClientFilter
              companies={companies}
              value={activeCompanyId}
              onChange={onChangeActiveCompany}
            />

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as FinanceBopCategory | 'all')}
              aria-label="Filter kategori BOP"
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">Semua Kategori Biaya</option>
              {FINANCE_BOP_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as FinancePaymentStatus | 'all')}
              aria-label="Filter status pembayaran BOP"
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">Semua Status</option>
              {FINANCE_PAYMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={billableFilter}
              onChange={(e) =>
                setBillableFilter(e.target.value as 'all' | 'billable' | 'internal')
              }
              aria-label="Filter pembebanan BOP"
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">Semua Beban</option>
              <option value="internal">Ditanggung Internal</option>
              <option value="billable">Ditagihkan ke Klien</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <Wallet className="mx-auto h-7 w-7 text-slate-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Belum ada catatan BOP kunjungan
            </p>
            <button
              type="button"
              onClick={onAddNewBop}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
            >
              <Plus className="h-4 w-4" />
              Catat BOP Pertama
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Table 7 Cols */}
            <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                    <tr>
                      <th className="py-3 pl-4 pr-3">Tanggal / No.</th>
                      <th className="py-3 pr-3">Kunjungan &amp; Klien</th>
                      <th className="py-3 pr-3">Status</th>
                      <th className="py-3 pr-4 text-right">Total BOP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                    {filtered.map((tx) => {
                      const active = selectedTx?.id === tx.id;
                      const compName = tx.companyId
                        ? companyMap.get(tx.companyId) ?? 'Umum'
                        : 'Internal / Umum';
                      return (
                        <tr
                          key={tx.id}
                          onClick={() => setSelectedId(tx.id)}
                          className={`cursor-pointer transition-colors ${
                            active
                              ? 'bg-brand-50/80 dark:bg-brand-950/30'
                              : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                          }`}
                        >
                          <td className="py-3 pl-4 pr-3 text-xs">
                            <div className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                              {tx.recordNumber}
                            </div>
                            <div className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                              {tx.transactionDate}
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                              {tx.title}
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-400">
                              {compName} · {tx.picOrTechnician || '—'} ·{' '}
                              {tx.isBillableToClient ? 'Ditagihkan ke Klien' : 'Beban Internal'}
                            </div>
                          </td>
                          <td className="py-3 pr-3 text-xs font-medium">
                            <span className={STATUS_COLOR[tx.paymentStatus]}>
                              {tx.paymentStatus}
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-right text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatCurrencyIdr(tx.totalAmount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Inspector 5 Cols */}
            {selectedTx && (
              <div className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-start justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
                  <div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                        {selectedTx.recordNumber}
                      </span>{' '}
                      · {selectedTx.category}
                    </div>
                    <h2 className="mt-1 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                      {selectedTx.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEdit(selectedTx)}
                      title="Edit BOP"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    {confirmDeleteId === selectedTx.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDelete(selectedTx.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white"
                      >
                        Hapus
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(selectedTx.id)}
                        title="Hapus BOP"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Status Pencairan / Pembayaran BOP
                  </label>
                  <select
                    value={selectedTx.paymentStatus}
                    onChange={(e) =>
                      onChangeStatus(selectedTx.id, e.target.value as FinancePaymentStatus)
                    }
                    className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                  >
                    {FINANCE_PAYMENT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2 border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">Perusahaan &amp; Cabang</span>
                    <span className="text-right font-medium text-zinc-900 dark:text-zinc-100">
                      {selectedTx.companyId ? companyMap.get(selectedTx.companyId) : 'Internal'}
                      {selectedTx.branchId ? ` · ${branchMap.get(selectedTx.branchId) ?? ''}` : ''}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">Teknisi / Pemohon</span>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {selectedTx.picOrTechnician || '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">Metode &amp; Pembebanan</span>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {selectedTx.paymentMethod} ·{' '}
                      {selectedTx.isBillableToClient ? 'Ditagihkan ke Klien' : 'Beban Internal'}
                    </span>
                  </div>
                  {(selectedTx.linkedProjectId ||
                    selectedTx.linkedMaintenanceId ||
                    selectedTx.linkedReportId) && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">Tautan Pekerjaan</span>
                      <span className="text-right font-medium text-brand-700 dark:text-brand-400">
                        {selectedTx.linkedProjectId
                          ? projectMap.get(selectedTx.linkedProjectId)?.projectCode ?? 'Project'
                          : selectedTx.linkedMaintenanceId
                            ? maintMap.get(selectedTx.linkedMaintenanceId)?.title ?? 'Maintenance'
                            : reportMap.get(selectedTx.linkedReportId ?? '')?.reportNumber ??
                              'Berita Acara'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Line Items Breakdown */}
                <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  <div className="mb-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Rincian Komponen Biaya ({selectedTx.items.length})
                  </div>
                  {selectedTx.items.length === 0 ? (
                    <div className="flex justify-between text-xs text-zinc-600 dark:text-zinc-300">
                      <span>Nominal langsung</span>
                      <span className="font-semibold tabular-nums">
                        {formatCurrencyIdr(selectedTx.totalAmount)}
                      </span>
                    </div>
                  ) : (
                    <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 text-xs dark:divide-zinc-800 dark:border-zinc-800">
                      {selectedTx.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-zinc-900 dark:text-zinc-100">
                              {item.description}
                            </div>
                            <div className="text-xs tabular-nums text-slate-600 dark:text-slate-400">
                              {item.qty} x {formatCurrencyIdr(item.unitAmount)}
                            </div>
                          </div>
                          <span className="shrink-0 font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatCurrencyIdr(item.qty * item.unitAmount)}
                          </span>
                        </div>
                      ))}
                      <div className="flex items-center justify-between bg-zinc-50 px-3 py-2 font-semibold dark:bg-zinc-950/60">
                        <span>Total BOP Kunjungan</span>
                        <span className="tabular-nums text-brand-700 dark:text-brand-400">
                          {formatCurrencyIdr(selectedTx.totalAmount)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {selectedTx.notes && (
                  <div className="border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
                    <div className="font-medium text-slate-600 dark:text-slate-400">Catatan / Bukti</div>
                    <p className="mt-1 leading-relaxed text-zinc-700 dark:text-zinc-300">
                      {selectedTx.notes}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. TAGIHAN & KAS OPERASIONAL (fin_ledger)
 * ========================================================================== */
export function FinanceLedgerView({
  transactions,
  companies,
  accounts = [],
  activeCompanyId,
  onChangeActiveCompany,
  onAddNewFinance,
  onEdit,
  onDelete,
  onChangeStatus,
}: {
  transactions: FinanceTransaction[];
  companies: CompanyEntity[];
  accounts?: FinanceAccount[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  onAddNewFinance: (defaultType?: FinanceTransactionType) => void;
  onEdit: (tx: FinanceTransaction) => void;
  onDelete: (txId: string) => void;
  onChangeStatus: (txId: string, status: FinancePaymentStatus) => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<FinanceTransactionType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<FinancePaymentStatus | 'all'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (activeCompanyId !== 'all' && t.companyId !== activeCompanyId) return false;
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (statusFilter !== 'all' && t.paymentStatus !== statusFilter) return false;
      if (q) {
        const compName = t.companyId ? companyMap.get(t.companyId) ?? '' : '';
        const hay = [t.recordNumber, t.title, t.category, t.picOrTechnician, compName]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, activeCompanyId, typeFilter, statusFilter, search, companyMap]);

  const totals = useMemo(() => {
    const income = filtered
      .filter((t) => t.type === 'Pemasukan / Tagihan Klien')
      .reduce((s, t) => s + (t.totalAmount || 0), 0);
    const expense = filtered
      .filter((t) => t.type !== 'Pemasukan / Tagihan Klien')
      .reduce((s, t) => s + (t.totalAmount || 0), 0);
    const unpaidIncome = filtered
      .filter(
        (t) =>
          t.type === 'Pemasukan / Tagihan Klien' &&
          t.paymentStatus !== 'Lunas' &&
          t.paymentStatus !== 'Dibayar / Reimbursed'
      )
      .reduce((s, t) => s + (t.totalAmount || 0), 0);

    return { income, expense, unpaidIncome, net: income - expense };
  }, [filtered]);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Finance & BOP', 'Finance & Field Expenses')}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{filtered.length} {t('Transaksi Kas', 'Cash Transactions')}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Tagihan Klien & Buku Kas Operasional', 'Client Billing & Operational Cash Book')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Kelola seluruh tagihan jasa/proyek klien, pemasukan, biaya operasional umum, serta histori pengeluaran BOP dalam satu buku kas.',
                'Manage all client service/project billing, receipts, general operating costs, and field BOP history in one cash book.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportFinanceCsv(filtered, companyMap, 'vaultaset-buku-kas')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              {t('Ekspor CSV', 'Export CSV')}
            </button>
            <button
              type="button"
              onClick={() => onAddNewFinance('Pemasukan / Tagihan Klien')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              {t('Catat Tagihan / Kas', 'Record Billing / Cash')}
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total Pemasukan / Tagihan</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatCurrencyIdr(totals.income)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Tagihan Belum Lunas</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {formatCurrencyIdr(totals.unpaidIncome)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total Pengeluaran &amp; BOP</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(totals.expense)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Selisih Arus Kas</div>
            <div
              className={`mt-1.5 text-xl font-semibold tabular-nums ${
                totals.net >= 0
                  ? 'text-brand-700 dark:text-brand-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {formatCurrencyIdr(totals.net)}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor invoice/kas, keterangan transaksi, klien, atau PIC..."
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>

            <InlineClientFilter
              companies={companies}
              value={activeCompanyId}
              onChange={onChangeActiveCompany}
            />

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as FinanceTransactionType | 'all')}
              aria-label="Filter jenis transaksi"
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">Semua Jenis Transaksi</option>
              {FINANCE_TRANSACTION_TYPES.map((tp) => (
                <option key={tp} value={tp}>
                  {tp}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as FinancePaymentStatus | 'all')}
              aria-label="Filter status transaksi"
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">Semua Status Pembayaran</option>
              {FINANCE_PAYMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Ledger Table */}
        <section className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {filtered.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <ReceiptText className="mx-auto h-7 w-7 text-slate-500" />
              <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Belum ada transaksi kas yang cocok
              </p>
              <button
                type="button"
                onClick={() => onAddNewFinance('Pemasukan / Tagihan Klien')}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                <Plus className="h-4 w-4" />
                Catat Transaksi Baru
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 pl-5 pr-4">Tanggal &amp; Nomor</th>
                    <th className="py-3 pr-4">Keterangan &amp; Klien</th>
                    <th className="py-3 pr-4">Jenis / Kategori</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4 text-right">Nominal</th>
                    <th className="py-3 pr-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {filtered.map((tx) => {
                    const isIncome = tx.type === 'Pemasukan / Tagihan Klien';
                    const compName = tx.companyId
                      ? companyMap.get(tx.companyId) ?? 'Umum'
                      : 'Internal / Umum';
                    return (
                      <tr key={tx.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                        <td className="py-3 pl-5 pr-4 text-xs">
                          <div className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {tx.recordNumber}
                          </div>
                          <div className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {tx.transactionDate}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            {tx.title}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">
                            {compName} · {tx.picOrTechnician || '—'} · {tx.paymentMethod}
                            {tx.bankAccountId && accountMap.get(tx.bankAccountId)
                              ? ` · ${accountMap.get(tx.bankAccountId)}`
                              : ''}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div
                            className={`font-medium ${
                              isIncome
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-zinc-800 dark:text-zinc-200'
                            }`}
                          >
                            {tx.type}
                          </div>
                          <div className="text-slate-600 dark:text-slate-400">{tx.category}</div>
                        </td>
                        <td className="py-3 pr-4">
                          <select
                            value={tx.paymentStatus}
                            onChange={(e) =>
                              onChangeStatus(tx.id, e.target.value as FinancePaymentStatus)
                            }
                            aria-label={`Ubah status ${tx.recordNumber}`}
                            className={`h-8 rounded-lg border border-zinc-200 bg-white px-2 text-xs font-medium dark:border-zinc-700 dark:bg-zinc-950 ${STATUS_COLOR[tx.paymentStatus]}`}
                          >
                            {FINANCE_PAYMENT_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td
                          className={`py-3 pr-4 text-right text-xs font-semibold tabular-nums ${
                            isIncome
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-zinc-900 dark:text-zinc-100'
                          }`}
                        >
                          {isIncome ? '+' : '-'} {formatCurrencyIdr(tx.totalAmount)}
                        </td>
                        <td className="py-3 pr-5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEdit(tx)}
                              title="Edit transaksi"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            {confirmDeleteId === tx.id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  onDelete(tx.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white"
                              >
                                Hapus
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(tx.id)}
                                title="Hapus transaksi"
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
