import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  CreditCard,
  Download,
  FileDown,
  FileSpreadsheet,
  Landmark,
  Pencil,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  ClientBranch,
  ClientInvoice,
  CompanyEntity,
  FINANCE_ACCOUNT_TYPES,
  FINANCE_PAYMENT_METHODS,
  FinanceAccount,
  FinanceAccountType,
  FinancePaymentMethod,
  FinanceTransaction,
  FinanceTransfer,
  PartInboundLog,
  PartReplacementLog,
  PayrollSlip,
  PurchaseRequest,
  SUPPLIER_PAYABLE_STATUSES,
  SupplierEntity,
  SupplierPayable,
  SupplierPayableStatus,
  SupplierPaymentRecord,
  ThirdPartyWorkOrder,
} from '../types/vault';
import {
  AgingBucketKey,
  computeAccountLedgers,
  computeArAging,
  computeProfitLossAndVat,
} from '../utils/financeHelpers';
import { exportClientInvoicePdf, exportFinanceReportPdf } from '../utils/commercialPdf';
import { useI18n } from '../utils/i18n';
import { formatCurrencyIdr, generateNextSequenceNumber } from '../utils/storage';
import { InlineClientFilter } from './InlineClientFilter';

const AP_STATUS_STYLES: Record<SupplierPayableStatus, string> = {
  'Belum Lunas':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300',
  'Dibayar Sebagian':
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-300',
  Lunas:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  'Jatuh Tempo':
    'border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300',
};

const AGING_BUCKET_LABELS: Record<AgingBucketKey, string> = {
  current: 'Belum Jatuh Tempo',
  days1_30: '1 – 30 Hari',
  days31_60: '31 – 60 Hari',
  over60: '> 60 Hari',
};

const inputCls =
  'h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100';
const labelCls = 'mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400';

/* ============================================================================
 * 1. MANAJEMEN REKENING KAS, ARUS KAS & TRANSFER SALDO (fin_accounts)
 * ========================================================================== */
