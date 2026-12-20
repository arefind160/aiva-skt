import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  HardDrive,
  Laptop,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { AuthImage } from './AuthAssetMedia';
import {
  ClientBranch,
  CompanyEntity,
  DEVICE_HANDOVER_STATUSES,
  DeviceHandover,
  DeviceHandoverStatus,
  DigitalSignatureStamp,
  HANDOVER_DEVICE_CATEGORIES,
  HandoverDeviceCategory,
  HelpdeskTicket,
  MaintenanceRecord,
  ServiceProject,
  ServiceReportPhoto,
  VaultEntry,
} from '../types/vault';
import {
  exportDeviceHandoverPdf,
  exportDeviceIdentityLabelPdf,
  generateHandoverQrDataUrl,
} from '../utils/deviceHandoverPdf';
import { useI18n } from '../utils/i18n';
import { SignatureCaptureField, SignaturePadModal } from './SignaturePadModal';
import { InlineClientFilter } from './InlineClientFilter';

interface DeviceHandoversViewProps {
  handovers: DeviceHandover[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  entries: VaultEntry[];
  tickets: HelpdeskTicket[];
  maintenanceRecords: MaintenanceRecord[];
  serviceProjects: ServiceProject[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  canEdit: boolean;
  canSeeSecrets: boolean;
  currentUserName?: string;
  savedUserSignatureDataUrl?: string;
  onAddNew: () => void;
  onEdit: (handover: DeviceHandover) => void;
  onDelete: (handoverId: string) => void;
  onChangeStatus: (handoverId: string, status: DeviceHandoverStatus) => void;
  onSignHandover?: (
    handoverId: string,
    slot:
      | 'pickupClientSignature'
      | 'pickupTechSignature'
      | 'returnTechSignature'
      | 'returnClientSignature',
    stamp: DigitalSignatureStamp
  ) => void;
  onMarkReturned: (
    handoverId: string,
    payload: {
      returnedDate: string;
      returnedTime: string;
      returnedByTechnician: string;
      receivedBackByClient: string;
      returnChecklistVerified: boolean;
      returnConditionNotes: string;
      returnTechSignature?: DigitalSignatureStamp | null;
      returnClientSignature?: DigitalSignatureStamp | null;
    }
  ) => void;
  onViewAsset?: (entry: VaultEntry) => void;
  onCreateMaintenanceFromHandover?: (handover: DeviceHandover) => void;
  onCreateReportFromHandover?: (handover: DeviceHandover) => void;
}

const STATUS_COLOR: Record<DeviceHandoverStatus, string> = {
  'Dibawa Teknisi (Workshop)': 'text-amber-700 dark:text-amber-400',
  'Dalam Pengerjaan': 'text-sky-700 dark:text-sky-400',
  'Siap Dikembalikan': 'text-brand-700 dark:text-brand-400',
  'Dikembalikan ke Klien': 'text-emerald-700 dark:text-emerald-400',
};

const CHECKLIST_ITEMS: {
  key: 'chargerAdapter' | 'powerCable' | 'bagOrSleeve' | 'mouseOrDongle' | 'batteryAttached' | 'externalStorage';
  label: string;
}[] = [
  { key: 'chargerAdapter', label: 'Adaptor / Charger' },
  { key: 'powerCable', label: 'Kabel Power / AC' },
  { key: 'bagOrSleeve', label: 'Tas / Sleeve' },
  { key: 'mouseOrDongle', label: 'Mouse / Dongle USB' },
  { key: 'batteryAttached', label: 'Baterai Terpasang' },
  { key: 'externalStorage', label: 'SSD / HDD Eksternal' },
];

export function DeviceHandoversView({
  handovers,
  companies,
  branches,
  entries,
  tickets,
  maintenanceRecords,
  serviceProjects,
  activeCompanyId,
  onChangeActiveCompany,
  canEdit,
  canSeeSecrets,
  currentUserName,
  savedUserSignatureDataUrl,
  onAddNew,
  onEdit,
  onDelete,
  onChangeStatus,
  onSignHandover,
  onMarkReturned,
  onViewAsset,
  onCreateMaintenanceFromHandover,
  onCreateReportFromHandover,
}: DeviceHandoversViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<DeviceHandoverStatus | 'all' | 'active_only'>('all');
  const [categoryFilter, setCategoryFilter] = useState<HandoverDeviceCategory | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(() => handovers[0]?.id ?? null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);
  const [exportingLabelId, setExportingLabelId] = useState<string | null>(null);
  const { t } = useI18n();
  const [showQrModal, setShowQrModal] = useState(false);
  const [showSecretPin, setShowSecretPin] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<ServiceReportPhoto | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [signModalSlot, setSignModalSlot] = useState<
    | 'pickupClientSignature'
    | 'pickupTechSignature'
    | 'returnTechSignature'
    | 'returnClientSignature'
    | null
  >(null);

  // Return Modal state
  const [returnTarget, setReturnTarget] = useState<DeviceHandover | null>(null);
  const [retDate, setRetDate] = useState('');
  const [retTime, setRetTime] = useState('');
  const [retTech, setRetTech] = useState('');
  const [retClient, setRetClient] = useState('');
  const [retChecklistOk, setRetChecklistOk] = useState(true);
  const [retNotes, setRetNotes] = useState('');
  const [retTechSignature, setRetTechSignature] = useState<DigitalSignatureStamp | null>(null);
  const [retClientSignature, setRetClientSignature] = useState<DigitalSignatureStamp | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);
  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const ticketMap = useMemo(() => new Map(tickets.map((t) => [t.id, t])), [tickets]);
  const maintMap = useMemo(
    () => new Map(maintenanceRecords.map((m) => [m.id, m])),
    [maintenanceRecords]
  );
  const projectMap = useMemo(
    () => new Map(serviceProjects.map((p) => [p.id, p])),
    [serviceProjects]
  );

  const isOverdue = (h: DeviceHandover) =>
    Boolean(
      h.expectedReturnDate &&
        h.expectedReturnDate < todayIso &&
        h.status !== 'Dikembalikan ke Klien'
    );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return handovers.filter((h) => {
      if (activeCompanyId !== 'all' && h.companyId !== activeCompanyId) return false;
      if (statusFilter === 'active_only') {
        if (h.status === 'Dikembalikan ke Klien') return false;
      } else if (statusFilter !== 'all' && h.status !== statusFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && h.deviceCategory !== categoryFilter) return false;
      if (q) {
        const compName = h.companyId ? companyMap.get(h.companyId)?.name ?? '' : '';
        const hay = [
          h.handoverNumber,
          h.identityCode,
          h.deviceName,
          h.brandModel,
          h.assetTag,
          h.serialNumber,
          h.hostnameOrMac,
          h.unitHolderName,
          h.unitHolderDepartment,
          h.clientHandedBy,
          h.technicianName,
          compName,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [handovers, activeCompanyId, statusFilter, categoryFilter, search, companyMap]);

  const selectedHandover = useMemo(
    () => filtered.find((h) => h.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  useEffect(() => {
    setShowSecretPin(false);
    if (!selectedHandover) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    const compName = selectedHandover.companyId
      ? companyMap.get(selectedHandover.companyId)?.name ?? 'Klien Umum'
      : 'Klien Umum';
    void generateHandoverQrDataUrl(selectedHandover, compName, 220).then((url) => {
      if (active) setQrDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [selectedHandover, companyMap]);

  const metrics = useMemo(() => {
    const scoped =
      activeCompanyId === 'all'
        ? handovers
        : handovers.filter((h) => h.companyId === activeCompanyId);
    const inCustody = scoped.filter((h) => h.status !== 'Dikembalikan ke Klien').length;
    const overdue = scoped.filter((h) => isOverdue(h)).length;
    const returned = scoped.filter((h) => h.status === 'Dikembalikan ke Klien').length;
    return {
      total: scoped.length,
      inCustody,
      overdue,
      returned,
    };
  }, [handovers, activeCompanyId, todayIso]);

  const openReturnModal = (h: DeviceHandover) => {
    setReturnTarget(h);
    setRetDate(new Date().toISOString().slice(0, 10));
    setRetTime(new Date().toTimeString().slice(0, 5));
    setRetTech(h.returnedByTechnician || h.technicianName || '');
    setRetClient(h.receivedBackByClient || h.unitHolderName || h.clientHandedBy || '');
    setRetChecklistOk(true);
    setRetNotes(h.returnConditionNotes || 'Unit dites normal dan dikembalikan lengkap ke klien.');
    setRetTechSignature(h.returnTechSignature ?? null);
    setRetClientSignature(h.returnClientSignature ?? null);
  };

  const handleReturnSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    onMarkReturned(returnTarget.id, {
      returnedDate: retDate || todayIso,
      returnedTime: retTime,
      returnedByTechnician: retTech.trim() || returnTarget.technicianName,
      receivedBackByClient: retClient.trim() || returnTarget.clientHandedBy,
      returnChecklistVerified: retChecklistOk,
      returnConditionNotes: retNotes.trim(),
      returnTechSignature: retTechSignature,
      returnClientSignature: retClientSignature,
    });
    setReturnTarget(null);
  };

  const handleExportPdf = async (h: DeviceHandover) => {
    if (exportingPdfId) return;
    setExportingPdfId(h.id);
    try {
      const company = h.companyId ? companyMap.get(h.companyId) ?? null : null;
      const branch = h.branchId ? branchMap.get(h.branchId) ?? null : null;
      const asset = h.assetEntryId ? entryMap.get(h.assetEntryId) ?? null : null;
      await exportDeviceHandoverPdf(h, { company, branch, asset });
    } finally {
      setExportingPdfId(null);
    }
  };

  const handleExportLabelPdf = async (h: DeviceHandover) => {
    if (exportingLabelId) return;
    setExportingLabelId(h.id);
    try {
      const company = h.companyId ? companyMap.get(h.companyId) ?? null : null;
      await exportDeviceIdentityLabelPdf(h, { company });
    } finally {
      setExportingLabelId(null);
    }
  };

  const linkedAsset =
    selectedHandover?.assetEntryId ? entryMap.get(selectedHandover.assetEntryId) ?? null : null;
  const linkedTicket =
    selectedHandover?.linkedTicketId
      ? ticketMap.get(selectedHandover.linkedTicketId) ?? null
      : null;
  const linkedMaint =
    selectedHandover?.linkedMaintenanceId
      ? maintMap.get(selectedHandover.linkedMaintenanceId) ?? null
      : null;
  const linkedProject =
    selectedHandover?.linkedProjectId
      ? projectMap.get(selectedHandover.linkedProjectId) ?? null
      : null;

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Operasional IT & Layanan · Serah Terima Lapangan & Identitas Perangkat', 'IT Operations · Device Handover & Unit Tracking')}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Serah Terima & Identitas Unit Perangkat Klien', 'Client Device Handovers & Workshop Intake')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Lacak laptop atau komputer klien yang dibawa teknisi ke workshop dengan kode identitas unik, label stiker QR, checklist kelengkapan bawaan, dan Berita Acara pengembalian unit.',
                'Track client laptops or computers taken to the workshop with unique ID codes, QR labels, accessory checklists, and return certificates.'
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
              {t('Catat Serah Terima Unit', 'New Device Handover')}
            </button>
          )}
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total Serah Terima</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {metrics.total}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Dibawa Teknisi / Workshop
            </div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
              {metrics.inCustody}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Melewati Target Kembali
            </div>
            <div
              className={`mt-1.5 text-2xl font-semibold tabular-nums ${
                metrics.overdue > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-zinc-900 dark:text-zinc-50'
              }`}
            >
              {metrics.overdue}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Sudah Dikembalikan</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {metrics.returned}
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
                placeholder="Cari nomor STU, kode identitas QR, nama unit, S/N, asset tag, atau user pemegang..."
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
              onChange={(e) =>
                setStatusFilter(e.target.value as DeviceHandoverStatus | 'all' | 'active_only')
              }
              aria-label="Filter status serah terima"
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">Semua Status Custody</option>
              <option value="active_only">Masih Dibawa / Belum Kembali</option>
              {DEVICE_HANDOVER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as HandoverDeviceCategory | 'all')
              }
              aria-label="Filter kategori perangkat"
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">Semua Kategori Unit</option>
              {HANDOVER_DEVICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Master-Detail Workspace */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <Laptop className="mx-auto h-7 w-7 text-slate-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Belum ada catatan serah terima unit perangkat
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Catat setiap laptop atau PC klien yang dibawa ke workshop agar identitas unit, kelengkapan charger/tas, dan status pengembalian tercatat rapi.
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={onAddNew}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                <Plus className="h-4 w-4" />
                Catat Serah Terima Unit
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left List (5 Cols) */}
            <div className="space-y-3 lg:col-span-5">
              {filtered.map((h) => {
                const active = selectedHandover?.id === h.id;
                const compName = h.companyId
                  ? companyMap.get(h.companyId)?.name ?? 'Umum'
                  : 'Umum / Internal';
                const overdue = isOverdue(h);
                const checkedCount = CHECKLIST_ITEMS.filter((item) => h.checklist[item.key]).length;

                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setSelectedId(h.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                      active
                        ? 'border-brand-500 bg-white dark:border-brand-500 dark:bg-zinc-900'
                        : 'border-zinc-200/90 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-600 dark:text-slate-400">
                        {h.handoverNumber} · {h.identityCode}
                      </span>
                      <span className={`font-semibold ${STATUS_COLOR[h.status]}`}>{h.status}</span>
                    </div>

                    <h2 className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {h.deviceName}
                    </h2>

                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {compName}
                      {h.unitHolderName ? ` · User: ${h.unitHolderName}` : ''}
                    </div>

                    <div className="mt-1.5 font-mono text-xs text-zinc-600 dark:text-zinc-400">
                      {[
                        h.deviceCategory,
                        h.assetTag ? `Tag ${h.assetTag}` : '',
                        h.serialNumber ? `S/N ${h.serialNumber}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-zinc-100 pt-2.5 text-xs text-slate-600 dark:border-zinc-800 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Calendar className="h-3.5 w-3.5" />
                        {h.handoverDate}
                        {h.expectedReturnDate ? ` → ${h.expectedReturnDate}` : ''}
                      </span>
                      <span className="tabular-nums">{checkedCount} kelengkapan</span>
                      {overdue && (
                        <span className="inline-flex items-center gap-1 font-semibold text-red-600 dark:text-red-400">
                          <AlertCircle className="h-3.5 w-3.5" />
                          Lewat Target
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Detail Inspector (7 Cols) */}
            {selectedHandover && (
              <div className="space-y-5 rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
                {/* Inspector Header */}
                <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                        <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                          {selectedHandover.handoverNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{selectedHandover.handoverType}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {selectedHandover.companyId
                            ? companyMap.get(selectedHandover.companyId)?.name ?? 'Umum'
                            : 'Umum / Internal'}
                        </span>
                      </div>
                      <h2 className="mt-1 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                        {selectedHandover.deviceName}
                      </h2>
                      {selectedHandover.brandModel && (
                        <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          {selectedHandover.brandModel} · {selectedHandover.deviceCategory}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canEdit && (
                        <select
                          value={selectedHandover.status}
                          onChange={(e) =>
                            onChangeStatus(
                              selectedHandover.id,
                              e.target.value as DeviceHandoverStatus
                            )
                          }
                          aria-label="Ubah status custody unit"
                          className="h-9 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                        >
                          {DEVICE_HANDOVER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      )}

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onEdit(selectedHandover)}
                          title="Edit serah terima unit"
                          className="rounded-lg border border-zinc-200 p-2 text-slate-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}

                      {canEdit &&
                        (confirmDeleteId === selectedHandover.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              onDelete(selectedHandover.id);
                              setConfirmDeleteId(null);
                            }}
                            className="h-9 rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white"
                          >
                            Hapus
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(selectedHandover.id)}
                            title="Hapus catatan serah terima"
                            className="rounded-lg border border-zinc-200 p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:border-zinc-700 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ))}
                    </div>
                  </div>

                  {/* Primary Action Bar */}
                  <div className="flex flex-wrap items-center gap-2">
                    {canEdit && selectedHandover.status !== 'Dikembalikan ke Klien' && (
                      <button
                        type="button"
                        onClick={() => openReturnModal(selectedHandover)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Tandai Dikembalikan ke Klien
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowQrModal(true)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                    >
                      <QrCode className="h-4 w-4 text-brand-700 dark:text-brand-400" />
                      Label Identitas QR
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExportPdf(selectedHandover)}
                      disabled={exportingPdfId === selectedHandover.id}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 disabled:opacity-60 whitespace-nowrap"
                    >
                      <FileDown className="h-4 w-4" />
                      {exportingPdfId === selectedHandover.id
                        ? 'Membuat PDF...'
                        : 'Unduh PDF BAST Unit'}
                    </button>
                  </div>
                </div>

                {/* Unit Identity Card + QR Code */}
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-zinc-200/90 bg-zinc-50/70 p-4 sm:grid-cols-12 dark:border-zinc-800 dark:bg-zinc-950/50">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs sm:col-span-9 sm:grid-cols-3">
                    <div>
                      <div className="text-slate-600 dark:text-slate-400">Kode Identitas Stiker</div>
                      <div className="mt-0.5 font-mono font-semibold text-brand-700 dark:text-brand-400">
                        {selectedHandover.identityCode}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-600 dark:text-slate-400">Asset Tag</div>
                      <div className="mt-0.5 font-mono font-medium text-zinc-900 dark:text-zinc-100">
                        {selectedHandover.assetTag || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-600 dark:text-slate-400">Serial Number (S/N)</div>
                      <div className="mt-0.5 font-mono font-medium text-zinc-900 dark:text-zinc-100">
                        {selectedHandover.serialNumber || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-600 dark:text-slate-400">Hostname / MAC</div>
                      <div className="mt-0.5 font-mono text-zinc-800 dark:text-zinc-200">
                        {selectedHandover.hostnameOrMac || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-600 dark:text-slate-400">User Pemegang Unit</div>
                      <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                        {selectedHandover.unitHolderName || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-600 dark:text-slate-400">Divisi / Departemen</div>
                      <div className="mt-0.5 text-zinc-800 dark:text-zinc-200">
                        {selectedHandover.unitHolderDepartment || '—'}
                      </div>
                    </div>

                    {selectedHandover.specsSummary && (
                      <div className="col-span-2 sm:col-span-3">
                        <div className="text-slate-600 dark:text-slate-400">Spesifikasi Perangkat</div>
                        <div className="mt-0.5 text-zinc-800 dark:text-zinc-200">
                          {selectedHandover.specsSummary}
                        </div>
                      </div>
                    )}

                    {canSeeSecrets && selectedHandover.tempAccessPinOrPassword && (
                      <div className="col-span-2 sm:col-span-3">
                        <div className="text-slate-600 dark:text-slate-400">
                          PIN / Password Sementara OS (Hanya Internal Teknisi)
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 font-mono text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
                            {showSecretPin ? selectedHandover.tempAccessPinOrPassword : '••••••••'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowSecretPin((v) => !v)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
                          >
                            {showSecretPin ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" /> Sembunyikan
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" /> Tampilkan
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* QR Code Mini Preview */}
                  <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white p-3 text-center sm:col-span-3 dark:border-zinc-800 dark:bg-zinc-900">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`QR ${selectedHandover.identityCode}`}
                        className="h-24 w-24 object-contain"
                      />
                    ) : (
                      <div className="flex h-24 w-24 items-center justify-center text-xs text-slate-400">
                        QR...
                      </div>
                    )}
                    <div className="mt-1.5 font-mono text-[11px] font-semibold text-zinc-900 dark:text-zinc-100">
                      {selectedHandover.identityCode}
                    </div>
                  </div>
                </div>

                {/* Vault Asset & Module Links */}
                {(linkedAsset || linkedTicket || linkedMaint || linkedProject) && (
                  <div className="flex flex-wrap items-center gap-3 border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
                    {linkedAsset && (
                      <button
                        type="button"
                        onClick={() => onViewAsset && onViewAsset(linkedAsset)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-medium text-brand-700 hover:border-brand-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-brand-400"
                      >
                        <HardDrive className="h-3.5 w-3.5" />
                        Aset Vault: {linkedAsset.name} ({linkedAsset.status})
                      </button>
                    )}
                    {linkedTicket && (
                      <span className="text-slate-600 dark:text-slate-400">
                        Tiket: <strong className="text-zinc-800 dark:text-zinc-200">{linkedTicket.ticketNumber}</strong>
                      </span>
                    )}
                    {linkedMaint && (
                      <span className="text-slate-600 dark:text-slate-400">
                        Maintenance: <strong className="text-zinc-800 dark:text-zinc-200">{linkedMaint.title}</strong>
                      </span>
                    )}
                    {linkedProject && (
                      <span className="text-slate-600 dark:text-slate-400">
                        Project: <strong className="text-zinc-800 dark:text-zinc-200">{linkedProject.projectCode}</strong>
                      </span>
                    )}
                  </div>
                )}

                {/* Kelengkapan Bawaan & Kondisi Fisik */}
                <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Checklist Kelengkapan Bawaan &amp; Kondisi Fisik Awal
                  </h3>

                  <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {CHECKLIST_ITEMS.map((item) => {
                      const checked = selectedHandover.checklist[item.key];
                      return (
                        <div
                          key={item.key}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                            checked
                              ? 'border-emerald-200 bg-emerald-50/70 font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                              : 'border-zinc-200 bg-zinc-50/50 text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-slate-500'
                          }`}
                        >
                          {checked ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <X className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          )}
                          <span className="truncate">{item.label}</span>
                        </div>
                      );
                    })}
                  </div>

                  {selectedHandover.checklist.otherAccessories && (
                    <div className="mt-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        Aksesoris Tambahan:{' '}
                      </span>
                      {selectedHandover.checklist.otherAccessories}
                    </div>
                  )}

                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        Kondisi Fisik Saat Masuk
                      </div>
                      <p className="mt-1 leading-relaxed text-zinc-700 dark:text-zinc-300">
                        {selectedHandover.physicalConditionIn || 'Tidak ada catatan kerusakan fisik khusus.'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        Keluhan Awal / Tujuan Dibawa
                      </div>
                      <p className="mt-1 leading-relaxed text-zinc-700 dark:text-zinc-300">
                        {selectedHandover.issueOrPurpose || '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Custody & Return Timeline */}
                <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Jejak Serah Terima Awal &amp; Pengembalian Unit
                  </h3>

                  <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-zinc-200/90 p-3.5 text-xs dark:border-zinc-800">
                      <div className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
                        <UserCheck className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" />
                        Serah Terima Awal (Check-Out)
                      </div>
                      <div className="mt-2 space-y-1 text-slate-600 dark:text-slate-400">
                        <div>
                          Waktu:{' '}
                          <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                            {selectedHandover.handoverDate}
                            {selectedHandover.handoverTime ? ` · ${selectedHandover.handoverTime}` : ''}
                          </span>
                        </div>
                        <div>
                          Target Kembali:{' '}
                          <span
                            className={`font-mono tabular-nums font-medium ${
                              isOverdue(selectedHandover)
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-zinc-900 dark:text-zinc-100'
                            }`}
                          >
                            {selectedHandover.expectedReturnDate || 'Menyesuaikan hasil cek'}
                          </span>
                        </div>
                        <div>
                          Diserahkan Klien:{' '}
                          <span className="font-medium text-zinc-900 dark:text-zinc-100">
                            {selectedHandover.clientHandedBy || '—'}
                          </span>
                          {selectedHandover.clientHandedPhone
                            ? ` (${selectedHandover.clientHandedPhone})`
                            : ''}
                        </div>
                        <div>
                          Dibawa Teknisi:{' '}
                          <span className="font-medium text-zinc-900 dark:text-zinc-100">
                            {selectedHandover.technicianName || '—'}
                          </span>
                        </div>
                      </div>
                      {onSignHandover && (
                        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-zinc-200/70 pt-2.5 dark:border-zinc-800">
                          <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-2 dark:border-zinc-800 dark:bg-zinc-950/60">
                            <div className="text-[10px] font-medium text-slate-500">TTD Klien (Check-Out)</div>
                            {selectedHandover.pickupClientSignature ? (
                              <div className="mt-1 flex items-center justify-between gap-1">
                                <span className="truncate text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                  ✓ {selectedHandover.pickupClientSignature.signerName}
                                </span>
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => setSignModalSlot('pickupClientSignature')}
                                    className="text-[10px] font-semibold text-brand-700 hover:underline dark:text-brand-400"
                                  >
                                    Ubah
                                  </button>
                                )}
                              </div>
                            ) : canEdit ? (
                              <button
                                type="button"
                                onClick={() => setSignModalSlot('pickupClientSignature')}
                                className="mt-1 text-[11px] font-semibold text-brand-700 hover:underline dark:text-brand-400"
                              >
                                + Tanda Tangani
                              </button>
                            ) : (
                              <span className="mt-1 block text-[11px] text-slate-400">Belum TTD</span>
                            )}
                          </div>
                          <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-2 dark:border-zinc-800 dark:bg-zinc-950/60">
                            <div className="text-[10px] font-medium text-slate-500">TTD Teknisi (Check-Out)</div>
                            {selectedHandover.pickupTechSignature ? (
                              <div className="mt-1 flex items-center justify-between gap-1">
                                <span className="truncate text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                  ✓ {selectedHandover.pickupTechSignature.signerName}
                                </span>
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => setSignModalSlot('pickupTechSignature')}
                                    className="text-[10px] font-semibold text-brand-700 hover:underline dark:text-brand-400"
                                  >
                                    Ubah
                                  </button>
                                )}
                              </div>
                            ) : canEdit ? (
                              <button
                                type="button"
                                onClick={() => setSignModalSlot('pickupTechSignature')}
                                className="mt-1 text-[11px] font-semibold text-brand-700 hover:underline dark:text-brand-400"
                              >
                                + Tanda Tangani
                              </button>
                            ) : (
                              <span className="mt-1 block text-[11px] text-slate-400">Belum TTD</span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <div
                      className={`rounded-xl border p-3.5 text-xs ${
                        selectedHandover.status === 'Dikembalikan ke Klien'
                          ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                          : 'border-zinc-200/90 dark:border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
                        <CheckCircle2
                          className={`h-3.5 w-3.5 ${
                            selectedHandover.status === 'Dikembalikan ke Klien'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400'
                          }`}
                        />
                        Pengembalian ke Klien (Check-In)
                      </div>
                      {selectedHandover.status === 'Dikembalikan ke Klien' ||
                      selectedHandover.returnedDate ? (
                        <div className="mt-2 space-y-1 text-slate-600 dark:text-slate-400">
                          <div>
                            Tgl Kembali:{' '}
                            <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                              {selectedHandover.returnedDate || '—'}
                              {selectedHandover.returnedTime
                                ? ` · ${selectedHandover.returnedTime}`
                                : ''}
                            </span>
                          </div>
                          <div>
                            Dikembalikan Teknisi:{' '}
                            <span className="font-medium text-zinc-900 dark:text-zinc-100">
                              {selectedHandover.returnedByTechnician ||
                                selectedHandover.technicianName ||
                                '—'}
                            </span>
                          </div>
                          <div>
                            Diterima Klien:{' '}
                            <span className="font-medium text-zinc-900 dark:text-zinc-100">
                              {selectedHandover.receivedBackByClient || '—'}
                            </span>
                          </div>
                          <div>
                            Kelengkapan:{' '}
                            <span className="font-medium text-emerald-700 dark:text-emerald-400">
                              {selectedHandover.returnChecklistVerified
                                ? 'Terverifikasi Lengkap'
                                : 'Sesuai Catatan'}
                            </span>
                          </div>
                          {selectedHandover.returnConditionNotes && (
                            <p className="pt-1 text-zinc-700 dark:text-zinc-300">
                              {selectedHandover.returnConditionNotes}
                            </p>
                          )}
                          {onSignHandover && (
                            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-emerald-200/70 pt-2.5 dark:border-emerald-900/50">
                              <div className="rounded-lg border border-emerald-200/80 bg-white/70 p-2 dark:border-emerald-900/50 dark:bg-zinc-950/60">
                                <div className="text-[10px] font-medium text-slate-500">TTD Teknisi (Check-In)</div>
                                {selectedHandover.returnTechSignature ? (
                                  <div className="mt-1 flex items-center justify-between gap-1">
                                    <span className="truncate text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                      ✓ {selectedHandover.returnTechSignature.signerName}
                                    </span>
                                    {canEdit && (
                                      <button
                                        type="button"
                                        onClick={() => setSignModalSlot('returnTechSignature')}
                                        className="text-[10px] font-semibold text-brand-700 hover:underline dark:text-brand-400"
                                      >
                                        Ubah
                                      </button>
                                    )}
                                  </div>
                                ) : canEdit ? (
                                  <button
                                    type="button"
                                    onClick={() => setSignModalSlot('returnTechSignature')}
                                    className="mt-1 text-[11px] font-semibold text-brand-700 hover:underline dark:text-brand-400"
                                  >
                                    + Tanda Tangani
                                  </button>
                                ) : (
                                  <span className="mt-1 block text-[11px] text-slate-400">Belum TTD</span>
                                )}
                              </div>
                              <div className="rounded-lg border border-emerald-200/80 bg-white/70 p-2 dark:border-emerald-900/50 dark:bg-zinc-950/60">
                                <div className="text-[10px] font-medium text-slate-500">TTD Klien (Check-In)</div>
                                {selectedHandover.returnClientSignature ? (
                                  <div className="mt-1 flex items-center justify-between gap-1">
                                    <span className="truncate text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                      ✓ {selectedHandover.returnClientSignature.signerName}
                                    </span>
                                    {canEdit && (
                                      <button
                                        type="button"
                                        onClick={() => setSignModalSlot('returnClientSignature')}
                                        className="text-[10px] font-semibold text-brand-700 hover:underline dark:text-brand-400"
                                      >
                                        Ubah
                                      </button>
                                    )}
                                  </div>
                                ) : canEdit ? (
                                  <button
                                    type="button"
                                    onClick={() => setSignModalSlot('returnClientSignature')}
                                    className="mt-1 text-[11px] font-semibold text-brand-700 hover:underline dark:text-brand-400"
                                  >
                                    + Tanda Tangani
                                  </button>
                                ) : (
                                  <span className="mt-1 block text-[11px] text-slate-400">Belum TTD</span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="mt-2 space-y-2 text-slate-600 dark:text-slate-400">
                          <p>Unit masih berada dalam tanggung jawab tim teknisi / workshop.</p>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openReturnModal(selectedHandover)}
                              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                            >
                              <ClipboardCheck className="h-3.5 w-3.5" />
                              Catat Pengembalian Unit Sekarang →
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Quick Workflow Shortcuts */}
                  {canEdit && (onCreateMaintenanceFromHandover || onCreateReportFromHandover) && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                      <span className="font-medium text-slate-600 dark:text-slate-400">
                        Tindak Lanjut Pengerjaan:
                      </span>
                      {onCreateMaintenanceFromHandover && (
                        <button
                          type="button"
                          onClick={() => onCreateMaintenanceFromHandover(selectedHandover)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-800 hover:border-brand-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                        >
                          <Wrench className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          Buat Catatan Maintenance
                        </button>
                      )}
                      {onCreateReportFromHandover && (
                        <button
                          type="button"
                          onClick={() => onCreateReportFromHandover(selectedHandover)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-medium text-zinc-800 hover:border-brand-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                        >
                          <FileText className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" />
                          Buat Berita Acara (BAST)
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Documentation Photos */}
                <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      <Camera className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" />
                      Foto Kondisi Fisik Unit ({selectedHandover.photos.length})
                    </h3>
                    {canEdit && selectedHandover.photos.length === 0 && (
                      <button
                        type="button"
                        onClick={() => onEdit(selectedHandover)}
                        className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
                      >
                        + Unggah Foto Unit
                      </button>
                    )}
                  </div>

                  {selectedHandover.photos.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-zinc-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-zinc-800">
                      Belum ada foto kondisi unit terlampir.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {selectedHandover.photos.map((photo) => (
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
                            <div className="text-xs font-semibold text-brand-700 dark:text-brand-400">
                              {photo.stage}
                            </div>
                            <div className="mt-0.5 line-clamp-2 text-xs text-zinc-700 dark:text-zinc-300">
                              {photo.caption || 'Foto kondisi fisik perangkat'}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {selectedHandover.notes && (
                    <div className="mt-3 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300">
                      <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                        Catatan Tambahan:{' '}
                      </span>
                      {selectedHandover.notes}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal: QR Identity Sticker Label Preview & PDF Download */}
      {showQrModal && selectedHandover && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/75 p-4 backdrop-blur-xs"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <QrCode className="h-4 w-4 text-brand-700 dark:text-brand-400" />
                <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Label Stiker Identitas Unit (105 × 68 mm)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                aria-label="Tutup label QR"
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5">
              {/* Visual Sticker Mockup */}
              <div className="overflow-hidden rounded-xl border-2 border-zinc-900 bg-white text-zinc-900">
                <div className="border-l-4 border-brand-500 bg-black px-3.5 py-2 text-white">
                  <div className="text-xs font-bold tracking-wide">
                    LABEL IDENTITAS UNIT KLIEN
                  </div>
                  <div className="font-mono text-[11px] text-brand-400">
                    {selectedHandover.handoverNumber} · {selectedHandover.identityCode}
                  </div>
                </div>
                <div className="flex items-start justify-between gap-4 p-3.5">
                  <div className="min-w-0 flex-1 space-y-1 text-xs">
                    <div className="truncate text-sm font-bold text-zinc-950">
                      {selectedHandover.deviceName}
                    </div>
                    <div className="truncate text-zinc-700">
                      Klien:{' '}
                      {selectedHandover.companyId
                        ? companyMap.get(selectedHandover.companyId)?.name ?? 'Klien Umum'
                        : 'Klien Umum'}
                    </div>
                    <div className="text-zinc-700">
                      Tipe: {selectedHandover.deviceCategory}
                      {selectedHandover.brandModel ? ` · ${selectedHandover.brandModel}` : ''}
                    </div>
                    <div className="font-mono text-[11px] text-zinc-700">
                      Tag: {selectedHandover.assetTag || '—'} · S/N:{' '}
                      {selectedHandover.serialNumber || '—'}
                    </div>
                    <div className="text-zinc-700">
                      User: {selectedHandover.unitHolderName || selectedHandover.clientHandedBy || '—'}
                    </div>
                    <div className="pt-1 text-[11px] font-semibold text-zinc-900">
                      Bawaan:{' '}
                      {CHECKLIST_ITEMS.filter((i) => selectedHandover.checklist[i.key])
                        .map((i) => i.label)
                        .join(', ') || 'Unit saja'}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-center">
                    {qrDataUrl && (
                      <img
                        src={qrDataUrl}
                        alt={selectedHandover.identityCode}
                        className="h-24 w-24 border border-zinc-200 p-1"
                      />
                    )}
                    <span className="mt-1 font-mono text-[10px] font-bold text-zinc-700">
                      {selectedHandover.identityCode}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-zinc-200 bg-zinc-50 px-3.5 py-1.5 font-mono text-[11px] text-zinc-600">
                  <span>
                    Masuk: {selectedHandover.handoverDate} · Kembali:{' '}
                    {selectedHandover.expectedReturnDate || '—'}
                  </span>
                  <span>Teknisi: {selectedHandover.technicianName}</span>
                </div>
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowQrModal(false)}
                  className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => handleExportLabelPdf(selectedHandover)}
                  disabled={exportingLabelId === selectedHandover.id}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 disabled:opacity-60"
                >
                  <FileDown className="h-4 w-4" />
                  {exportingLabelId === selectedHandover.id
                    ? 'Membuat Stiker...'
                    : 'Unduh PDF Label (105×68mm)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Mark Device Returned */}
      {returnTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/75 p-4 backdrop-blur-xs"
          onClick={() => setReturnTarget(null)}
        >
          <form
            onSubmit={handleReturnSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
              <div>
                <div className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400">
                  {returnTarget.handoverNumber} · {returnTarget.identityCode}
                </div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Konfirmasi Pengembalian Unit: {returnTarget.deviceName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                aria-label="Tutup modal pengembalian"
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                    Tanggal Dikembalikan *
                  </label>
                  <input
                    type="date"
                    required
                    value={retDate}
                    onChange={(e) => setRetDate(e.target.value)}
                    className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                    Jam Pengembalian
                  </label>
                  <input
                    type="time"
                    value={retTime}
                    onChange={(e) => setRetTime(e.target.value)}
                    className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                    Teknisi yang Mengembalikan *
                  </label>
                  <input
                    type="text"
                    required
                    value={retTech}
                    onChange={(e) => setRetTech(e.target.value)}
                    className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                    Diterima Kembali Oleh (Klien) *
                  </label>
                  <input
                    type="text"
                    required
                    value={retClient}
                    onChange={(e) => setRetClient(e.target.value)}
                    className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
                <input
                  type="checkbox"
                  checked={retChecklistOk}
                  onChange={(e) => setRetChecklistOk(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  Semua kelengkapan bawaan (charger, tas, dongle, dll) sudah dicek lengkap kembali
                </span>
              </label>

              <div>
                <label className="mb-1 block font-medium text-zinc-700 dark:text-zinc-300">
                  Catatan Kondisi Pengembalian
                </label>
                <textarea
                  rows={2}
                  value={retNotes}
                  onChange={(e) => setRetNotes(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <SignatureCaptureField
                  label="TTD Teknisi Pengembali"
                  signerNameHint={retTech || currentUserName || 'Teknisi SKT'}
                  signerRoleHint="Teknisi IT PT. SKT Global Indonesia"
                  docNumber={returnTarget.handoverNumber}
                  value={retTechSignature}
                  profileSignatureDataUrl={savedUserSignatureDataUrl}
                  onChange={setRetTechSignature}
                />
                <SignatureCaptureField
                  label="TTD Klien Penerima Kembali"
                  signerNameHint={retClient || returnTarget.clientHandedBy || 'PIC Klien'}
                  signerRoleHint="PIC / Penerima Unit Klien"
                  docNumber={returnTarget.handoverNumber}
                  value={retClientSignature}
                  onChange={setRetClientSignature}
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReturnTarget(null)}
                  className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Simpan &amp; Tandai Dikembalikan
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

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
                <div className="text-xs font-semibold text-brand-400">{previewPhoto.stage}</div>
                <div className="text-sm font-medium">
                  {previewPhoto.caption || 'Dokumentasi Kondisi Unit'}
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

      {selectedHandover && signModalSlot && onSignHandover && (
        <SignaturePadModal
          open={true}
          title={
            signModalSlot === 'pickupClientSignature'
              ? 'Tanda Tangan Klien (Serah Terima Masuk)'
              : signModalSlot === 'pickupTechSignature'
                ? 'Tanda Tangan Teknisi (Serah Terima Masuk)'
                : signModalSlot === 'returnTechSignature'
                  ? 'Tanda Tangan Teknisi (Pengembalian Unit)'
                  : 'Tanda Tangan Klien (Penerima Unit Kembali)'
          }
          subtitle={`${selectedHandover.handoverNumber} · ${selectedHandover.deviceName}`}
          defaultSignerName={
            signModalSlot === 'pickupClientSignature'
              ? selectedHandover.clientHandedBy || selectedHandover.unitHolderName || ''
              : signModalSlot === 'pickupTechSignature'
                ? selectedHandover.technicianName || currentUserName || ''
                : signModalSlot === 'returnTechSignature'
                  ? selectedHandover.returnedByTechnician ||
                    selectedHandover.technicianName ||
                    currentUserName ||
                    ''
                  : selectedHandover.receivedBackByClient ||
                    selectedHandover.clientHandedBy ||
                    ''
          }
          defaultSignerRole={
            signModalSlot === 'pickupClientSignature' || signModalSlot === 'returnClientSignature'
              ? 'PIC / Pengguna Unit Klien'
              : 'Teknisi IT PT. SKT Global Indonesia'
          }
          docNumber={selectedHandover.handoverNumber}
          existingSignature={selectedHandover[signModalSlot] ?? null}
          profileSignatureDataUrl={
            signModalSlot === 'pickupTechSignature' || signModalSlot === 'returnTechSignature'
              ? savedUserSignatureDataUrl
              : undefined
          }
          onClose={() => setSignModalSlot(null)}
          onConfirm={(stamp) => {
            onSignHandover(selectedHandover.id, signModalSlot, stamp);
            setSignModalSlot(null);
          }}
        />
      )}
    </div>
  );
}
