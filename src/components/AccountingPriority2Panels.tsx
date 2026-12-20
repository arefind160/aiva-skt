import { FormEvent, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Unlink,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  AccountingAccountMapping,
  AccountingPeriodLock,
  BankStatementLine,
  CoaAccount,
  DepreciationMethod,
  FinanceAccount,
  FixedAssetRecord,
  FixedAssetStatus,
  JournalEntry,
} from '../types/vault';
import {
  buildBalancedLines,
  buildDepreciationJournalsForMonth,
  exportCsvRows,
  getAssetDepreciationSummary,
  isDateInLockedPeriod,
  isJournalActiveInLedger,
  resolveAccountingMapping,
} from '../utils/accountingHelpers';
import {
  downloadBankStatementTemplate,
  parseBankStatementFile,
} from '../utils/bankStatementImport';
import { useI18n } from '../utils/i18n';
import {
  formatCurrencyIdr,
  generateId,
  generateNextSequenceNumber,
  getLocalDateIso,
} from '../utils/storage';

const ASSET_CATEGORIES = [
  'Komputer & Server',
  'Perangkat Jaringan',
  'Peralatan Kantor',
  'Kendaraan Operasional',
  'Furniture & Lainnya',
];

export function BankReconciliationPanel({
  financeAccounts,
  coa,
  journals,
  statementLines,
  mapping,
  periods,
  currentUserName,
  onImportLines,
  onUpdateLine,
  onDeleteLine,
  onCreateAdjustmentJournal,
  onToast,
}: {
  financeAccounts: FinanceAccount[];
  coa: CoaAccount[];
  journals: JournalEntry[];
  statementLines: BankStatementLine[];
  mapping?: AccountingAccountMapping;
  periods: AccountingPeriodLock[];
  currentUserName: string;
  onImportLines: (lines: BankStatementLine[]) => void;
  onUpdateLine: (lineId: string, updater: (prev: BankStatementLine) => BankStatementLine) => void;
  onDeleteLine: (lineId: string) => void;
  onCreateAdjustmentJournal: (lineId: string, entry: JournalEntry) => void;
  onToast: (type: 'ok' | 'err', text: string) => void;
}) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const resolvedMapping = resolveAccountingMapping(mapping);
  const currentMonth = getLocalDateIso().slice(0, 7);

  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    financeAccounts[0]?.id ?? 'default'
  );
  const [periodMonth, setPeriodMonth] = useState<string>(currentMonth);
  const [adjustTarget, setAdjustTarget] = useState<BankStatementLine | null>(null);
  const [adjustCounterCoa, setAdjustCounterCoa] = useState<string>('6104');
  const [adjustDesc, setAdjustDesc] = useState<string>('');

  const targetCoaCode = useMemo(() => {
    if (selectedAccountId !== 'default' && resolvedMapping.cashAccountMap[selectedAccountId]) {
      return resolvedMapping.cashAccountMap[selectedAccountId];
    }
    return resolvedMapping.cashBankCode;
  }, [selectedAccountId, resolvedMapping]);

  const scopedLines = useMemo(
    () =>
      statementLines
        .filter((l) => l.financeAccountId === selectedAccountId)
        .filter((l) => periodMonth === 'all' || l.transactionDate.startsWith(periodMonth))
        .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate)),
    [statementLines, selectedAccountId, periodMonth]
  );

  const bookJournalsForBank = useMemo(() => {
    return journals
      .filter(isJournalActiveInLedger)
      .filter((j) => periodMonth === 'all' || j.entryDate.startsWith(periodMonth))
      .map((j) => {
        const cashDelta = j.lines
          .filter((l) => l.accountCode === targetCoaCode)
          .reduce((s, l) => s + (l.debit - l.credit), 0);
        return { journal: j, cashDelta: Math.round(cashDelta * 100) / 100 };
      })
      .filter((x) => Math.abs(x.cashDelta) >= 0.01);
  }, [journals, targetCoaCode, periodMonth]);

  const bookBalance = useMemo(() => {
    return journals
      .filter(isJournalActiveInLedger)
      .filter((j) => periodMonth === 'all' || j.entryDate.slice(0, 7) <= periodMonth)
      .reduce((sum, j) => {
        const delta = j.lines
          .filter((l) => l.accountCode === targetCoaCode)
          .reduce((s, l) => s + (l.debit - l.credit), 0);
        return sum + delta;
      }, 0);
  }, [journals, targetCoaCode, periodMonth]);

  const statementBalance = useMemo(() => {
    const withBal = scopedLines.filter((l) => typeof l.runningBalance === 'number');
    if (withBal.length > 0) return withBal[0].runningBalance ?? 0;
    return scopedLines.reduce((s, l) => s + l.amount, 0);
  }, [scopedLines]);

  const unmatchedCount = scopedLines.filter((l) => l.matchStatus === 'unmatched').length;
  const matchedCount = scopedLines.filter((l) => l.matchStatus !== 'unmatched').length;
  const diff = Math.round((statementBalance - bookBalance) * 100) / 100;

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = await parseBankStatementFile(file, selectedAccountId, currentUserName);
      if (parsed.length === 0) {
        onToast('err', t('Tidak ada baris mutasi valid ditemukan pada file.', 'No valid statement rows found in file.'));
        return;
      }
      onImportLines(parsed);
      onToast(
        'ok',
        t(
          `${parsed.length} baris mutasi rekening koran berhasil diimpor.`,
          `${parsed.length} bank statement lines imported.`
        )
      );
    } catch {
      onToast('err', t('Gagal membaca file CSV/Excel mutasi bank.', 'Failed to parse bank statement file.'));
    }
  };

  const handleAutoMatch = () => {
    const alreadyMatchedIds = new Set(
      statementLines
        .filter((l) => l.matchedJournalId)
        .map((l) => l.matchedJournalId as string)
    );
    let matches = 0;
    for (const line of scopedLines) {
      if (line.matchStatus !== 'unmatched') continue;
      const lineTime = new Date(`${line.transactionDate}T00:00:00`).getTime();
      const candidate = bookJournalsForBank.find((bj) => {
        if (alreadyMatchedIds.has(bj.journal.id)) return false;
        if (Math.abs(bj.cashDelta - line.amount) > 1) return false;
        const jTime = new Date(`${bj.journal.entryDate}T00:00:00`).getTime();
        return Math.abs(jTime - lineTime) <= 3 * 86400000;
      });
      if (candidate) {
        alreadyMatchedIds.add(candidate.journal.id);
        onUpdateLine(line.id, (prev) => ({
          ...prev,
          matchStatus: 'matched',
          matchedJournalId: candidate.journal.id,
        }));
        matches += 1;
      }
    }
    onToast(
      'ok',
      matches > 0
        ? t(`${matches} transaksi berhasil dicocokkan otomatis.`, `${matches} transactions auto-matched.`)
        : t('Tidak ada kecocokan baru ditemukan (±3 hari, nominal sama).', 'No new matches found (±3 days, exact amount).')
    );
  };

  const openAdjustModal = (line: BankStatementLine) => {
    setAdjustTarget(line);
    setAdjustDesc(line.description);
    setAdjustCounterCoa(line.amount < 0 ? '6104' : '4201');
  };

  const handleSubmitAdjustment = (e: FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const lock = isDateInLockedPeriod(adjustTarget.transactionDate, periods);
    if (lock) {
      onToast(
        'err',
        t(
          `Periode ${lock.periodMonth} sudah terkunci. Tidak bisa membuat jurnal penyesuaian.`,
          `Period ${lock.periodMonth} is locked.`
        )
      );
      return;
    }

    const absAmt = Math.abs(adjustTarget.amount);
    const bankCoa = coa.find((a) => a.code === targetCoaCode);
    const counterCoa = coa.find((a) => a.code === adjustCounterCoa);
    const isInflow = adjustTarget.amount >= 0;

    const lines = buildBalancedLines([
      {
        account: bankCoa,
        fallbackCode: targetCoaCode,
        fallbackName: 'Kas Bank Operasional',
        description: adjustDesc.trim() || adjustTarget.description,
        debit: isInflow ? absAmt : 0,
        credit: isInflow ? 0 : absAmt,
      },
      {
        account: counterCoa,
        fallbackCode: adjustCounterCoa,
        fallbackName: isInflow ? 'Pendapatan Lain-Lain' : 'Beban Administrasi Bank & Lain-Lain',
        description: adjustDesc.trim() || adjustTarget.description,
        debit: isInflow ? 0 : absAmt,
        credit: isInflow ? absAmt : 0,
      },
    ]);

    const now = new Date().toISOString();
    const entry: JournalEntry = {
      id: generateId('jrn'),
      journalNumber: generateNextSequenceNumber(
        'JRN-',
        journals.map((j) => j.journalNumber)
      ),
      entryDate: adjustTarget.transactionDate,
      description: `Penyesuaian Bank: ${adjustDesc.trim() || adjustTarget.description}`,
      sourceType: 'bank_adjustment',
      sourceId: adjustTarget.id,
      sourceRef: adjustTarget.referenceNo || 'RECON',
      lines,
      totalDebit: absAmt,
      totalCredit: absAmt,
      status: 'Posted',
      createdBy: currentUserName,
      approvedBy: currentUserName,
      approvedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    onCreateAdjustmentJournal(adjustTarget.id, entry);
    setAdjustTarget(null);
    onToast(
      'ok',
      t(
        `Jurnal penyesuaian ${entry.journalNumber} dibuat & mutasi ditandai cocok.`,
        `Adjustment journal ${entry.journalNumber} created & line reconciled.`
      )
    );
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedAccountId}
            onChange={(e) => setSelectedAccountId(e.target.value)}
            className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          >
            {financeAccounts.length === 0 ? (
              <option value="default">
                {t(`Kas/Bank Default (COA ${targetCoaCode})`, `Default Cash/Bank (COA ${targetCoaCode})`)}
              </option>
            ) : (
              financeAccounts.map((fa) => (
                <option key={fa.id} value={fa.id}>
                  {fa.name} ({resolvedMapping.cashAccountMap[fa.id] || resolvedMapping.cashBankCode})
                </option>
              ))
            )}
          </select>
          <input
            type="month"
            value={periodMonth === 'all' ? '' : periodMonth}
            onChange={(e) => setPeriodMonth(e.target.value || 'all')}
            className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
          <button
            type="button"
            onClick={() => setPeriodMonth('all')}
            className="h-9 rounded-xl border border-zinc-200 px-3 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
          >
            {t('Semua', 'All')}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => void downloadBankStatementTemplate()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          >
            <Download className="h-3.5 w-3.5" />
            {t('Template', 'Template')}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
          >
            <Upload className="h-3.5 w-3.5" />
            {t('Impor Mutasi', 'Import Statement')}
          </button>
          <button
            type="button"
            onClick={handleAutoMatch}
            disabled={unmatchedCount === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-40 dark:bg-zinc-800 dark:text-zinc-100"
          >
            <Wand2 className="h-3.5 w-3.5 text-brand-400" />
            {t('Auto-Match', 'Auto-Match')}
          </button>
          <button
            type="button"
            onClick={() =>
              exportCsvRows(
                `rekonsiliasi-bank-${periodMonth}`,
                ['Tanggal', 'Keterangan', 'Referensi', 'Nominal', 'Saldo Bank', 'Status'],
                scopedLines.map((l) => [
                  l.transactionDate,
                  l.description,
                  l.referenceNo,
                  l.amount,
                  l.runningBalance ?? '',
                  l.matchStatus,
                ])
              )
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-xs text-slate-500">{t(`Saldo Buku (COA ${targetCoaCode})`, `Book Balance (COA ${targetCoaCode})`)}</div>
          <div className="mt-1 font-display text-lg font-bold tabular-nums text-zinc-950 dark:text-white">
            {formatCurrencyIdr(bookBalance)}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-xs text-slate-500">{t('Saldo Rekening Koran', 'Bank Statement Balance')}</div>
          <div className="mt-1 font-display text-lg font-bold tabular-nums text-sky-700 dark:text-sky-400">
            {formatCurrencyIdr(statementBalance)}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-xs text-slate-500">{t('Selisih (Bank - Buku)', 'Difference (Bank - Book)')}</div>
          <div className={`mt-1 font-display text-lg font-bold tabular-nums ${Math.abs(diff) <= 1 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
            {formatCurrencyIdr(diff)}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-xs text-slate-500">{t('Status Pencocokan', 'Match Status')}</div>
          <div className="mt-1 text-sm font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
            <span className="text-emerald-700 dark:text-emerald-400">{matchedCount} {t('cocok', 'matched')}</span>
            {' · '}
            <span className="text-amber-700 dark:text-amber-400">{unmatchedCount} {t('belum', 'unmatched')}</span>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-zinc-100 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60">
            <tr>
              <th className="px-4 py-2.5">{t('Tanggal', 'Date')}</th>
              <th className="px-4 py-2.5">{t('Keterangan Mutasi', 'Statement Description')}</th>
              <th className="px-4 py-2.5 text-right">{t('Nominal', 'Amount')}</th>
              <th className="px-4 py-2.5">{t('Status', 'Status')}</th>
              <th className="px-4 py-2.5">{t('Jurnal Terkait', 'Matched Journal')}</th>
              <th className="px-4 py-2.5 text-right">{t('Aksi', 'Actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {scopedLines.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  {t(
                    'Belum ada mutasi rekening koran. Klik "Template" untuk contoh format lalu "Impor Mutasi" (.csv / .xlsx).',
                    'No bank statement lines yet. Download the template and import your .csv / .xlsx statement.'
                  )}
                </td>
              </tr>
            ) : (
              scopedLines.map((line) => {
                const matched = line.matchedJournalId
                  ? journals.find((j) => j.id === line.matchedJournalId)
                  : undefined;
                return (
                  <tr key={line.id}>
                    <td className="px-4 py-2.5 tabular-nums text-slate-600 dark:text-slate-400">
                      {line.transactionDate}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">{line.description}</div>
                      {line.referenceNo && (
                        <div className="font-mono text-[10.5px] text-slate-500">{line.referenceNo}</div>
                      )}
                    </td>
                    <td className={`px-4 py-2.5 text-right font-semibold tabular-nums ${line.amount >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {line.amount >= 0 ? '+' : ''}
                      {formatCurrencyIdr(line.amount)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                          line.matchStatus === 'matched'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : line.matchStatus === 'adjusted'
                              ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                              : 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                        }`}
                      >
                        {line.matchStatus === 'matched'
                          ? t('Cocok', 'Matched')
                          : line.matchStatus === 'adjusted'
                            ? t('Dijurnal', 'Adjusted')
                            : t('Belum Cocok', 'Unmatched')}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {matched ? (
                        <span className="font-mono text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">
                          {matched.journalNumber}
                        </span>
                      ) : line.matchStatus === 'unmatched' && bookJournalsForBank.length > 0 ? (
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            if (!e.target.value) return;
                            onUpdateLine(line.id, (prev) => ({
                              ...prev,
                              matchStatus: 'matched',
                              matchedJournalId: e.target.value,
                            }));
                          }}
                          className="h-7 max-w-[200px] rounded-lg border border-zinc-200 bg-zinc-50 px-2 text-[11px] dark:border-zinc-700 dark:bg-zinc-950"
                        >
                          <option value="">{t('Pilih jurnal...', 'Match journal...')}</option>
                          {bookJournalsForBank.map((bj) => (
                            <option key={bj.journal.id} value={bj.journal.id}>
                              {bj.journal.journalNumber} ({formatCurrencyIdr(bj.cashDelta)})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {line.matchStatus === 'unmatched' ? (
                          <button
                            type="button"
                            onClick={() => openAdjustModal(line)}
                            className="inline-flex h-7 items-center gap-1 rounded-lg bg-brand-500/15 px-2 text-[11px] font-semibold text-brand-800 hover:bg-brand-500/25 dark:text-brand-300"
                          >
                            <Link2 className="h-3 w-3" />
                            {t('Buat Jurnal', 'Adjust')}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateLine(line.id, (prev) => ({
                                ...prev,
                                matchStatus: 'unmatched',
                                matchedJournalId: null,
                              }))
                            }
                            className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 px-2 text-[11px] text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
                          >
                            <Unlink className="h-3 w-3" />
                            {t('Lepas', 'Unmatch')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteLine(line.id)}
                          className="rounded p-1 text-slate-400 hover:text-red-600"
                          title={t('Hapus', 'Delete')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Adjustment Journal Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSubmitAdjustment}
            className="w-full max-w-md space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {t('Buat Jurnal Penyesuaian Bank', 'Create Bank Adjustment Journal')}
              </h3>
              <button type="button" onClick={() => setAdjustTarget(null)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950">
              <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                {adjustTarget.transactionDate} · {formatCurrencyIdr(Math.abs(adjustTarget.amount))}
              </div>
              <div className="text-slate-500">
                {adjustTarget.amount >= 0
                  ? t(`Dr. Kas/Bank (${targetCoaCode}) / Cr. Akun Lawan`, `Dr. Cash/Bank (${targetCoaCode}) / Cr. Offset Account`)
                  : t(`Dr. Akun Lawan / Cr. Kas/Bank (${targetCoaCode})`, `Dr. Offset Account / Cr. Cash/Bank (${targetCoaCode})`)}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t('Akun COA Lawan', 'Offset COA Account')}
              </label>
              <select
                value={adjustCounterCoa}
                onChange={(e) => setAdjustCounterCoa(e.target.value)}
                className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
              >
                {coa.map((acc) => (
                  <option key={acc.id} value={acc.code}>
                    {acc.code} — {acc.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t('Keterangan Jurnal', 'Journal Description')}
              </label>
              <input
                required
                value={adjustDesc}
                onChange={(e) => setAdjustDesc(e.target.value)}
                className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="h-9 rounded-xl border border-zinc-200 px-4 text-xs dark:border-zinc-700"
              >
                {t('Batal', 'Cancel')}
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950"
              >
                {t('Posting & Cocokkan', 'Post & Match')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function FixedAssetsPanel({
  assets,
  coa,
  journals,
  periods,
  currentUserName,
  onSaveAsset,
  onDeleteAsset,
  onPostDepreciationJournals,
  onToast,
}: {
  assets: FixedAssetRecord[];
  coa: CoaAccount[];
  journals: JournalEntry[];
  periods: AccountingPeriodLock[];
  currentUserName: string;
  onSaveAsset: (asset: FixedAssetRecord) => void;
  onDeleteAsset: (assetId: string) => void;
  onPostDepreciationJournals: (entries: JournalEntry[]) => void;
  onToast: (type: 'ok' | 'err', text: string) => void;
}) {
  const { t } = useI18n();
  const todayIso = getLocalDateIso();
  const [depMonth, setDepMonth] = useState(todayIso.slice(0, 7));
  const [modalOpen, setModalOpen] = useState(false);
  const [scheduleAsset, setScheduleAsset] = useState<FixedAssetRecord | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [assetCode, setAssetCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState(ASSET_CATEGORIES[0]);
  const [acquisitionDate, setAcquisitionDate] = useState(todayIso);
  const [acquisitionCost, setAcquisitionCost] = useState('');
  const [salvageValue, setSalvageValue] = useState('0');
  const [usefulLifeMonths, setUsefulLifeMonths] = useState('48');
  const [method, setMethod] = useState<DepreciationMethod>('straight_line');
  const [assetAccCode, setAssetAccCode] = useState('1201');
  const [accumAccCode, setAccumAccCode] = useState('1209');
  const [expAccCode, setExpAccCode] = useState('6105');
  const [status, setStatus] = useState<FixedAssetStatus>('Aktif');
  const [notes, setNotes] = useState('');

  const totals = useMemo(() => {
    let cost = 0;
    let accum = 0;
    let nbv = 0;
    let activeCount = 0;
    for (const a of assets) {
      cost += a.acquisitionCost;
      const sum = getAssetDepreciationSummary(a, depMonth);
      accum += sum.accumulatedDepreciation;
      nbv += sum.bookValue;
      if (a.status === 'Aktif') activeCount += 1;
    }
    return { cost, accum, nbv, activeCount };
  }, [assets, depMonth]);

  const pendingDepJournals = useMemo(
    () => buildDepreciationJournalsForMonth(assets, depMonth, coa, journals, currentUserName),
    [assets, depMonth, coa, journals, currentUserName]
  );

  const openModal = (asset?: FixedAssetRecord) => {
    if (asset) {
      setEditingId(asset.id);
      setAssetCode(asset.assetCode);
      setName(asset.name);
      setCategory(asset.category);
      setAcquisitionDate(asset.acquisitionDate);
      setAcquisitionCost(String(asset.acquisitionCost));
      setSalvageValue(String(asset.salvageValue));
      setUsefulLifeMonths(String(asset.usefulLifeMonths));
      setMethod(asset.method);
      setAssetAccCode(asset.assetAccountCode);
      setAccumAccCode(asset.accumulatedAccountCode);
      setExpAccCode(asset.expenseAccountCode);
      setStatus(asset.status);
      setNotes(asset.notes);
    } else {
      setEditingId(null);
      setAssetCode(
        generateNextSequenceNumber(
          'FA-',
          assets.map((a) => a.assetCode)
        )
      );
      setName('');
      setCategory(ASSET_CATEGORIES[0]);
      setAcquisitionDate(todayIso);
      setAcquisitionCost('');
      setSalvageValue('0');
      setUsefulLifeMonths('48');
      setMethod('straight_line');
      setAssetAccCode('1201');
      setAccumAccCode('1209');
      setExpAccCode('6105');
      setStatus('Aktif');
      setNotes('');
    }
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cost = Math.max(0, Number(acquisitionCost) || 0);
    if (!name.trim() || cost <= 0) {
      onToast('err', t('Nama aset dan harga perolehan (>0) wajib diisi.', 'Asset name and positive cost are required.'));
      return;
    }
    const now = new Date().toISOString();
    onSaveAsset({
      id: editingId ?? generateId('fa'),
      assetCode: assetCode.trim() || generateNextSequenceNumber('FA-', assets.map((a) => a.assetCode)),
      name: name.trim(),
      category,
      acquisitionDate,
      acquisitionCost: cost,
      salvageValue: Math.max(0, Number(salvageValue) || 0),
      usefulLifeMonths: Math.max(1, Math.round(Number(usefulLifeMonths) || 48)),
      method,
      assetAccountCode: assetAccCode,
      accumulatedAccountCode: accumAccCode,
      expenseAccountCode: expAccCode,
      status,
      notes: notes.trim(),
      createdAt: editingId
        ? assets.find((a) => a.id === editingId)?.createdAt ?? now
        : now,
      updatedAt: now,
    });
    setModalOpen(false);
    onToast(
      'ok',
      t(`Aset tetap "${name.trim()}" disimpan.`, `Fixed asset "${name.trim()}" saved.`)
    );
  };

  const handlePostDepreciation = () => {
    const lock = isDateInLockedPeriod(`${depMonth}-01`, periods);
    if (lock) {
      onToast('err', t(`Periode ${lock.periodMonth} terkunci.`, `Period ${lock.periodMonth} is locked.`));
      return;
    }
    if (pendingDepJournals.length === 0) {
      onToast('ok', t(`Penyusutan periode ${depMonth} sudah ter-posting semua.`, `All depreciation for ${depMonth} is already posted.`));
      return;
    }
    onPostDepreciationJournals(pendingDepJournals);
    onToast(
      'ok',
      t(
        `${pendingDepJournals.length} jurnal penyusutan bulan ${depMonth} berhasil diposting.`,
        `${pendingDepJournals.length} depreciation journals for ${depMonth} posted.`
      )
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            {t('Bulan Perhitungan:', 'Depreciation Month:')}
          </label>
          <input
            type="month"
            value={depMonth}
            onChange={(e) => setDepMonth(e.target.value)}
            className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePostDepreciation}
            disabled={pendingDepJournals.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-40 dark:bg-brand-500 dark:text-zinc-950"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t(
              `Post Penyusutan (${pendingDepJournals.length})`,
              `Post Depreciation (${pendingDepJournals.length})`
            )}
          </button>
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
          >
            <Plus className="h-3.5 w-3.5" />
            {t('Tambah Aset Tetap', 'Add Fixed Asset')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-xs text-slate-500">{t('Total Harga Perolehan', 'Total Acquisition Cost')}</div>
          <div className="mt-1 font-display text-lg font-bold tabular-nums text-zinc-950 dark:text-white">
            {formatCurrencyIdr(totals.cost)}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-xs text-slate-500">{t(`Akumulasi s/d ${depMonth}`, `Accumulated to ${depMonth}`)}</div>
          <div className="mt-1 font-display text-lg font-bold tabular-nums text-amber-700 dark:text-amber-400">
            {formatCurrencyIdr(totals.accum)}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-xs text-slate-500">{t('Nilai Buku Bersih (NBV)', 'Net Book Value (NBV)')}</div>
          <div className="mt-1 font-display text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatCurrencyIdr(totals.nbv)}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="text-xs text-slate-500">{t('Aset Aktif', 'Active Assets')}</div>
          <div className="mt-1 font-display text-lg font-bold tabular-nums text-zinc-950 dark:text-white">
            {totals.activeCount} / {assets.length}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-b border-zinc-100 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60">
            <tr>
              <th className="px-4 py-2.5">{t('Kode & Aset', 'Code & Asset')}</th>
              <th className="px-4 py-2.5">{t('Perolehan', 'Acquired')}</th>
              <th className="px-4 py-2.5">{t('Metode / Umur', 'Method / Life')}</th>
              <th className="px-4 py-2.5 text-right">{t('Harga Perolehan', 'Cost')}</th>
              <th className="px-4 py-2.5 text-right">{t('Beban / Bln', 'Monthly Dep.')}</th>
              <th className="px-4 py-2.5 text-right">{t('Akumulasi', 'Accumulated')}</th>
              <th className="px-4 py-2.5 text-right">{t('Nilai Buku', 'Book Value')}</th>
              <th className="px-4 py-2.5 text-right">{t('Aksi', 'Actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {assets.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                  <Building2 className="mx-auto mb-2 h-7 w-7 text-slate-400" />
                  {t(
                    'Belum ada aset tetap terdaftar. Tambahkan laptop, server, atau peralatan kantor untuk perhitungan penyusutan otomatis.',
                    'No fixed assets registered yet. Add IT hardware, servers, or office equipment for automatic depreciation.'
                  )}
                </td>
              </tr>
            ) : (
              assets.map((asset) => {
                const dep = getAssetDepreciationSummary(asset, depMonth);
                return (
                  <tr key={asset.id}>
                    <td className="px-4 py-2.5">
                      <div className="font-mono text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                        {asset.assetCode}
                      </div>
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">{asset.name}</div>
                      <div className="text-[11px] text-slate-500">{asset.category}</div>
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-slate-600 dark:text-slate-400">
                      {asset.acquisitionDate}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                      <div>
                        {asset.method === 'straight_line'
                          ? t('Garis Lurus', 'Straight-Line')
                          : t('Saldo Menurun Ganda', 'Double-Declining')}
                      </div>
                      <div className="text-[11px]">{asset.usefulLifeMonths} {t('bln', 'mo')}</div>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatCurrencyIdr(asset.acquisitionCost)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-medium text-amber-700 dark:text-amber-400">
                      {formatCurrencyIdr(dep.monthlyAmount)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatCurrencyIdr(dep.accumulatedDepreciation)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatCurrencyIdr(dep.bookValue)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setScheduleAsset(asset)}
                          className="rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200"
                          title={t('Lihat jadwal penyusutan', 'View depreciation schedule')}
                        >
                          <Calendar className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openModal(asset)}
                          className="rounded-lg border border-zinc-200 px-2 py-1 text-[11px] text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAsset(asset.id)}
                          className="rounded p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Fixed Asset Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSubmit}
            className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {editingId ? t('Edit Aset Tetap', 'Edit Fixed Asset') : t('Tambah Aset Tetap', 'Add Fixed Asset')}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Kode', 'Code')}</label>
                <input required value={assetCode} onChange={(e) => setAssetCode(e.target.value)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Nama Aset', 'Asset Name')}</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="MacBook Pro M3 / Server Rack" className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Kategori', 'Category')}</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950">
                  {ASSET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Tanggal Perolehan', 'Acquisition Date')}</label>
                <input type="date" required value={acquisitionDate} onChange={(e) => setAcquisitionDate(e.target.value)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Harga Perolehan', 'Cost (IDR)')}</label>
                <input type="number" required min="1" value={acquisitionCost} onChange={(e) => setAcquisitionCost(e.target.value)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Nilai Residu', 'Salvage Value')}</label>
                <input type="number" min="0" value={salvageValue} onChange={(e) => setSalvageValue(e.target.value)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Umur (bulan)', 'Life (months)')}</label>
                <input type="number" required min="1" value={usefulLifeMonths} onChange={(e) => setUsefulLifeMonths(e.target.value)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Metode Penyusutan', 'Method')}</label>
                <select value={method} onChange={(e) => setMethod(e.target.value as DepreciationMethod)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950">
                  <option value="straight_line">{t('Garis Lurus (Straight-Line)', 'Straight-Line')}</option>
                  <option value="double_declining">{t('Saldo Menurun Ganda', 'Double-Declining')}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Status', 'Status')}</label>
                <select value={status} onChange={(e) => setStatus(e.target.value as FixedAssetStatus)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950">
                  <option value="Aktif">{t('Aktif', 'Active')}</option>
                  <option value="Habis Disusutkan">{t('Habis Disusutkan', 'Fully Depreciated')}</option>
                  <option value="Dilepas">{t('Dilepas / Dijual', 'Disposed')}</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">{t('Akun Aset', 'Asset COA')}</label>
                <input value={assetAccCode} onChange={(e) => setAssetAccCode(e.target.value)} className="h-8 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">{t('Akumulasi Dep.', 'Accum. COA')}</label>
                <input value={accumAccCode} onChange={(e) => setAccumAccCode(e.target.value)} className="h-8 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">{t('Beban Dep.', 'Expense COA')}</label>
                <input value={expAccCode} onChange={(e) => setExpAccCode(e.target.value)} className="h-8 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
            </div>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('Catatan / nomor seri (opsional)', 'Notes / serial number (optional)')} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="h-9 rounded-xl border border-zinc-200 px-4 text-xs dark:border-zinc-700">{t('Batal', 'Cancel')}</button>
              <button type="submit" className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950">{t('Simpan Aset', 'Save Asset')}</button>
            </div>
          </form>
        </div>
      )}

      {/* Depreciation Schedule Modal */}
      {scheduleAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {t('Jadwal Penyusutan:', 'Depreciation Schedule:')} {scheduleAsset.name}
                </h3>
                <div className="text-xs text-slate-500">
                  {scheduleAsset.assetCode} · {formatCurrencyIdr(scheduleAsset.acquisitionCost)} · {scheduleAsset.usefulLifeMonths} {t('bulan', 'months')}
                </div>
              </div>
              <button type="button" onClick={() => setScheduleAsset(null)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div className="mt-3 flex-1 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-zinc-50 text-[11px] font-semibold uppercase text-slate-500 dark:bg-zinc-950">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">{t('Periode', 'Period')}</th>
                    <th className="px-3 py-2 text-right">{t('Penyusutan', 'Depreciation')}</th>
                    <th className="px-3 py-2 text-right">{t('Akumulasi', 'Accumulated')}</th>
                    <th className="px-3 py-2 text-right">{t('Nilai Buku', 'Book Value')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {getAssetDepreciationSummary(scheduleAsset, depMonth).schedule.map((row) => (
                    <tr key={row.monthIndex} className={row.periodMonth === depMonth ? 'bg-brand-500/10 font-semibold' : ''}>
                      <td className="px-3 py-2 tabular-nums text-slate-500">{row.monthIndex}</td>
                      <td className="px-3 py-2 tabular-nums">
                        {row.periodMonth}
                        {row.periodMonth === depMonth && (
                          <CheckCircle2 className="ml-1.5 inline h-3 w-3 text-brand-600" />
                        )}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatCurrencyIdr(row.depreciationAmount)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatCurrencyIdr(row.accumulatedDepreciation)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatCurrencyIdr(row.bookValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
