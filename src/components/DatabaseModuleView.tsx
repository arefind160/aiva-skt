import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import {
  AssetStatus,
  CATEGORY_DESCRIPTIONS,
  CATEGORY_LABELS,
  CompanyEntity,
  EntryCategory,
  STATUS_OPTIONS,
  VaultEntry,
  VaultFolder,
  VaultScope,
} from '../types/vault';
import { buildConnectionString } from '../utils/storage';
import { exportCsvRows } from '../utils/accountingHelpers';
import { useI18n } from '../utils/i18n';
import { EntryTypeIcon } from './EntryTypeIcon';
import { InlineClientFilter } from './InlineClientFilter';

interface DatabaseModuleViewProps {
  mode: 'all' | EntryCategory;
  entries: VaultEntry[];
  folders: VaultFolder[];
  scopes: VaultScope[];
  companies?: CompanyEntity[];
  activeCompanyId?: string;
  onChangeActiveCompany?: (companyId: string) => void;
  initialFolderFilter?: string;
  initialScopeFilter?: string;
  canEditCategory?: (category: EntryCategory) => boolean;
  onAddNew: (category?: EntryCategory) => void;
  onEdit: (entry: VaultEntry) => void;
  onViewDetail: (entry: VaultEntry) => void;
  onDelete: (entryId: string) => void;
  onToggleFavorite: (entryId: string) => void;
}

const STATUS_TEXT_CLASS: Record<AssetStatus, string> = {
  Aktif: 'text-emerald-700 dark:text-emerald-400',
  Maintenance: 'text-amber-700 dark:text-amber-400',
  Cadangan: 'text-brand-700 dark:text-brand-400',
  Nonaktif: 'text-slate-600 dark:text-slate-400',
};

