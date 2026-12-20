import { useMemo, useState } from 'react';
import {
  Calendar,
  Camera,
  FileDown,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Package,
  Pencil,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  ClientBranch,
  CompanyEntity,
  DigitalSignatureStamp,
  SERVICE_REPORT_SOURCE_TYPES,
  SERVICE_REPORT_STATUSES,
  ServiceReport,
  ServiceReportPhoto,
  ServiceReportSourceType,
  ServiceReportStatus,
  VaultEntry,
} from '../types/vault';
import { useI18n } from '../utils/i18n';
import { formatCurrencyIdr } from '../utils/storage';
import { exportServiceReportPdf, resolveReportDeviceBlocks } from '../utils/serviceReportPdf';
import { exportCsvRows } from '../utils/accountingHelpers';
import { AuthImage } from './AuthAssetMedia';
import { SignaturePadModal } from './SignaturePadModal';
import { InlineClientFilter } from './InlineClientFilter';

interface ServiceReportsViewProps {
  reports: ServiceReport[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  entries: VaultEntry[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  canEdit?: boolean;
  canCreateInvoice?: boolean;
  currentUserName?: string;
  savedUserSignatureDataUrl?: string;
  onAddNew: () => void;
  onEdit: (report: ServiceReport) => void;
  onDelete: (reportId: string) => void;
  onChangeStatus: (reportId: string, status: ServiceReportStatus) => void;
  onSignReport?: (
    reportId: string,
    slot: 'sktSignature' | 'clientSignature',
    stamp: DigitalSignatureStamp
  ) => void;
  onViewAsset?: (entry: VaultEntry) => void;
  onCreateInvoice?: (report: ServiceReport) => void;
}

const STATUS_COLOR: Record<ServiceReportStatus, string> = {
  Draft: 'text-amber-700 dark:text-amber-400',
  'Final / Siap Kirim': 'text-brand-700 dark:text-brand-400',
  'Disetujui Klien': 'text-emerald-700 dark:text-emerald-400',
};

export function ServiceReportsView({
  reports,
  companies,
  branches,
  entries,
  activeCompanyId,
  onChangeActiveCompany,
  canEdit = true,
  canCreateInvoice = false,
  currentUserName,
  savedUserSignatureDataUrl,
  onAddNew,
  onEdit,
  onDelete,
  onChangeStatus,
  onSignReport,
  onViewAsset,
  onCreateInvoice,
}: ServiceReportsViewProps) {
  const [search, setSearch] = useState('');
  const { t } = useI18n();
  const [sourceFilter, setSourceFilter] = useState<ServiceReportSourceType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<ServiceReportStatus | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(() => reports[0]?.id ?? null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<ServiceReportPhoto | null>(null);
  const [signSlot, setSignSlot] = useState<'sktSignature' | 'clientSignature' | null>(null);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);
  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (activeCompanyId !== 'all' && r.companyId !== activeCompanyId) return false;
      if (sourceFilter !== 'all' && r.sourceType !== sourceFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        const compName = r.companyId ? companyMap.get(r.companyId)?.name ?? '' : '';
        const assetNames = r.assetEntryIds
          .map((id) => entryMap.get(id)?.name ?? '')
          .concat(r.manualAssetLabels)
          .concat(
            (r.deviceItems ?? []).flatMap((d) => [
              d.deviceName,
              d.userName,
              d.deviceType,
              d.specsSummary,
              d.activityDescription,
            ])
          )
          .join(' ');
        const hay = [
          r.reportNumber,
          r.title,
          r.clientPic,
          r.technician,
          r.workSummary,
          compName,
          assetNames,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, activeCompanyId, sourceFilter, statusFilter, search, companyMap, entryMap]);

  const selectedReport = useMemo(
    () => filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  const selectedDeviceBlocks = useMemo(() => {
    if (!selectedReport) return [];
    const branchName = selectedReport.branchId
      ? branchMap.get(selectedReport.branchId)?.name
      : undefined;
    return resolveReportDeviceBlocks(selectedReport, entries, branchName);
  }, [selectedReport, entries, branchMap]);

  const metrics = useMemo(() => {
    const readyCount = filtered.filter((r) => r.status !== 'Draft').length;
    const totalAssets = filtered.reduce(
      (sum, r) =>
        sum +
        (r.deviceItems && r.deviceItems.length > 0
          ? r.deviceItems.length
          : r.assetEntryIds.length + r.manualAssetLabels.length),
      0
    );
    const totalPhotos = filtered.reduce((sum, r) => sum + r.photos.length, 0);
    return {
      total: filtered.length,
      readyCount,
      totalAssets,
      totalPhotos,
    };
  }, [filtered]);

  const handleExportPdf = async (report: ServiceReport) => {
    if (exportingId) return;
    setExportingId(report.id);
    try {
      const company = report.companyId ? companyMap.get(report.companyId) ?? null : null;
      const branch = report.branchId ? branchMap.get(report.branchId) ?? null : null;
      const resolvedAssets = report.assetEntryIds
        .map((id) => entryMap.get(id))
        .filter((e): e is VaultEntry => Boolean(e));

      await exportServiceReportPdf(report, {
        company,
        branch,
        assets: resolvedAssets,
      });
    } finally {
      setExportingId(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'No. BAIT',
      'Tanggal Mulai',
      'Tanggal Selesai',
      'Klien',
      'Judul Pekerjaan',
      'Sumber Layanan',
      'Status',
      'PIC Klien',
      'Teknisi',
      'Jumlah Aset/Unit',
      'Garansi (Bulan)',
      'Berakhir Garansi',
      'Total Qty Part',
      'Jumlah Foto',
    ];
    const rows = filtered.map((r) => {
      const compName = r.companyId ? companyMap.get(r.companyId)?.name ?? '' : 'Internal';
      const unitCount =
        r.deviceItems && r.deviceItems.length > 0
          ? r.deviceItems.length
          : r.assetEntryIds.length + r.manualAssetLabels.length;
      const totalPartQty = r.usedParts.reduce((s, p) => s + p.qty, 0);
      return [
        r.reportNumber,
        r.workStartDate,
        r.workEndDate,
        compName,
        r.title,
        r.sourceType,
        r.status,
        r.clientPic,
        r.technician,
        unitCount,
        r.serviceWarrantyMonths,
        r.serviceWarrantyExpiry,
        totalPartQty,
        r.photos.length,
      ];
    });
    exportCsvRows(`report-bait-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Operasional IT & Layanan · Berita Acara & Dokumentasi Pekerjaan', 'IT Operations · Service Reports & Official Documentation')}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Manajemen Report Layanan & Berita Acara', 'Service Reports & Handover Certificates (BAIT)')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Buat dokumentasi pekerjaan selesai untuk Project Base maupun Maintenance dengan multi-aset, rincian spare part, garansi, foto bukti pengerjaan, dan ekspor PDF siap serah terima.',
                'Create completion reports for Projects or Maintenance with multi-assets, spare parts, warranties, photo proof, and handover-ready PDF exports.'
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
                {t('Buat Report Layanan', 'New Service Report')}
              </button>
            )}
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">{t('Total Berita Acara', 'Total Reports')}</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {metrics.total}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">{t('Final / Disetujui Klien', 'Final / Client Approved')}</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {metrics.readyCount}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">{t('Total Aset Tercakup', 'Total Assets Covered')}</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {metrics.totalAssets}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">{t('Foto Dokumentasi', 'Documentation Photos')}</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {metrics.totalPhotos}
            </div>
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
                placeholder={t(
                  'Cari nomor berita acara, judul pekerjaan, klien, teknisi, atau nama aset...',
                  'Search report #, job title, client, technician, or asset name...'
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
              value={sourceFilter}
              onChange={(e) =>
                setSourceFilter(e.target.value as ServiceReportSourceType | 'all')
              }
              aria-label={t('Filter sumber pekerjaan', 'Filter work category')}
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">{t('Semua Kategori Pekerjaan', 'All Work Categories')}</option>
              {SERVICE_REPORT_SOURCE_TYPES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ServiceReportStatus | 'all')}
              aria-label={t('Filter status laporan', 'Filter report status')}
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">{t('Semua Status Dokumen', 'All Document Statuses')}</option>
              {SERVICE_REPORT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Workspace */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <FileText className="mx-auto h-7 w-7 text-slate-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Belum ada laporan layanan / berita acara
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Buat laporan baru dari awal atau tarik langsung dari Maintenance dan Service Project Base.
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={onAddNew}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                <Plus className="h-4 w-4" />
                Buat Report Layanan
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Report List (5 Cols) */}
            <div className="space-y-3 lg:col-span-5">
              {filtered.map((rpt) => {
                const active = selectedReport?.id === rpt.id;
                const compName = rpt.companyId
                  ? companyMap.get(rpt.companyId)?.name ?? 'Umum'
                  : 'Umum / Internal';
                const totalAssetCount =
                  rpt.deviceItems && rpt.deviceItems.length > 0
                    ? rpt.deviceItems.length
                    : rpt.assetEntryIds.length + rpt.manualAssetLabels.length;

                return (
                  <button
                    key={rpt.id}
                    type="button"
                    onClick={() => setSelectedId(rpt.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                      active
                        ? 'border-brand-500 bg-white dark:border-brand-500 dark:bg-zinc-900'
                        : 'border-zinc-200/90 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-600 dark:text-slate-400">
                        {rpt.reportNumber} · {rpt.sourceType}
                      </span>
                      <span className={`font-medium ${STATUS_COLOR[rpt.status]}`}>
                        {rpt.status}
                      </span>
                    </div>

                    <h2 className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {rpt.title}
                    </h2>

                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {compName} · Teknisi: {rpt.technician || '—'}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-zinc-100 pt-2.5 text-xs text-slate-600 dark:border-zinc-800 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Calendar className="h-3.5 w-3.5" />
                        {rpt.workEndDate || rpt.workStartDate || '—'}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <HardDrive className="h-3.5 w-3.5" />
                        {totalAssetCount} aset
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Package className="h-3.5 w-3.5" />
                        {rpt.usedParts.length} part
                      </span>
                      {(rpt.serviceCatalogItems?.length ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 tabular-nums text-brand-700 dark:text-brand-400">
                          {rpt.serviceCatalogItems!.length} jasa SKU
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Camera className="h-3.5 w-3.5" />
                        {rpt.photos.length} foto
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Detail Inspector (7 Cols) */}
            {selectedReport && (
              <div className="space-y-5 rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
                {/* Inspector Header */}
                <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4 sm:flex-row sm:items-start sm:justify-between dark:border-zinc-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                        {selectedReport.reportNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedReport.sourceType}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {selectedReport.companyId
                          ? companyMap.get(selectedReport.companyId)?.name ?? 'Umum'
                          : 'Umum / Internal'}
                      </span>
                    </div>
                    <h2 className="mt-1 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                      {selectedReport.title}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canEdit ? (
                      <select
                        value={selectedReport.status}
                        onChange={(e) =>
                          onChangeStatus(selectedReport.id, e.target.value as ServiceReportStatus)
                        }
                        aria-label="Ubah status laporan"
                        className="h-9 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                      >
                        {SERVICE_REPORT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className={`text-xs font-semibold ${STATUS_COLOR[selectedReport.status]}`}>
                        {selectedReport.status}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleExportPdf(selectedReport)}
                      disabled={exportingId === selectedReport.id}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 disabled:opacity-60 whitespace-nowrap"
                    >
                      <FileDown className="h-4 w-4" />
                      {exportingId === selectedReport.id ? 'Membuat PDF...' : 'Ekspor PDF'}
                    </button>

                    {canCreateInvoice && onCreateInvoice && (
                      <button
                        type="button"
                        onClick={() => onCreateInvoice(selectedReport)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 whitespace-nowrap"
                      >
                        <Receipt className="h-4 w-4" />
                        Buat Invoice
                      </button>
                    )}

                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEdit(selectedReport)}
                          title="Edit laporan"
                          className="rounded-lg border border-zinc-200 p-2 text-slate-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        {confirmDeleteId === selectedReport.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              onDelete(selectedReport.id);
                              setConfirmDeleteId(null);
                            }}
                            className="h-9 rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white"
                          >
                            Hapus
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(selectedReport.id)}
                            title="Hapus laporan"
                            className="rounded-lg border border-zinc-200 p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:border-zinc-700 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                  <div>
                    <div className="text-slate-600 dark:text-slate-400">Cabang / Lokasi</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {selectedReport.branchId
                        ? branchMap.get(selectedReport.branchId)?.name ?? '—'
                        : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600 dark:text-slate-400">PIC Klien</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {selectedReport.clientPic || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600 dark:text-slate-400">Teknisi Pelaksana</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {selectedReport.technician || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600 dark:text-slate-400">Tanggal Pengerjaan</div>
                    <div className="mt-0.5 font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                      {selectedReport.workStartDate || '—'}
                      {selectedReport.workEndDate &&
                      selectedReport.workEndDate !== selectedReport.workStartDate
                        ? ` → ${selectedReport.workEndDate}`
                        : ''}
                    </div>
                  </div>
                </div>

                {/* Daftar Perangkat & Aktivitas Pengerjaan */}
                <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Daftar Perangkat &amp; Aktivitas Pengerjaan
                    </h3>
                    <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      {selectedDeviceBlocks.length} perangkat
                    </span>
                  </div>

                  {selectedDeviceBlocks.length === 0 ? (
                    <p className="text-xs text-slate-500">Belum ada perangkat atau aktivitas dicatat.</p>
                  ) : (
                    <div className="space-y-3">
                      {selectedDeviceBlocks.map((dev, idx) => {
                        const linkedAsset = dev.assetEntryId
                          ? entryMap.get(dev.assetEntryId)
                          : undefined;
                        const statusColor =
                          dev.serviceStatus === 'Selesai'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : dev.serviceStatus === 'Menunggu Spare Part' ||
                                dev.serviceStatus === 'Perlu Tindak Lanjut'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-brand-700 dark:text-brand-400';

                        return (
                          <div
                            key={dev.id || idx}
                            className="overflow-hidden rounded-xl border border-zinc-200/90 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/50"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200/80 bg-zinc-100/70 px-3.5 py-2 dark:border-zinc-800 dark:bg-zinc-900">
                              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                <span>
                                  Perangkat #{idx + 1}: {dev.deviceName || 'Perangkat IT'}
                                </span>
                                {linkedAsset && onViewAsset && (
                                  <button
                                    type="button"
                                    onClick={() => onViewAsset(linkedAsset)}
                                    className="text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
                                  >
                                    (Buka Vault)
                                  </button>
                                )}
                              </div>
                              <span className={`text-xs font-semibold ${statusColor}`}>
                                {dev.serviceStatus || 'Selesai'}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 gap-x-4 gap-y-2 p-3.5 text-xs sm:grid-cols-2">
                              <div>
                                <span className="text-slate-500 dark:text-slate-400">
                                  Nama Pengguna:{' '}
                                </span>
                                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                                  {dev.userName || '-'}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500 dark:text-slate-400">Type: </span>
                                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                                  {dev.deviceType || '-'}
                                </span>
                              </div>
                              <div className="sm:col-span-2">
                                <span className="text-slate-500 dark:text-slate-400">
                                  Spesifikasi:{' '}
                                </span>
                                <span className="text-zinc-800 dark:text-zinc-200">
                                  {dev.specsSummary || '-'}
                                </span>
                              </div>
                            </div>

                            <div className="border-t border-zinc-200/80 bg-white px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
                              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                                Aktivitas yang Dikerjakan:
                              </div>
                              <div className="mt-1 whitespace-pre-line leading-relaxed text-zinc-800 dark:text-zinc-200">
                                {dev.activityDescription?.trim() ||
                                  'Pengecekan, perawatan, dan verifikasi fungsi perangkat telah diselesaikan.'}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Jasa & Layanan SKU */}
                {(selectedReport.serviceCatalogItems?.length ?? 0) > 0 && (
                  <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Jasa &amp; Layanan Dikerjakan (Master SKU)
                      </h3>
                      <span className="font-mono text-xs font-semibold tabular-nums text-brand-700 dark:text-brand-400">
                        Total Jasa:{' '}
                        {formatCurrencyIdr(
                          (selectedReport.serviceCatalogItems ?? []).reduce(
                            (sum, item) => sum + item.qty * item.unitPrice,
                            0
                          )
                        )}
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                          <tr>
                            <th className="py-2 pl-3 pr-3">Kode SKU</th>
                            <th className="py-2 pr-3">Layanan &amp; Kategori</th>
                            <th className="py-2 pr-3 text-right">Qty</th>
                            <th className="py-2 pr-3 text-right">Tarif Satuan</th>
                            <th className="py-2 pr-3 text-right">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                          {(selectedReport.serviceCatalogItems ?? []).map((svc) => (
                            <tr key={svc.id}>
                              <td className="py-2 pl-3 pr-3 font-mono font-medium text-brand-700 dark:text-brand-400">
                                {svc.sku || '—'}
                              </td>
                              <td className="py-2 pr-3">
                                <div className="font-medium text-zinc-900 dark:text-zinc-100">
                                  {svc.serviceName}
                                </div>
                                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                                  {svc.category}
                                  {svc.notes ? ` · ${svc.notes}` : ''}
                                </div>
                              </td>
                              <td className="py-2 pr-3 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                                {svc.qty} {svc.unit}
                              </td>
                              <td className="py-2 pr-3 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                                {formatCurrencyIdr(svc.unitPrice)}
                              </td>
                              <td className="py-2 pr-3 text-right font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                                {formatCurrencyIdr(svc.qty * svc.unitPrice)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Spare Parts & Warranties */}
                <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Spare Part &amp; Informasi Garansi
                    </h3>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {selectedReport.serviceWarrantyMonths > 0
                        ? `Garansi Layanan ${selectedReport.serviceWarrantyMonths} Bulan (s/d ${
                            selectedReport.serviceWarrantyExpiry || '—'
                          })`
                        : selectedReport.serviceWarrantyExpiry
                          ? `Garansi s/d ${selectedReport.serviceWarrantyExpiry}`
                          : 'Garansi Sesuai Ketentuan'}
                    </span>
                  </div>

                  {selectedReport.usedParts.length > 0 ? (
                    <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                          <tr>
                            <th className="py-2 pl-3 pr-3">Spare Part</th>
                            <th className="py-2 pr-3">Perangkat Tujuan</th>
                            <th className="py-2 pr-3">Qty</th>
                            <th className="py-2 pr-3">Garansi Part</th>
                            <th className="py-2 pr-3">Garansi Pasang</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                          {selectedReport.usedParts.map((p) => {
                            const partDeviceName = p.assetEntryId
                              ? entryMap.get(p.assetEntryId)?.name || p.assetLabel || '—'
                              : p.assetLabel || 'Umum / Semua Perangkat';
                            return (
                              <tr key={p.id}>
                                <td className="py-2 pl-3 pr-3 font-medium text-zinc-900 dark:text-zinc-100">
                                  {p.partCode ? `[${p.partCode}] ` : ''}
                                  {p.partName}
                                </td>
                                <td className="py-2 pr-3 font-medium text-brand-700 dark:text-brand-400">
                                  {partDeviceName}
                                </td>
                                <td className="py-2 pr-3 tabular-nums">{p.qty}x</td>
                                <td className="py-2 pr-3 font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                                  {p.partWarrantyMonths > 0 ? `${p.partWarrantyMonths} bln` : '—'}
                                  {p.partWarrantyExpiry ? ` (${p.partWarrantyExpiry})` : ''}
                                </td>
                                <td className="py-2 pr-3 font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                                  {p.installWarrantyMonths > 0
                                    ? `${p.installWarrantyMonths} bln`
                                    : '—'}
                                  {p.installWarrantyExpiry ? ` (${p.installWarrantyExpiry})` : ''}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Tidak ada spare part fisik yang digunakan pada pekerjaan ini.
                    </p>
                  )}

                  {(selectedReport.warrantyTerms || selectedReport.notes) && (
                    <div className="mt-3 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300">
                      {selectedReport.warrantyTerms && (
                        <div>
                          <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                            Ketentuan Garansi:{' '}
                          </span>
                          {selectedReport.warrantyTerms}
                        </div>
                      )}
                      {selectedReport.notes && (
                        <div className="mt-1">
                          <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                            Catatan:{' '}
                          </span>
                          {selectedReport.notes}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Digital Signatures Block */}
                <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Tanda Tangan Digital &amp; Verifikasi BAST
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      Tercetak otomatis di PDF Berita Acara
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {(
                      [
                        {
                          slot: 'sktSignature' as const,
                          title: 'Pelaksana (PT. SKT Global Indonesia)',
                          sig: selectedReport.sktSignature ?? null,
                          fallbackName: selectedReport.technician || currentUserName || 'Teknisi SKT',
                        },
                        {
                          slot: 'clientSignature' as const,
                          title: 'PIC / Perwakilan Perusahaan Klien',
                          sig: selectedReport.clientSignature ?? null,
                          fallbackName: selectedReport.clientPic || 'PIC Klien',
                        },
                      ] as const
                    ).map((item) => (
                      <div
                        key={item.slot}
                        className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200/90 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {item.sig?.signatureDataUrl ? (
                            <div className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-white p-1 dark:border-zinc-700">
                              <img
                                src={item.sig.signatureDataUrl}
                                alt={item.sig.signerName}
                                className="max-h-full max-w-full object-contain"
                              />
                            </div>
                          ) : (
                            <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-white text-[10px] text-slate-400 dark:border-zinc-700 dark:bg-zinc-900">
                              Belum TTD
                            </div>
                          )}
                          <div className="min-w-0 text-xs">
                            <div className="text-[11px] text-slate-500">{item.title}</div>
                            <div className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                              {item.sig ? item.sig.signerName : item.fallbackName}
                            </div>
                            {item.sig && (
                              <div className="text-[10px] text-emerald-700 dark:text-emerald-400">
                                ✓ {item.sig.signedAt.slice(0, 10)} · {item.sig.method}
                              </div>
                            )}
                          </div>
                        </div>
                        {canEdit && onSignReport && (
                          <button
                            type="button"
                            onClick={() => setSignSlot(item.slot)}
                            className="shrink-0 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-brand-700 hover:border-brand-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-brand-400"
                          >
                            {item.sig ? 'Ubah TTD' : 'Tanda Tangani'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Documentation Photos */}
                <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Foto Dokumentasi Pekerjaan ({selectedReport.photos.length})
                    </h3>
                    {selectedReport.photos.length === 0 && (
                      <button
                        type="button"
                        onClick={() => onEdit(selectedReport)}
                        className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
                      >
                        + Unggah Foto Dokumentasi
                      </button>
                    )}
                  </div>

                  {selectedReport.photos.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-zinc-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-zinc-800">
                      Belum ada foto dokumentasi terlampir. Klik Edit atau Unggah Foto untuk melampirkan bukti pengerjaan ke dalam PDF.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {selectedReport.photos.map((photo) => {
                        const photoAssetName = photo.assetEntryId
                          ? entryMap.get(photo.assetEntryId)?.name || photo.assetLabel || ''
                          : photo.assetLabel || '';
                        return (
                          <button
                            key={photo.id}
                            type="button"
                            onClick={() => setPreviewPhoto(photo)}
                            className="group overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 text-left transition-colors hover:border-brand-500 dark:border-zinc-800 dark:bg-zinc-950/60"
                          >
                            <div className="aspect-[16/10] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                              <AuthImage
                                src={photo.dataUrl}
                                alt={photo.caption || photo.stage}
                                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                              />
                            </div>
                            <div className="p-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                                <span className="font-semibold text-brand-700 dark:text-brand-400">
                                  {photo.stage}
                                </span>
                                {photoAssetName && (
                                  <span className="truncate font-medium text-zinc-700 dark:text-zinc-300">
                                    Aset: {photoAssetName}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 line-clamp-2 text-xs text-zinc-700 dark:text-zinc-300">
                                {photo.caption || 'Dokumentasi pekerjaan'}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Lightbox Photo Preview */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/75 p-4 backdrop-blur-xs"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900 text-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-brand-400">{previewPhoto.stage}</span>
                  {(previewPhoto.assetEntryId || previewPhoto.assetLabel) && (
                    <span className="text-zinc-300">
                      · Aset:{' '}
                      {previewPhoto.assetEntryId
                        ? entryMap.get(previewPhoto.assetEntryId)?.name || previewPhoto.assetLabel
                        : previewPhoto.assetLabel}
                    </span>
                  )}
                </div>
                <div className="text-sm font-medium">
                  {previewPhoto.caption || 'Dokumentasi Pekerjaan'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                aria-label="Tutup pratinjau foto"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex max-h-[75vh] items-center justify-center bg-black p-4">
              <AuthImage
                src={previewPhoto.dataUrl}
                alt={previewPhoto.caption || previewPhoto.stage}
                className="max-h-[70vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {selectedReport && signSlot && onSignReport && (
        <SignaturePadModal
          open={true}
          title={
            signSlot === 'sktSignature'
              ? 'Tanda Tangan Pelaksana (SKT)'
              : 'Tanda Tangan PIC / Perwakilan Klien'
          }
          subtitle={`${selectedReport.reportNumber} · ${selectedReport.title}`}
          defaultSignerName={
            signSlot === 'sktSignature'
              ? selectedReport.technician || currentUserName || ''
              : selectedReport.clientPic || ''
          }
          defaultSignerRole={
            signSlot === 'sktSignature'
              ? 'Teknisi IT / Engineer PT. SKT Global Indonesia'
              : 'PIC / Perwakilan Klien'
          }
          docNumber={selectedReport.reportNumber}
          existingSignature={selectedReport[signSlot] ?? null}
          profileSignatureDataUrl={
            signSlot === 'sktSignature' ? savedUserSignatureDataUrl : undefined
          }
          onClose={() => setSignSlot(null)}
          onConfirm={(stamp) => {
            onSignReport(selectedReport.id, signSlot, stamp);
            setSignSlot(null);
          }}
        />
      )}
    </div>
  );
}
