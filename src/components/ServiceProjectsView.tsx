import React, { useMemo, useState } from 'react';
import { Check, FileSpreadsheet, FileText, FolderKanban, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  CompanyEntity,
  PROJECT_STATUSES,
  PartReplacementLog,
  ProjectStatus,
  ServiceProject,
  ThirdPartyWorkOrder,
  VaultEntry,
} from '../types/vault';
import { useI18n } from '../utils/i18n';
import { formatCurrencyIdr } from '../utils/storage';
import { exportCsvRows } from '../utils/accountingHelpers';
import { InlineClientFilter } from './InlineClientFilter';

interface ServiceProjectsViewProps {
  projects: ServiceProject[];
  companies: CompanyEntity[];
  entries: VaultEntry[];
  thirdPartyWorkOrders?: ThirdPartyWorkOrder[];
  replacementLogs?: PartReplacementLog[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  canEdit?: boolean;
  canCreateServiceReport?: boolean;
  onAddNew: () => void;
  onEdit: (project: ServiceProject) => void;
  onDelete: (projectId: string) => void;
  onToggleTask: (projectId: string, taskId: string) => void;
  onAddTask: (projectId: string, title: string, assignee: string) => void;
  onChangeStatus: (projectId: string, status: ProjectStatus) => void;
  onCreateServiceReport?: (project: ServiceProject) => void;
}

const STATUS_COLOR: Record<ProjectStatus, string> = {
  Perencanaan: 'text-zinc-600 dark:text-zinc-400',
  Berjalan: 'text-brand-700 dark:text-brand-400',
  'UAT / Serah Terima': 'text-amber-700 dark:text-amber-400',
  Selesai: 'text-emerald-700 dark:text-emerald-400',
  Ditunda: 'text-red-600 dark:text-red-400',
};

export function ServiceProjectsView({
  projects,
  companies,
  entries,
  thirdPartyWorkOrders = [],
  replacementLogs = [],
  activeCompanyId,
  onChangeActiveCompany,
  canEdit = true,
  canCreateServiceReport = true,
  onAddNew,
  onEdit,
  onDelete,
  onToggleTask,
  onAddTask,
  onChangeStatus,
  onCreateServiceReport,
}: ServiceProjectsViewProps) {
  const [search, setSearch] = useState('');
  const { t } = useI18n();
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(() => projects[0]?.id ?? null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);
  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e.name])), [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (activeCompanyId !== 'all' && p.companyId !== activeCompanyId) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q) {
        const hay = [p.projectCode, p.title, p.clientPic, p.leadTechnician, p.scopeOfWork]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [projects, activeCompanyId, statusFilter, search]);

  const selectedProject = useMemo(
    () => filtered.find((p) => p.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !newTaskTitle.trim()) return;
    onAddTask(selectedProject.id, newTaskTitle.trim(), newTaskAssignee.trim());
    setNewTaskTitle('');
    setNewTaskAssignee('');
  };

  const handleExportCsv = () => {
    const headers = [
      'Kode Proyek',
      'Judul Proyek',
      'Klien',
      'PIC Klien',
      'Status',
      'Teknisi Utama',
      'Tanggal Mulai',
      'Target Selesai',
      'Tugas Selesai',
      'Total Tugas',
      'Progres (%)',
      'Estimasi Biaya',
      'Ruang Lingkup',
    ];
    const rows = filtered.map((p) => {
      const done = p.tasks.filter((tk) => tk.done).length;
      const total = p.tasks.length;
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      return [
        p.projectCode,
        p.title,
        p.companyId ? companyMap.get(p.companyId) ?? '' : 'Umum',
        p.clientPic,
        p.status,
        p.leadTechnician,
        p.startDate,
        p.dueDate,
        done,
        total,
        pct,
        p.budgetEstimate,
        p.scopeOfWork,
      ];
    });
    exportCsvRows(`service-projects-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Operasional IT & Layanan', 'IT Operations & Services')} · {filtered.length} {t('Project Service Komputer', 'Service Projects')}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Manajemen Service Komputer (Project Base)', 'IT Service Projects Management')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Kelola pekerjaan service berskala proyek per perusahaan, pantau progres milestone tugas, estimasi biaya, dan spare part yang dialokasikan.',
                'Manage project-based IT engagements per client, track task milestones, cost estimates, and allocated spare parts.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {t('Ekspor CSV', 'Export CSV')}
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={onAddNew}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                {t('Tambah Service Project', 'New Service Project')}
              </button>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode project, nama proyek, teknisi utama, atau PIC klien..."
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>

            <InlineClientFilter
              companies={companies}
              value={activeCompanyId}
              onChange={onChangeActiveCompany}
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ProjectStatus | 'all')}
              aria-label="Filter status project"
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">Semua Status Project</option>
              {PROJECT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <FolderKanban className="mx-auto h-7 w-7 text-slate-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Belum ada service project komputer
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={onAddNew}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                <Plus className="h-4 w-4" />
                Buat Project Baru
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Project List 5 Cols */}
            <div className="space-y-3 lg:col-span-5">
              {filtered.map((prj) => {
                const doneCount = prj.tasks.filter((t) => t.done).length;
                const totalTasks = prj.tasks.length;
                const pct = totalTasks > 0 ? Math.round((doneCount / totalTasks) * 100) : 0;
                const active = selectedProject?.id === prj.id;
                const compName = prj.companyId ? companyMap.get(prj.companyId) : 'Umum';

                return (
                  <button
                    key={prj.id}
                    type="button"
                    onClick={() => setSelectedId(prj.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                      active
                        ? 'border-brand-500 bg-white dark:border-brand-500 dark:bg-zinc-900'
                        : 'border-zinc-200/90 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-600 dark:text-slate-400">
                        {prj.projectCode || 'PRJ'}
                      </span>
                      <span className={`font-medium ${STATUS_COLOR[prj.status]}`}>
                        {prj.status}
                      </span>
                    </div>
                    <h2 className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {prj.title}
                    </h2>
                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {compName} · Lead: {prj.leadTechnician || '—'}
                    </div>

                    <div className="mt-3">
                      <div className="mb-1 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                        <span>
                          Progres Tugas ({doneCount}/{totalTasks})
                        </span>
                        <span className="tabular-nums font-medium">{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                        <div
                          className="h-full bg-brand-500 transition-all dark:bg-brand-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Project Workspace 7 Cols */}
            {selectedProject && (
              <div className="space-y-5 rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4 sm:flex-row sm:items-start sm:justify-between dark:border-zinc-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-mono">{selectedProject.projectCode}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {selectedProject.companyId
                          ? companyMap.get(selectedProject.companyId)
                          : 'Umum'}
                      </span>
                    </div>
                    <h2 className="mt-1 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                      {selectedProject.title}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canCreateServiceReport && onCreateServiceReport && (
                      <button
                        type="button"
                        onClick={() => onCreateServiceReport(selectedProject)}
                        title="Buat Berita Acara / Report PDF dari project ini"
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 text-xs font-medium text-brand-700 hover:bg-brand-100 dark:border-brand-900/60 dark:bg-brand-950/50 dark:text-brand-300 whitespace-nowrap"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Report PDF
                      </button>
                    )}
                    {canEdit ? (
                      <>
                        <select
                          value={selectedProject.status}
                          onChange={(e) =>
                            onChangeStatus(selectedProject.id, e.target.value as ProjectStatus)
                          }
                          aria-label="Ubah status project"
                          className="h-8 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                        >
                          {PROJECT_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => onEdit(selectedProject)}
                          title="Edit project"
                          className="rounded-lg border border-zinc-200 p-1.5 text-slate-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {confirmDeleteId === selectedProject.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              onDelete(selectedProject.id);
                              setConfirmDeleteId(null);
                            }}
                            className="h-8 rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white"
                          >
                            Hapus
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(selectedProject.id)}
                            title="Hapus project"
                            className="rounded-lg border border-zinc-200 p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:border-zinc-700 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </>
                    ) : (
                      <span
                        className={`text-xs font-semibold ${STATUS_COLOR[selectedProject.status]}`}
                      >
                        {selectedProject.status}
                      </span>
                    )}
                  </div>
                </div>

                {/* Key Metrics Row */}
                <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                  <div>
                    <div className="text-slate-600 dark:text-slate-400">Lead Teknisi</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {selectedProject.leadTechnician || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600 dark:text-slate-400">PIC Klien</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {selectedProject.clientPic || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600 dark:text-slate-400">Target Tenggat</div>
                    <div className="mt-0.5 font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                      {selectedProject.dueDate || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600 dark:text-slate-400">Estimasi Anggaran</div>
                    <div className="mt-0.5 font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {formatCurrencyIdr(selectedProject.budgetEstimate)}
                    </div>
                  </div>
                </div>

                <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Ruang Lingkup Pekerjaan (Scope of Work)
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                    {selectedProject.scopeOfWork || '—'}
                  </p>
                </div>

                {/* Interactive Task Checklist */}
                <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Daftar Tugas &amp; Milestone Proyek
                    </h3>
                    <span className="text-xs tabular-nums text-slate-600">
                      {selectedProject.tasks.filter((t) => t.done).length}/
                      {selectedProject.tasks.length} selesai
                    </span>
                  </div>

                  <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                    {selectedProject.tasks.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500">
                        Belum ada daftar tugas. Tambahkan langkah kerja di bawah ini.
                      </div>
                    ) : (
                      selectedProject.tasks.map((task) => (
                        <button
                          key={task.id}
                          type="button"
                          disabled={!canEdit}
                          onClick={() => canEdit && onToggleTask(selectedProject.id, task.id)}
                          className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors ${
                            canEdit
                              ? 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                              : 'cursor-default'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                task.done
                                  ? 'border-brand-500 bg-brand-500 text-zinc-950'
                                  : 'border-zinc-300 dark:border-zinc-600'
                              }`}
                            >
                              {task.done && <Check className="h-3 w-3" />}
                            </span>
                            <span
                              className={
                                task.done
                                  ? 'line-through text-slate-500 dark:text-zinc-500'
                                  : 'font-medium text-zinc-800 dark:text-zinc-200'
                              }
                            >
                              {task.title}
                            </span>
                          </div>
                          {task.assignee && (
                            <span className="shrink-0 text-xs text-slate-600 dark:text-slate-400">
                              {task.assignee}
                            </span>
                          )}
                        </button>
                      ))
                    )}
                  </div>

                  {canEdit && (
                    <form onSubmit={handleAddTaskSubmit} className="mt-3 flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        placeholder="Tambah tugas proyek baru..."
                        className="h-9 min-w-[180px] flex-1 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                      <input
                        type="text"
                        value={newTaskAssignee}
                        onChange={(e) => setNewTaskAssignee(e.target.value)}
                        placeholder="PIC (opsional)"
                        className="h-9 w-32 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                      <button
                        type="submit"
                        className="h-9 rounded-xl bg-zinc-900 px-3.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                      >
                        Tambah Tugas
                      </button>
                    </form>
                  )}
                </div>

                {(selectedProject.usedParts.length > 0 || selectedProject.linkedAssetIds.length > 0) && (
                  <div className="grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-2 dark:border-zinc-800">
                    {selectedProject.usedParts.length > 0 && (
                      <div>
                        <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                          Komponen Spare Part Dialokasikan
                        </div>
                        <ul className="mt-1.5 space-y-1.5 text-xs text-zinc-800 dark:text-zinc-200">
                          {selectedProject.usedParts.map((up, idx) => {
                            const targetName =
                              up.assetLabel ||
                              (up.assetEntryId ? entryMap.get(up.assetEntryId) : undefined);
                            return (
                              <li
                                key={`${up.id ?? up.partId}_${idx}`}
                                className="flex items-start justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-medium">{up.partName}</div>
                                  {targetName && (
                                    <div className="truncate text-xs text-brand-700 dark:text-brand-400">
                                      Untuk: {targetName}
                                    </div>
                                  )}
                                </div>
                                <span className="shrink-0 font-semibold tabular-nums">{up.qty}x</span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                    {selectedProject.linkedAssetIds.length > 0 && (
                      <div>
                        <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                          Aset Perangkat Terkait
                        </div>
                        <ul className="mt-1.5 space-y-1 text-xs text-zinc-800 dark:text-zinc-200">
                          {selectedProject.linkedAssetIds.map((aid) => (
                            <li key={aid}>{entryMap.get(aid) ?? aid}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* Subkon Pihak Ketiga & Estimasi Margin Project */}
                {(() => {
                  const linkedWos = thirdPartyWorkOrders.filter(
                    (w) => w.linkedProjectId === selectedProject.id && w.status !== 'Dibatalkan'
                  );
                  const subkonCost = linkedWos.reduce((s, w) => s + (w.totalCost || 0), 0);
                  const partCost = replacementLogs
                    .filter((l) =>
                      selectedProject.usedParts.some(
                        (up) =>
                          up.partId === l.partId && l.companyId === selectedProject.companyId
                      )
                    )
                    .reduce((s, l) => s + l.qty * (l.costPrice || 0), 0);
                  const estMargin = (selectedProject.budgetEstimate || 0) - partCost - subkonCost;
                  if (linkedWos.length === 0 && partCost === 0) return null;
                  return (
                    <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          Realisasi Biaya Subkon (Pihak Ketiga) &amp; Estimasi Margin Project
                        </h3>
                        <span
                          className={`text-xs font-semibold tabular-nums ${
                            estMargin >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          Est. Margin: {formatCurrencyIdr(estMargin)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
                        <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/60">
                          <div className="text-[11px] text-slate-500">Nilai Project</div>
                          <div className="mt-0.5 font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatCurrencyIdr(selectedProject.budgetEstimate)}
                          </div>
                        </div>
                        <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/60">
                          <div className="text-[11px] text-slate-500">Modal Spare Part</div>
                          <div className="mt-0.5 font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatCurrencyIdr(partCost)}
                          </div>
                        </div>
                        <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/60">
                          <div className="text-[11px] text-slate-500">
                            Subkon Mitra ({linkedWos.length} SPK)
                          </div>
                          <div className="mt-0.5 font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                            {formatCurrencyIdr(subkonCost)}
                          </div>
                        </div>
                      </div>

                      {linkedWos.length > 0 && (
                        <div className="mt-2.5 space-y-1.5">
                          {linkedWos.map((wo) => (
                            <div
                              key={wo.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200/80 px-3 py-2 text-xs dark:border-zinc-800"
                            >
                              <div className="min-w-0">
                                <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                                  {wo.spkNumber}
                                </span>{' '}
                                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                                  · {wo.title}
                                </span>
                                <span className="text-slate-500"> ({wo.partnerName})</span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[11px] text-slate-500">{wo.status}</span>
                                <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                                  {formatCurrencyIdr(wo.totalCost)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
