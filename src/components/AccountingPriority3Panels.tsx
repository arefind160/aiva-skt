import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Coins,
  Download,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AccountBudgetItem,
  ClientInvoice,
  CoaAccount,
  CompanyEntity,
  CurrencyRateItem,
  FinanceTransaction,
  JournalEntry,
  PartReplacementLog,
  RecurringJournalFrequency,
  RecurringJournalLineTemplate,
  RecurringJournalTemplate,
  ServiceProject,
} from '../types/vault';
import {
  buildStarterCoaAccounts,
  exportCsvRows,
} from '../utils/accountingHelpers';
import {
  advanceRecurringDate,
  buildJournalFromRecurring,
  buildStarterCurrencyRates,
  computeBudgetVsActual,
  computeCostCenterProfitability,
  computeFxRevaluation,
  getDueRecurringTemplates,
} from '../utils/accountingPriority3';
import { useI18n } from '../utils/i18n';
import {
  formatCurrencyIdr,
  generateId,
  generateNextSequenceNumber,
  getLocalDateIso,
} from '../utils/storage';
import { InlineClientFilter } from './InlineClientFilter';

function makeEmptyLine(coa: CoaAccount[]): RecurringJournalLineTemplate {
  const first = coa[0];
  return {
    id: generateId('rjl'),
    accountId: first?.id ?? '',
    accountCode: first?.code ?? '',
    accountName: first?.name ?? '',
    description: '',
    debit: 0,
    credit: 0,
  };
}

/* ==========================================================================
 * 1. JURNAL BERULANG (fin_acc_recurring)
 * ========================================================================== */
