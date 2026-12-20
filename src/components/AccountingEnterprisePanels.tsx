import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  LockOpen,
  RotateCcw,
  Save,
  Settings2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  AccountingAccountMapping,
  AccountingPeriodLock,
  CoaAccount,
  FinanceAccount,
  JournalEntry,
} from '../types/vault';
import {
  buildClosingJournal,
  CashFlowStatement,
  ChangesInEquityStatement,
  computeIncomeStatement,
  computeTrialBalance,
  DEFAULT_ACCOUNTING_MAPPING,
  getMonthLastDay,
  isDateInLockedPeriod,
  resolveAccountingMapping,
} from '../utils/accountingHelpers';
import { useI18n } from '../utils/i18n';
import { formatCurrencyIdr, generateId, generateNextSequenceNumber, getLocalDateIso } from '../utils/storage';

const MAPPING_FIELDS: Array<{
  key: Exclude<keyof AccountingAccountMapping, 'cashAccountMap' | 'updatedAt'>;
  labelId: string;
  labelEn: string;
  hintId: string;
  hintEn: string;
}> = [
  { key: 'cashBankCode', labelId: 'Kas / Bank Default', labelEn: 'Default Cash / Bank', hintId: 'Fallback jika rekening belum dipetakan', hintEn: 'Fallback when account is unmapped' },
  { key: 'arCode', labelId: 'Piutang Usaha (AR)', labelEn: 'Accounts Receivable (AR)', hintId: 'Saat pengakuan invoice klien', hintEn: 'On client invoice recognition' },
  { key: 'inventoryCode', labelId: 'Persediaan Barang & Part', labelEn: 'Inventory & Spare Parts', hintId: 'Saat barang masuk / HPP keluar', hintEn: 'On inbound stock / COGS issue' },
  { key: 'inputVatCode', labelId: 'PPN Masukan', labelEn: 'Input VAT', hintId: 'Kredit pajak dari AP & PR', hintEn: 'Tax credit from AP & PR' },
  { key: 'prepaidPph23Code', labelId: 'PPh 23 Dibayar Dimuka', labelEn: 'Prepaid WHT 23', hintId: 'Potongan PPh 23 oleh klien', hintEn: 'WHT 23 withheld by client' },
  { key: 'apCode', labelId: 'Hutang Usaha / Supplier (AP)', labelEn: 'Accounts Payable (AP)', hintId: 'Pengakuan tagihan vendor', hintEn: 'Vendor bill recognition' },
  { key: 'outputVatCode', labelId: 'PPN Keluaran', labelEn: 'Output VAT', hintId: 'PPN dari invoice penjualan', hintEn: 'VAT collected on sales invoices' },
  { key: 'retainedEarningsCode', labelId: 'Laba Ditahan (Tutup Buku)', labelEn: 'Retained Earnings (Closing)', hintId: 'Tujuan laba/rugi bersih bulanan', hintEn: 'Target account for period closing' },
  { key: 'revenueServiceCode', labelId: 'Pendapatan Jasa IT', labelEn: 'IT Service Revenue', hintId: 'Item Jasa / Layanan / BOP', hintEn: 'Service / Labor / BOP items' },
  { key: 'revenueProductCode', labelId: 'Pendapatan Hardware / Part / Lisensi', labelEn: 'Hardware / Part / License Revenue', hintId: 'Item Produk & Lisensi di invoice', hintEn: 'Product & License invoice items' },
  { key: 'cogsCode', labelId: 'Harga Pokok Penjualan (HPP)', labelEn: 'Cost of Goods Sold (COGS)', hintId: 'HPP pemakaian part & AP non-stok', hintEn: 'Part usage COGS & direct AP' },
  { key: 'salaryExpenseCode', labelId: 'Beban Gaji & KPI', labelEn: 'Payroll & KPI Expense', hintId: 'Dari slip gaji dirilis/dibayar', hintEn: 'From released/paid payroll slips' },
  { key: 'bopExpenseCode', labelId: 'Beban BOP Kunjungan', labelEn: 'Field Visit Expense (BOP)', hintId: 'Transaksi bertipe BOP Kunjungan', hintEn: 'Field Visit (BOP) transactions' },
  { key: 'opsExpenseCode', labelId: 'Beban Operasional Umum & PR', labelEn: 'General Ops & PR Expense', hintId: 'Kas ops umum & realisasi PR', hintEn: 'General cash ops & PR spend' },
];