export function DatabaseModuleView({
  mode,
  entries,
  folders,
  scopes,
  companies,
  activeCompanyId = 'all',
  onChangeActiveCompany,
  initialFolderFilter = 'all',
  initialScopeFilter = 'all',
  canEditCategory = () => true,
  onAddNew,
  onEdit,
  onViewDetail,
  onDelete,
  onToggleFavorite,
}: DatabaseModuleViewProps) {
  const { t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState<string>(initialScopeFilter);
  const [folderFilter, setFolderFilter] = useState<string>(initialFolderFilter);
  const [statusFilter, setStatusFilter] = useState<AssetStatus | 'all'>('all');
  const [categorySubFilter, setCategorySubFilter] = useState<EntryCategory | 'all'>('all');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);

  const folderMap = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);
  const entryById = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);

  const moduleEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (mode !== 'all' && entry.category !== mode) return false;
      if (mode === 'all' && categorySubFilter !== 'all' && entry.category !== categorySubFilter) {
        return false;
      }
      if (scopeFilter !== 'all') {
        if (scopeFilter === 'unscoped') {
          if (entry.scopeId || entry.scope.trim()) return false;
        } else if (entry.scopeId !== scopeFilter) {
          return false;
        }
      }
      if (folderFilter !== 'all') {
        if (folderFilter === 'root') {
          if (entry.folderId !== null) return false;
        } else if (entry.folderId !== folderFilter) {
          return false;
        }
      }
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;

      if (q) {
        const haystack = [
          entry.name,
          entry.scope,
          entry.subType,
          entry.host,
          entry.port,
          entry.protocol,
          entry.username,
          entry.assetTag,
          entry.serialNumber,
          entry.manufacturer,
          entry.model,
          entry.assignedTo,
          entry.location,
          entry.licenseKey,
          ...entry.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [entries, mode, categorySubFilter, scopeFilter, folderFilter, statusFilter, searchQuery]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    scopeFilter !== 'all' ||
    folderFilter !== 'all' ||
    statusFilter !== 'all' ||
    categorySubFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setScopeFilter('all');
    setFolderFilter('all');
    setStatusFilter('all');
    setCategorySubFilter('all');
  };

  const handleCopy = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    });
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const pageTitle = mode === 'all' ? 'Semua Data Aset & Entri' : CATEGORY_LABELS[mode];
  const pageDescription =
    mode === 'all'
      ? 'Tabel induk seluruh rekaman data koneksi, inventaris hardware, kredensial, jaringan, dan lisensi.'
      : CATEGORY_DESCRIPTIONS[mode];

  const handleExportCsv = () => {
    const headers = [
      'Kategori',
      'Sub Tipe',
      'Nama Aset / Entri',
      'Status',
      'Ruang Lingkup / Klien',
      'Folder',
      'Host / IP',
      'Port',
      'Protokol',
      'Domain',
      'Asset Tag',
      'Serial Number',
      'Pabrikan',
      'Model',
      'OS / Versi',
      'CPU',
      'RAM',
      'Storage',
      'PIC / Pengguna',
      'Lokasi',
      'Tanggal Beli',
      'Garansi Berakhir',
      'Tags',
    ];
    const rows = moduleEntries.map((entry) => [
      CATEGORY_LABELS[entry.category] ?? entry.category,
      entry.subType,
      entry.name,
      entry.status,
      entry.scope,
      entry.folderId ? folderMap.get(entry.folderId) ?? '' : 'Root',
      entry.host,
      entry.port,
      entry.protocol,
      entry.domain,
      entry.assetTag,
      entry.serialNumber,
      entry.manufacturer,
      entry.model,
      entry.osVersion,
      entry.cpu,
      entry.ram,
      entry.storage,
      entry.assignedTo,
      entry.location,
      entry.purchaseDate,
      entry.warrantyExpiry,
      entry.tags.join(', '),
    ]);
    exportCsvRows(`aset-vault-${mode}-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        {/* Header Modul Data */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>Basis Data Aset</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{moduleEntries.length} rekaman</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {pageTitle}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{pageDescription}</p>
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
          {mode !== 'all' ? (
            canEditCategory(mode) && (
              <button
                type="button"
                onClick={() => onAddNew(mode)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Tambah {CATEGORY_LABELS[mode]}
              </button>
            )
          ) : (
            (Object.keys(CATEGORY_LABELS) as EntryCategory[]).some((cat) =>
              canEditCategory(cat)
            ) && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAddMenuOpen((o) => !o)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Data Baru
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {addMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-20" onClick={() => setAddMenuOpen(false)} />
                    <div className="absolute right-0 z-30 mt-2 w-56 rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
                      {(Object.keys(CATEGORY_LABELS) as EntryCategory[])
                        .filter((cat) => canEditCategory(cat))
                        .map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => {
                              setAddMenuOpen(false);
                              onAddNew(cat);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                          >
                            <EntryTypeIcon
                              category={cat}
                              className="h-4 w-4 shrink-0 text-brand-700 dark:text-brand-400"
                            />
                            <span>Tambah {CATEGORY_LABELS[cat]}</span>
                          </button>
                        ))}
                    </div>
                  </>
                )}
              </div>
            )
          )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, IP, serial number, tag, PIC..."
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>

            {companies && (
              <InlineClientFilter
                companies={companies}
                value={activeCompanyId}
                onChange={onChangeActiveCompany}
              />
            )}

            {mode === 'all' && (
              <select
                value={categorySubFilter}
                onChange={(e) => setCategorySubFilter(e.target.value as EntryCategory | 'all')}
                aria-label="Filter kategori"
                className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
              >
                <option value="all">Semua Kategori</option>
                {(Object.keys(CATEGORY_LABELS) as EntryCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            )}

            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
              aria-label="Filter ruang lingkup"
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">Semua Ruang Lingkup</option>
              <option value="unscoped">Tanpa Ruang Lingkup</option>
              {scopes.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>

            <select
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              aria-label="Filter folder"
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">Semua Folder</option>
              <option value="root">Root (Tanpa Folder)</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>

            <div className="flex shrink-0 items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as AssetStatus | 'all')}
                aria-label="Filter status"
                className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
              >
                <option value="all">Semua Status</option>
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  title="Reset Filter"
                  aria-label="Reset Filter"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 text-slate-600 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Tabel Basis Data */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {moduleEntries.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Belum ada data pada tampilan ini
              </p>
              <p className="mt-1 text-[13px] text-slate-600 dark:text-slate-400">
                Tambahkan entri baru atau sesuaikan filter pencarian di atas.
              </p>
              {((mode === 'all' &&
                (Object.keys(CATEGORY_LABELS) as EntryCategory[]).some((cat) =>
                  canEditCategory(cat)
                )) ||
                (mode !== 'all' && canEditCategory(mode))) && (
                <button
                  type="button"
                  onClick={() => onAddNew(mode === 'all' ? undefined : mode)}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Entri
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                  <tr>
                    <th className="w-9 py-3 pl-4 pr-1" aria-label="Favorit" />
                    <th className="py-3 pr-4">Nama Entri</th>

                    {mode === 'all' && (
                      <>
                        <th className="py-3 pr-4">Kategori &amp; Tipe</th>
                        <th className="py-3 pr-4">Host / Asset Tag</th>
                        <th className="py-3 pr-4">Ruang Lingkup &amp; Folder</th>
                      </>
                    )}

                    {mode === 'session' && (
                      <>
                        <th className="py-3 pr-4">Protokol &amp; Port</th>
                        <th className="py-3 pr-4">Host / Username</th>
                        <th className="py-3 pr-4">Perintah Koneksi</th>
                        <th className="py-3 pr-4">Ruang Lingkup</th>
                      </>
                    )}

                    {mode === 'asset' && (
                      <>
                        <th className="py-3 pr-4">Asset Tag &amp; S/N</th>
                        <th className="py-3 pr-4">Spesifikasi Hardware</th>
                        <th className="py-3 pr-4">Lokasi &amp; PIC</th>
                        <th className="py-3 pr-4">Garansi</th>
                      </>
                    )}

                    {mode === 'credential' && (
                      <>
                        <th className="py-3 pr-4">Username</th>
                        <th className="py-3 pr-4">Password / Rahasia</th>
                        <th className="py-3 pr-4">Host / MFA</th>
                        <th className="py-3 pr-4">Ruang Lingkup</th>
                      </>
                    )}

                    {mode === 'network' && (
                      <>
                        <th className="py-3 pr-4">Endpoint &amp; Port</th>
                        <th className="py-3 pr-4">Subnet / Gateway</th>
                        <th className="py-3 pr-4">Protokol</th>
                        <th className="py-3 pr-4">Ruang Lingkup</th>
                      </>
                    )}

                    {mode === 'license' && (
                      <>
                        <th className="py-3 pr-4">Kunci Lisensi</th>
                        <th className="py-3 pr-4">Kuota / Seat</th>
                        <th className="py-3 pr-4">Masa Berlaku</th>
                        <th className="py-3 pr-4">Ruang Lingkup</th>
                      </>
                    )}

                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4 text-right">Aksi</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {moduleEntries.map((entry) => {
                    const folderName = entry.folderId ? folderMap.get(entry.folderId) : null;
                    const linkedAsset = entry.linkedAssetId
                      ? entryById.get(entry.linkedAssetId) ?? null
                      : null;
                    const linkedCred = entry.linkedCredentialId
                      ? entryById.get(entry.linkedCredentialId) ?? null
                      : null;
                    const effectiveUsername = entry.username || linkedCred?.username || '';
                    const effectivePassword = entry.password || linkedCred?.password || '';
                    const cmd = buildConnectionString(
                      effectiveUsername && !entry.username
                        ? { ...entry, username: effectiveUsername }
                        : entry
                    );
                    const isRevealed = revealedIds.has(entry.id);

                    return (
                      <tr
                        key={entry.id}
                        onClick={() => onViewDetail(entry)}
                        className="cursor-pointer transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                      >
                        <td className="py-3 pl-4 pr-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(entry.id)}
                            aria-label={entry.favorite ? 'Hapus favorit' : 'Tandai favorit'}
                            className="rounded p-1 text-slate-500 hover:text-amber-500"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                entry.favorite ? 'fill-amber-400 text-amber-500' : ''
                              }`}
                            />
                          </button>
                        </td>

                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-brand-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-brand-400">
                              <EntryTypeIcon
                                category={entry.category}
                                subType={entry.subType}
                                className="h-4 w-4"
                              />
                            </span>
                            <div className="min-w-0">
                              <div className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                                {entry.name}
                              </div>
                              <div className="truncate text-xs text-slate-600 dark:text-slate-400">
                                {entry.manufacturer && entry.model
                                  ? `${entry.manufacturer} ${entry.model}`
                                  : linkedAsset
                                    ? `${entry.subType} · ${linkedAsset.name}`
                                    : entry.subType}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Mode: ALL */}
                        {mode === 'all' && (
                          <>
                            <td className="py-3 pr-4 text-xs">
                              <div className="font-medium text-zinc-800 dark:text-zinc-200">
                                {CATEGORY_LABELS[entry.category]}
                              </div>
                              <div className="text-slate-600 dark:text-slate-400">{entry.subType}</div>
                            </td>
                            <td className="py-3 pr-4 font-mono text-xs tabular-nums">
                              <div className="text-zinc-800 dark:text-zinc-200">
                                {entry.host ? (entry.port ? `${entry.host}:${entry.port}` : entry.host) : '—'}
                              </div>
                              <div className="text-slate-600 dark:text-slate-400">
                                {entry.assetTag || '—'}
                              </div>
                            </td>
                            <td className="py-3 pr-4 text-xs">
                              <div className="font-medium text-zinc-800 dark:text-zinc-200">
                                {entry.scope || 'Umum'}
                              </div>
                              <div className="text-slate-600 dark:text-slate-400">
                                {folderName ?? 'Root'}
                              </div>
                            </td>
                          </>
                        )}

                        {/* Mode: SESSION */}
                        {mode === 'session' && (
                          <>
                            <td className="py-3 pr-4 font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                              {entry.protocol || '—'} {entry.port ? `:${entry.port}` : ''}
                            </td>
                            <td className="py-3 pr-4 text-xs" onClick={(e) => e.stopPropagation()}>
                              <div className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                                {entry.host || '—'}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                                <span className="truncate font-mono">
                                  {effectiveUsername || '—'}
                                </span>
                                {effectivePassword && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(`spwd_${entry.id}`, effectivePassword)}
                                    title={
                                      linkedCred
                                        ? `Salin password dari ${linkedCred.name}`
                                        : 'Salin password'
                                    }
                                    aria-label="Salin password sesi"
                                    className="rounded p-0.5 text-slate-500 hover:bg-zinc-100 hover:text-brand-700 dark:text-slate-400 dark:hover:bg-zinc-800 dark:hover:text-brand-400"
                                  >
                                    {copiedKey === `spwd_${entry.id}` ? (
                                      <Check className="h-3 w-3 text-emerald-600" />
                                    ) : (
                                      <KeyRound className="h-3 w-3" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="py-3 pr-4" onClick={(e) => e.stopPropagation()}>
                              {cmd ? (
                                <button
                                  type="button"
                                  onClick={() => handleCopy(`cmd_${entry.id}`, cmd)}
                                  className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 font-mono text-xs text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                                >
                                  {copiedKey === `cmd_${entry.id}` ? (
                                    <Check className="h-3 w-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  <span className="max-w-[160px] truncate">{cmd}</span>
                                </button>
                              ) : (
                                <span className="text-xs text-slate-500 dark:text-slate-400">—</span>
                              )}
                            </td>
                            <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">
                              {entry.scope || 'Umum'}
                            </td>
                          </>
                        )}

                        {/* Mode: ASSET */}
                        {mode === 'asset' && (
                          <>
                            <td className="py-3 pr-4 font-mono text-xs tabular-nums">
                              <div className="text-zinc-900 dark:text-zinc-100">
                                {entry.assetTag || '—'}
                              </div>
                              <div className="text-slate-600 dark:text-slate-400">
                                {entry.serialNumber || '—'}
                              </div>
                            </td>
                            <td className="py-3 pr-4 text-xs">
                              <div className="text-zinc-800 dark:text-zinc-200">
                                {[entry.cpu, entry.ram].filter(Boolean).join(' · ') || '—'}
                              </div>
                              <div className="text-slate-600 dark:text-slate-400">
                                {entry.osVersion || entry.storage || '—'}
                              </div>
                            </td>
                            <td className="py-3 pr-4 text-xs">
                              <div className="text-zinc-800 dark:text-zinc-200">
                                {entry.location || '—'}
                              </div>
                              <div className="text-slate-600 dark:text-slate-400">
                                {entry.assignedTo || '—'}
                              </div>
                            </td>
                            <td className="py-3 pr-4 font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                              {entry.warrantyExpiry || '—'}
                            </td>
                          </>
                        )}

                        {/* Mode: CREDENTIAL */}
                        {mode === 'credential' && (
                          <>
                            <td className="py-3 pr-4 font-mono text-xs text-zinc-900 dark:text-zinc-100">
                              {entry.username || '—'}
                            </td>
                            <td className="py-3 pr-4" onClick={(e) => e.stopPropagation()}>
                              {entry.password ? (
                                <div className="inline-flex items-center gap-1">
                                  <span className="font-mono text-xs text-zinc-800 dark:text-zinc-200">
                                    {isRevealed ? entry.password : '••••••••••'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => toggleReveal(entry.id)}
                                    aria-label={isRevealed ? 'Sembunyikan sandi' : 'Lihat sandi'}
                                    className="rounded p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                  >
                                    {isRevealed ? (
                                      <EyeOff className="h-3.5 w-3.5" />
                                    ) : (
                                      <Eye className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(`pwd_${entry.id}`, entry.password)}
                                    aria-label="Salin sandi"
                                    className="rounded p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                  >
                                    {copiedKey === `pwd_${entry.id}` ? (
                                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                                    ) : (
                                      <KeyRound className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </div>
                              ) : (
                                <span className="text-xs text-slate-500">—</span>
                              )}
                            </td>
                            <td className="py-3 pr-4 text-xs">
                              <div className="font-mono text-zinc-800 dark:text-zinc-200">
                                {entry.host || '—'}
                              </div>
                              <div className="max-w-[200px] truncate text-slate-600 dark:text-slate-400">
                                {entry.mfaNote || '—'}
                              </div>
                            </td>
                            <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">
                              {entry.scope || 'Umum'}
                            </td>
                          </>
                        )}

                        {/* Mode: NETWORK */}
                        {mode === 'network' && (
                          <>
                            <td className="py-3 pr-4 font-mono text-xs tabular-nums text-zinc-900 dark:text-zinc-100">
                              {entry.host ? (entry.port ? `${entry.host}:${entry.port}` : entry.host) : '—'}
                            </td>
                            <td className="py-3 pr-4 font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                              {entry.gateway || '—'}
                            </td>
                            <td className="py-3 pr-4 text-xs text-zinc-700 dark:text-zinc-300">
                              {entry.protocol || '—'}
                            </td>
                            <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">
                              {entry.scope || 'Umum'}
                            </td>
                          </>
                        )}

                        {/* Mode: LICENSE */}
                        {mode === 'license' && (
                          <>
                            <td className="py-3 pr-4" onClick={(e) => e.stopPropagation()}>
                              {entry.licenseKey ? (
                                <button
                                  type="button"
                                  onClick={() => handleCopy(`lic_${entry.id}`, entry.licenseKey)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-xs text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                                >
                                  {copiedKey === `lic_${entry.id}` ? (
                                    <Check className="h-3 w-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  <span className="max-w-[170px] truncate">{entry.licenseKey}</span>
                                </button>
                              ) : (
                                <span className="text-xs text-slate-500 dark:text-slate-400">—</span>
                              )}
                            </td>
                            <td className="py-3 pr-4 text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                              {entry.seatCount || '—'}
                            </td>
                            <td className="py-3 pr-4 font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                              {entry.warrantyExpiry || '—'}
                            </td>
                            <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-400">
                              {entry.scope || 'Umum'}
                            </td>
                          </>
                        )}

                        <td className="py-3 pr-4">
                          <span
                            className={`text-xs font-medium whitespace-nowrap ${STATUS_TEXT_CLASS[entry.status]}`}
                          >
                            {entry.status}
                          </span>
                        </td>

                        <td className="py-3 pr-4 text-right" onClick={(e) => e.stopPropagation()}>
                          {canEditCategory(entry.category) ? (
                            confirmDeleteId === entry.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDelete(entry.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg border border-zinc-200 px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => onEdit(entry)}
                                  title="Edit data"
                                  aria-label={`Edit ${entry.name}`}
                                  className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(entry.id)}
                                  title="Hapus data"
                                  aria-label={`Hapus ${entry.name}`}
                                  className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            )
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-zinc-600">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
