import { useMemo, useState } from 'react';
import { FileText, Pencil, Plus, Search, Trash2, Wrench } from 'lucide-react';
import {
  CompanyEntity,
  MAINTENANCE_STATUSES,
  MAINTENANCE_TYPES,
  MaintenanceRecord,
  MaintenanceStatus,
  MaintenanceType,
  VaultEntry,
} from '../types/vault';
import { formatCurrencyIdr } from '../utils/storage';
import { useI18n } from '../utils/i18n';
import { InlineClientFilter } from './InlineClientFilter';

interface MaintenanceViewProps {
  records: MaintenanceRecord[];
  companies: CompanyEntity[];
  entries: VaultEntry[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  canEdit?: boolean;
  canCreateServiceReport?: boolean;
  onAddNew: () => void;
  onEdit: (record: MaintenanceRecord) => void;
  onDelete: (recordId: string) => void;
  onChangeStatus: (recordId: string, status: MaintenanceStatus) => void;
  onViewAsset?: (entry: VaultEntry) => void;
  onCreateServiceReport?: (record: MaintenanceRecord) => void;
}

const STATUS_CLASS: Record<MaintenanceStatus, string> = {
  Terjadwal: 'text-brand-700 dark:text-brand-400',
  Proses: 'text-amber-700 dark:text-amber-400',
  Selesai: 'text-emerald-700 dark:text-emerald-400',
  Dibatalkan: 'text-slate-600 dark:text-slate-400',
};

export function MaintenanceView({
  records,
  companies,
  entries,
  activeCompanyId,
  onChangeActiveCompany,
  canEdit = true,
  canCreateServiceReport = true,
  onAddNew,
  onEdit,
  onDelete,
  onChangeStatus,
  onViewAsset,
  onCreateServiceReport,
}: MaintenanceViewProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<MaintenanceType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<MaintenanceStatus | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(() => records[0]?.id ?? null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);
  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (activeCompanyId !== 'all' && r.companyId !== activeCompanyId) return false;
      if (typeFilter !== 'all' && r.maintenanceType !== typeFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        const assetName = r.assetEntryId ? entryMap.get(r.assetEntryId)?.name ?? '' : '';
        const hay = [r.title, r.technician, r.diagnosis, r.resolutionNotes, assetName]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, activeCompanyId, typeFilter, statusFilter, search, entryMap]);