export function RecurringJournalsView({
  templates,
  coa,
  companies,
  projects,
  existingJournals,
  currentUserName,
  onSaveTemplate,
  onDeleteTemplate,
  onRunDueTemplates,
  onEnsureStarterCoa,
}: {
  templates: RecurringJournalTemplate[];
  coa: CoaAccount[];
  companies: CompanyEntity[];
  projects: ServiceProject[];
  existingJournals: JournalEntry[];
  currentUserName: string;
  onSaveTemplate: (tpl: RecurringJournalTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onRunDueTemplates: (
    journals: JournalEntry[],
    updatedTemplates: RecurringJournalTemplate[]
  ) => void;
  onEnsureStarterCoa: (nextCoa: CoaAccount[]) => void;
}) {
  const { t } = useI18n();
  const todayIso = getLocalDateIso();
  const [search, setSearch] = useState('');
  const [freqFilter, setFreqFilter] = useState<'all' | RecurringJournalFrequency>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'due'>('all');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState<RecurringJournalFrequency>('Bulanan');
  const [nextRunDate, setNextRunDate] = useState(todayIso);
  const [autoPost, setAutoPost] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [companyId, setCompanyId] = useState<string>('');
  const [projectId, setProjectId] = useState<string>('');
  const [lines, setLines] = useState<RecurringJournalLineTemplate[]>([]);

  const activeCoa = useMemo(() => coa.filter((a) => a.isActive !== false), [coa]);
  const dueTemplates = useMemo(
    () => getDueRecurringTemplates(templates, todayIso),
    [templates, todayIso]
  );

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p.title])), [projects]);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (freqFilter !== 'all' && tpl.frequency !== freqFilter) return false;
      if (statusFilter === 'active' && !tpl.isActive) return false;
      if (statusFilter === 'inactive' && tpl.isActive) return false;
      if (statusFilter === 'due' && !(tpl.isActive && tpl.nextRunDate <= todayIso)) return false;
      if (q) {
        const hay = [
          tpl.name,
          tpl.description,
          tpl.frequency,
          tpl.companyId ? companyMap.get(tpl.companyId) ?? '' : '',
          tpl.projectId ? projectMap.get(tpl.projectId) ?? '' : '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [templates, freqFilter, statusFilter, search, todayIso, companyMap, projectMap]);

  const totalScheduledValue = useMemo(
    () =>
      templates
        .filter((tpl) => tpl.isActive)
        .reduce((sum, tpl) => sum + tpl.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0), 0),
    [templates]
  );

  const lineDebitTotal = useMemo(
    () => lines.reduce((s, l) => s + (Number(l.debit) || 0), 0),
    [lines]
  );
  const lineCreditTotal = useMemo(
    () => lines.reduce((s, l) => s + (Number(l.credit) || 0), 0),
    [lines]
  );
  const isBalanced =
    lineDebitTotal > 0 && Math.abs(lineDebitTotal - lineCreditTotal) <= 1;

  const openNewEditor = () => {
    const pool = activeCoa.length > 0 ? activeCoa : coa;
    setEditingId(null);
    setName('');
    setDescription('');
    setFrequency('Bulanan');
    setNextRunDate(todayIso);
    setAutoPost(false);
    setIsActive(true);
    setCompanyId('');
    setProjectId('');
    setLines([makeEmptyLine(pool), makeEmptyLine(pool)]);
    setEditorOpen(true);
    setFeedback(null);
  };

  const openEditEditor = (tpl: RecurringJournalTemplate) => {
    setEditingId(tpl.id);
    setName(tpl.name);
    setDescription(tpl.description);
    setFrequency(tpl.frequency);
    setNextRunDate(tpl.nextRunDate);
    setAutoPost(tpl.autoPost);
    setIsActive(tpl.isActive);
    setCompanyId(tpl.companyId ?? '');
    setProjectId(tpl.projectId ?? '');
    setLines(tpl.lines.map((l) => ({ ...l })));
    setEditorOpen(true);
    setFeedback(null);
  };

  const updateLine = (idx: number, patch: Partial<RecurringJournalLineTemplate>) => {
    setLines((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if (patch.accountCode !== undefined) {
          const acc = coa.find((a) => a.code === patch.accountCode);
          if (acc) {
            next.accountId = acc.id;
            next.accountCode = acc.code;
            next.accountName = acc.name;
          }
        }
        return next;
      })
    );
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFeedback({ kind: 'err', text: t('Nama template wajib diisi.', 'Template name is required.') });
      return;
    }
    const validLines = lines.filter((l) => (Number(l.debit) || 0) > 0 || (Number(l.credit) || 0) > 0);
    if (validLines.length < 2 || !isBalanced) {
      setFeedback({
        kind: 'err',
        text: t(
          'Minimal 2 baris akun dan total Debit harus sama dengan Kredit.',
          'At least 2 account lines are required and total Debit must equal Credit.'
        ),
      });
      return;
    }
    const now = new Date().toISOString();
    const existing = editingId ? templates.find((x) => x.id === editingId) : undefined;
    const saved: RecurringJournalTemplate = {
      id: editingId ?? generateId('rec'),
      name: name.trim(),
      description: description.trim(),
      frequency,
      nextRunDate,
      isActive,
      autoPost,
      companyId: companyId || null,
      projectId: projectId || null,
      lines: validLines.map((l) => ({
        ...l,
        debit: Math.max(0, Number(l.debit) || 0),
        credit: Math.max(0, Number(l.credit) || 0),
      })),
      lastRunAt: existing?.lastRunAt ?? null,
      lastJournalId: existing?.lastJournalId ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    onSaveTemplate(saved);
    setEditorOpen(false);
    setFeedback({
      kind: 'ok',
      text: t(`Template "${saved.name}" berhasil disimpan.`, `Template "${saved.name}" saved.`),
    });
  };

  const executeTemplates = (targets: RecurringJournalTemplate[]) => {
    if (targets.length === 0) return;
    const now = new Date().toISOString();
    const createdJournals: JournalEntry[] = [];
    const updatedTemplates: RecurringJournalTemplate[] = [];
    const usedNumbers = existingJournals.map((j) => j.journalNumber);

    for (const tpl of targets) {
      const res = buildJournalFromRecurring(tpl, usedNumbers, currentUserName, todayIso);
      if (!res.journal) continue;
      usedNumbers.push(res.journal.journalNumber);
      createdJournals.push(res.journal);
      updatedTemplates.push({
        ...tpl,
        lastRunAt: now,
        lastJournalId: res.journal.id,
        nextRunDate: advanceRecurringDate(tpl.nextRunDate, tpl.frequency),
        updatedAt: now,
      });
    }

    if (createdJournals.length === 0) {
      setFeedback({
        kind: 'err',
        text: t(
          'Tidak ada jurnal yang dapat dibuat. Periksa keseimbangan Debit/Kredit template.',
          'No journals could be generated. Check template Debit/Credit balance.'
        ),
      });
      return;
    }

    onRunDueTemplates(createdJournals, updatedTemplates);
    setFeedback({
      kind: 'ok',
      text: t(
        `${createdJournals.length} jurnal berulang berhasil dibuat dan jadwal berikutnya telah dimajukan.`,
        `${createdJournals.length} recurring journal(s) created and next run dates advanced.`
      ),
    });
  };

  const handleExportCsv = () => {
    exportCsvRows(
      `jurnal-berulang-${todayIso}`,
      ['Nama', 'Frekuensi', 'Jadwal Berikutnya', 'Status', 'Auto-Post', 'Klien', 'Proyek', 'Nilai Debit'],
      filteredTemplates.map((tpl) => [
        tpl.name,
        tpl.frequency,
        tpl.nextRunDate,
        tpl.isActive ? 'Aktif' : 'Nonaktif',
        tpl.autoPost ? 'Ya' : 'Draft',
        tpl.companyId ? companyMap.get(tpl.companyId) ?? '-' : '-',
        tpl.projectId ? projectMap.get(tpl.projectId) ?? '-' : '-',
        tpl.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0),
      ])
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Portal Finance', 'Finance Portal')}</span>
              <span aria-hidden="true">·</span>
              <span>{t('Akuntansi & Pajak', 'Accounting & Tax')}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{templates.length} {t('Template', 'Templates')}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Jurnal Berulang', 'Recurring Journals')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Otomasi jurnal rutin bulanan, triwulan, atau tahunan seperti sewa kantor, langganan SaaS, dan amortisasi.',
                'Automate monthly, quarterly, or annual recurring entries such as office rent, SaaS subscriptions, and amortization.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {coa.length === 0 && (
              <button
                type="button"
                onClick={() => onEnsureStarterCoa(buildStarterCoaAccounts([]))}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3.5 text-xs font-semibold text-brand-700 hover:bg-brand-500/20 dark:text-brand-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t('Muat COA Dasar', 'Load Starter COA')}
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredTemplates.length === 0}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Download className="h-3.5 w-3.5" />
              {t('Export CSV', 'Export CSV')}
            </button>
            <button
              type="button"
              onClick={() => executeTemplates(dueTemplates)}
              disabled={dueTemplates.length === 0}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-600/40 bg-emerald-500/10 px-3.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-50 dark:text-emerald-300"
            >
              <Play className="h-3.5 w-3.5" />
              {t(`Jalankan Jatuh Tempo (${dueTemplates.length})`, `Run Due (${dueTemplates.length})`)}
            </button>
            <button
              type="button"
              onClick={openNewEditor}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-400"
            >
              <Plus className="h-4 w-4" />
              {t('Tambah Template', 'New Template')}
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
              feedback.kind === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="ml-3 opacity-70 hover:opacity-100">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Total Template', 'Total Templates')}
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {templates.length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Template Aktif', 'Active Templates')}
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {templates.filter((x) => x.isActive).length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Jatuh Tempo ≤ Hari Ini', 'Due ≤ Today')}
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {dueTemplates.length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Total Nilai Aktif / Siklus', 'Active Value / Cycle')}
            </div>
            <div className="mt-2 text-xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {formatCurrencyIdr(totalScheduledValue)}
            </div>
          </div>
        </div>

        {/* Inline Editor */}
        {editorOpen && (
          <form
            onSubmit={handleSave}
            className="space-y-4 rounded-2xl border border-brand-500/40 bg-white p-5 shadow-sm dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
              <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                <RefreshCw className="h-4 w-4 text-brand-500" />
                {editingId
                  ? t('Edit Template Jurnal Berulang', 'Edit Recurring Journal Template')
                  : t('Template Jurnal Berulang Baru', 'New Recurring Journal Template')}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  {t('Nama Template *', 'Template Name *')}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('Contoh: Sewa Kantor Bulanan', 'e.g. Monthly Office Rent')}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  {t('Frekuensi', 'Frequency')}
                </label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as RecurringJournalFrequency)}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                >
                  <option value="Bulanan">{t('Bulanan', 'Monthly')}</option>
                  <option value="Triwulan">{t('Triwulan', 'Quarterly')}</option>
                  <option value="Tahunan">{t('Tahunan', 'Annual')}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  {t('Jadwal Jalan Berikutnya', 'Next Run Date')}
                </label>
                <input
                  type="date"
                  required
                  value={nextRunDate}
                  onChange={(e) => setNextRunDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
              <div className="md:col-span-3">
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  {t('Keterangan', 'Description')}
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t('Catatan atau referensi kontrak...', 'Notes or contract reference...')}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  {t('Cost Center Klien (Opsional)', 'Client Cost Center (Optional)')}
                </label>
                <select
                  value={companyId}
                  onChange={(e) => setCompanyId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                >
                  <option value="">{t('— Umum / Internal —', '— General / Internal —')}</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  {t('Cost Center Proyek (Opsional)', 'Project Cost Center (Optional)')}
                </label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                >
                  <option value="">{t('— Tanpa Proyek —', '— No Project —')}</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.projectCode} · {p.title}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-5">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={autoPost}
                    onChange={(e) => setAutoPost(e.target.checked)}
                    className="h-4 w-4 accent-brand-500"
                  />
                  {t('Langsung Posted', 'Auto-Post')}
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 accent-brand-500"
                  />
                  {t('Aktif', 'Active')}
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {t('Baris Akun Debit / Kredit', 'Debit / Credit Account Lines')}
                </span>
                <button
                  type="button"
                  onClick={() => setLines((prev) => [...prev, makeEmptyLine(activeCoa.length > 0 ? activeCoa : coa)])}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('Tambah Baris', 'Add Line')}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                    <tr>
                      <th className="py-2 pr-2">{t('Akun COA', 'COA Account')}</th>
                      <th className="py-2 pr-2">{t('Catatan Baris', 'Line Memo')}</th>
                      <th className="w-36 py-2 pr-2 text-right">{t('Debit (Rp)', 'Debit (IDR)')}</th>
                      <th className="w-36 py-2 pr-2 text-right">{t('Kredit (Rp)', 'Credit (IDR)')}</th>
                      <th className="w-10 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                    {lines.map((line, idx) => (
                      <tr key={line.id}>
                        <td className="py-2 pr-2">
                          <select
                            value={line.accountCode}
                            onChange={(e) => updateLine(idx, { accountCode: e.target.value })}
                            className="h-9 w-full min-w-[220px] rounded-lg border border-zinc-200 bg-white px-2 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                          >
                            {coa.length === 0 && <option value="">{t('Muat COA dulu', 'Load COA first')}</option>}
                            {coa.map((acc) => (
                              <option key={acc.id} value={acc.code}>
                                {acc.code} — {acc.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 pr-2">
                          <input
                            type="text"
                            value={line.description}
                            onChange={(e) => updateLine(idx, { description: e.target.value })}
                            placeholder={t('Keterangan opsional', 'Optional memo')}
                            className="h-9 w-full min-w-[160px] rounded-lg border border-zinc-200 bg-zinc-50/70 px-2.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={line.debit || ''}
                            onChange={(e) => updateLine(idx, { debit: Number(e.target.value) || 0 })}
                            className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-2.5 text-right tabular-nums text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={line.credit || ''}
                            onChange={(e) => updateLine(idx, { credit: Number(e.target.value) || 0 })}
                            className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-2.5 text-right tabular-nums text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                          />
                        </td>
                        <td className="py-2 text-center">
                          {lines.length > 2 && (
                            <button
                              type="button"
                              onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                              className="rounded-lg p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                <div className="flex flex-wrap items-center gap-4 tabular-nums">
                  <span>
                    {t('Total Debit', 'Total Debit')}: <strong>{formatCurrencyIdr(lineDebitTotal)}</strong>
                  </span>
                  <span>
                    {t('Total Kredit', 'Total Credit')}: <strong>{formatCurrencyIdr(lineCreditTotal)}</strong>
                  </span>
                </div>
                <span
                  className={`font-semibold ${
                    isBalanced ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {isBalanced ? t('Seimbang ✓', 'Balanced ✓') : t('Belum Seimbang', 'Out of Balance')}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="h-10 rounded-xl border border-zinc-200 px-4 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {t('Batal', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={!isBalanced}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-5 text-xs font-semibold text-zinc-950 hover:bg-brand-400 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {t('Simpan Template', 'Save Template')}
              </button>
            </div>
          </form>
        )}

        {/* Filter bar */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('Cari nama template, keterangan, klien, atau proyek...', 'Search template name, notes, client, or project...')}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <select
              value={freqFilter}
              onChange={(e) => setFreqFilter(e.target.value as 'all' | RecurringJournalFrequency)}
              className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">{t('Semua Frekuensi', 'All Frequencies')}</option>
              <option value="Bulanan">{t('Bulanan', 'Monthly')}</option>
              <option value="Triwulan">{t('Triwulan', 'Quarterly')}</option>
              <option value="Tahunan">{t('Tahunan', 'Annual')}</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive' | 'due')}
              className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">{t('Semua Status', 'All Statuses')}</option>
              <option value="due">{t('Jatuh Tempo', 'Due Now')}</option>
              <option value="active">{t('Aktif', 'Active')}</option>
              <option value="inactive">{t('Nonaktif', 'Inactive')}</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <section className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {filteredTemplates.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {t(
                'Belum ada template jurnal berulang. Klik "Tambah Template" untuk membuat jadwal otomatis.',
                'No recurring journal templates yet. Click "New Template" to schedule automatic entries.'
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50/70 font-semibold text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">{t('Template & Deskripsi', 'Template & Description')}</th>
                    <th className="px-4 py-3">{t('Frekuensi', 'Frequency')}</th>
                    <th className="px-4 py-3">{t('Jadwal Berikutnya', 'Next Run')}</th>
                    <th className="px-4 py-3">{t('Cost Center', 'Cost Center')}</th>
                    <th className="px-4 py-3 text-right">{t('Nominal', 'Amount')}</th>
                    <th className="px-4 py-3">{t('Mode / Status', 'Mode / Status')}</th>
                    <th className="px-4 py-3 text-right">{t('Aksi', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                  {filteredTemplates.map((tpl) => {
                    const amount = tpl.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
                    const isDue = tpl.isActive && tpl.nextRunDate <= todayIso;
                    return (
                      <tr key={tpl.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100">{tpl.name}</div>
                          {tpl.description && (
                            <div className="mt-0.5 text-[11px] text-slate-500">{tpl.description}</div>
                          )}
                          <div className="mt-1 text-[10px] text-zinc-400">
                            {tpl.lines.map((l) => l.accountCode).join(' · ')}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium text-zinc-700 dark:text-zinc-300">{tpl.frequency}</td>
                        <td className="px-4 py-3 tabular-nums">
                          <div className={isDue ? 'font-semibold text-amber-700 dark:text-amber-400' : 'text-zinc-700 dark:text-zinc-300'}>
                            {tpl.nextRunDate}
                          </div>
                          {tpl.lastRunAt && (
                            <div className="text-[10px] text-slate-400">
                              {t('Terakhir', 'Last')}: {tpl.lastRunAt.slice(0, 10)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[11px] text-zinc-600 dark:text-zinc-400">
                          <div>{tpl.companyId ? companyMap.get(tpl.companyId) ?? '-' : t('Internal', 'Internal')}</div>
                          {tpl.projectId && (
                            <div className="text-brand-600 dark:text-brand-400">{projectMap.get(tpl.projectId)}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {formatCurrencyIdr(amount)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1">
                            <span
                              className={`w-fit rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                tpl.isActive
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                              }`}
                            >
                              {tpl.isActive ? (isDue ? t('Jatuh Tempo', 'Due') : t('Aktif', 'Active')) : t('Nonaktif', 'Inactive')}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {tpl.autoPost ? 'Auto-Post' : 'Draft'}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => executeTemplates([tpl])}
                              title={t('Jalankan sekarang', 'Run now')}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                            >
                              <Play className="h-3 w-3" />
                              {t('Jalankan', 'Run')}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditEditor(tpl)}
                              className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTemplate(tpl.id)}
                              className="rounded-lg border border-zinc-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-zinc-700 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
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

/* ==========================================================================
 * 2. ANGGARAN & REALISASI (fin_acc_budget)
 * ========================================================================== */
export function BudgetVsActualView({
  coa,
  budgets,
  journals,
  onSaveBudget,
  onEnsureStarterCoa,
}: {
  coa: CoaAccount[];
  budgets: AccountBudgetItem[];
  journals: JournalEntry[];
  onSaveBudget: (item: AccountBudgetItem) => void;
  onEnsureStarterCoa: (nextCoa: CoaAccount[]) => void;
}) {
  const { t } = useI18n();
  const [periodMonth, setPeriodMonth] = useState(getLocalDateIso().slice(0, 7));
  const [typeFilter, setTypeFilter] = useState<'all' | 'revenue' | 'expense'>('all');
  const [search, setSearch] = useState('');
  const [draftAmounts, setDraftAmounts] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const rows = useMemo(
    () => computeBudgetVsActual(coa, budgets, journals, periodMonth),
    [coa, budgets, journals, periodMonth]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (typeFilter !== 'all' && r.accountType !== typeFilter) return false;
      if (q && !`${r.accountCode} ${r.accountName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, typeFilter, search]);

  const kpis = useMemo(() => {
    const expRows = rows.filter((r) => r.accountType === 'expense');
    const revRows = rows.filter((r) => r.accountType === 'revenue');
    const totalExpBudget = expRows.reduce((s, r) => s + r.budgetAmount, 0);
    const totalExpActual = expRows.reduce((s, r) => s + r.actualAmount, 0);
    const totalRevBudget = revRows.reduce((s, r) => s + r.budgetAmount, 0);
    const totalRevActual = revRows.reduce((s, r) => s + r.actualAmount, 0);
    return {
      totalExpBudget,
      totalExpActual,
      expRemaining: totalExpBudget - totalExpActual,
      totalRevBudget,
      totalRevActual,
    };
  }, [rows]);

  const handleSaveRow = (row: (typeof rows)[number]) => {
    const key = `${periodMonth}:${row.accountCode}`;
    const raw = draftAmounts[key];
    const value = raw !== undefined ? Math.max(0, Number(raw) || 0) : row.budgetAmount;
    const now = new Date().toISOString();
    onSaveBudget({
      id: row.budgetId ?? generateId('bdg'),
      accountId: row.accountId,
      accountCode: row.accountCode,
      periodMonth,
      budgetAmount: value,
      notes: row.notes,
      updatedAt: now,
    });
    setDraftAmounts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setSavedNotice(`${row.accountCode} — ${row.accountName}`);
    setTimeout(() => setSavedNotice(null), 2500);
  };

  const handleExportCsv = () => {
    exportCsvRows(
      `anggaran-vs-realisasi-${periodMonth}`,
      ['Kode Akun', 'Nama Akun', 'Tipe', 'Periode', 'Anggaran (Rp)', 'Realisasi (Rp)', 'Selisih (Rp)', 'Serapan (%)'],
      filteredRows.map((r) => [
        r.accountCode,
        r.accountName,
        r.accountType === 'revenue' ? 'Pendapatan' : 'Beban',
        periodMonth,
        r.budgetAmount,
        r.actualAmount,
        r.variance,
        r.utilizationPercent,
      ])
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Portal Finance', 'Finance Portal')}</span>
              <span aria-hidden="true">·</span>
              <span>{t('Akuntansi & Pajak', 'Accounting & Tax')}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{periodMonth}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Anggaran & Realisasi', 'Budget vs Actual')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Bandingkan pagu anggaran bulanan dengan realisasi jurnal Posted untuk setiap akun pendapatan dan beban.',
                'Compare monthly budget targets against Posted journal actuals for each revenue and expense account.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {coa.length === 0 && (
              <button
                type="button"
                onClick={() => onEnsureStarterCoa(buildStarterCoaAccounts([]))}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3.5 text-xs font-semibold text-brand-700 hover:bg-brand-500/20 dark:text-brand-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t('Muat COA Dasar', 'Load Starter COA')}
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Download className="h-3.5 w-3.5" />
              {t('Export CSV', 'Export CSV')}
            </button>
          </div>
        </div>

        {savedNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            {t(`Anggaran ${savedNotice} tersimpan.`, `Budget saved for ${savedNotice}.`)}
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Pagu Anggaran Beban', 'Expense Budget')}
            </div>
            <div className="mt-2 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(kpis.totalExpBudget)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Realisasi Beban', 'Expense Actual')}
            </div>
            <div className="mt-2 text-xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {formatCurrencyIdr(kpis.totalExpActual)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Sisa Pagu Beban', 'Remaining Budget')}
            </div>
            <div
              className={`mt-2 text-xl font-semibold tabular-nums ${
                kpis.expRemaining >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {formatCurrencyIdr(kpis.expRemaining)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Realisasi Pendapatan', 'Revenue Actual')}
            </div>
            <div className="mt-2 text-xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {formatCurrencyIdr(kpis.totalRevActual)}
            </div>
            <div className="mt-0.5 text-[11px] tabular-nums text-slate-500">
              {t('Target', 'Target')}: {formatCurrencyIdr(kpis.totalRevBudget)}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('Cari kode atau nama akun...', 'Search account code or name...')}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <input
              type="month"
              value={periodMonth}
              onChange={(e) => setPeriodMonth(e.target.value)}
              aria-label={t('Pilih bulan anggaran', 'Select budget month')}
              className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'revenue' | 'expense')}
              className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">{t('Semua Akun (L/R)', 'All P&L Accounts')}</option>
              <option value="revenue">{t('Pendapatan (4xxx)', 'Revenue (4xxx)')}</option>
              <option value="expense">{t('Beban & HPP (5xxx-6xxx)', 'Expenses & COGS (5xxx-6xxx)')}</option>
            </select>
          </div>
        </div>

        <section className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {filteredRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {t(
                'Belum ada akun Pendapatan/Beban di COA. Muat COA Dasar untuk mulai mengatur anggaran.',
                'No Revenue/Expense accounts in COA yet. Load Starter COA to begin budgeting.'
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50/70 font-semibold text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">{t('Akun', 'Account')}</th>
                    <th className="px-4 py-3">{t('Tipe', 'Type')}</th>
                    <th className="px-4 py-3 text-right">{t('Anggaran (Rp)', 'Budget (IDR)')}</th>
                    <th className="px-4 py-3 text-right">{t('Realisasi (Rp)', 'Actual (IDR)')}</th>
                    <th className="px-4 py-3 text-right">{t('Selisih (Rp)', 'Variance (IDR)')}</th>
                    <th className="w-44 px-4 py-3">{t('Serapan', 'Utilization')}</th>
                    <th className="px-4 py-3 text-right">{t('Simpan', 'Save')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                  {filteredRows.map((row) => {
                    const key = `${periodMonth}:${row.accountCode}`;
                    const displayVal = draftAmounts[key] ?? (row.budgetAmount ? String(row.budgetAmount) : '');
                    const isDirty = draftAmounts[key] !== undefined;
                    const overBudget = row.accountType === 'expense' && row.budgetAmount > 0 && row.actualAmount > row.budgetAmount;
                    return (
                      <tr key={row.accountCode} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <BarChart3 className="h-3.5 w-3.5 text-brand-500" />
                            <div>
                              <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                {row.accountCode} — {row.accountName}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              row.accountType === 'revenue'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {row.accountType === 'revenue' ? t('Pendapatan', 'Revenue') : t('Beban', 'Expense')}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={displayVal}
                            placeholder="0"
                            onChange={(e) =>
                              setDraftAmounts((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            className="h-8 w-36 rounded-lg border border-zinc-200 bg-zinc-50/70 px-2.5 text-right tabular-nums text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                          />
                        </td>
                        <td className="px-4 py-3 text-right font-medium tabular-nums text-zinc-800 dark:text-zinc-200">
                          {formatCurrencyIdr(row.actualAmount)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-semibold tabular-nums ${
                            row.variance >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {row.variance >= 0 ? '+' : ''}
                          {formatCurrencyIdr(row.variance)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                              <div
                                className={`h-full rounded-full ${
                                  overBudget
                                    ? 'bg-rose-500'
                                    : row.accountType === 'revenue'
                                      ? 'bg-emerald-500'
                                      : 'bg-brand-500'
                                }`}
                                style={{ width: `${Math.min(100, Math.max(0, row.utilizationPercent))}%` }}
                              />
                            </div>
                            <span className="w-11 text-right text-[11px] font-medium tabular-nums text-zinc-600 dark:text-zinc-400">
                              {row.utilizationPercent.toFixed(0)}%
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleSaveRow(row)}
                            disabled={!isDirty && row.budgetId !== null}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-500/90 px-2.5 text-[11px] font-semibold text-zinc-950 hover:bg-brand-400 disabled:opacity-40"
                          >
                            <Save className="h-3 w-3" />
                            {t('Simpan', 'Save')}
                          </button>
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

/* ==========================================================================
 * 3. LABA-RUGI KLIEN & PROYEK / COST CENTER (fin_acc_cost_center)
 * ========================================================================== */
export function CostCenterProfitabilityView({
  companies,
  projects,
  invoices,
  financeTransactions,
  replacementLogs,
  journals,
  activeCompanyId,
  onChangeActiveCompany,
}: {
  companies: CompanyEntity[];
  projects: ServiceProject[];
  invoices: ClientInvoice[];
  financeTransactions: FinanceTransaction[];
  replacementLogs: PartReplacementLog[];
  journals: JournalEntry[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
}) {
  const { t } = useI18n();
  const [periodMonth, setPeriodMonth] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'company' | 'project'>('company');
  const [search, setSearch] = useState('');

  const { companyRows, projectRows } = useMemo(
    () =>
      computeCostCenterProfitability({
        companies:
          activeCompanyId === 'all'
            ? companies
            : companies.filter((c) => c.id === activeCompanyId),
        projects:
          activeCompanyId === 'all'
            ? projects
            : projects.filter((p) => p.companyId === activeCompanyId),
        invoices:
          activeCompanyId === 'all'
            ? invoices
            : invoices.filter((i) => i.companyId === activeCompanyId),
        financeTransactions:
          activeCompanyId === 'all'
            ? financeTransactions
            : financeTransactions.filter((tx) => tx.companyId === activeCompanyId),
        replacementLogs:
          activeCompanyId === 'all'
            ? replacementLogs
            : replacementLogs.filter((r) => r.companyId === activeCompanyId),
        journals,
        periodMonth,
      }),
    [companies, projects, invoices, financeTransactions, replacementLogs, journals, periodMonth, activeCompanyId]
  );

  const activeRows = viewMode === 'company' ? companyRows : projectRows;

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeRows;
    return activeRows.filter((r) => `${r.code} ${r.name} ${r.subtitle}`.toLowerCase().includes(q));
  }, [activeRows, search]);

  const totals = useMemo(() => {
    const revenue = filteredRows.reduce((s, r) => s + r.revenue, 0);
    const cogs = filteredRows.reduce((s, r) => s + r.cogs, 0);
    const expense = filteredRows.reduce((s, r) => s + r.operatingExpense, 0);
    const netProfit = filteredRows.reduce((s, r) => s + r.netProfit, 0);
    const margin = revenue > 0 ? (netProfit / revenue) * 100 : 0;
    return { revenue, cogs, expense, netProfit, margin };
  }, [filteredRows]);

  const handleExportCsv = () => {
    exportCsvRows(
      `laba-rugi-${viewMode}-${periodMonth}`,
      ['Kode', 'Nama', 'Keterangan', 'Pendapatan', 'HPP Part', 'Beban BOP/Ops', 'Laba Kotor', 'Laba Bersih', 'Margin (%)'],
      filteredRows.map((r) => [
        r.code,
        r.name,
        r.subtitle,
        r.revenue,
        r.cogs,
        r.operatingExpense,
        r.grossProfit,
        r.netProfit,
        r.marginPercent,
      ])
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Portal Finance', 'Finance Portal')}</span>
              <span aria-hidden="true">·</span>
              <span>{t('Akuntansi & Pajak', 'Accounting & Tax')}</span>
              <span aria-hidden="true">·</span>
              <span>{t('Cost Center', 'Cost Center')}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Laba-Rugi Klien & Proyek', 'Client & Project P&L')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Analisis profitabilitas per perusahaan klien dan per proyek berdasarkan invoice, HPP spare part, BOP kunjungan, serta jurnal bertag cost center.',
                'Profitability breakdown per client company and project combining invoices, spare part COGS, visit BOP, and tagged journals.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Download className="h-3.5 w-3.5" />
              {t('Export CSV', 'Export CSV')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Total Pendapatan', 'Total Revenue')}
            </div>
            <div className="mt-2 text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatCurrencyIdr(totals.revenue)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('HPP & Beban BOP/Ops', 'COGS & Operating Cost')}
            </div>
            <div className="mt-2 text-xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {formatCurrencyIdr(totals.cogs + totals.expense)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Laba Bersih', 'Net Profit')}
            </div>
            <div
              className={`mt-2 text-xl font-semibold tabular-nums ${
                totals.netProfit >= 0
                  ? 'text-brand-700 dark:text-brand-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {formatCurrencyIdr(totals.netProfit)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Margin Bersih Rata-Rata', 'Average Net Margin')}
            </div>
            <div className="mt-2 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {totals.margin.toFixed(1)}%
            </div>
          </div>
        </div>

        {/* Inline Toolbar */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-700 dark:bg-zinc-950">
              <button
                type="button"
                onClick={() => setViewMode('company')}
                className={`h-8 rounded-lg px-3 text-xs font-semibold transition ${
                  viewMode === 'company'
                    ? 'bg-zinc-900 text-white dark:bg-brand-500 dark:text-zinc-950'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {t('Per Klien', 'By Client')} ({companyRows.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('project')}
                className={`h-8 rounded-lg px-3 text-xs font-semibold transition ${
                  viewMode === 'project'
                    ? 'bg-zinc-900 text-white dark:bg-brand-500 dark:text-zinc-950'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {t('Per Proyek', 'By Project')} ({projectRows.length})
              </button>
            </div>
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('Cari klien atau proyek...', 'Search client or project...')}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <InlineClientFilter
              companies={companies}
              value={activeCompanyId}
              onChange={onChangeActiveCompany}
            />
            <select
              value={periodMonth}
              onChange={(e) => setPeriodMonth(e.target.value)}
              className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">{t('Semua Periode', 'All Periods')}</option>
              {Array.from(
                new Set([
                  getLocalDateIso().slice(0, 7),
                  ...invoices.map((i) => (i.issueDate || '').slice(0, 7)).filter(Boolean),
                  ...financeTransactions.map((tx) => (tx.transactionDate || '').slice(0, 7)).filter(Boolean),
                ])
              )
                .sort((a, b) => b.localeCompare(a))
                .map((ym) => (
                  <option key={ym} value={ym}>{ym}</option>
                ))}
            </select>
          </div>
        </div>

        <section className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {filteredRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {t(
                'Belum ada transaksi pendapatan atau biaya untuk cost center ini.',
                'No revenue or cost transactions found for this cost center.'
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50/70 font-semibold text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">{viewMode === 'company' ? t('Perusahaan Klien', 'Client Company') : t('Proyek Layanan', 'Service Project')}</th>
                    <th className="px-4 py-3 text-right">{t('Pendapatan', 'Revenue')}</th>
                    <th className="px-4 py-3 text-right">{t('HPP Part', 'Part COGS')}</th>
                    <th className="px-4 py-3 text-right">{t('Beban BOP/Ops', 'BOP/Ops Cost')}</th>
                    <th className="px-4 py-3 text-right">{t('Laba Kotor', 'Gross Profit')}</th>
                    <th className="px-4 py-3 text-right">{t('Laba Bersih', 'Net Profit')}</th>
                    <th className="px-4 py-3 text-right">{t('Margin', 'Margin')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                  {filteredRows.map((row) => (
                    <tr key={row.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Briefcase className="h-3.5 w-3.5 text-brand-500" />
                          <div>
                            <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {row.name}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {row.code}{row.subtitle ? ` · ${row.subtitle}` : ''} · {row.invoiceCount} inv · {row.txCount} tx
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatCurrencyIdr(row.revenue)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                        {formatCurrencyIdr(row.cogs)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                        {formatCurrencyIdr(row.operatingExpense)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatCurrencyIdr(row.grossProfit)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold tabular-nums ${
                          row.netProfit >= 0
                            ? 'text-brand-700 dark:text-brand-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {formatCurrencyIdr(row.netProfit)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                            row.marginPercent >= 25
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : row.marginPercent >= 0
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {row.marginPercent.toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* ==========================================================================
 * 4. MULTI-CURRENCY & KURS (fin_acc_currency)
 * ========================================================================== */
export function MultiCurrencyFxView({
  rates,
  coa,
  existingJournals,
  currentUserName,
  onSaveRate,
  onDeleteRate,
  onBulkLoadRates,
  onCreateFxDraftJournal,
}: {
  rates: CurrencyRateItem[];
  coa: CoaAccount[];
  existingJournals: JournalEntry[];
  currentUserName: string;
  onSaveRate: (rate: CurrencyRateItem) => void;
  onDeleteRate: (id: string) => void;
  onBulkLoadRates: (nextRates: CurrencyRateItem[]) => void;
  onCreateFxDraftJournal: (entry: JournalEntry) => void;
}) {
  const { t } = useI18n();
  const todayIso = getLocalDateIso();
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Rate CRUD form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [rateToIdr, setRateToIdr] = useState('');
  const [notes, setNotes] = useState('');

  // Converter state
  const [convAmount, setConvAmount] = useState('1000');
  const [convFrom, setConvFrom] = useState('USD');
  const [convTo, setConvTo] = useState('IDR');

  // Revaluation state
  const [revalCode, setRevalCode] = useState('USD');
  const [revalPos, setRevalPos] = useState<'asset' | 'liability'>('asset');
  const [revalAmt, setRevalAmt] = useState('1000');
  const [revalBookRate, setRevalBookRate] = useState('15800');
  const [revalCurrentRate, setRevalCurrentRate] = useState('16200');
  const [revalDate, setRevalDate] = useState(todayIso);
  const [revalMonetaryCode, setRevalMonetaryCode] = useState('1102');
  const [revalGainCode, setRevalGainCode] = useState('4201');
  const [revalLossCode, setRevalLossCode] = useState('6104');

  const rateMap = useMemo(() => {
    const m = new Map<string, number>();
    m.set('IDR', 1);
    for (const r of rates) {
      if (r.rateToIdr > 0) m.set(r.code.toUpperCase(), r.rateToIdr);
    }
    return m;
  }, [rates]);

  const convertedValue = useMemo(() => {
    const amt = Math.max(0, Number(convAmount) || 0);
    const fromR = rateMap.get(convFrom.toUpperCase()) ?? 0;
    const toR = rateMap.get(convTo.toUpperCase()) ?? 0;
    if (!fromR || !toR) return 0;
    return (amt * fromR) / toR;
  }, [convAmount, convFrom, convTo, rateMap]);

  const revalResult = useMemo(
    () =>
      computeFxRevaluation(
        Number(revalAmt) || 0,
        Number(revalBookRate) || 0,
        Number(revalCurrentRate) || 0,
        revalPos
      ),
    [revalAmt, revalBookRate, revalCurrentRate, revalPos]
  );

  const handleSaveRate = (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    const numRate = Number(rateToIdr);
    if (!cleanCode || !name.trim() || !Number.isFinite(numRate) || numRate <= 0) {
      setFeedback({
        kind: 'err',
        text: t('Kode, nama mata uang, dan kurs (> 0) wajib diisi.', 'Code, currency name, and rate (> 0) are required.'),
      });
      return;
    }
    onSaveRate({
      id: editingId ?? generateId('fx'),
      code: cleanCode,
      name: name.trim(),
      rateToIdr: numRate,
      notes: notes.trim(),
      updatedAt: new Date().toISOString(),
    });
    setEditingId(null);
    setCode('');
    setName('');
    setRateToIdr('');
    setNotes('');
    setFeedback({
      kind: 'ok',
      text: t(`Kurs ${cleanCode} berhasil disimpan.`, `Rate for ${cleanCode} saved.`),
    });
  };

  const handleEditRate = (r: CurrencyRateItem) => {
    setEditingId(r.id);
    setCode(r.code);
    setName(r.name);
    setRateToIdr(String(r.rateToIdr));
    setNotes(r.notes ?? '');
  };

  const handleCreateDraft = () => {
    const diff = revalResult.gainLossIdr;
    if (Math.abs(diff) < 1) {
      setFeedback({
        kind: 'err',
        text: t('Selisih kurs bernilai nol, tidak ada jurnal yang perlu dibuat.', 'FX difference is zero, no journal needed.'),
      });
      return;
    }
    const absDiff = Math.abs(diff);
    const isGain = diff > 0;
    const monetaryAcc = coa.find((a) => a.code === revalMonetaryCode);
    const gainAcc = coa.find((a) => a.code === revalGainCode);
    const lossAcc = coa.find((a) => a.code === revalLossCode);
    const now = new Date().toISOString();
    const journalNumber = generateNextSequenceNumber(
      'JRN-',
      existingJournals.map((j) => j.journalNumber)
    );

    const debitMonetary = (revalPos === 'asset' && isGain) || (revalPos === 'liability' && !isGain);

    const entry: JournalEntry = {
      id: generateId('jrn'),
      journalNumber,
      entryDate: revalDate || todayIso,
      description: `Revaluasi Selisih Kurs ${revalCode} (${revalAmt} ${revalCode}: ${revalBookRate} → ${revalCurrentRate})`,
      sourceType: 'fx_revaluation',
      sourceId: null,
      sourceRef: `FX-${revalCode}-${revalDate}`,
      lines: [
        debitMonetary
          ? {
              id: generateId('jln'),
              accountId: monetaryAcc?.id ?? `auto-${revalMonetaryCode}`,
              accountCode: monetaryAcc?.code ?? revalMonetaryCode,
              accountName: monetaryAcc?.name ?? 'Akun Kas/Piutang/Hutang Valas',
              description: `Penyesuaian kurs ${revalCode}`,
              debit: absDiff,
              credit: 0,
            }
          : {
              id: generateId('jln'),
              accountId: isGain ? gainAcc?.id ?? `auto-${revalGainCode}` : lossAcc?.id ?? `auto-${revalLossCode}`,
              accountCode: isGain ? gainAcc?.code ?? revalGainCode : lossAcc?.code ?? revalLossCode,
              accountName: isGain
                ? gainAcc?.name ?? 'Laba Selisih Kurs'
                : lossAcc?.name ?? 'Rugi Selisih Kurs',
              description: `${isGain ? 'Laba' : 'Rugi'} selisih kurs belum terealisasi`,
              debit: absDiff,
              credit: 0,
            },
        debitMonetary
          ? {
              id: generateId('jln'),
              accountId: isGain ? gainAcc?.id ?? `auto-${revalGainCode}` : lossAcc?.id ?? `auto-${revalLossCode}`,
              accountCode: isGain ? gainAcc?.code ?? revalGainCode : lossAcc?.code ?? revalLossCode,
              accountName: isGain
                ? gainAcc?.name ?? 'Laba Selisih Kurs'
                : lossAcc?.name ?? 'Rugi Selisih Kurs',
              description: `${isGain ? 'Laba' : 'Rugi'} selisih kurs belum terealisasi`,
              debit: 0,
              credit: absDiff,
            }
          : {
              id: generateId('jln'),
              accountId: monetaryAcc?.id ?? `auto-${revalMonetaryCode}`,
              accountCode: monetaryAcc?.code ?? revalMonetaryCode,
              accountName: monetaryAcc?.name ?? 'Akun Kas/Piutang/Hutang Valas',
              description: `Penyesuaian kurs ${revalCode}`,
              debit: 0,
              credit: absDiff,
            },
      ],
      totalDebit: absDiff,
      totalCredit: absDiff,
      status: 'Draft',
      createdBy: currentUserName,
      createdAt: now,
      updatedAt: now,
    };

    onCreateFxDraftJournal(entry);
    setFeedback({
      kind: 'ok',
      text: t(
        `Jurnal Draft ${entry.journalNumber} (${formatCurrencyIdr(absDiff)}) berhasil dibuat di Jurnal Umum.`,
        `Draft journal ${entry.journalNumber} (${formatCurrencyIdr(absDiff)}) created in General Journal.`
      ),
    });
  };

  const currencyChoices = useMemo(
    () => ['IDR', ...rates.map((r) => r.code.toUpperCase())],
    [rates]
  );

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Portal Finance', 'Finance Portal')}</span>
              <span aria-hidden="true">·</span>
              <span>{t('Akuntansi & Pajak', 'Accounting & Tax')}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{rates.length} {t('Valas', 'Currencies')}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Multi-Currency & Kurs', 'Multi-Currency & FX Rates')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Kelola kurs mata uang asing terhadap IDR, konverter cepat, dan kalkulasi revaluasi selisih kurs ke jurnal Draft.',
                'Manage foreign exchange rates to IDR, quick currency conversion, and unrealized FX revaluation to Draft journals.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onBulkLoadRates(buildStarterCurrencyRates(rates))}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3.5 text-xs font-semibold text-brand-700 hover:bg-brand-500/20 dark:text-brand-300"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t('Muat Daftar Mata Uang Dasar', 'Load Starter Currencies')}
            </button>
            <button
              type="button"
              disabled={rates.length === 0}
              onClick={() =>
                exportCsvRows(
                  `kurs-valas-${todayIso}`,
                  ['Kode', 'Mata Uang', 'Kurs ke IDR', 'Diperbarui', 'Catatan'],
                  rates.map((r) => [r.code, r.name, r.rateToIdr, r.updatedAt.slice(0, 10), r.notes ?? ''])
                )
              }
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Download className="h-3.5 w-3.5" />
              {t('Export CSV', 'Export CSV')}
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
              feedback.kind === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Rate CRUD */}
          <div className="space-y-4 lg:col-span-7">
            <form
              onSubmit={handleSaveRate}
              className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                <Coins className="h-4 w-4 text-brand-500" />
                {editingId ? t('Perbarui Kurs Mata Uang', 'Update Currency Rate') : t('Tambah Kurs Mata Uang', 'Add Currency Rate')}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder={t('Kode (USD)', 'Code (USD)')}
                  className="h-10 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm uppercase text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('Nama (Dolar AS)', 'Name (US Dollar)')}
                  className="h-10 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <input
                  type="number"
                  min={0.01}
                  step="any"
                  required
                  value={rateToIdr}
                  onChange={(e) => setRateToIdr(e.target.value)}
                  placeholder={t('Kurs ke IDR', 'Rate to IDR')}
                  className="h-10 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-right tabular-nums text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('Sumber kurs / catatan (mis. Kurs Tengah BI)', 'Rate source / notes (e.g. BI Mid Rate)')}
                  className="h-10 flex-1 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <div className="flex gap-2">
                  {editingId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setCode('');
                        setName('');
                        setRateToIdr('');
                        setNotes('');
                      }}
                      className="h-10 rounded-xl border border-zinc-200 px-3 text-xs font-semibold text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                    >
                      {t('Batal', 'Cancel')}
                    </button>
                  )}
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-400"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {t('Simpan Kurs', 'Save Rate')}
                  </button>
                </div>
              </div>
            </form>

            <section className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              {rates.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  {t(
                    'Belum ada kurs valas tersimpan. Klik "Muat Daftar Mata Uang Dasar" atau tambah manual di atas.',
                    'No FX rates saved yet. Click "Load Starter Currencies" or add one above.'
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-zinc-200 bg-zinc-50/70 font-semibold text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
                      <tr>
                        <th className="px-4 py-3">{t('Mata Uang', 'Currency')}</th>
                        <th className="px-4 py-3 text-right">{t('1 Unit → IDR', '1 Unit → IDR')}</th>
                        <th className="px-4 py-3">{t('Pembaruan', 'Updated')}</th>
                        <th className="px-4 py-3 text-right">{t('Aksi', 'Actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                      {rates.map((r) => (
                        <tr key={r.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {r.code} — {r.name}
                            </div>
                            {r.notes && <div className="text-[10px] text-slate-500">{r.notes}</div>}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-brand-700 dark:text-brand-400">
                            {formatCurrencyIdr(r.rateToIdr)}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-slate-500">
                            {r.updatedAt.slice(0, 10)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setRevalCode(r.code);
                                  setRevalCurrentRate(String(r.rateToIdr));
                                }}
                                className="rounded-lg border border-zinc-200 px-2 py-1 text-[10px] font-semibold text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                              >
                                {t('Pakai', 'Use')}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEditRate(r)}
                                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteRate(r.id)}
                                className="rounded-lg border border-zinc-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-zinc-700 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {/* Converter & Revaluation */}
          <div className="space-y-4 lg:col-span-5">
            <section className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                <ArrowLeftRight className="h-4 w-4 text-brand-500" />
                {t('Konverter Mata Uang Cepat', 'Quick Currency Converter')}
              </h2>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={convAmount}
                  onChange={(e) => setConvAmount(e.target.value)}
                  className="h-10 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-right tabular-nums text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <select
                  value={convFrom}
                  onChange={(e) => setConvFrom(e.target.value)}
                  className="h-10 rounded-xl border border-zinc-200 bg-white px-2 text-xs font-semibold text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  {currencyChoices.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select
                  value={convTo}
                  onChange={(e) => setConvTo(e.target.value)}
                  className="h-10 rounded-xl border border-zinc-200 bg-white px-2 text-xs font-semibold text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  {currencyChoices.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-right dark:border-zinc-800 dark:bg-zinc-950/60">
                <div className="text-[11px] text-slate-500">{t('Hasil Konversi', 'Converted Result')}</div>
                <div className="mt-0.5 text-lg font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
                  {convTo === 'IDR'
                    ? formatCurrencyIdr(convertedValue)
                    : `${convertedValue.toLocaleString('id-ID', { maximumFractionDigits: 4 })} ${convTo}`}
                </div>
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {t('Revaluasi & Jurnal Selisih Kurs (Draft)', 'FX Revaluation & Draft Journal')}
              </h2>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="mb-1 block text-zinc-500">{t('Valas', 'Currency')}</label>
                  <input
                    type="text"
                    value={revalCode}
                    onChange={(e) => setRevalCode(e.target.value.toUpperCase())}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-2.5 uppercase dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-zinc-500">{t('Posisi Akun', 'Position')}</label>
                  <select
                    value={revalPos}
                    onChange={(e) => setRevalPos(e.target.value as 'asset' | 'liability')}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  >
                    <option value="asset">{t('Aset / Piutang', 'Asset / AR')}</option>
                    <option value="liability">{t('Liabilitas / Hutang', 'Liability / AP')}</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-zinc-500">{t('Nominal Valas', 'Foreign Amount')}</label>
                  <input
                    type="number"
                    step="any"
                    value={revalAmt}
                    onChange={(e) => setRevalAmt(e.target.value)}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-2.5 text-right tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-zinc-500">{t('Tanggal Jurnal', 'Journal Date')}</label>
                  <input
                    type="date"
                    value={revalDate}
                    onChange={(e) => setRevalDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-2.5 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-zinc-500">{t('Kurs Buku', 'Book Rate')}</label>
                  <input
                    type="number"
                    step="any"
                    value={revalBookRate}
                    onChange={(e) => setRevalBookRate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-2.5 text-right tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-zinc-500">{t('Kurs Penutupan', 'Closing Rate')}</label>
                  <input
                    type="number"
                    step="any"
                    value={revalCurrentRate}
                    onChange={(e) => setRevalCurrentRate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-2.5 text-right tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-zinc-500">{t('Akun Moneter', 'Monetary Account')}</label>
                  <input
                    type="text"
                    value={revalMonetaryCode}
                    onChange={(e) => setRevalMonetaryCode(e.target.value)}
                    placeholder="1102 / 1120 / 2101"
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-2.5 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-zinc-500">
                    {revalResult.gainLossIdr >= 0
                      ? t('Akun Laba Kurs', 'FX Gain Account')
                      : t('Akun Rugi Kurs', 'FX Loss Account')}
                  </label>
                  <input
                    type="text"
                    value={revalResult.gainLossIdr >= 0 ? revalGainCode : revalLossCode}
                    onChange={(e) =>
                      revalResult.gainLossIdr >= 0
                        ? setRevalGainCode(e.target.value)
                        : setRevalLossCode(e.target.value)
                    }
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-2.5 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
              </div>
              <div className="space-y-1 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs tabular-nums dark:border-zinc-800 dark:bg-zinc-950/60">
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('Nilai Buku', 'Book Value')}</span>
                  <span>{formatCurrencyIdr(revalResult.bookValueIdr)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('Nilai Kini', 'Current Value')}</span>
                  <span>{formatCurrencyIdr(revalResult.currentValueIdr)}</span>
                </div>
                <div className="flex justify-between border-t border-zinc-200 pt-1.5 font-semibold dark:border-zinc-800">
                  <span>{revalResult.gainLossIdr >= 0 ? t('Laba Kurs', 'FX Gain') : t('Rugi Kurs', 'FX Loss')}</span>
                  <span className={revalResult.gainLossIdr >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                    {revalResult.gainLossIdr >= 0 ? '+' : ''}
                    {formatCurrencyIdr(revalResult.gainLossIdr)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCreateDraft}
                disabled={Math.abs(revalResult.gainLossIdr) < 1}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-400 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {t('Buat Jurnal Selisih Kurs (Draft)', 'Create FX Revaluation Journal (Draft)')}
              </button>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