export function AccountMappingPanel({
  coa,
  financeAccounts,
  mapping,
  onSaveMapping,
  onToast,
}: {
  coa: CoaAccount[];
  financeAccounts: FinanceAccount[];
  mapping?: AccountingAccountMapping;
  onSaveMapping: (next: AccountingAccountMapping) => void;
  onToast: (type: 'ok' | 'err', text: string) => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<AccountingAccountMapping>(() =>
    resolveAccountingMapping(mapping)
  );

  const sortedCoa = useMemo(
    () => [...coa].filter((a) => a.isActive).sort((a, b) => a.code.localeCompare(b.code)),
    [coa]
  );

  const cashCoaOptions = useMemo(
    () => sortedCoa.filter((a) => a.type === 'asset' && /kas|bank|110/i.test(`${a.code} ${a.groupLabel} ${a.name}`)),
    [sortedCoa]
  );

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    onSaveMapping({ ...draft, updatedAt: new Date().toISOString() });
    onToast(
      'ok',
      t(
        'Pemetaan akun otomatis berhasil disimpan.',
        'Automatic account mapping saved.'
      )
    );
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3 dark:border-zinc-800">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              <Settings2 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              {t('Pemetaan Akun Otomatis (Auto-Post Mapping)', 'Automatic Account Mapping')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {t(
                'Tentukan kode akun COA tujuan untuk setiap jurnal otomatis (Invoice Jasa vs Produk, Persediaan, HPP, BOP, Payroll, & Tutup Buku).',
                'Assign target COA accounts for every automatic journal (Service vs Product revenue, Inventory, COGS, BOP, Payroll & Closing).'
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDraft({ ...DEFAULT_ACCOUNTING_MAPPING, cashAccountMap: {} })}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              {t('Reset Standar', 'Reset Defaults')}
            </button>
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
            >
              <Save className="h-3.5 w-3.5" />
              {t('Simpan Mapping', 'Save Mapping')}
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {MAPPING_FIELDS.map((field) => (
            <div
              key={field.key}
              className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50"
            >
              <label className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                {t(field.labelId, field.labelEn)}
              </label>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {t(field.hintId, field.hintEn)}
              </p>
              <select
                value={draft[field.key]}
                onChange={(e) => setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))}
                className="mt-2 h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                {sortedCoa.length === 0 ? (
                  <option value={draft[field.key]}>{draft[field.key]}</option>
                ) : (
                  sortedCoa.map((acc) => (
                    <option key={acc.id} value={acc.code}>
                      {acc.code} — {acc.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          <Wallet className="h-4 w-4 text-brand-600 dark:text-brand-400" />
          {t('Pemetaan Per Rekening Kas & Bank', 'Per Bank / Cash Account Mapping')}
        </h3>
        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
          {t(
            'Arahkan pembayaran Invoice, AP, dan transaksi kas dari masing-masing rekening ke sub-akun COA khusus.',
            'Route Invoice, AP, and cash payments from each bank/petty-cash account to its dedicated COA account.'
          )}
        </p>

        {financeAccounts.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-zinc-300 p-4 text-xs text-slate-500 dark:border-zinc-700 dark:text-slate-400">
            {t(
              'Belum ada rekening kas/bank yang terdaftar di modul Rekening Kas & Transfer.',
              'No cash/bank accounts registered yet in Cash Accounts & Transfers.'
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {financeAccounts.map((fa) => (
              <div
                key={fa.id}
                className="grid grid-cols-1 items-center gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 sm:grid-cols-12 dark:border-zinc-800 dark:bg-zinc-950/50"
              >
                <div className="sm:col-span-6">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {fa.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {fa.bankName || fa.accountType} {fa.accountNumber ? `· ${fa.accountNumber}` : ''}
                  </div>
                </div>
                <div className="sm:col-span-6">
                  <select
                    value={draft.cashAccountMap[fa.id] ?? ''}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        cashAccountMap: { ...prev.cashAccountMap, [fa.id]: e.target.value },
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <option value="">
                      {t(`Ikuti Default (${draft.cashBankCode})`, `Follow Default (${draft.cashBankCode})`)}
                    </option>
                    {(cashCoaOptions.length > 0 ? cashCoaOptions : sortedCoa).map((acc) => (
                      <option key={acc.id} value={acc.code}>
                        {acc.code} — {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </form>
  );
}

export function OpeningBalanceAndClosingPanel({
  coa,
  journals,
  periods,
  mapping,
  currentUserName,
  onAddJournal,
  onClosePeriod,
  onReopenPeriod,
  onToast,
}: {
  coa: CoaAccount[];
  journals: JournalEntry[];
  periods: AccountingPeriodLock[];
  mapping?: AccountingAccountMapping;
  currentUserName: string;
  onAddJournal: (entry: JournalEntry) => void;
  onClosePeriod: (period: AccountingPeriodLock, closingJournal: JournalEntry | null) => void;
  onReopenPeriod: (periodId: string, reason: string) => void;
  onToast: (type: 'ok' | 'err', text: string) => void;
}) {
  const { t } = useI18n();
  const todayIso = getLocalDateIso();
  const resolvedMapping = resolveAccountingMapping(mapping);

  // Opening balance state
  const [obDate, setObDate] = useState(`${todayIso.slice(0, 4)}-01-01`);
  const [obValues, setObValues] = useState<Record<string, { debit: string; credit: string }>>({});

  // Period closing state
  const [closeMonth, setCloseMonth] = useState(todayIso.slice(0, 7));
  const [closeNotes, setCloseNotes] = useState('');
  const [reopenTarget, setReopenTarget] = useState<AccountingPeriodLock | null>(null);
  const [reopenReason, setReopenReason] = useState('');

  const balanceAccounts = useMemo(
    () =>
      [...coa]
        .filter((a) => a.isActive && (a.type === 'asset' || a.type === 'liability' || a.type === 'equity'))
        .sort((a, b) => a.code.localeCompare(b.code)),
    [coa]
  );

  const obTotals = useMemo(() => {
    let debit = 0;
    let credit = 0;
    for (const acc of balanceAccounts) {
      debit += Number(obValues[acc.id]?.debit) || 0;
      credit += Number(obValues[acc.id]?.credit) || 0;
    }
    return { debit, credit, diff: Math.abs(debit - credit) };
  }, [balanceAccounts, obValues]);

  const closingPreview = useMemo(() => {
    const dateFrom = `${closeMonth}-01`;
    const dateTo = getMonthLastDay(closeMonth);
    const tb = computeTrialBalance(
      coa,
      journals.filter((j) => j.sourceType !== 'closing'),
      dateFrom,
      dateTo
    );
    return computeIncomeStatement(tb);
  }, [closeMonth, coa, journals]);

  const isCloseMonthAlreadyClosed = useMemo(
    () => periods.some((p) => p.periodMonth === closeMonth && p.status === 'Closed'),
    [periods, closeMonth]
  );

  const handlePostOpeningBalance = () => {
    const lock = isDateInLockedPeriod(obDate, periods);
    if (lock) {
      onToast(
        'err',
        t(
          `Periode ${lock.periodMonth} sudah ditutup/dikunci. Buka kembali periode terlebih dahulu.`,
          `Period ${lock.periodMonth} is locked. Reopen the period first.`
        )
      );
      return;
    }
    if (obTotals.debit <= 0 || obTotals.diff > 1) {
      onToast(
        'err',
        t(
          'Saldo awal harus > 0 dan total Debit harus sama dengan Kredit.',
          'Opening balance must be > 0 and total Debit must equal Credit.'
        )
      );
      return;
    }

    const now = new Date().toISOString();
    const lines = balanceAccounts
      .map((acc) => {
        const d = Number(obValues[acc.id]?.debit) || 0;
        const c = Number(obValues[acc.id]?.credit) || 0;
        if (d <= 0 && c <= 0) return null;
        return {
          id: generateId('jln'),
          accountId: acc.id,
          accountCode: acc.code,
          accountName: acc.name,
          description: `Saldo Awal ${obDate}`,
          debit: Math.round(d * 100) / 100,
          credit: Math.round(c * 100) / 100,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const entry: JournalEntry = {
      id: generateId('jrn'),
      journalNumber: generateNextSequenceNumber(
        'JRN-',
        journals.map((j) => j.journalNumber)
      ),
      entryDate: obDate,
      description: `Jurnal Saldo Awal Per ${obDate}`,
      sourceType: 'opening_balance',
      sourceId: `ob-${obDate}-${Date.now()}`,
      sourceRef: `OB-${obDate}`,
      lines,
      totalDebit: Math.round(obTotals.debit * 100) / 100,
      totalCredit: Math.round(obTotals.credit * 100) / 100,
      status: 'Posted',
      createdBy: currentUserName,
      approvedBy: currentUserName,
      approvedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    onAddJournal(entry);
    setObValues({});
    onToast(
      'ok',
      t(
        `Jurnal Saldo Awal ${entry.journalNumber} berhasil diposting.`,
        `Opening balance journal ${entry.journalNumber} posted.`
      )
    );
  };

  const handleConfirmClosePeriod = () => {
    if (isCloseMonthAlreadyClosed) {
      onToast('err', t(`Periode ${closeMonth} sudah ditutup.`, `Period ${closeMonth} is already closed.`));
      return;
    }

    const { journal, netIncome } = buildClosingJournal(
      closeMonth,
      coa,
      journals,
      resolvedMapping.retainedEarningsCode,
      journals.map((j) => j.journalNumber),
      currentUserName
    );

    const periodLock: AccountingPeriodLock = {
      id: generateId('prd'),
      periodMonth: closeMonth,
      status: 'Closed',
      closedAt: new Date().toISOString(),
      closedBy: currentUserName,
      closingJournalId: journal?.id ?? null,
      netIncomeClosed: netIncome,
      notes: closeNotes.trim(),
    };

    onClosePeriod(periodLock, journal);
    setCloseNotes('');
    onToast(
      'ok',
      journal
        ? t(
            `Periode ${closeMonth} ditutup & dikunci. Jurnal penutup ${journal.journalNumber} dibuat.`,
            `Period ${closeMonth} closed & locked. Closing journal ${journal.journalNumber} created.`
          )
        : t(
            `Periode ${closeMonth} dikunci (tidak ada saldo pendapatan/beban yang perlu ditutup).`,
            `Period ${closeMonth} locked (no revenue/expense balance to close).`
          )
    );
  };

  return (
    <div className="space-y-5">
      {/* Period Closing & Lock Card */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-3 dark:border-zinc-800">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              <Lock className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              {t('Tutup Buku & Kunci Periode Bulanan', 'Monthly Period Closing & Lock')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {t(
                `Menutup saldo pendapatan & beban ke Laba Ditahan (${resolvedMapping.retainedEarningsCode}) dan mengunci periode agar jurnal tidak berubah.`,
                `Closes revenue & expense balances into Retained Earnings (${resolvedMapping.retainedEarningsCode}) and locks the period from edits.`
              )}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('Pilih Bulan Tutup Buku', 'Closing Period Month')}
                </label>
                <input
                  type="month"
                  value={closeMonth}
                  onChange={(e) => setCloseMonth(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('Catatan Tutup Buku', 'Closing Notes')}
                </label>
                <input
                  type="text"
                  value={closeNotes}
                  onChange={(e) => setCloseNotes(e.target.value)}
                  placeholder={t('Opsional, mis. review auditor', 'Optional, e.g. audited')}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t('Pendapatan', 'Revenue')}
                </div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatCurrencyIdr(closingPreview.totalRevenue)}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t('HPP & Beban', 'COGS & Expenses')}
                </div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                  {formatCurrencyIdr(closingPreview.cogs + closingPreview.operatingExpenses)}
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t('Laba/(Rugi) Ditutup', 'Net Income to Close')}
                </div>
                <div className={`mt-0.5 text-sm font-semibold tabular-nums ${closingPreview.netIncome >= 0 ? 'text-zinc-900 dark:text-zinc-100' : 'text-red-600 dark:text-red-400'}`}>
                  {formatCurrencyIdr(closingPreview.netIncome)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isCloseMonthAlreadyClosed}
                onClick={handleConfirmClosePeriod}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-zinc-950 px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-brand-500 dark:text-zinc-950 dark:hover:bg-brand-600"
              >
                <Lock className="h-3.5 w-3.5" />
                {isCloseMonthAlreadyClosed
                  ? t(`Periode ${closeMonth} Sudah Dikunci`, `Period ${closeMonth} Already Locked`)
                  : t(`Tutup Buku & Kunci ${closeMonth}`, `Close & Lock ${closeMonth}`)}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="mb-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {t('Riwayat Periode Terkunci', 'Locked Periods History')}
            </div>
            {periods.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-300 p-4 text-xs text-slate-500 dark:border-zinc-700 dark:text-slate-400">
                {t('Belum ada periode yang ditutup.', 'No closed periods yet.')}
              </div>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {[...periods]
                  .sort((a, b) => b.periodMonth.localeCompare(a.periodMonth))
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/60"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          <span>{p.periodMonth}</span>
                          <span
                            className={`text-[10.5px] font-semibold ${
                              p.status === 'Closed'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {p.status === 'Closed' ? t('Terkunci', 'Locked') : t('Dibuka', 'Reopened')}
                          </span>
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {p.closedBy} · {formatCurrencyIdr(p.netIncomeClosed)}
                        </div>
                      </div>
                      {p.status === 'Closed' && (
                        <button
                          type="button"
                          onClick={() => {
                            setReopenTarget(p);
                            setReopenReason('');
                          }}
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                        >
                          <LockOpen className="h-3 w-3" />
                          {t('Buka', 'Reopen')}
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Opening Balance Card */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3 dark:border-zinc-800">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              <TrendingUp className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              {t('Input Saldo Awal Neraca (Opening Balance)', 'Opening Balance Sheet Entry')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {t(
                'Masukkan saldo awal Aset, Kewajiban, dan Ekuitas untuk migrasi dari pembukuan lama. Total Debit & Kredit wajib seimbang.',
                'Enter opening Asset, Liability, and Equity balances to migrate from prior books. Debit & Credit totals must match.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={obDate}
              onChange={(e) => setObDate(e.target.value)}
              className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <button
              type="button"
              onClick={handlePostOpeningBalance}
              disabled={obTotals.debit <= 0 || obTotals.diff > 1}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {t('Posting Saldo Awal', 'Post Opening Balance')}
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3.5 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span>
              {t('Total Debit:', 'Total Debit:')}{' '}
              <strong className="text-zinc-900 dark:text-zinc-100">{formatCurrencyIdr(obTotals.debit)}</strong>
            </span>
            <span>
              {t('Total Kredit:', 'Total Credit:')}{' '}
              <strong className="text-zinc-900 dark:text-zinc-100">{formatCurrencyIdr(obTotals.credit)}</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5 font-semibold">
            {obTotals.debit === 0 && obTotals.credit === 0 ? (
              <span className="text-slate-500">{t('Belum ada nilai diisi', 'No amounts entered yet')}</span>
            ) : obTotals.diff <= 1 ? (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t('Seimbang (Balance)', 'Balanced')}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                <AlertTriangle className="h-3.5 w-3.5" />
                {t('Selisih:', 'Diff:')} {formatCurrencyIdr(obTotals.diff)}
              </span>
            )}
          </div>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 text-slate-500 dark:border-zinc-800 dark:text-slate-400">
                <th className="py-2 pr-3 font-semibold">{t('Kode', 'Code')}</th>
                <th className="py-2 pr-3 font-semibold">{t('Nama Akun', 'Account Name')}</th>
                <th className="py-2 pr-3 font-semibold">{t('Kelompok', 'Group')}</th>
                <th className="py-2 pr-3 text-right font-semibold">{t('Saldo Awal Debit', 'Opening Debit')}</th>
                <th className="py-2 text-right font-semibold">{t('Saldo Awal Kredit', 'Opening Credit')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {balanceAccounts.map((acc) => {
                const row = obValues[acc.id] ?? { debit: '', credit: '' };
                return (
                  <tr key={acc.id}>
                    <td className="py-2 pr-3 font-mono text-zinc-700 dark:text-zinc-300">{acc.code}</td>
                    <td className="py-2 pr-3 font-medium text-zinc-900 dark:text-zinc-100">{acc.name}</td>
                    <td className="py-2 pr-3 text-slate-500 dark:text-slate-400">{acc.groupLabel}</td>
                    <td className="py-1.5 pr-3 text-right">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.debit}
                        onChange={(e) =>
                          setObValues((prev) => ({
                            ...prev,
                            [acc.id]: { debit: e.target.value, credit: e.target.value ? '' : row.credit },
                          }))
                        }
                        placeholder="0"
                        className="h-8 w-36 rounded-lg border border-zinc-200 bg-white px-2 text-right tabular-nums text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      />
                    </td>
                    <td className="py-1.5 text-right">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.credit}
                        onChange={(e) =>
                          setObValues((prev) => ({
                            ...prev,
                            [acc.id]: { debit: e.target.value ? '' : row.debit, credit: e.target.value },
                          }))
                        }
                        placeholder="0"
                        className="h-8 w-36 rounded-lg border border-zinc-200 bg-white px-2 text-right tabular-nums text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reopen Period Modal */}
      {reopenTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {t(`Buka Kembali Periode ${reopenTarget.periodMonth}`, `Reopen Period ${reopenTarget.periodMonth}`)}
              </h3>
              <button
                type="button"
                onClick={() => setReopenTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              {t(
                'Masukkan alasan membuka kembali periode ini untuk jejak audit. Jurnal penutup terkait akan dibalik otomatis.',
                'Enter the reason for reopening this period for audit trail. Its closing journal will be reversed automatically.'
              )}
            </p>
            <textarea
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              rows={3}
              placeholder={t('Contoh: koreksi faktur pajak supplier terlambat masuk', 'Example: late supplier tax invoice adjustment')}
              className="mt-3 w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReopenTarget(null)}
                className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-200"
              >
                {t('Batal', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!reopenReason.trim()) return;
                  onReopenPeriod(reopenTarget.id, reopenReason.trim());
                  setReopenTarget(null);
                  onToast(
                    'ok',
                    t(
                      `Periode ${reopenTarget.periodMonth} dibuka kembali.`,
                      `Period ${reopenTarget.periodMonth} reopened.`
                    )
                  );
                }}
                disabled={!reopenReason.trim()}
                className="h-9 rounded-xl bg-amber-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-amber-600 disabled:opacity-50"
              >
                {t('Konfirmasi Buka', 'Confirm Reopen')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function CashFlowReportSection({ data }: { data: CashFlowStatement }) {
  const { t } = useI18n();
  const renderBlock = (
    title: string,
    items: Array<{ label: string; amount: number }>,
    subtotalLabel: string,
    subtotal: number
  ) => (
    <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
        {title}
      </div>
      {items.length === 0 ? (
        <div className="py-1 text-xs text-slate-400">
          {t('Tidak ada arus kas pada aktivitas ini.', 'No cash movement in this activity.')}
        </div>
      ) : (
        <div className="space-y-1.5">
          {items.map((item) => (
            <div key={item.label} className="flex items-center justify-between text-xs">
              <span className="text-zinc-700 dark:text-zinc-300">{item.label}</span>
              <span
                className={`tabular-nums font-medium ${
                  item.amount >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatCurrencyIdr(item.amount)}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="mt-2.5 flex items-center justify-between border-t border-zinc-200 pt-2 text-xs font-semibold dark:border-zinc-800">
        <span className="text-zinc-900 dark:text-zinc-100">{subtotalLabel}</span>
        <span className="tabular-nums text-zinc-900 dark:text-zinc-100">
          {formatCurrencyIdr(subtotal)}
        </span>
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-semibold dark:border-zinc-800 dark:bg-zinc-900">
        <span className="text-zinc-700 dark:text-zinc-300">
          {t('Saldo Kas & Bank Awal Periode', 'Opening Cash & Bank Balance')}
        </span>
        <span className="tabular-nums text-zinc-900 dark:text-zinc-100">
          {formatCurrencyIdr(data.openingCash)}
        </span>
      </div>
      {renderBlock(
        t('Arus Kas dari Aktivitas Operasi', 'Cash Flow from Operating Activities'),
        data.operatingItems,
        t('Arus Kas Bersih Operasi', 'Net Operating Cash Flow'),
        data.netOperating
      )}
      {renderBlock(
        t('Arus Kas dari Aktivitas Investasi', 'Cash Flow from Investing Activities'),
        data.investingItems,
        t('Arus Kas Bersih Investasi', 'Net Investing Cash Flow'),
        data.netInvesting
      )}
      {renderBlock(
        t('Arus Kas dari Aktivitas Pendanaan', 'Cash Flow from Financing Activities'),
        data.financingItems,
        t('Arus Kas Bersih Pendanaan', 'Net Financing Cash Flow'),
        data.netFinancing
      )}
      <div className="rounded-xl border border-brand-500/30 bg-brand-500/10 p-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs font-medium text-zinc-800 dark:text-zinc-200">
          <span>{t('Kenaikan / (Penurunan) Bersih Kas', 'Net Change in Cash')}</span>
          <span className="tabular-nums font-semibold">{formatCurrencyIdr(data.netChange)}</span>
        </div>
        <div className="flex items-center justify-between text-sm font-bold text-zinc-950 dark:text-white">
          <span>{t('Saldo Kas & Bank Akhir Periode', 'Ending Cash & Bank Balance')}</span>
          <span className="tabular-nums">{formatCurrencyIdr(data.endingCash)}</span>
        </div>
      </div>
    </div>
  );
}

export function ChangesInEquityReportSection({ data }: { data: ChangesInEquityStatement }) {
  const { t } = useI18n();
  const rows = [
    {
      label: t('Saldo Awal Periode', 'Beginning Balance'),
      cap: data.beginningCapital,
      ret: data.beginningRetainedEarnings,
      oth: data.beginningOtherEquity,
      tot: data.beginningTotal,
      bold: true,
    },
    {
      label: t('Tambahan Setoran Modal', 'Capital Contributions'),
      cap: data.capitalAdded,
      ret: 0,
      oth: 0,
      tot: data.capitalAdded,
      bold: false,
    },
    {
      label: t('Laba / (Rugi) Bersih Periode', 'Net Income / (Loss)'),
      cap: 0,
      ret: data.netIncomePeriod,
      oth: 0,
      tot: data.netIncomePeriod,
      bold: false,
    },
    {
      label: t('Prive / Dividen', 'Drawings / Dividends'),
      cap: 0,
      ret: 0,
      oth: data.drawingsDividends,
      tot: data.drawingsDividends,
      bold: false,
    },
    {
      label: t('Saldo Akhir Ekuitas', 'Ending Total Equity'),
      cap: data.endingCapital,
      ret: data.endingRetainedEarnings,
      oth: data.endingOtherEquity,
      tot: data.endingTotal,
      bold: true,
    },
  ];

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-xs">
        <thead>
          <tr className="border-b border-zinc-200 text-slate-500 dark:border-zinc-800 dark:text-slate-400">
            <th className="py-2.5 pr-3 font-semibold">{t('Komponen Ekuitas', 'Equity Component')}</th>
            <th className="py-2.5 px-3 text-right font-semibold">{t('Modal Disetor', 'Paid-In Capital')}</th>
            <th className="py-2.5 px-3 text-right font-semibold">{t('Laba Ditahan', 'Retained Earnings')}</th>
            <th className="py-2.5 px-3 text-right font-semibold">{t('Prive / Lainnya', 'Drawings / Other')}</th>
            <th className="py-2.5 pl-3 text-right font-semibold">{t('Total Ekuitas', 'Total Equity')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {rows.map((r) => (
            <tr
              key={r.label}
              className={r.bold ? 'bg-zinc-50 font-semibold text-zinc-900 dark:bg-zinc-950/60 dark:text-zinc-100' : 'text-zinc-700 dark:text-zinc-300'}
            >
              <td className="py-2.5 pr-3">{r.label}</td>
              <td className="py-2.5 px-3 text-right tabular-nums">{formatCurrencyIdr(r.cap)}</td>
              <td className="py-2.5 px-3 text-right tabular-nums">{formatCurrencyIdr(r.ret)}</td>
              <td className="py-2.5 px-3 text-right tabular-nums">{formatCurrencyIdr(r.oth)}</td>
              <td className="py-2.5 pl-3 text-right tabular-nums">{formatCurrencyIdr(r.tot)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function VoidJournalModal({
  journal,
  onCancel,
  onConfirm,
}: {
  journal: JournalEntry;
  onCancel: () => void;
  onConfirm: (reason: string, reversalDate: string) => void;
}) {
  const { t } = useI18n();
  const [reason, setReason] = useState('');
  const [reversalDate, setReversalDate] = useState(getLocalDateIso());

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <RotateCcw className="h-4 w-4 text-amber-600" />
            {t(`Void & Jurnal Pembalik: ${journal.journalNumber}`, `Void & Reverse: ${journal.journalNumber}`)}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1 text-slate-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
          {t(
            'Jurnal yang sudah Posted tidak dihapus permanen. Sistem akan menandai jurnal ini sebagai Void dan membuat jurnal pembalik otomatis (Debit/Kredit dibalik) agar jejak audit tetap utuh.',
            'Posted journals are not permanently deleted. The system marks this journal Void and creates a mirrored reversal journal to preserve the audit trail.'
          )}
        </p>
        <div className="mt-3 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
          <div className="font-medium text-zinc-900 dark:text-zinc-100">{journal.description}</div>
          <div className="mt-0.5 tabular-nums text-slate-500">
            {journal.entryDate} · {formatCurrencyIdr(journal.totalDebit)}
          </div>
        </div>
        <div className="mt-3">
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            {t('Tanggal Jurnal Pembalik', 'Reversal Entry Date')}
          </label>
          <input
            type="date"
            value={reversalDate}
            onChange={(e) => setReversalDate(e.target.value)}
            className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>
        <div className="mt-3">
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
            {t('Alasan Void / Koreksi', 'Void / Correction Reason')}
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder={t('Contoh: salah input akun beban atau duplikasi pencatatan', 'Example: wrong expense account or duplicate entry')}
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-200"
          >
            {t('Batal', 'Cancel')}
          </button>
          <button
            type="button"
            disabled={!reason.trim()}
            onClick={() => onConfirm(reason.trim(), reversalDate)}
            className="h-9 rounded-xl bg-amber-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-amber-600 disabled:opacity-50"
          >
            {t('Void & Buat Pembalik', 'Void & Reverse')}
          </button>
        </div>
      </div>
    </div>
  );
}