  const selectedRecord = useMemo(
    () => filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  const totalCost = filtered.reduce((acc, r) => acc + (r.cost || 0), 0);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Operasional IT & Layanan', 'IT Operations & Services')}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{filtered.length} {t('Catatan', 'Records')}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{t('Total Biaya', 'Total Cost')} {formatCurrencyIdr(totalCost)}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Data Maintenance & Perbaikan', 'Maintenance & Repair Records')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Catat riwayat perbaikan perangkat, jadwal preventif, diagnosa teknis, biaya servis, dan pemakaian komponen spare part.',
                'Track device repair history, preventive schedules, diagnostics, service costs, and spare part usage.'
              )}
            </p>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={onAddNew}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              {t('Tambah Maintenance', 'Add Maintenance')}
            </button>
          )}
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
                placeholder={t(
                  'Cari judul perbaikan, perangkat, teknisi, diagnosa...',
                  'Search repair title, device, technician, diagnosis...'
                )}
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
              onChange={(e) => setTypeFilter(e.target.value as MaintenanceType | 'all')}
              aria-label={t('Filter tipe maintenance', 'Filter maintenance type')}
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">{t('Semua Tipe Maintenance', 'All Maintenance Types')}</option>
              {MAINTENANCE_TYPES.map((mt) => (
                <option key={mt} value={mt}>
                  {mt}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as MaintenanceStatus | 'all')}
              aria-label={t('Filter status maintenance', 'Filter maintenance status')}
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">{t('Semua Status', 'All Statuses')}</option>
              {MAINTENANCE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <Wrench className="mx-auto h-7 w-7 text-slate-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {t('Belum ada catatan maintenance', 'No maintenance records yet')}
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={onAddNew}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                <Plus className="h-4 w-4" />
                Catat Maintenance Baru
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Table 8 Cols */}
            <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white lg:col-span-8 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                    <tr>
                      <th className="py-3 pl-4 pr-4">Pekerjaan &amp; Perangkat</th>
                      <th className="py-3 pr-4">Perusahaan &amp; Teknisi</th>
                      <th className="py-3 pr-4">Jadwal</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 pr-4 text-right">Biaya</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                    {filtered.map((rec) => {
                      const asset = rec.assetEntryId ? entryMap.get(rec.assetEntryId) : null;
                      const compName = rec.companyId ? companyMap.get(rec.companyId) : 'Umum';
                      const active = selectedRecord?.id === rec.id;

                      return (
                        <tr
                          key={rec.id}
                          onClick={() => setSelectedId(rec.id)}
                          className={`cursor-pointer transition-colors ${
                            active
                              ? 'bg-brand-50/80 dark:bg-brand-950/30'
                              : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                          }`}
                        >
                          <td className="py-3 pl-4 pr-4">
                            <div className="font-medium text-zinc-900 dark:text-zinc-100">
                              {rec.title}
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-400">
                              {rec.maintenanceType}
                              {asset ? ` · ${asset.name}` : ''}
                            </div>
                          </td>
                          <td className="py-3 pr-4 text-xs">
                            <div className="font-medium text-zinc-800 dark:text-zinc-200">
                              {compName}
                            </div>
                            <div className="text-slate-600 dark:text-slate-400">
                              {rec.technician || '—'} ({rec.vendorOrInternal})
                            </div>
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                            {rec.scheduledDate || '—'}
                          </td>
                          <td className="py-3 pr-4 text-xs font-medium">
                            <span className={STATUS_CLASS[rec.status]}>{rec.status}</span>
                          </td>
                          <td className="py-3 pr-4 text-right text-xs tabular-nums text-zinc-800 dark:text-zinc-200">
                            {formatCurrencyIdr(rec.cost)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Detail Inspector 4 Cols */}
            {selectedRecord && (
              <div className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 lg:col-span-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-start justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
                  <div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      {selectedRecord.maintenanceType} ·{' '}
                      {selectedRecord.companyId ? companyMap.get(selectedRecord.companyId) : 'Umum'}
                    </div>
                    <h2 className="mt-1 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                      {selectedRecord.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {canCreateServiceReport && onCreateServiceReport && (
                      <button
                        type="button"
                        onClick={() => onCreateServiceReport(selectedRecord)}
                        title="Buat Berita Acara / Report PDF dari maintenance ini"
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 text-xs font-medium text-brand-700 hover:bg-brand-100 dark:border-brand-900/60 dark:bg-brand-950/50 dark:text-brand-300"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Report PDF
                      </button>
                    )}
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEdit(selectedRecord)}
                          title="Edit catatan"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {confirmDeleteId === selectedRecord.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              onDelete(selectedRecord.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white"
                          >
                            Hapus
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(selectedRecord.id)}
                            title="Hapus catatan"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Quick Status Switch */}
                {canEdit && (
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Ubah Status Pekerjaan
                    </label>
                    <select
                      value={selectedRecord.status}
                      onChange={(e) =>
                        onChangeStatus(selectedRecord.id, e.target.value as MaintenanceStatus)
                      }
                      className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                    >
                      {MAINTENANCE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Linked Asset */}
                {selectedRecord.assetEntryId && entryMap.get(selectedRecord.assetEntryId) && (
                  <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    <div className="text-xs text-slate-600 dark:text-slate-400">Perangkat Terkait</div>
                    <button
                      type="button"
                      onClick={() => {
                        const target = entryMap.get(selectedRecord.assetEntryId!);
                        if (target && onViewAsset) onViewAsset(target);
                      }}
                      className="mt-1 text-left text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400"
                    >
                      {entryMap.get(selectedRecord.assetEntryId)!.name}
                    </button>
                  </div>
                )}

                <div className="space-y-2 border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Teknisi / Pelaksana</span>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {selectedRecord.technician || '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Jadwal / Selesai</span>
                    <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                      {selectedRecord.scheduledDate || '—'}
                      {selectedRecord.completedDate ? ` → ${selectedRecord.completedDate}` : ''}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Biaya Perbaikan</span>
                    <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {formatCurrencyIdr(selectedRecord.cost)}
                    </span>
                  </div>
                </div>

                <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Diagnosa / Keluhan
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                    {selectedRecord.diagnosis || '—'}
                  </p>
                </div>

                <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Tindakan &amp; Hasil Perbaikan
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                    {selectedRecord.resolutionNotes || '—'}
                  </p>
                </div>

                {selectedRecord.usedParts.length > 0 && (
                  <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Komponen Spare Part Terpakai
                    </div>
                    <ul className="mt-1.5 space-y-1 text-xs">
                      {selectedRecord.usedParts.map((up, idx) => (
                        <li
                          key={`${up.partId}_${idx}`}
                          className="flex items-center justify-between text-zinc-800 dark:text-zinc-200"
                        >
                          <span className="truncate">{up.partName}</span>
                          <span className="font-semibold tabular-nums">{up.qty}x</span>
                        </li>
                      ))}
                    </ul>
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