export function FinanceAccountsView({
  accounts,
  transactions,
  transfers,
  supplierPayables,
  companies,
  canManage,
  onSaveAccount,
  onCreateTransfer,
}: {
  accounts: FinanceAccount[];
  transactions: FinanceTransaction[];
  transfers: FinanceTransfer[];
  supplierPayables: SupplierPayable[];
  companies: CompanyEntity[];
  canManage: boolean;
  onSaveAccount: (
    data: Omit<FinanceAccount, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onCreateTransfer: (data: Omit<FinanceTransfer, 'id' | 'createdAt' | 'createdBy'>) => void;
}) {
  const { t } = useI18n();
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'in' | 'out'>('all');
  const [search, setSearch] = useState('');

  // Add/Edit Account Modal
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<FinanceAccount | null>(null);
  const [accCode, setAccCode] = useState('');
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<FinanceAccountType>('Bank Perusahaan');
  const [accBankName, setAccBankName] = useState('');
  const [accNumber, setAccNumber] = useState('');
  const [accHolder, setAccHolder] = useState('PT. SKT Global Indonesia');
  const [accOpeningBalance, setAccOpeningBalance] = useState(0);
  const [accIsDefault, setAccIsDefault] = useState(false);
  const [accIsActive, setAccIsActive] = useState(true);
  const [accNotes, setAccNotes] = useState('');

  // Transfer Modal
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [trfFromId, setTrfFromId] = useState('');
  const [trfToId, setTrfToId] = useState('');
  const [trfDate, setTrfDate] = useState(new Date().toISOString().slice(0, 10));
  const [trfAmount, setTrfAmount] = useState(0);
  const [trfAdminFee, setTrfAdminFee] = useState(0);
  const [trfRef, setTrfRef] = useState('');
  const [trfNotes, setTrfNotes] = useState('');
  const [trfError, setTrfError] = useState<string | null>(null);

  const ledgers = useMemo(
    () =>
      computeAccountLedgers(accounts, transactions, transfers, supplierPayables, companies),
    [accounts, transactions, transfers, supplierPayables, companies]
  );

  const accountNameMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );

  const summary = useMemo(() => {
    const activeLedgers = ledgers.filter((l) => l.account.isActive);
    const totalLiquidity = activeLedgers.reduce((s, l) => s + l.currentBalance, 0);
    const bankBalance = activeLedgers
      .filter((l) => l.account.accountType !== 'Kas Tunai / Petty Cash')
      .reduce((s, l) => s + l.currentBalance, 0);
    const pettyCashBalance = activeLedgers
      .filter((l) => l.account.accountType === 'Kas Tunai / Petty Cash')
      .reduce((s, l) => s + l.currentBalance, 0);
    const totalTransferVol = transfers.reduce((s, t) => s + t.amount, 0);
    return { totalLiquidity, bankBalance, pettyCashBalance, totalTransferVol };
  }, [ledgers, transfers]);

  const filteredMovements = useMemo(() => {
    const base =
      selectedAccountId === 'all'
        ? ledgers.flatMap((l) => l.movements)
        : ledgers.find((l) => l.account.id === selectedAccountId)?.movements ?? [];
    const q = search.trim().toLowerCase();
    return base
      .filter((m) => {
        if (directionFilter !== 'all' && m.direction !== directionFilter) return false;
        if (q) {
          const accNameStr = accountNameMap.get(m.accountId) ?? '';
          const hay = [m.referenceNumber, m.title, m.counterparty, m.sourceType, accNameStr]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [ledgers, selectedAccountId, directionFilter, search, accountNameMap]);

  const openAddAccountModal = () => {
    setEditingAccount(null);
    setAccCode(
      generateNextSequenceNumber('KAS-', accounts.map((a) => a.code), 2)
    );
    setAccName('');
    setAccType('Bank Perusahaan');
    setAccBankName('');
    setAccNumber('');
    setAccHolder('PT. SKT Global Indonesia');
    setAccOpeningBalance(0);
    setAccIsDefault(accounts.length === 0);
    setAccIsActive(true);
    setAccNotes('');
    setAccountModalOpen(true);
  };

  const openEditAccountModal = (acc: FinanceAccount) => {
    setEditingAccount(acc);
    setAccCode(acc.code);
    setAccName(acc.name);
    setAccType(acc.accountType);
    setAccBankName(acc.bankName);
    setAccNumber(acc.accountNumber);
    setAccHolder(acc.holderName);
    setAccOpeningBalance(acc.openingBalance);
    setAccIsDefault(acc.isDefault);
    setAccIsActive(acc.isActive);
    setAccNotes(acc.notes);
    setAccountModalOpen(true);
  };

  const openTransferModal = () => {
    const active = accounts.filter((a) => a.isActive);
    setTrfFromId(active[0]?.id ?? '');
    setTrfToId(active[1]?.id ?? active[0]?.id ?? '');
    setTrfDate(new Date().toISOString().slice(0, 10));
    setTrfAmount(0);
    setTrfAdminFee(0);
    setTrfRef('');
    setTrfNotes('');
    setTrfError(null);
    setTransferModalOpen(true);
  };

  const exportMovementsCsv = () => {
    const esc = (v: string) => {
      const s = v ?? '';
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };
    const headers = [
      'Tanggal',
      'Rekening',
      'Jenis Mutasi',
      'No. Referensi',
      'Uraian',
      'Pihak Terkait',
      'Arus',
      'Nominal (IDR)',
    ];
    const rows = filteredMovements.map((m) => [
      m.date,
      accountNameMap.get(m.accountId) ?? '-',
      m.sourceType,
      m.referenceNumber,
      m.title,
      m.counterparty,
      m.direction === 'in' ? 'Masuk (+)' : 'Keluar (-)',
      String(m.direction === 'in' ? m.amount : -m.amount),
    ]);
    const csv =
      '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mutasi-rekening-kas-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Divisi Finance · Treasury & Cash Management', 'Finance Division · Treasury & Cash Management')}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Rekening Kas, Arus Kas & Transfer Saldo', 'Cash Accounts, Cash Flow & Transfers')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Pantau saldo real-time seluruh rekening bank perusahaan & kas tunai, catat transfer saldo antar kas, dan audit mutasi masuk-keluar.',
                'Monitor real-time balances across company bank and cash accounts, log internal transfers, and audit cash inflows/outflows.'
              )}
            </p>
          </div>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openTransferModal}
                disabled={accounts.filter((a) => a.isActive).length < 2}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 whitespace-nowrap"
              >
                <ArrowLeftRight className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                Transfer Antar Rekening
              </button>
              <button
                type="button"
                onClick={openAddAccountModal}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Tambah Rekening
              </button>
            </div>
          )}
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Total Likuiditas Aktif
            </div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatCurrencyIdr(summary.totalLiquidity)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {accounts.filter((a) => a.isActive).length} rekening aktif
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Saldo Rekening Bank &amp; VA
            </div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(summary.bankBalance)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">Giro operasional &amp; payroll</div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Saldo Kas Kecil / Petty Cash
            </div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {formatCurrencyIdr(summary.pettyCashBalance)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">Tunai kantor &amp; BOP lapangan</div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Volume Transfer Internal
            </div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(summary.totalTransferVol)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {transfers.length} kali pemindahan saldo
            </div>
          </div>
        </div>

        {/* Account Cards Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {ledgers.map((led) => {
            const { account, currentBalance, totalIn, totalOut } = led;
            const isSelected = selectedAccountId === account.id;
            return (
              <div
                key={account.id}
                onClick={() =>
                  setSelectedAccountId((prev) => (prev === account.id ? 'all' : account.id))
                }
                className={`cursor-pointer rounded-2xl border p-5 transition-colors ${
                  isSelected
                    ? 'border-brand-500 bg-brand-50/40 dark:border-brand-500/70 dark:bg-brand-950/20'
                    : 'border-zinc-200/90 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-950 text-brand-400 dark:bg-zinc-800">
                      {account.accountType === 'Kas Tunai / Petty Cash' ? (
                        <Wallet className="h-4 w-4" />
                      ) : (
                        <Landmark className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {account.name}
                      </div>
                      <div className="truncate text-[11px] text-slate-500">
                        {account.bankName} {account.accountNumber ? `· ${account.accountNumber}` : ''}
                      </div>
                    </div>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditAccountModal(account);
                      }}
                      title="Edit rekening"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-4">
                  <div className="text-[11px] text-slate-500">Saldo Saat Ini</div>
                  <div
                    className={`mt-0.5 text-xl font-semibold tabular-nums ${
                      currentBalance >= 0
                        ? 'text-zinc-900 dark:text-zinc-50'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {formatCurrencyIdr(currentBalance)}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-zinc-100 pt-3 text-[11px] dark:border-zinc-800">
                  <div>
                    <span className="text-slate-500">Masuk: </span>
                    <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      +{formatCurrencyIdr(totalIn)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500">Keluar: </span>
                    <span className="font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                      -{formatCurrencyIdr(totalOut)}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-mono">
                    {account.code} · {account.isDefault ? 'Rekening Utama' : account.accountType}
                  </span>
                  {!account.isActive && (
                    <span className="font-semibold text-red-600">Nonaktif</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Recent Inter-account Transfers */}
        {transfers.length > 0 && (
          <section className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Riwayat Transfer Antar Rekening ({transfers.length})
            </h2>
            <div className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800">
              {transfers.slice(0, 6).map((trf) => (
                <div
                  key={trf.id}
                  className="flex flex-col gap-1 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                      {trf.transferNumber}
                    </span>{' '}
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {accountNameMap.get(trf.fromAccountId) ?? 'Asal'} →{' '}
                      {accountNameMap.get(trf.toAccountId) ?? 'Tujuan'}
                    </span>
                    {trf.notes && <span className="text-slate-500"> · {trf.notes}</span>}
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="font-mono text-slate-500">{trf.transferDate}</span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {formatCurrencyIdr(trf.amount)}
                    </span>
                    {trf.adminFee > 0 && (
                      <span className="text-[11px] text-slate-500">
                        (adm {formatCurrencyIdr(trf.adminFee)})
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Cashflow Movement Ledger */}
        <section className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 border-b border-zinc-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Buku Mutasi Arus Kas per Rekening ({filteredMovements.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                Mencakup transaksi kas lunas, pelunasan invoice, pembayaran hutang supplier, dan transfer internal.
              </p>
            </div>
            <button
              type="button"
              onClick={exportMovementsCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Ekspor Mutasi CSV
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 border-b border-zinc-100 p-4 md:grid-cols-12 dark:border-zinc-800">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor referensi, uraian mutasi, atau pihak terkait..."
                className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div className="md:col-span-4">
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className={inputCls}
              >
                <option value="all">Semua Rekening Kas ({accounts.length})</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.bankName})
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                value={directionFilter}
                onChange={(e) => setDirectionFilter(e.target.value as 'all' | 'in' | 'out')}
                className={inputCls}
              >
                <option value="all">Semua Arus (Masuk &amp; Keluar)</option>
                <option value="in">Dana Masuk (+)</option>
                <option value="out">Dana Keluar (-)</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Tanggal &amp; Ref</th>
                  <th className="px-4 py-3 font-medium">Rekening</th>
                  <th className="px-4 py-3 font-medium">Uraian &amp; Pihak Terkait</th>
                  <th className="px-4 py-3 font-medium">Sumber</th>
                  <th className="px-4 py-3 text-right font-medium">Mutasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {filteredMovements.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                      Belum ada mutasi arus kas pada filter yang dipilih.
                    </td>
                  </tr>
                ) : (
                  filteredMovements.map((m) => (
                    <tr key={m.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                      <td className="px-4 py-3 font-mono">
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {m.referenceNumber}
                        </div>
                        <div className="text-[11px] text-slate-500">{m.date}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-zinc-700 dark:text-zinc-300">
                        {accountNameMap.get(m.accountId) ?? '-'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100">{m.title}</div>
                        <div className="text-[11px] text-slate-500">{m.counterparty}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                        {m.sourceType}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold tabular-nums ${
                          m.direction === 'in'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {m.direction === 'in' ? '+' : '-'} {formatCurrencyIdr(m.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Add / Edit Account Modal */}
      {accountModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!accName.trim()) return;
              onSaveAccount(
                {
                  code:
                    accCode.trim() ||
                    generateNextSequenceNumber('KAS-', accounts.map((a) => a.code), 2),
                  name: accName.trim(),
                  accountType: accType,
                  bankName: accBankName.trim() || 'Tunai',
                  accountNumber: accNumber.trim(),
                  holderName: accHolder.trim(),
                  openingBalance: Math.max(0, Number(accOpeningBalance) || 0),
                  isDefault: accIsDefault,
                  isActive: accIsActive,
                  notes: accNotes.trim(),
                },
                editingAccount?.id
              );
              setAccountModalOpen(false);
            }}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {editingAccount ? `Edit Rekening: ${editingAccount.name}` : 'Tambah Rekening Kas / Bank'}
              </h3>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Kode Akun</label>
                <input
                  type="text"
                  required
                  value={accCode}
                  onChange={(e) => setAccCode(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Jenis Rekening</label>
                <select
                  value={accType}
                  onChange={(e) => setAccType(e.target.value as FinanceAccountType)}
                  className={inputCls}
                >
                  {FINANCE_ACCOUNT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className={labelCls}>Nama Rekening / Label Kas *</label>
              <input
                type="text"
                required
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="Misal: BCA Giro Operasional SKT"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Nama Bank / Institusi</label>
                <input
                  type="text"
                  value={accBankName}
                  onChange={(e) => setAccBankName(e.target.value)}
                  placeholder="BCA / Bank Mandiri / Tunai"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Nomor Rekening</label>
                <input
                  type="text"
                  value={accNumber}
                  onChange={(e) => setAccNumber(e.target.value)}
                  placeholder="Opsional untuk petty cash"
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Atas Nama</label>
                <input
                  type="text"
                  value={accHolder}
                  onChange={(e) => setAccHolder(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Saldo Awal (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={accOpeningBalance}
                  onChange={(e) => setAccOpeningBalance(Math.max(0, Number(e.target.value) || 0))}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-zinc-700 dark:text-zinc-300">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={accIsDefault}
                  onChange={(e) => setAccIsDefault(e.target.checked)}
                  className="accent-brand-500"
                />
                Jadikan Rekening Utama Default
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={accIsActive}
                  onChange={(e) => setAccIsActive(e.target.checked)}
                  className="accent-brand-500"
                />
                Rekening Aktif
              </label>
            </div>

            <div>
              <label className={labelCls}>Catatan</label>
              <input
                type="text"
                value={accNotes}
                onChange={(e) => setAccNotes(e.target.value)}
                className={inputCls}
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                Simpan Rekening
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Transfer Antar Rekening Modal */}
      {transferModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!trfFromId || !trfToId || trfFromId === trfToId) {
                setTrfError('Rekening asal dan rekening tujuan harus berbeda.');
                return;
              }
              if (trfAmount <= 0) {
                setTrfError('Nominal transfer harus lebih dari Rp 0.');
                return;
              }
              onCreateTransfer({
                transferNumber: generateNextSequenceNumber(
                  `TRF-${new Date().getFullYear()}-`,
                  transfers.map((t) => t.transferNumber),
                  3
                ),
                transferDate: trfDate,
                fromAccountId: trfFromId,
                toAccountId: trfToId,
                amount: trfAmount,
                adminFee: Math.max(0, trfAdminFee),
                referenceNo: trfRef.trim(),
                notes: trfNotes.trim(),
              });
              setTransferModalOpen(false);
            }}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Transfer Saldo Antar Rekening
              </h3>
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {trfError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                {trfError}
              </div>
            )}

            <div>
              <label className={labelCls}>Rekening Sumber (Keluar)</label>
              <select
                value={trfFromId}
                onChange={(e) => setTrfFromId(e.target.value)}
                className={inputCls}
              >
                {accounts
                  .filter((a) => a.isActive)
                  .map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.bankName})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Rekening Tujuan (Masuk)</label>
              <select
                value={trfToId}
                onChange={(e) => setTrfToId(e.target.value)}
                className={inputCls}
              >
                {accounts
                  .filter((a) => a.isActive)
                  .map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.bankName})
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Tanggal Transfer</label>
                <input
                  type="date"
                  required
                  value={trfDate}
                  onChange={(e) => setTrfDate(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Biaya Admin Bank (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={trfAdminFee}
                  onChange={(e) => setTrfAdminFee(Math.max(0, Number(e.target.value) || 0))}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Nominal Transfer (Rp) *</label>
              <input
                type="number"
                required
                min={1}
                value={trfAmount}
                onChange={(e) => setTrfAmount(Math.max(0, Number(e.target.value) || 0))}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm font-semibold tabular-nums dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>

            <div>
              <label className={labelCls}>Nomor Referensi Transfer</label>
              <input
                type="text"
                value={trfRef}
                onChange={(e) => setTrfRef(e.target.value)}
                placeholder="Misal: BI-FAST-202604"
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Keterangan</label>
              <input
                type="text"
                value={trfNotes}
                onChange={(e) => setTrfNotes(e.target.value)}
                placeholder="Misal: Pengisian saldo Petty Cash BOP"
                className={inputCls}
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
                className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                Eksekusi Transfer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. HUTANG SUPPLIER (AP) & AGING PIUTANG (AR) (fin_payables)
 * ========================================================================== */
export function FinancePayablesAgingView({
  mode = 'ap',
  payables,
  suppliers,
  inboundLogs,
  purchaseRequests,
  invoices,
  companies,
  branches,
  accounts,
  activeCompanyId,
  onChangeActiveCompany,
  canManage,
  onSavePayable,
  onPayPayable,
  onDeletePayable,
  onOpenInvoicePage,
}: {
  mode?: 'ap' | 'ar';
  payables: SupplierPayable[];
  suppliers: SupplierEntity[];
  inboundLogs: PartInboundLog[];
  purchaseRequests: PurchaseRequest[];
  invoices: ClientInvoice[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  accounts: FinanceAccount[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  canManage: boolean;
  onSavePayable: (
    data: Omit<SupplierPayable, 'id' | 'createdAt' | 'updatedAt' | 'paidAmount' | 'payments' | 'status'>,
    existingId?: string
  ) => void;
  onPayPayable: (
    payableId: string,
    payment: Omit<SupplierPaymentRecord, 'id' | 'recordedBy'>
  ) => void;
  onDeletePayable: (payableId: string) => void;
  onOpenInvoicePage: () => void;
}) {
  const { t } = useI18n();
  const activeTab = mode;
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SupplierPayableStatus>('all');
  const [selectedApId, setSelectedApId] = useState<string | null>(null);
  const [bucketFilter, setBucketFilter] = useState<'all' | AgingBucketKey>('all');

  // Create/Edit AP Modal
  const [apModalOpen, setApModalOpen] = useState(false);
  const [editingAp, setEditingAp] = useState<SupplierPayable | null>(null);
  const [apNumber, setApNumber] = useState('');
  const [apSupplierId, setApSupplierId] = useState('');
  const [apSupplierName, setApSupplierName] = useState('');
  const [apSupInvoice, setApSupInvoice] = useState('');
  const [apBillDate, setApBillDate] = useState(new Date().toISOString().slice(0, 10));
  const [apDueDate, setApDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [apCategory, setApCategory] = useState('Pembelian Spare Part & Stok');
  const [apDesc, setApDesc] = useState('');
  const [apLinkedPrId, setApLinkedPrId] = useState<string | null>(null);
  const [apLinkedInboundId, setApLinkedInboundId] = useState<string | null>(null);
  const [apSubtotal, setApSubtotal] = useState(0);
  const [apTaxPercent, setApTaxPercent] = useState(11);
  const [apNotes, setApNotes] = useState('');

  // Pay AP Modal
  const [payModalAp, setPayModalAp] = useState<SupplierPayable | null>(null);
  const [payAt, setPayAt] = useState(new Date().toISOString().slice(0, 10));
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<FinancePaymentMethod>('Transfer Bank');
  const [payAccountId, setPayAccountId] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  const scopedInvoices = useMemo(
    () =>
      activeCompanyId === 'all'
        ? invoices
        : invoices.filter((inv) => inv.companyId === activeCompanyId),
    [invoices, activeCompanyId]
  );

  const aging = useMemo(
    () => computeArAging(scopedInvoices, companies),
    [scopedInvoices, companies]
  );

  const filteredAgingItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return aging.items.filter((item) => {
      if (bucketFilter !== 'all' && item.bucket !== bucketFilter) return false;
      if (q) {
        const hay = [item.invoice.invoiceNumber, item.invoice.title, item.companyName]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [aging.items, bucketFilter, search]);

  const filteredPayables = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payables.filter((ap) => {
      if (statusFilter !== 'all' && ap.status !== statusFilter) return false;
      if (q) {
        const hay = [ap.payableNumber, ap.supplierName, ap.supplierInvoiceNo, ap.description]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payables, statusFilter, search]);

  const selectedAp =
    filteredPayables.find((ap) => ap.id === selectedApId) ?? filteredPayables[0] ?? null;

  const apKpi = useMemo(() => {
    const totalRemaining = payables.reduce(
      (s, ap) => s + Math.max(0, ap.totalAmount - ap.paidAmount),
      0
    );
    const overdue = payables
      .filter((ap) => ap.status === 'Jatuh Tempo')
      .reduce((s, ap) => s + Math.max(0, ap.totalAmount - ap.paidAmount), 0);
    const totalPaid = payables.reduce((s, ap) => s + ap.paidAmount, 0);
    const activeCount = payables.filter((ap) => ap.status !== 'Lunas').length;
    return { totalRemaining, overdue, totalPaid, activeCount };
  }, [payables]);

  const openCreateApModal = () => {
    const today = new Date().toISOString().slice(0, 10);
    setEditingAp(null);
    setApNumber(
      generateNextSequenceNumber(
        `AP-${new Date().getFullYear()}-`,
        payables.map((p) => p.payableNumber),
        3
      )
    );
    setApSupplierId(suppliers[0]?.id ?? '');
    setApSupplierName(suppliers[0]?.name ?? '');
    setApSupInvoice('');
    setApBillDate(today);
    setApDueDate(today);
    setApCategory('Pembelian Spare Part & Stok');
    setApDesc('');
    setApLinkedPrId(null);
    setApLinkedInboundId(null);
    setApSubtotal(0);
    setApTaxPercent(11);
    setApNotes('');
    setApModalOpen(true);
  };

  const openEditApModal = (ap: SupplierPayable) => {
    setEditingAp(ap);
    setApNumber(ap.payableNumber);
    setApSupplierId(ap.supplierId ?? '');
    setApSupplierName(ap.supplierName);
    setApSupInvoice(ap.supplierInvoiceNo);
    setApBillDate(ap.billDate);
    setApDueDate(ap.dueDate);
    setApCategory(ap.category || 'Pembelian Spare Part & Stok');
    setApDesc(ap.description);
    setApLinkedPrId(ap.linkedPrId ?? null);
    setApLinkedInboundId(ap.linkedInboundId ?? null);
    setApSubtotal(ap.subtotal);
    setApTaxPercent(ap.taxPercent);
    setApNotes(ap.notes);
    setApModalOpen(true);
  };

  const openPayApModal = (ap: SupplierPayable) => {
    const defaultAcc =
      accounts.find((a) => a.isDefault && a.isActive)?.id ??
      accounts.find((a) => a.isActive)?.id ??
      '';
    setPayModalAp(ap);
    setPayAt(new Date().toISOString().slice(0, 10));
    setPayAmount(Math.max(0, ap.totalAmount - ap.paidAmount));
    setPayMethod('Transfer Bank');
    setPayAccountId(defaultAcc);
    setPayRef('');
    setPayNotes(`Pelunasan ${ap.supplierInvoiceNo || ap.payableNumber}`);
  };

  const handleImportFromInbound = (inboundId: string) => {
    setApLinkedInboundId(inboundId || null);
    const log = inboundLogs.find((l) => l.id === inboundId);
    if (!log) return;
    setApSupplierName(log.supplierName);
    const matchSup = suppliers.find(
      (s) => s.name.toLowerCase() === log.supplierName.toLowerCase()
    );
    setApSupplierId(matchSup?.id ?? '');
    setApSupInvoice(log.invoiceNo);
    setApBillDate(log.purchaseDate);
    setApDesc(`Pembelian ${log.qty}x ${log.partName} (${log.partCode})`);
    setApSubtotal(log.qty * log.unitPrice);
  };

  const handleImportFromPr = (prId: string) => {
    setApLinkedPrId(prId || null);
    const pr = purchaseRequests.find((p) => p.id === prId);
    if (!pr) return;
    setApSupplierId(pr.supplierId ?? '');
    setApSupplierName(pr.preferredSupplierName || '');
    setApSupInvoice(pr.prNumber);
    setApBillDate(pr.requestDate);
    setApDueDate(pr.neededByDate || pr.requestDate);
    setApDesc(`Tagihan Pengadaan ${pr.prNumber}: ${pr.purpose}`);
    setApSubtotal(pr.totalEstimate);
  };

  const computedApTax = Math.round((Math.max(0, apSubtotal) * Math.max(0, apTaxPercent)) / 100);
  const computedApTotal = Math.max(0, apSubtotal) + computedApTax;

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {activeTab === 'ap'
                ? t('Divisi Finance · Hutang Usaha (AP)', 'Finance Division · Accounts Payable (AP)')
                : t('Divisi Finance · Umur Piutang (AR)', 'Finance Division · Accounts Receivable Aging (AR)')}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {activeTab === 'ap'
                ? t('Hutang Supplier (AP)', 'Supplier Payables (AP)')
                : t('Aging Piutang (AR)', 'AR Aging')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {activeTab === 'ap'
                ? t(
                    'Kelola kewajiban pembayaran tagihan vendor/supplier beserta PPN Masukan dan jatuh tempo.',
                    'Manage vendor/supplier payables with Input VAT and due dates.'
                  )
                : t(
                    'Pantau umur piutang invoice klien berdasarkan kelompok hari keterlambatan.',
                    'Monitor client invoice receivables aging by overdue day buckets.'
                  )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'ap' && canManage && (
              <button
                type="button"
                onClick={openCreateApModal}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                {t('Catat Hutang Supplier', 'Record Supplier Payable')}
              </button>
            )}
          </div>
        </div>

        {activeTab === 'ap' ? (
          <>
            {/* AP KPIs */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  Sisa Hutang Supplier (AP)
                </div>
                <div className="mt-1.5 text-xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                  {formatCurrencyIdr(apKpi.totalRemaining)}
                </div>
              </div>
              <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  Hutang Jatuh Tempo
                </div>
                <div className="mt-1.5 text-xl font-semibold tabular-nums text-red-600 dark:text-red-400">
                  {formatCurrencyIdr(apKpi.overdue)}
                </div>
              </div>
              <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  Total Terbayar ke Supplier
                </div>
                <div className="mt-1.5 text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatCurrencyIdr(apKpi.totalPaid)}
                </div>
              </div>
              <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  Tagihan Supplier Aktif
                </div>
                <div className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
                  {apKpi.activeCount} Tagihan
                </div>
              </div>
            </div>

            {/* AP Filter */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nomor AP, nama supplier, nomor faktur supplier, atau deskripsi..."
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white pr-3 pl-9 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | SupplierPayableStatus)}
                className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
              >
                <option value="all">Semua Status AP</option>
                {SUPPLIER_PAYABLE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            {/* Master-Detail AP */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3 font-medium">No. AP &amp; Supplier</th>
                        <th className="px-4 py-3 font-medium">Jatuh Tempo</th>
                        <th className="px-4 py-3 text-right font-medium">Total / Sisa</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {filteredPayables.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                            Tidak ada tagihan hutang supplier yang sesuai filter.
                          </td>
                        </tr>
                      ) : (
                        filteredPayables.map((ap) => {
                          const rem = Math.max(0, ap.totalAmount - ap.paidAmount);
                          const isSelected = selectedAp?.id === ap.id;
                          return (
                            <tr
                              key={ap.id}
                              onClick={() => setSelectedApId(ap.id)}
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-brand-50/70 dark:bg-brand-500/10'
                                  : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                              }`}
                            >
                              <td className="px-4 py-3">
                                <div className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                                  {ap.payableNumber}
                                </div>
                                <div className="font-medium text-zinc-800 dark:text-zinc-200">
                                  {ap.supplierName}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Faktur: {ap.supplierInvoiceNo || '-'}
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                                <div>Tagih: {ap.billDate}</div>
                                <div>Tempo: {ap.dueDate}</div>
                              </td>
                              <td className="px-4 py-3 text-right tabular-nums">
                                <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                  {formatCurrencyIdr(ap.totalAmount)}
                                </div>
                                <div
                                  className={`text-[11px] ${
                                    rem > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-600'
                                  }`}
                                >
                                  {rem > 0 ? `Sisa ${formatCurrencyIdr(rem)}` : 'Lunas'}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${AP_STATUS_STYLES[ap.status]}`}
                                >
                                  {ap.status}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
                {!selectedAp ? (
                  <div className="flex h-64 flex-col items-center justify-center text-center text-xs text-slate-500">
                    <Building2 className="mb-2 h-8 w-8 text-zinc-300 dark:text-zinc-700" />
                    Pilih salah satu tagihan supplier untuk melihat rincian &amp; mencatat pembayaran.
                  </div>
                ) : (
                  (() => {
                    const rem = Math.max(0, selectedAp.totalAmount - selectedAp.paidAmount);
                    return (
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
                          <div>
                            <div className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400">
                              {selectedAp.payableNumber} · {selectedAp.category || 'Pembelian & Operasional'}
                            </div>
                            <h3 className="mt-0.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                              {selectedAp.supplierName}
                            </h3>
                            <p className="mt-0.5 text-xs text-slate-500">
                              Faktur Supplier: {selectedAp.supplierInvoiceNo || '-'}
                            </p>
                            {selectedAp.linkedSpkNumber && (
                              <p className="mt-0.5 font-mono text-[11px] text-brand-700 dark:text-brand-400">
                                Sumber SPK Pihak Ketiga: {selectedAp.linkedSpkNumber}
                              </p>
                            )}
                          </div>
                          <span
                            className={`inline-flex shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${AP_STATUS_STYLES[selectedAp.status]}`}
                          >
                            {selectedAp.status}
                          </span>
                        </div>

                        {canManage && (
                          <div className="flex flex-wrap items-center gap-2">
                            {rem > 0 && (
                              <button
                                type="button"
                                onClick={() => openPayApModal(selectedAp)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                              >
                                <CreditCard className="h-3.5 w-3.5" />
                                Bayar Hutang
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditApModal(selectedAp)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePayable(selectedAp.id)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}

                        <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                          {selectedAp.description}
                        </p>

                        <div className="space-y-1 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                          <div className="flex justify-between text-slate-600 dark:text-slate-400">
                            <span>DPP / Subtotal</span>
                            <span className="tabular-nums">{formatCurrencyIdr(selectedAp.subtotal)}</span>
                          </div>
                          <div className="flex justify-between text-slate-600 dark:text-slate-400">
                            <span>PPN Masukan ({selectedAp.taxPercent}%)</span>
                            <span className="tabular-nums">{formatCurrencyIdr(selectedAp.taxAmount)}</span>
                          </div>
                          <div className="flex justify-between border-t border-zinc-200 pt-1.5 font-semibold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
                            <span>Total Tagihan</span>
                            <span className="tabular-nums">{formatCurrencyIdr(selectedAp.totalAmount)}</span>
                          </div>
                          <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                            <span>Sudah Dibayar</span>
                            <span className="tabular-nums">{formatCurrencyIdr(selectedAp.paidAmount)}</span>
                          </div>
                          <div className="flex justify-between font-semibold text-amber-700 dark:text-amber-400">
                            <span>Sisa Hutang</span>
                            <span className="tabular-nums">{formatCurrencyIdr(rem)}</span>
                          </div>
                        </div>

                        <div className="space-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                          <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                            Riwayat Pembayaran ({selectedAp.payments.length})
                          </div>
                          {selectedAp.payments.length === 0 ? (
                            <div className="text-xs text-slate-500">
                              Belum ada pembayaran tercatat untuk tagihan supplier ini.
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {selectedAp.payments.map((pm) => {
                                const accNameStr = pm.bankAccountId
                                  ? accounts.find((a) => a.id === pm.bankAccountId)?.name ?? ''
                                  : '';
                                return (
                                  <div
                                    key={pm.id}
                                    className="rounded-xl border border-zinc-200/80 px-3 py-2 text-xs dark:border-zinc-800"
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                                        {formatCurrencyIdr(pm.amount)}
                                      </span>
                                      <span className="font-mono text-[11px] text-slate-500">
                                        {pm.paidAt}
                                      </span>
                                    </div>
                                    <div className="mt-0.5 text-[11px] text-slate-500">
                                      {pm.method}
                                      {accNameStr ? ` · ${accNameStr}` : ''}
                                      {pm.referenceNo ? ` · Ref ${pm.referenceNo}` : ''}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>
            </div>
          </>
        ) : (
          /* TAB AR AGING */
          <>
            {/* 4 Aging Bucket Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(['current', 'days1_30', 'days31_60', 'over60'] as AgingBucketKey[]).map((key) => {
                const isActive = bucketFilter === key;
                const amount = aging.totals[key];
                const count = aging.counts[key];
                const colorCls =
                  key === 'over60'
                    ? 'text-red-600 dark:text-red-400'
                    : key === 'days31_60'
                      ? 'text-amber-700 dark:text-amber-400'
                      : key === 'days1_30'
                        ? 'text-sky-700 dark:text-sky-400'
                        : 'text-emerald-700 dark:text-emerald-400';
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setBucketFilter((prev) => (prev === key ? 'all' : key))}
                    className={`rounded-2xl border p-4 text-left transition-colors ${
                      isActive
                        ? 'border-brand-500 bg-brand-50/40 dark:border-brand-500/70 dark:bg-brand-950/20'
                        : 'border-zinc-200/90 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900'
                    }`}
                  >
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      {AGING_BUCKET_LABELS[key]}
                    </div>
                    <div className={`mt-1.5 text-xl font-semibold tabular-nums ${colorCls}`}>
                      {formatCurrencyIdr(amount)}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">{count} invoice terbuka</div>
                  </button>
                );
              })}
            </div>

            {/* Client Exposure Breakdown */}
            {aging.byCompany.length > 0 && (
              <section className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Rekap Aging Piutang per Perusahaan Klien
                  </h2>
                  <div className="text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                    Total Piutang: {formatCurrencyIdr(aging.totalOutstanding)}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-200 text-slate-600 dark:border-zinc-800 dark:text-slate-400">
                      <tr>
                        <th className="py-2 pr-4 font-medium">Perusahaan Klien</th>
                        <th className="py-2 pr-4 text-right font-medium">Belum Tempo</th>
                        <th className="py-2 pr-4 text-right font-medium">1–30 Hr</th>
                        <th className="py-2 pr-4 text-right font-medium">31–60 Hr</th>
                        <th className="py-2 pr-4 text-right font-medium">&gt;60 Hr</th>
                        <th className="py-2 text-right font-medium">Total Piutang</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {aging.byCompany.map((row) => (
                        <tr key={row.companyId}>
                          <td className="py-2.5 pr-4 font-medium text-zinc-900 dark:text-zinc-100">
                            {row.companyName}
                          </td>
                          <td className="py-2.5 pr-4 text-right tabular-nums text-slate-600 dark:text-slate-300">
                            {formatCurrencyIdr(row.current)}
                          </td>
                          <td className="py-2.5 pr-4 text-right tabular-nums text-sky-700 dark:text-sky-400">
                            {formatCurrencyIdr(row.days1_30)}
                          </td>
                          <td className="py-2.5 pr-4 text-right tabular-nums text-amber-700 dark:text-amber-400">
                            {formatCurrencyIdr(row.days31_60)}
                          </td>
                          <td className="py-2.5 pr-4 text-right tabular-nums text-red-600 dark:text-red-400">
                            {formatCurrencyIdr(row.over60)}
                          </td>
                          <td className="py-2.5 text-right font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatCurrencyIdr(row.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* Unpaid Invoices List */}
            <section className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-col gap-3 border-b border-zinc-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari invoice piutang atau nama klien..."
                    className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                  />
                </div>
                <InlineClientFilter
                  companies={companies}
                  value={activeCompanyId}
                  onChange={onChangeActiveCompany}
                  className="h-9"
                />
                <button
                  type="button"
                  onClick={onOpenInvoicePage}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
                >
                  Buka Kelola Invoice &amp; Catat Bayar
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-medium">No. Invoice &amp; Klien</th>
                      <th className="px-4 py-3 font-medium">Jatuh Tempo</th>
                      <th className="px-4 py-3 font-medium">Umur Keterlambatan</th>
                      <th className="px-4 py-3 text-right font-medium">Sisa Tagihan</th>
                      <th className="px-4 py-3 text-right font-medium">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {filteredAgingItems.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                          Tidak ada piutang terbuka pada kategori ini.
                        </td>
                      </tr>
                    ) : (
                      filteredAgingItems.map((item) => {
                        const cmp = companies.find((c) => c.id === item.invoice.companyId) ?? null;
                        const br = branches.find((b) => b.id === item.invoice.branchId) ?? null;
                        return (
                          <tr key={item.invoice.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                            <td className="px-4 py-3">
                              <div className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                                {item.invoice.invoiceNumber}
                              </div>
                              <div className="font-medium text-zinc-800 dark:text-zinc-200">
                                {item.invoice.title}
                              </div>
                              <div className="text-[11px] text-slate-500">{item.companyName}</div>
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-400">
                              {item.invoice.dueDate}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`font-semibold ${
                                  item.daysOverdue > 60
                                    ? 'text-red-600 dark:text-red-400'
                                    : item.daysOverdue > 0
                                      ? 'text-amber-700 dark:text-amber-400'
                                      : 'text-emerald-700 dark:text-emerald-400'
                                }`}
                              >
                                {item.daysOverdue > 0
                                  ? `Terlambat ${item.daysOverdue} hari`
                                  : 'Belum Jatuh Tempo'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                              {formatCurrencyIdr(item.remaining)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  exportClientInvoicePdf(item.invoice, { company: cmp, branch: br })
                                }
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                              >
                                <FileDown className="h-3 w-3" />
                                Unduh PDF
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>

      {/* Create / Edit Supplier Payable Modal */}
      {apModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!apSupplierName.trim() || !apDesc.trim()) return;
              onSavePayable(
                {
                  payableNumber:
                    apNumber.trim() ||
                    generateNextSequenceNumber(
                      `AP-${new Date().getFullYear()}-`,
                      payables.map((p) => p.payableNumber),
                      3
                    ),
                  supplierId: apSupplierId || null,
                  supplierName: apSupplierName.trim(),
                  supplierInvoiceNo: apSupInvoice.trim(),
                  billDate: apBillDate,
                  dueDate: apDueDate,
                  category: apCategory.trim() || 'Pembelian Spare Part & Stok',
                  description: apDesc.trim(),
                  linkedPrId: apLinkedPrId,
                  linkedInboundId: apLinkedInboundId,
                  subtotal: Math.max(0, Number(apSubtotal) || 0),
                  taxPercent: Math.max(0, Number(apTaxPercent) || 0),
                  taxAmount: computedApTax,
                  totalAmount: computedApTotal,
                  notes: apNotes.trim(),
                  createdBy: 'Divisi Finance',
                },
                editingAp?.id
              );
              setApModalOpen(false);
            }}
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {editingAp ? `Edit Tagihan AP: ${editingAp.payableNumber}` : 'Catat Hutang Supplier Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setApModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!editingAp && (inboundLogs.length > 0 || purchaseRequests.length > 0) && (
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-950/60">
                <div>
                  <label className={labelCls}>Impor dari Barang Masuk (Opsional)</label>
                  <select
                    value={apLinkedInboundId ?? ''}
                    onChange={(e) => handleImportFromInbound(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">-- Pilih Log Barang Masuk --</option>
                    {inboundLogs.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.invoiceNo || l.partCode} · {l.supplierName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Impor dari Purchase Request (Opsional)</label>
                  <select
                    value={apLinkedPrId ?? ''}
                    onChange={(e) => handleImportFromPr(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">-- Pilih PR --</option>
                    {purchaseRequests.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.prNumber} · {p.purpose.slice(0, 28)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Nomor AP</label>
                <input
                  type="text"
                  required
                  value={apNumber}
                  onChange={(e) => setApNumber(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Nomor Faktur Supplier</label>
                <input
                  type="text"
                  value={apSupInvoice}
                  onChange={(e) => setApSupInvoice(e.target.value)}
                  placeholder="Misal: INV-SUP-0412"
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Pilih Supplier Terdaftar</label>
                <select
                  value={apSupplierId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setApSupplierId(id);
                    const found = suppliers.find((s) => s.id === id);
                    if (found) setApSupplierName(found.name);
                  }}
                  className={inputCls}
                >
                  <option value="">-- Input Manual --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Nama Supplier / Vendor *</label>
                <input
                  type="text"
                  required
                  value={apSupplierName}
                  onChange={(e) => setApSupplierName(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Tanggal Tagihan</label>
                <input
                  type="date"
                  required
                  value={apBillDate}
                  onChange={(e) => setApBillDate(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Jatuh Tempo</label>
                <input
                  type="date"
                  required
                  value={apDueDate}
                  onChange={(e) => setApDueDate(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Kategori</label>
                <input
                  type="text"
                  value={apCategory}
                  onChange={(e) => setApCategory(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Deskripsi Tagihan *</label>
              <input
                type="text"
                required
                value={apDesc}
                onChange={(e) => setApDesc(e.target.value)}
                placeholder="Misal: Pembelian SSD NVMe Enterprise & RAM ECC Server"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>DPP / Subtotal (Rp) *</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={apSubtotal}
                  onChange={(e) => setApSubtotal(Math.max(0, Number(e.target.value) || 0))}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelCls}>PPN Masukan (%)</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={apTaxPercent}
                  onChange={(e) => setApTaxPercent(Math.max(0, Number(e.target.value) || 0))}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelCls}>Total Tagihan (incl. PPN)</label>
                <div className="flex h-9 items-center rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold tabular-nums text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100">
                  {formatCurrencyIdr(computedApTotal)}
                </div>
              </div>
            </div>

            <div>
              <label className={labelCls}>Catatan</label>
              <input
                type="text"
                value={apNotes}
                onChange={(e) => setApNotes(e.target.value)}
                className={inputCls}
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setApModalOpen(false)}
                className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                Simpan Hutang Supplier
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pay AP Modal */}
      {payModalAp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (payAmount <= 0) return;
              onPayPayable(payModalAp.id, {
                paidAt: payAt,
                amount: payAmount,
                method: payMethod,
                bankAccountId: payAccountId || null,
                referenceNo: payRef.trim(),
                notes: payNotes.trim(),
              });
              setPayModalAp(null);
            }}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Catat Pembayaran Hutang Supplier
                </h3>
                <p className="text-xs text-slate-500">
                  {payModalAp.payableNumber} · {payModalAp.supplierName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayModalAp(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Tanggal Bayar</label>
                <input
                  type="date"
                  required
                  value={payAt}
                  onChange={(e) => setPayAt(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Metode Pembayaran</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as FinancePaymentMethod)}
                  className={inputCls}
                >
                  {FINANCE_PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className={labelCls}>Sumber Rekening Kas / Bank</label>
              <select
                value={payAccountId}
                onChange={(e) => setPayAccountId(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Pilih Rekening Kas --</option>
                {accounts
                  .filter((a) => a.isActive)
                  .map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.bankName})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Nominal Pembayaran (Rp) *</label>
              <input
                type="number"
                required
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(Math.max(0, Number(e.target.value) || 0))}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm font-semibold tabular-nums dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>

            <div>
              <label className={labelCls}>Nomor Referensi Transfer / Bukti</label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Misal: TRF-BCA-SUP01"
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Catatan</label>
              <input
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className={inputCls}
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPayModalAp(null)}
                className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                Posting Pembayaran
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 3. LAPORAN LABA RUGI, PAJAK PPN & EKSPOR PDF (fin_reports)
 * ========================================================================== */
function getPeriodPresetRange(preset: 'month' | 'quarter' | 'year'): {
  startDate: string;
  endDate: string;
} {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-indexed
  const pad = (n: number) => String(n).padStart(2, '0');
  const lastDay = (yr: number, moIndex: number) =>
    new Date(yr, moIndex + 1, 0).getDate();

  if (preset === 'month') {
    return {
      startDate: `${y}-${pad(m + 1)}-01`,
      endDate: `${y}-${pad(m + 1)}-${pad(lastDay(y, m))}`,
    };
  }
  if (preset === 'quarter') {
    const qStart = Math.floor(m / 3) * 3;
    const qEnd = qStart + 2;
    return {
      startDate: `${y}-${pad(qStart + 1)}-01`,
      endDate: `${y}-${pad(qEnd + 1)}-${pad(lastDay(y, qEnd))}`,
    };
  }
  return {
    startDate: `${y}-01-01`,
    endDate: `${y}-12-31`,
  };
}

export function FinanceReportsView({
  currentUserName,
  companies,
  activeCompanyId,
  onChangeActiveCompany,
  accounts,
  transfers,
  financeTransactions,
  clientInvoices,
  supplierPayables,
  replacementLogs,
  payrollSlips,
  thirdPartyWorkOrders = [],
}: {
  currentUserName: string;
  companies: CompanyEntity[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  accounts: FinanceAccount[];
  transfers: FinanceTransfer[];
  financeTransactions: FinanceTransaction[];
  clientInvoices: ClientInvoice[];
  supplierPayables: SupplierPayable[];
  replacementLogs: PartReplacementLog[];
  payrollSlips: PayrollSlip[];
  thirdPartyWorkOrders?: ThirdPartyWorkOrder[];
}) {
  const { t } = useI18n();
  const initialRange = getPeriodPresetRange('year');
  const [preset, setPreset] = useState<'month' | 'quarter' | 'year' | 'custom'>('year');
  const [startDate, setStartDate] = useState(initialRange.startDate);
  const [endDate, setEndDate] = useState(initialRange.endDate);

  const applyPreset = (p: 'month' | 'quarter' | 'year') => {
    setPreset(p);
    const range = getPeriodPresetRange(p);
    setStartDate(range.startDate);
    setEndDate(range.endDate);
  };

  const activeCompanyName = useMemo(() => {
    if (activeCompanyId === 'all') return null;
    return companies.find((c) => c.id === activeCompanyId)?.name ?? null;
  }, [companies, activeCompanyId]);

  const report = useMemo(
    () =>
      computeProfitLossAndVat({
        startDate,
        endDate,
        activeCompanyId,
        replacementLogs,
        clientInvoices,
        financeTransactions,
        supplierPayables,
        payrollSlips,
        thirdPartyWorkOrders,
      }),
    [
      startDate,
      endDate,
      activeCompanyId,
      replacementLogs,
      clientInvoices,
      financeTransactions,
      supplierPayables,
      payrollSlips,
      thirdPartyWorkOrders,
    ]
  );

  const accountLedgers = useMemo(
    () =>
      computeAccountLedgers(accounts, financeTransactions, transfers, supplierPayables, companies),
    [accounts, financeTransactions, transfers, supplierPayables, companies]
  );

  const totalCashLiquidity = useMemo(
    () =>
      accountLedgers
        .filter((l) => l.account.isActive)
        .reduce((s, l) => s + l.currentBalance, 0),
    [accountLedgers]
  );

  const exportReportCsv = () => {
    const rows: [string, string][] = [
      ['Periode', `${report.startDate} s/d ${report.endDate}`],
      ['Cakupan', activeCompanyName ?? 'Konsolidasi Semua Klien & Internal'],
      ['Pendapatan Penjualan Spare Part', String(report.partSalesRevenue)],
      ['Pendapatan Invoice Jasa & Project (DPP)', String(report.serviceInvoiceRevenue)],
      ['Pemasukan Kas Lainnya', String(report.otherIncomeRevenue)],
      ['Total Pendapatan Usaha', String(report.totalRevenue)],
      ['HPP Modal Spare Part Terpakai', String(report.partCogs)],
      ['Laba Kotor (Gross Profit)', String(report.grossProfit)],
      ['Beban BOP Kunjungan', String(report.bopExpenses)],
      ['Beban Operasional Umum & Pengadaan', String(report.operationalExpenses)],
      ['Beban Jasa Pihak Ketiga (Subkon SPK)', String(report.subkonExpenses)],
      ['Beban Cashback Bonus KPI', String(report.kpiCashbackExpenses)],
      ['Beban Payroll Karyawan Dirilis', String(report.payrollExpenses)],
      ['Total Beban Operasional', String(report.totalExpenses)],
      ['Laba / Rugi Bersih Operasional', String(report.netProfit)],
      ['DPP PPN Keluaran', String(report.ppnKeluaranDpp)],
      ['Total PPN Keluaran', String(report.ppnKeluaranTotal)],
      ['DPP PPN Masukan', String(report.ppnMasukanDpp)],
      ['Total PPN Masukan', String(report.ppnMasukanTotal)],
      ['PPN Kurang / (Lebih) Bayar', String(report.netPpnPayable)],
      ['Total Likuiditas Kas & Bank Saat Ini', String(totalCashLiquidity)],
    ];
    const esc = (v: string) =>
      v.includes(',') || v.includes('"') ? `"${v.replace(/"/g, '""')}"` : v;
    const csv = '\uFEFF' + rows.map((r) => r.map(esc).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-laba-rugi-ppn-${report.startDate}-${report.endDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Divisi Finance · Pelaporan Keuangan & Perpajakan', 'Finance Division · Financial & Tax Reporting')}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Laporan Laba Rugi, Pajak PPN & Ekspor PDF', 'Profit & Loss, VAT & PDF Reports')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Konsolidasi otomatis omzet jasa & spare part, HPP, beban BOP & payroll, serta rekapitulasi PPN Keluaran vs PPN Masukan.',
                'Automated consolidation of service & parts revenue, COGS, BOP & payroll costs, and Output vs Input VAT.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={exportReportCsv}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Ekspor CSV
            </button>
            <button
              type="button"
              onClick={() =>
                exportFinanceReportPdf(report, accountLedgers, {
                  companyName: activeCompanyName,
                  generatedBy: currentUserName,
                })
              }
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
            >
              <FileDown className="h-4 w-4" />
              Ekspor Laporan PDF
            </button>
          </div>
        </div>

        {/* Period Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['month', 'Bulan Ini'],
                ['quarter', 'Kuartal Ini'],
                ['year', 'Tahun Berjalan'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  preset === key
                    ? 'bg-zinc-950 text-white dark:bg-brand-500 dark:text-zinc-950'
                    : 'border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <InlineClientFilter
              companies={companies}
              value={activeCompanyId}
              onChange={onChangeActiveCompany}
            />
            <span className="text-slate-500">{t('Rentang Tanggal:', 'Date Range:')}</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setPreset('custom');
                setStartDate(e.target.value);
              }}
              className="h-9 rounded-xl border border-zinc-200 bg-white px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
            />
            <span className="text-slate-500">s/d</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setPreset('custom');
                setEndDate(e.target.value);
              }}
              className="h-9 rounded-xl border border-zinc-200 bg-white px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
            />
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total Pendapatan Usaha</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(report.totalRevenue)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Laba Kotor: {formatCurrencyIdr(report.grossProfit)}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Laba / Rugi Bersih</div>
            <div
              className={`mt-1.5 text-xl font-semibold tabular-nums ${
                report.netProfit >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {formatCurrencyIdr(report.netProfit)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Beban Ops &amp; Payroll: {formatCurrencyIdr(report.totalExpenses)}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {report.netPpnPayable >= 0 ? 'PPN Kurang Bayar' : 'PPN Lebih Bayar'}
            </div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {formatCurrencyIdr(report.netPpnPayable)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Keluaran {formatCurrencyIdr(report.ppnKeluaranTotal)} · Masukan{' '}
              {formatCurrencyIdr(report.ppnMasukanTotal)}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Realisasi Kas Periode Ini
            </div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {formatCurrencyIdr(report.collectedPaymentsPeriod)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Bayar Supplier: {formatCurrencyIdr(report.paidSupplierPeriod)}
            </div>
          </div>
        </div>

        {/* Income Statement + PPN Tax Recap */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Laba Rugi */}
          <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-4 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Laporan Laba Rugi (Income Statement)
              </h2>
            </div>

            <div className="divide-y divide-zinc-100 text-xs dark:divide-zinc-800">
              <div className="flex justify-between py-2.5 text-slate-600 dark:text-slate-300">
                <span>Pendapatan Penjualan Spare Part</span>
                <span className="tabular-nums">{formatCurrencyIdr(report.partSalesRevenue)}</span>
              </div>
              <div className="flex justify-between py-2.5 text-slate-600 dark:text-slate-300">
                <span>Pendapatan Invoice Jasa &amp; Project (DPP)</span>
                <span className="tabular-nums">{formatCurrencyIdr(report.serviceInvoiceRevenue)}</span>
              </div>
              <div className="flex justify-between py-2.5 text-slate-600 dark:text-slate-300">
                <span>Pemasukan Kas Lainnya</span>
                <span className="tabular-nums">{formatCurrencyIdr(report.otherIncomeRevenue)}</span>
              </div>
              <div className="flex justify-between bg-zinc-50 px-2 py-2.5 font-semibold text-zinc-900 dark:bg-zinc-950/60 dark:text-zinc-100">
                <span>Total Pendapatan Usaha</span>
                <span className="tabular-nums">{formatCurrencyIdr(report.totalRevenue)}</span>
              </div>
              <div className="flex justify-between py-2.5 text-slate-600 dark:text-slate-300">
                <span>HPP Modal Spare Part Terpakai</span>
                <span className="tabular-nums text-red-600 dark:text-red-400">
                  - {formatCurrencyIdr(report.partCogs)}
                </span>
              </div>
              <div className="flex justify-between bg-zinc-50 px-2 py-2.5 font-semibold text-zinc-900 dark:bg-zinc-950/60 dark:text-zinc-100">
                <span>Laba Kotor (Gross Profit)</span>
                <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatCurrencyIdr(report.grossProfit)}
                </span>
              </div>
              <div className="flex justify-between py-2.5 text-slate-600 dark:text-slate-300">
                <span>Beban BOP Kunjungan Teknisi</span>
                <span className="tabular-nums">- {formatCurrencyIdr(report.bopExpenses)}</span>
              </div>
              <div className="flex justify-between py-2.5 text-slate-600 dark:text-slate-300">
                <span>Beban Operasional Umum &amp; Pengadaan PR</span>
                <span className="tabular-nums">- {formatCurrencyIdr(report.operationalExpenses)}</span>
              </div>
              <div className="flex justify-between py-2.5 text-slate-600 dark:text-slate-300">
                <span>Beban Jasa Pihak Ketiga (Subkon SPK)</span>
                <span className="tabular-nums">- {formatCurrencyIdr(report.subkonExpenses)}</span>
              </div>
              <div className="flex justify-between py-2.5 text-slate-600 dark:text-slate-300">
                <span>Beban Cashback Bonus KPI</span>
                <span className="tabular-nums">- {formatCurrencyIdr(report.kpiCashbackExpenses)}</span>
              </div>
              <div className="flex justify-between py-2.5 text-slate-600 dark:text-slate-300">
                <span>Beban Gaji Payroll Dirilis</span>
                <span className="tabular-nums">- {formatCurrencyIdr(report.payrollExpenses)}</span>
              </div>
              <div className="flex justify-between bg-zinc-950 px-3 py-3 text-sm font-semibold text-white dark:bg-brand-500/15 dark:text-brand-300">
                <span>Laba / Rugi Bersih Operasional</span>
                <span className="tabular-nums">{formatCurrencyIdr(report.netProfit)}</span>
              </div>
            </div>
          </section>

          {/* PPN & Cash Summary */}
          <div className="space-y-6 lg:col-span-5">
            <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Rekapitulasi Pajak PPN
              </h2>
              <div className="mt-3 divide-y divide-zinc-100 text-xs dark:divide-zinc-800">
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-600 dark:text-slate-400">
                    DPP PPN Keluaran ({report.outputTaxInvoices.length} Invoice)
                  </span>
                  <span className="tabular-nums font-medium">{formatCurrencyIdr(report.ppnKeluaranDpp)}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    Total PPN Keluaran (Output VAT)
                  </span>
                  <span className="tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                    {formatCurrencyIdr(report.ppnKeluaranTotal)}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-600 dark:text-slate-400">
                    DPP PPN Masukan ({report.inputTaxPayables.length} Tagihan AP)
                  </span>
                  <span className="tabular-nums font-medium">{formatCurrencyIdr(report.ppnMasukanDpp)}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    Total PPN Masukan (Input VAT)
                  </span>
                  <span className="tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                    {formatCurrencyIdr(report.ppnMasukanTotal)}
                  </span>
                </div>
                <div className="flex justify-between pt-3 text-sm font-semibold">
                  <span className="text-zinc-900 dark:text-zinc-100">
                    {report.netPpnPayable >= 0 ? 'PPN Kurang Bayar' : 'PPN Lebih Bayar'}
                  </span>
                  <span className="tabular-nums text-brand-700 dark:text-brand-400">
                    {formatCurrencyIdr(report.netPpnPayable)}
                  </span>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Posisi Saldo Kas &amp; Bank Saat Ini
                </h2>
                <span className="text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatCurrencyIdr(totalCashLiquidity)}
                </span>
              </div>
              <div className="mt-3 space-y-2 text-xs">
                {accountLedgers.map((led) => (
                  <div
                    key={led.account.id}
                    className="flex items-center justify-between border-b border-zinc-100 pb-2 last:border-0 last:pb-0 dark:border-zinc-800"
                  >
                    <div>
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">
                        {led.account.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {led.account.bankName} {led.account.accountNumber ? `· ${led.account.accountNumber}` : ''}
                      </div>
                    </div>
                    <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {formatCurrencyIdr(led.currentBalance)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
