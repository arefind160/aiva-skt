import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  FileDown,
  FileText,
  FolderKanban,
  HardDrive,
  Headset,
  Laptop,
  MapPin,
  MessageSquarePlus,
  Plus,
  Search,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { AuthUser } from '../types/auth';
import {
  CATEGORY_LABELS,
  ClientBranch,
  ClientContact,
  CompanyEntity,
  DeviceHandover,
  DigitalSignatureStamp,
  HelpdeskTicket,
  MANAGED_SERVICE_CATEGORIES,
  MaintenanceRecord,
  ManagedServiceContract,
  ManagedServiceContractStatus,
  PartReplacementLog,
  ServiceProject,
  ServiceReport,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TicketCategory,
  TicketPriority,
  VaultEntry,
  VendorContract,
} from '../types/vault';
import { exportDeviceHandoverPdf } from '../utils/deviceHandoverPdf';
import { exportManagedServicePdf } from '../utils/managedServicePdf';
import { exportServiceReportPdf } from '../utils/serviceReportPdf';
import { useI18n } from '../utils/i18n';
import { formatCurrencyIdr } from '../utils/storage';
import { EntryTypeIcon } from './EntryTypeIcon';
import { SignaturePadModal } from './SignaturePadModal';
import { AppPage } from './SystemSidebar';

function formatClientDate(iso: string, locale = 'id-ID'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getClientWarrantyInfo(expiryIso: string, isEn = false): {
  label: string;
  toneClass: string;
  isActive: boolean;
} {
  if (!expiryIso) {
    return {
      label: '—',
      toneClass: 'text-slate-500 dark:text-slate-400',
      isActive: false,
    };
  }
  const todayStr = new Date().toISOString().slice(0, 10);
  if (expiryIso < todayStr) {
    return {
      label: isEn ? 'Warranty expired' : 'Garansi habis',
      toneClass: 'text-slate-500 dark:text-slate-400',
      isActive: false,
    };
  }
  const diffDays = Math.ceil((new Date(expiryIso).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 30) {
    return {
      label: isEn ? `Expiring soon (${diffDays}d)` : `Segera habis (${diffDays} hr)`,
      toneClass: 'text-amber-700 dark:text-amber-400',
      isActive: true,
    };
  }
  return {
    label: isEn ? 'Warranty active' : 'Garansi aktif',
    toneClass: 'text-emerald-700 dark:text-emerald-400',
    isActive: true,
  };
}

const inputCls =
  'h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder-zinc-500';

/* ============================================================================
 * 1. PORTAL KLIEN: RINGKASAN (client_portal)
 * ========================================================================== */
export function ClientPortalOverviewView({
  currentUser,
  company,
  entries,
  tickets,
  maintenanceRecords,
  serviceProjects,
  serviceReports,
  deviceHandovers = [],
  managedContracts = [],
  onNavigate,
}: {
  currentUser: AuthUser;
  company: CompanyEntity | null;
  entries: VaultEntry[];
  tickets: HelpdeskTicket[];
  maintenanceRecords: MaintenanceRecord[];
  serviceProjects: ServiceProject[];
  serviceReports: ServiceReport[];
  deviceHandovers?: DeviceHandover[];
  managedContracts?: ManagedServiceContract[];
  onNavigate: (page: AppPage) => void;
}) {
  const { t, isEn, locale, getStatusLabel } = useI18n();
  const activeManagedContracts = managedContracts.filter(
    (m) => m.status === 'Aktif' || m.status === 'Akan Berakhir'
  );
  const clientAssets = entries.filter(
    (e) => e.category === 'asset' || e.category === 'license' || e.category === 'network'
  );
  const openTickets = tickets.filter((t) => t.status !== 'Selesai' && t.status !== 'Ditutup');
  const activeHandovers = deviceHandovers.filter((h) => h.status !== 'Dikembalikan ke Klien');
  const activeServices =
    maintenanceRecords.filter((m) => m.status === 'Terjadwal' || m.status === 'Proses').length +
    serviceProjects.filter((p) => p.status !== 'Selesai').length +
    activeHandovers.length;
  const publishedReports = serviceReports.filter((r) => r.status !== 'Draft');
  const pendingApprovalReports = publishedReports.filter(
    (r) => r.status === 'Final / Siap Kirim'
  );

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Portal Layanan Klien', 'Client Service Portal')} ·{' '}
              {company ? `${company.code} · ${company.name}` : t('Perusahaan Klien', 'Client Company')}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Selamat Datang,', 'Welcome,')} {currentUser.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Pantau inventaris perangkat, status tiket kendala, progres pemeliharaan, serta unduh Berita Acara pengerjaan perusahaan Anda.',
                'Monitor device inventory, support ticket status, maintenance progress, and download official work completion reports for your company.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('client_managed_services')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {t('Layanan Terkontrak', 'Contracted Services')} ({activeManagedContracts.length})
            </button>
            <button
              type="button"
              onClick={() => onNavigate('client_services')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileText className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              {t('Berita Acara', 'Service Reports')} ({publishedReports.length})
            </button>
            <button
              type="button"
              onClick={() => onNavigate('client_tickets')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              {t('Ajukan Tiket Bantuan', 'Submit Support Ticket')}
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('client_assets')}
            className="rounded-2xl border border-zinc-200/90 bg-white p-4 text-left transition-colors hover:border-brand-400 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-600"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-600 dark:text-slate-400">
                {t('Aset & Lisensi', 'Assets & Licenses')}
              </span>
              <HardDrive className="h-4 w-4 text-brand-700 dark:text-brand-400" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {clientAssets.length}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {t('Perangkat & lisensi terdaftar', 'Registered devices & licenses')}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('client_tickets')}
            className="rounded-2xl border border-zinc-200/90 bg-white p-4 text-left transition-colors hover:border-brand-400 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-600"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-600 dark:text-slate-400">
                {t('Tiket Aktif', 'Active Tickets')}
              </span>
              <Headset className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {openTickets.length}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {t(`Dari total ${tickets.length} tiket`, `Out of ${tickets.length} total tickets`)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('client_services')}
            className="rounded-2xl border border-zinc-200/90 bg-white p-4 text-left transition-colors hover:border-brand-400 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-600"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-600 dark:text-slate-400">
                {t('Layanan Berjalan', 'Active Services')}
              </span>
              <Wrench className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {activeServices}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {activeHandovers.length > 0
                ? t(
                    `${activeHandovers.length} unit di workshop · Maint & Project`,
                    `${activeHandovers.length} unit(s) in workshop · Maint & Projects`
                  )
                : t('Maintenance & project aktif', 'Active maintenance & projects')}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('client_services')}
            className="rounded-2xl border border-zinc-200/90 bg-white p-4 text-left transition-colors hover:border-brand-400 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-600"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-600 dark:text-slate-400">
                {t('Berita Acara PDF', 'Service Reports PDF')}
              </span>
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {publishedReports.length}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {pendingApprovalReports.length > 0
                ? t(
                    `${pendingApprovalReports.length} menunggu persetujuan`,
                    `${pendingApprovalReports.length} awaiting approval`
                  )
                : t('Semua dokumen terdokumentasi', 'All documents archived')}
            </div>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Recent Client Tickets */}
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 lg:col-span-6 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {t('Tiket Layanan Terbaru', 'Recent Support Tickets')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('client_tickets')}
                className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
              >
                {t('Lihat Semua →', 'View All →')}
              </button>
            </div>
            {tickets.length === 0 ? (
              <p className="mt-6 text-center text-xs text-slate-600 dark:text-slate-400">
                {t('Belum ada tiket layanan untuk perusahaan Anda.', 'No support tickets for your company yet.')}
              </p>
            ) : (
              <div className="mt-4 divide-y divide-zinc-200/80 dark:divide-zinc-800">
                {tickets.slice(0, 5).map((ticket) => (
                  <div key={ticket.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">{ticket.title}</div>
                      <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                        <span className="tabular-nums">{ticket.ticketNumber}</span> · {ticket.category} ·{' '}
                        {ticket.priority}
                      </div>
                    </div>
                    <span className="shrink-0 font-semibold text-brand-700 dark:text-brand-400">
                      {getStatusLabel(ticket.status)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Published Reports */}
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 lg:col-span-6 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {t('Berita Acara & Dokumentasi Pengerjaan', 'Service Reports & Work Documentation')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('client_services')}
                className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
              >
                {t('Kelola & Unduh →', 'Manage & Download →')}
              </button>
            </div>
            {publishedReports.length === 0 ? (
              <p className="mt-6 text-center text-xs text-slate-600 dark:text-slate-400">
                {t(
                  'Belum ada Berita Acara pekerjaan yang diterbitkan.',
                  'No service completion reports published yet.'
                )}
              </p>
            ) : (
              <div className="mt-4 divide-y divide-zinc-200/80 dark:divide-zinc-800">
                {publishedReports.slice(0, 5).map((r) => (
                  <div key={r.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">{r.title}</div>
                      <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                        <span className="tabular-nums">{r.reportNumber}</span> ·{' '}
                        {formatClientDate(r.workEndDate || r.workStartDate, locale)} ·{' '}
                        {isEn ? `Tech: ${r.technician}` : `Teknisi ${r.technician}`}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-semibold ${
                        r.status === 'Disetujui Klien'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {getStatusLabel(r.status)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. PORTAL KLIEN: DAFTAR ASET & SPESIFIKASI LENGKAP (client_assets)
 * ========================================================================== */
export function ClientPortalAssetsView({
  company,
  entries,
  replacementLogs,
  maintenanceRecords = [],
  serviceReports = [],
  deviceHandovers = [],
  onOpenRepairsPage,
}: {
  company: CompanyEntity | null;
  entries: VaultEntry[];
  replacementLogs: PartReplacementLog[];
  maintenanceRecords?: MaintenanceRecord[];
  serviceReports?: ServiceReport[];
  deviceHandovers?: DeviceHandover[];
  onOpenRepairsPage?: () => void;
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'asset' | 'network' | 'license'>('all');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'spec' | 'network' | 'repairs'>('spec');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const safeEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (e.category !== 'asset' && e.category !== 'network' && e.category !== 'license') {
        return false;
      }
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (q) {
        const hay = [
          e.name,
          e.subType,
          e.assetTag,
          e.serialNumber,
          e.manufacturer,
          e.model,
          e.osVersion,
          e.cpu,
          e.ram,
          e.storage,
          e.host,
          e.licenseKey,
          e.location,
          e.assignedTo,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, categoryFilter, search]);

  const selectedEntry = useMemo(
    () => safeEntries.find((e) => e.id === selectedEntryId) ?? entries.find((e) => e.id === selectedEntryId) ?? null,
    [safeEntries, entries, selectedEntryId]
  );

  const selectedAssetHistory = useMemo(() => {
    if (!selectedEntry) {
      return {
        replacements: [] as PartReplacementLog[],
        maintenances: [] as MaintenanceRecord[],
        reports: [] as Array<{
          report: ServiceReport;
          assetParts: ServiceReport['usedParts'];
          assetActivities: ServiceReport['activities'];
        }>,
        handovers: [] as DeviceHandover[],
      };
    }

    const nameLower = selectedEntry.name.trim().toLowerCase();
    const tagLower = selectedEntry.assetTag.trim().toLowerCase();
    const serialLower = selectedEntry.serialNumber.trim().toLowerCase();

    const replacements = replacementLogs
      .filter((log) => {
        if (log.assetEntryId) return log.assetEntryId === selectedEntry.id;
        const lbl = log.assetLabel.trim().toLowerCase();
        if (!lbl) return false;
        if (tagLower && lbl.includes(tagLower)) return true;
        return Boolean(nameLower && lbl === nameLower);
      })
      .sort((a, b) =>
        (b.replacementDate || b.createdAt).localeCompare(a.replacementDate || a.createdAt)
      );

    const maintenances = maintenanceRecords
      .filter(
        (rec) =>
          rec.assetEntryId === selectedEntry.id ||
          rec.usedParts.some((p) => p.assetEntryId === selectedEntry.id)
      )
      .sort((a, b) =>
        (b.completedDate || b.scheduledDate || b.createdAt).localeCompare(
          a.completedDate || a.scheduledDate || a.createdAt
        )
      );

    const reports = serviceReports
      .filter(
        (rep) =>
          rep.status !== 'Draft' &&
          (rep.assetEntryIds.includes(selectedEntry.id) ||
            rep.usedParts.some((p) => p.assetEntryId === selectedEntry.id) ||
            rep.activities.some((a) => a.assetEntryId === selectedEntry.id))
      )
      .sort((a, b) =>
        (b.workEndDate || b.workStartDate || b.createdAt).localeCompare(
          a.workEndDate || a.workStartDate || a.createdAt
        )
      )
      .map((report) => {
        const isSingle =
          report.assetEntryIds.length <= 1 && report.assetEntryIds.includes(selectedEntry.id);
        return {
          report,
          assetParts: report.usedParts.filter((p) =>
            p.assetEntryId ? p.assetEntryId === selectedEntry.id : isSingle
          ),
          assetActivities: report.activities.filter((a) =>
            a.assetEntryId ? a.assetEntryId === selectedEntry.id : isSingle
          ),
        };
      });

    const handovers = deviceHandovers
      .filter((h) => {
        if (h.assetEntryId) return h.assetEntryId === selectedEntry.id;
        if (serialLower && h.serialNumber.trim().toLowerCase() === serialLower) return true;
        if (tagLower && h.assetTag.trim().toLowerCase() === tagLower) return true;
        return false;
      })
      .sort((a, b) =>
        (b.handoverDate || b.createdAt).localeCompare(a.handoverDate || a.createdAt)
      );

    return { replacements, maintenances, reports, handovers };
  }, [selectedEntry, replacementLogs, maintenanceRecords, serviceReports, deviceHandovers]);

  const handleCopy = (key: string, val: string) => {
    if (!val) return;
    navigator.clipboard.writeText(val).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    });
  };

  const renderSpecRow = (label: string, value: string, copyId?: string, mono = false) => (
    <div className="flex items-start justify-between gap-4 border-b border-zinc-100 py-2.5 last:border-b-0 dark:border-zinc-800/70">
      <span className="shrink-0 text-xs text-slate-600 dark:text-slate-400">{label}</span>
      <div className="flex min-w-0 items-center gap-1.5 text-right">
        <span
          className={`break-all text-xs font-medium text-zinc-900 dark:text-zinc-100 ${
            mono ? 'font-mono tabular-nums' : ''
          }`}
        >
          {value || '—'}
        </span>
        {copyId && value && (
          <button
            type="button"
            onClick={() => handleCopy(copyId, value)}
            title={`Salin ${label}`}
            className="shrink-0 rounded p-1 text-slate-500 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            {copiedKey === copyId ? (
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>
    </div>
  );

  const selectedHistoryCount =
    selectedAssetHistory.replacements.length +
    selectedAssetHistory.maintenances.length +
    selectedAssetHistory.reports.length +
    selectedAssetHistory.handovers.length;

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Data Aset Perusahaan · {company?.name || 'Perusahaan'}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Daftar Aset &amp; Spesifikasi Perangkat
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Klik perangkat untuk melihat rincian lengkap spesifikasi hardware, tanggal pembelian, masa garansi, hingga lisensi perusahaan Anda.
            </p>
          </div>
          {onOpenRepairsPage && (
            <button
              type="button"
              onClick={onOpenRepairsPage}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Wrench className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              Riwayat Perbaikan &amp; Part
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-8">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama perangkat, asset tag, S/N, CPU, RAM, OS, lokasi, atau PIC..."
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div className="md:col-span-4">
              <select
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as 'all' | 'asset' | 'network' | 'license')
                }
                aria-label="Filter kategori aset klien"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
              >
                <option value="all">Semua Kategori ({safeEntries.length})</option>
                <option value="asset">Aset Hardware</option>
                <option value="network">Jaringan &amp; VPN</option>
                <option value="license">Lisensi Software</option>
              </select>
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {safeEntries.length === 0 ? (
            <div className="px-6 py-14 text-center text-sm text-slate-600 dark:text-slate-400">
              Belum ada perangkat atau lisensi yang tercatat.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 pl-4 pr-4">Perangkat / Merek</th>
                    <th className="py-3 pr-4">Asset Tag &amp; S/N</th>
                    <th className="py-3 pr-4">Spesifikasi / Lisensi</th>
                    <th className="py-3 pr-4">Lokasi &amp; PIC</th>
                    <th className="py-3 pr-4">Beli &amp; Garansi</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4 text-right">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {safeEntries.map((item) => {
                    const specSummary =
                      item.category === 'license'
                        ? [item.licenseKey, item.seatCount ? `${item.seatCount} seat` : '']
                            .filter(Boolean)
                            .join(' · ')
                        : [item.cpu, item.ram, item.storage].filter(Boolean).join(' · ');
                    const secondarySpec =
                      item.category === 'license'
                        ? item.osVersion || ''
                        : [item.osVersion, item.host].filter(Boolean).join(' · ');
                    const statusTone =
                      item.status === 'Aktif'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : item.status === 'Maintenance'
                          ? 'text-amber-700 dark:text-amber-400'
                          : item.status === 'Cadangan'
                            ? 'text-brand-700 dark:text-brand-400'
                            : 'text-slate-600 dark:text-slate-400';

                    return (
                      <tr
                        key={item.id}
                        onClick={() => {
                          setSelectedEntryId(item.id);
                          setDetailTab('spec');
                        }}
                        className="cursor-pointer transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                      >
                        <td className="py-3.5 pl-4 pr-4">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-brand-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-brand-400">
                              <EntryTypeIcon
                                category={item.category}
                                subType={item.subType}
                                className="h-4 w-4"
                              />
                            </span>
                            <div className="min-w-0">
                              <div className="font-medium text-zinc-900 dark:text-zinc-100">
                                {item.name}
                              </div>
                              <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                                {[
                                  item.subType,
                                  [item.manufacturer, item.model].filter(Boolean).join(' '),
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-xs tabular-nums">
                          <div className="text-zinc-900 dark:text-zinc-100">
                            {item.assetTag || '—'}
                          </div>
                          <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                            {item.serialNumber || '—'}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 text-xs">
                          <div className="font-medium text-zinc-800 dark:text-zinc-200">
                            {specSummary || '—'}
                          </div>
                          <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                            {secondarySpec || CATEGORY_LABELS[item.category]}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 text-xs text-slate-600 dark:text-slate-400">
                          <div className="text-zinc-800 dark:text-zinc-200">
                            {item.location || '—'}
                          </div>
                          <div className="mt-0.5">{item.assignedTo || 'Umum'}</div>
                        </td>
                        <td className="py-3.5 pr-4 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          <div className="text-zinc-800 dark:text-zinc-200">
                            {item.warrantyExpiry ? formatClientDate(item.warrantyExpiry) : '—'}
                          </div>
                          {item.purchaseDate && (
                            <div className="mt-0.5 text-[11px]">
                              Beli: {formatClientDate(item.purchaseDate)}
                            </div>
                          )}
                        </td>
                        <td className={`py-3.5 pr-4 text-xs font-semibold whitespace-nowrap ${statusTone}`}>
                          {item.status}
                        </td>
                        <td
                          className="py-3.5 pr-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedEntryId(item.id);
                              setDetailTab('spec');
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Spesifikasi
                          </button>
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

      {/* Slide-over Client Asset Detail Drawer (Client-Safe: Tanpa Kredensial/Sandi) */}
      {selectedEntry && (
        <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/50 backdrop-blur-[1px]">
          <div
            className="fixed inset-0"
            onClick={() => setSelectedEntryId(null)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-full max-w-[500px] flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="border-b border-zinc-200 p-4 dark:border-zinc-800">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-brand-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-brand-400">
                    <EntryTypeIcon
                      category={selectedEntry.category}
                      subType={selectedEntry.subType}
                      className="h-5 w-5"
                    />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold text-zinc-900 dark:text-zinc-100">
                      {selectedEntry.name}
                    </h2>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                      <span>{CATEGORY_LABELS[selectedEntry.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedEntry.subType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedEntry.status}</span>
                    </div>
                    {selectedEntry.scope && (
                      <div className="mt-1 text-xs font-medium text-brand-700 dark:text-brand-400">
                        Ruang Lingkup: {selectedEntry.scope}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEntryId(null)}
                  aria-label="Tutup spesifikasi aset"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex overflow-x-auto border-b border-zinc-200 px-3 dark:border-zinc-800">
              {(
                [
                  { id: 'spec' as const, label: 'Data Aset' },
                  { id: 'network' as const, label: 'Lokasi & Jaringan' },
                  {
                    id: 'repairs' as const,
                    label:
                      selectedHistoryCount > 0
                        ? `Riwayat Perbaikan (${selectedHistoryCount})`
                        : 'Riwayat Perbaikan',
                  },
                ]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDetailTab(tab.id)}
                  className={`border-b-2 px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    detailTab === tab.id
                      ? 'border-brand-500 text-brand-700 dark:border-brand-400 dark:text-brand-400'
                      : 'border-transparent text-slate-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {detailTab === 'spec' && (
                <div>
                  {renderSpecRow('Asset Tag', selectedEntry.assetTag, 'c_tag', true)}
                  {renderSpecRow('Serial Number', selectedEntry.serialNumber, 'c_sn', true)}
                  {renderSpecRow('Pabrikan / Merek', selectedEntry.manufacturer)}
                  {renderSpecRow('Model / Tipe Unit', selectedEntry.model)}
                  {renderSpecRow('OS / Firmware', selectedEntry.osVersion)}
                  {renderSpecRow('Prosesor (CPU)', selectedEntry.cpu)}
                  {renderSpecRow('Memori (RAM)', selectedEntry.ram)}
                  {renderSpecRow('Penyimpanan', selectedEntry.storage)}
                  {renderSpecRow('Penanggung Jawab (PIC)', selectedEntry.assignedTo)}
                  {renderSpecRow(
                    'Tanggal Pembelian',
                    formatClientDate(selectedEntry.purchaseDate),
                    undefined,
                    true
                  )}
                  {renderSpecRow(
                    'Garansi / Masa Berlaku',
                    formatClientDate(selectedEntry.warrantyExpiry),
                    undefined,
                    true
                  )}
                  {renderSpecRow('Kunci Lisensi', selectedEntry.licenseKey, 'c_lic', true)}
                  {renderSpecRow('Jumlah Lisensi / Seat', selectedEntry.seatCount)}
                </div>
              )}

              {detailTab === 'network' && (
                <div className="space-y-4">
                  <div>
                    {renderSpecRow('Ruang Lingkup', selectedEntry.scope)}
                    {renderSpecRow('Lokasi Fisik', selectedEntry.location)}
                    {renderSpecRow('Rack / Meja', selectedEntry.rackUnit)}
                    {renderSpecRow('Host / IP Address', selectedEntry.host, 'c_host', true)}
                    {renderSpecRow('Gateway / Subnet', selectedEntry.gateway, 'c_gw', true)}
                    {renderSpecRow('MAC Address', selectedEntry.macAddress, 'c_mac', true)}
                    {renderSpecRow('Domain / Realm', selectedEntry.domain)}
                  </div>

                  {selectedEntry.notes && (
                    <div>
                      <h4 className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                        Catatan Teknis
                      </h4>
                      <div className="whitespace-pre-wrap rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
                        {selectedEntry.notes}
                      </div>
                    </div>
                  )}

                  {selectedEntry.customFields.length > 0 && (
                    <div>
                      <h4 className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                        Atribut Tambahan
                      </h4>
                      <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 px-3 dark:divide-zinc-800 dark:border-zinc-800">
                        {selectedEntry.customFields.map((cf) => (
                          <div
                            key={cf.id}
                            className="flex items-center justify-between gap-3 py-2 text-xs"
                          >
                            <span className="text-slate-600 dark:text-slate-400">{cf.label}</span>
                            <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                              {cf.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {detailTab === 'repairs' && (
                <div className="space-y-4">
                  {onOpenRepairsPage && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/60">
                      <span className="text-xs text-slate-600 dark:text-slate-400">
                        Ingin memantau semua perbaikan perusahaan?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEntryId(null);
                          onOpenRepairsPage();
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline whitespace-nowrap dark:text-brand-400"
                      >
                        Buka Riwayat Perbaikan
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {selectedHistoryCount === 0 ? (
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 px-4 py-8 text-center text-xs text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-slate-400">
                      Belum ada riwayat pergantian spare part, maintenance, atau BAST pengerjaan yang tercatat untuk perangkat ini.
                    </div>
                  ) : (
                    <>
                      {selectedAssetHistory.replacements.length > 0 && (
                        <div>
                          <h4 className="mb-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            Pergantian Spare Part ({selectedAssetHistory.replacements.length})
                          </h4>
                          <div className="divide-y divide-zinc-200/80 border-t border-b border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                            {selectedAssetHistory.replacements.map((log) => {
                              const wInfo = getClientWarrantyInfo(log.partWarrantyExpiry);
                              return (
                                <div key={log.id} className="py-3 text-xs">
                                  <div className="flex items-start justify-between gap-2">
                                    <div>
                                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                        {log.partName} ({log.qty} unit)
                                      </div>
                                      <div className="mt-0.5 text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                                        {formatClientDate(log.replacementDate)} · S/N:{' '}
                                        {log.partSerialNumber || '—'} · Teknisi:{' '}
                                        {log.installedBy || 'Tim IT'}
                                      </div>
                                    </div>
                                    <span className={`shrink-0 text-[11px] font-semibold ${wInfo.toneClass}`}>
                                      {wInfo.label}
                                    </span>
                                  </div>
                                  <div className="mt-1 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                                    Garansi Part: {formatClientDate(log.partWarrantyExpiry)} ·
                                    Garansi Jasa: {formatClientDate(log.installWarrantyExpiry)}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {selectedAssetHistory.maintenances.length > 0 && (
                        <div>
                          <h4 className="mb-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            Maintenance &amp; Servis ({selectedAssetHistory.maintenances.length})
                          </h4>
                          <div className="divide-y divide-zinc-200/80 border-t border-b border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                            {selectedAssetHistory.maintenances.map((m) => (
                              <div key={m.id} className="py-3 text-xs">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                      {m.title}
                                    </div>
                                    <div className="mt-0.5 text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                                      {m.maintenanceType} ·{' '}
                                      {formatClientDate(m.completedDate || m.scheduledDate)} ·{' '}
                                      {m.technician || m.vendorOrInternal}
                                    </div>
                                  </div>
                                  <span className="shrink-0 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                                    {m.status}
                                  </span>
                                </div>
                                {(m.diagnosis || m.resolutionNotes) && (
                                  <p className="mt-1 text-[11px] text-zinc-600 dark:text-zinc-400">
                                    {[m.diagnosis, m.resolutionNotes].filter(Boolean).join(' — ')}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {selectedAssetHistory.reports.length > 0 && (
                        <div>
                          <h4 className="mb-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            Berita Acara Pengerjaan / BAST ({selectedAssetHistory.reports.length})
                          </h4>
                          <div className="divide-y divide-zinc-200/80 border-t border-b border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                            {selectedAssetHistory.reports.map(({ report, assetParts, assetActivities }) => (
                              <div key={report.id} className="py-3 text-xs">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                      {report.title}
                                    </div>
                                    <div className="mt-0.5 text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                                      {report.reportNumber} ·{' '}
                                      {formatClientDate(report.workEndDate || report.workStartDate)}{' '}
                                      · {report.technician}
                                    </div>
                                  </div>
                                  <span className="shrink-0 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                    {report.status}
                                  </span>
                                </div>
                                {assetActivities.length > 0 && (
                                  <ul className="mt-1 space-y-0.5 text-[11px] text-zinc-700 dark:text-zinc-300">
                                    {assetActivities.map((a) => (
                                      <li key={a.id}>· {a.title}</li>
                                    ))}
                                  </ul>
                                )}
                                {assetParts.length > 0 && (
                                  <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                                    Part: {assetParts.map((p) => `${p.partName} (${p.qty}x)`).join(', ')}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {selectedAssetHistory.handovers.length > 0 && (
                        <div>
                          <h4 className="mb-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            Serah Terima Unit / Workshop ({selectedAssetHistory.handovers.length})
                          </h4>
                          <div className="divide-y divide-zinc-200/80 border-t border-b border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                            {selectedAssetHistory.handovers.map((h) => (
                              <div key={h.id} className="py-3 text-xs">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                      {h.handoverNumber} · {h.identityCode}
                                    </div>
                                    <div className="mt-0.5 text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                                      Masuk: {formatClientDate(h.handoverDate)}
                                      {h.returnedDate
                                        ? ` · Kembali: ${formatClientDate(h.returnedDate)}`
                                        : ''}
                                    </div>
                                  </div>
                                  <span className="shrink-0 text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                                    {h.status}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2B. PORTAL KLIEN: RIWAYAT PERBAIKAN & PART (client_repairs) — Menu Terpisah
 * ========================================================================== */
export function ClientPortalRepairsView({
  company,
  branches = [],
  entries,
  replacementLogs,
  maintenanceRecords,
  serviceReports,
  deviceHandovers,
  currentUserName,
  onNavigate,
  onSignServiceReport,
  onSignDeviceHandover,
}: {
  company: CompanyEntity | null;
  branches?: ClientBranch[];
  entries: VaultEntry[];
  replacementLogs: PartReplacementLog[];
  maintenanceRecords: MaintenanceRecord[];
  serviceReports: ServiceReport[];
  deviceHandovers: DeviceHandover[];
  currentUserName?: string;
  onNavigate: (page: AppPage) => void;
  onSignServiceReport?: (reportId: string, signature: DigitalSignatureStamp) => void;
  onSignDeviceHandover?: (
    handoverId: string,
    slot: 'pickup' | 'return',
    signature: DigitalSignatureStamp
  ) => void;
}) {
  const [search, setSearch] = useState('');
  const [assetFilter, setAssetFilter] = useState<string>('all');
  const [sectionTab, setSectionTab] = useState<'all' | 'parts' | 'maintenance' | 'bast' | 'handover'>(
    'all'
  );
  const [exportingReportId, setExportingReportId] = useState<string | null>(null);
  const [exportingHandoverId, setExportingHandoverId] = useState<string | null>(null);
  const [signModal, setSignModal] = useState<
    | { kind: 'report'; report: ServiceReport }
    | { kind: 'handover'; handover: DeviceHandover; slot: 'pickup' | 'return' }
    | null
  >(null);

  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const companyHardware = useMemo(
    () => entries.filter((e) => e.category === 'asset' || e.category === 'network'),
    [entries]
  );

  const publishedReports = useMemo(
    () => serviceReports.filter((r) => r.status !== 'Draft'),
    [serviceReports]
  );

  const filteredReplacements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return replacementLogs
      .filter((log) => {
        if (assetFilter !== 'all' && log.assetEntryId !== assetFilter) return false;
        if (q) {
          const hay = [
            log.partName,
            log.partCode,
            log.partSerialNumber,
            log.assetLabel,
            log.installedBy,
            log.installationNotes,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        (b.replacementDate || b.createdAt).localeCompare(a.replacementDate || a.createdAt)
      );
  }, [replacementLogs, assetFilter, search]);

  const filteredMaintenances = useMemo(() => {
    const q = search.trim().toLowerCase();
    return maintenanceRecords
      .filter((rec) => {
        if (
          assetFilter !== 'all' &&
          rec.assetEntryId !== assetFilter &&
          !rec.usedParts.some((p) => p.assetEntryId === assetFilter)
        ) {
          return false;
        }
        if (q) {
          const devName = rec.assetEntryId ? entryMap.get(rec.assetEntryId)?.name ?? '' : '';
          const hay = [
            rec.title,
            rec.maintenanceType,
            rec.technician,
            rec.diagnosis,
            rec.resolutionNotes,
            devName,
            ...rec.usedParts.map((p) => p.partName),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        (b.completedDate || b.scheduledDate || b.createdAt).localeCompare(
          a.completedDate || a.scheduledDate || a.createdAt
        )
      );
  }, [maintenanceRecords, assetFilter, search, entryMap]);

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return publishedReports
      .filter((rep) => {
        if (
          assetFilter !== 'all' &&
          !rep.assetEntryIds.includes(assetFilter) &&
          !rep.usedParts.some((p) => p.assetEntryId === assetFilter) &&
          !rep.activities.some((a) => a.assetEntryId === assetFilter)
        ) {
          return false;
        }
        if (q) {
          const devNames = rep.assetEntryIds
            .map((id) => entryMap.get(id)?.name ?? '')
            .join(' ');
          const hay = [
            rep.reportNumber,
            rep.title,
            rep.technician,
            rep.clientPic,
            rep.workSummary,
            devNames,
            ...rep.usedParts.map((p) => p.partName),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        (b.workEndDate || b.workStartDate || b.createdAt).localeCompare(
          a.workEndDate || a.workStartDate || a.createdAt
        )
      );
  }, [publishedReports, assetFilter, search, entryMap]);

  const filteredHandovers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deviceHandovers
      .filter((h) => {
        if (assetFilter !== 'all' && h.assetEntryId !== assetFilter) return false;
        if (q) {
          const hay = [
            h.handoverNumber,
            h.identityCode,
            h.deviceName,
            h.assetTag,
            h.serialNumber,
            h.technicianName,
            h.issueOrPurpose,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        (b.handoverDate || b.createdAt).localeCompare(a.handoverDate || a.createdAt)
      );
  }, [deviceHandovers, assetFilter, search]);

  const totalFilteredCount =
    filteredReplacements.length +
    filteredMaintenances.length +
    filteredReports.length +
    filteredHandovers.length;

  const activePartWarrantyCount = replacementLogs.filter(
    (l) => getClientWarrantyInfo(l.partWarrantyExpiry).isActive
  ).length;
  const doneMaintenanceCount = maintenanceRecords.filter((m) => m.status === 'Selesai').length;
  const approvedReportCount = publishedReports.filter((r) => r.status === 'Disetujui Klien').length;
  const activeHandoverCount = deviceHandovers.filter(
    (h) => h.status !== 'Dikembalikan ke Klien'
  ).length;

  const handleDownloadReportPdf = async (rep: ServiceReport) => {
    setExportingReportId(rep.id);
    try {
      const branch = rep.branchId
        ? branches.find((b) => b.id === rep.branchId) ?? null
        : null;
      const assets = entries.filter((e) => rep.assetEntryIds.includes(e.id));
      await exportServiceReportPdf(rep, { company, branch, assets });
    } finally {
      setExportingReportId(null);
    }
  };

  const handleDownloadHandoverPdf = async (h: DeviceHandover) => {
    setExportingHandoverId(h.id);
    try {
      const branch = h.branchId ? branches.find((b) => b.id === h.branchId) ?? null : null;
      const asset = h.assetEntryId ? entryMap.get(h.assetEntryId) ?? null : null;
      await exportDeviceHandoverPdf(h, { company, branch, asset });
    } finally {
      setExportingHandoverId(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Data Aset Perusahaan · {company?.name || 'Perusahaan'}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Riwayat Perbaikan &amp; Pergantian Part
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Pantau seluruh riwayat pergantian komponen spare part, masa garansi terpasang, maintenance perangkat, BAST pengerjaan, dan unit di workshop.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('client_assets')}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <HardDrive className="h-4 w-4 text-brand-700 dark:text-brand-400" />
            Daftar Aset &amp; Spesifikasi
          </button>
        </div>

        {/* 4 Summary KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Pergantian Part</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {replacementLogs.length}
            </div>
            <div className="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {activePartWarrantyCount} garansi part aktif
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Maintenance &amp; Servis</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {maintenanceRecords.length}
            </div>
            <div className="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {doneMaintenanceCount} pekerjaan selesai
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Berita Acara (BAST)</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {publishedReports.length}
            </div>
            <div className="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {approvedReportCount} disetujui klien
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Serah Terima Unit</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {deviceHandovers.length}
            </div>
            <div className="mt-0.5 text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {activeHandoverCount > 0
                ? `${activeHandoverCount} sedang di workshop`
                : 'Semua unit telah kembali'}
            </div>
          </div>
        </div>

        {/* Search, Asset Filter & Section Tabs */}
        <div className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-7">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari komponen part, serial number, perangkat, nomor BAST, atau teknisi..."
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div className="md:col-span-5">
              <select
                value={assetFilter}
                onChange={(e) => setAssetFilter(e.target.value)}
                aria-label="Filter riwayat berdasarkan perangkat"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
              >
                <option value="all">Semua Perangkat Perusahaan ({companyHardware.length})</option>
                {companyHardware.map((dev) => (
                  <option key={dev.id} value={dev.id}>
                    {dev.name}
                    {dev.assetTag ? ` (${dev.assetTag})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800/80">
            {(
              [
                { id: 'all' as const, label: `Semua (${totalFilteredCount})` },
                { id: 'parts' as const, label: `Pergantian Part (${filteredReplacements.length})` },
                { id: 'maintenance' as const, label: `Maintenance (${filteredMaintenances.length})` },
                { id: 'bast' as const, label: `BAST Pengerjaan (${filteredReports.length})` },
                { id: 'handover' as const, label: `Serah Terima Unit (${filteredHandovers.length})` },
              ]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSectionTab(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  sectionTab === tab.id
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100'
                    : 'text-slate-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 1. Pergantian Spare Part */}
        {(sectionTab === 'all' || sectionTab === 'parts') && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Riwayat Pergantian Spare Part &amp; Garansi Terpasang ({filteredReplacements.length})
              </h2>
            </div>
            {filteredReplacements.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-slate-600 dark:text-slate-400">
                Belum ada riwayat pergantian komponen yang sesuai filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-zinc-200 bg-zinc-50 font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                    <tr>
                      <th className="py-2.5 pl-4 pr-4">Tanggal</th>
                      <th className="py-2.5 pr-4">Komponen &amp; S/N</th>
                      <th className="py-2.5 pr-4">Perangkat Tujuan</th>
                      <th className="py-2.5 pr-4">Garansi Part</th>
                      <th className="py-2.5 pr-4">Garansi Pasang</th>
                      <th className="py-2.5 pr-4">Teknisi &amp; Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                    {filteredReplacements.map((log) => {
                      const wInfo = getClientWarrantyInfo(log.partWarrantyExpiry);
                      const targetDevice = log.assetEntryId
                        ? entryMap.get(log.assetEntryId)?.name || log.assetLabel
                        : log.assetLabel;
                      return (
                        <tr key={log.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                          <td className="py-3 pl-4 pr-4 tabular-nums text-slate-600 dark:text-slate-400">
                            {formatClientDate(log.replacementDate)}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="font-medium text-zinc-900 dark:text-zinc-100">
                              {log.partName} ({log.qty} unit)
                            </div>
                            <div className="mt-0.5 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                              {log.partCode ? `${log.partCode} · ` : ''}S/N: {log.partSerialNumber || '—'}
                            </div>
                          </td>
                          <td className="py-3 pr-4 font-medium text-zinc-800 dark:text-zinc-200">
                            {targetDevice || '—'}
                          </td>
                          <td className="py-3 pr-4 tabular-nums">
                            <div className="text-zinc-800 dark:text-zinc-200">
                              {formatClientDate(log.partWarrantyExpiry)}
                            </div>
                            <div className={`text-[11px] font-medium ${wInfo.toneClass}`}>
                              {wInfo.label}
                            </div>
                          </td>
                          <td className="py-3 pr-4 tabular-nums text-slate-600 dark:text-slate-400">
                            {formatClientDate(log.installWarrantyExpiry)}
                          </td>
                          <td className="py-3 pr-4 text-slate-600 dark:text-slate-400">
                            <div className="text-zinc-800 dark:text-zinc-200">
                              {log.installedBy || 'Tim IT'}
                            </div>
                            {log.installationNotes && (
                              <div className="mt-0.5 max-w-[240px] truncate text-[11px]">
                                {log.installationNotes}
                              </div>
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
        )}

        {/* 2. Maintenance & Perbaikan */}
        {(sectionTab === 'all' || sectionTab === 'maintenance') && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Riwayat Maintenance &amp; Perbaikan ({filteredMaintenances.length})
              </h2>
            </div>
            {filteredMaintenances.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-slate-600 dark:text-slate-400">
                Belum ada catatan maintenance yang sesuai filter.
              </div>
            ) : (
              <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                {filteredMaintenances.map((m) => {
                  const dev = m.assetEntryId ? entryMap.get(m.assetEntryId) : null;
                  const relevantParts =
                    assetFilter !== 'all'
                      ? m.usedParts.filter((p) =>
                          p.assetEntryId ? p.assetEntryId === assetFilter : m.assetEntryId === assetFilter
                        )
                      : m.usedParts;
                  return (
                    <div key={m.id} className="px-5 py-4 text-xs">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            {m.title}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-slate-600 tabular-nums dark:text-slate-400">
                            <span>{m.maintenanceType}</span>
                            <span aria-hidden="true">·</span>
                            <span>{dev?.name || 'Perangkat Perusahaan'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatClientDate(m.completedDate || m.scheduledDate)}</span>
                            <span aria-hidden="true">·</span>
                            <span>Teknisi: {m.technician || m.vendorOrInternal}</span>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 font-semibold whitespace-nowrap ${
                            m.status === 'Selesai'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : m.status === 'Proses'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {m.status}
                        </span>
                      </div>
                      {(m.diagnosis || m.resolutionNotes) && (
                        <p className="mt-2 leading-relaxed text-zinc-700 dark:text-zinc-300">
                          {[m.diagnosis, m.resolutionNotes].filter(Boolean).join(' — ')}
                        </p>
                      )}
                      {relevantParts.length > 0 && (
                        <div className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                          Spare Part Terpasang:{' '}
                          {relevantParts.map((p) => `${p.partName} (${p.qty}x)`).join(', ')}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 3. BAST Pengerjaan */}
        {(sectionTab === 'all' || sectionTab === 'bast') && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Berita Acara Pengerjaan / BAST ({filteredReports.length})
              </h2>
            </div>
            {filteredReports.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-slate-600 dark:text-slate-400">
                Belum ada Berita Acara pengerjaan yang sesuai filter.
              </div>
            ) : (
              <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                {filteredReports.map((rep) => {
                  const targetParts =
                    assetFilter !== 'all'
                      ? rep.usedParts.filter((p) => p.assetEntryId === assetFilter)
                      : rep.usedParts;
                  const coveredLabel = rep.assetEntryIds
                    .map((id) => entryMap.get(id)?.name)
                    .filter(Boolean)
                    .join(', ');
                  return (
                    <div
                      key={rep.id}
                      className="flex flex-col gap-3 px-5 py-4 text-xs sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                            {rep.reportNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-600 dark:text-slate-400">{rep.sourceType}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              rep.status === 'Disetujui Klien'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {rep.status}
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {rep.title}
                        </div>
                        <div className="text-slate-600 tabular-nums dark:text-slate-400">
                          {formatClientDate(rep.workEndDate || rep.workStartDate)} · Teknisi:{' '}
                          {rep.technician}
                          {coveredLabel ? ` · Perangkat: ${coveredLabel}` : ''}
                        </div>
                        {targetParts.length > 0 && (
                          <div className="text-[11px] text-zinc-700 dark:text-zinc-300">
                            Part: {targetParts.map((p) => `${p.partName} (${p.qty}x)`).join(', ')}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {rep.clientSignature ? (
                          <span className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-[11px] font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Ditandatangani ({rep.clientSignature.signerName})
                          </span>
                        ) : (
                          onSignServiceReport && (
                            <button
                              type="button"
                              onClick={() => setSignModal({ kind: 'report', report: rep })}
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 whitespace-nowrap"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              Setujui &amp; Tanda Tangani
                            </button>
                          )
                        )}
                        <button
                          type="button"
                          disabled={exportingReportId === rep.id}
                          onClick={() => handleDownloadReportPdf(rep)}
                          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 disabled:opacity-60 whitespace-nowrap"
                        >
                          <FileDown className="h-4 w-4" />
                          {exportingReportId === rep.id ? 'Membuat PDF...' : 'Unduh BAST PDF'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 4. Serah Terima Unit / Workshop */}
        {(sectionTab === 'all' || sectionTab === 'handover') && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Riwayat Serah Terima Unit / Workshop ({filteredHandovers.length})
              </h2>
            </div>
            {filteredHandovers.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-slate-600 dark:text-slate-400">
                Belum ada pencatatan serah terima unit yang sesuai filter.
              </div>
            ) : (
              <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                {filteredHandovers.map((h) => (
                  <div
                    key={h.id}
                    className="flex flex-col gap-3 px-5 py-4 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                          {h.handoverNumber} · {h.identityCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            h.status === 'Dikembalikan ke Klien'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {h.status}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {h.deviceName}
                        {h.unitHolderName ? ` (Pemegang: ${h.unitHolderName})` : ''}
                      </div>
                      <div className="text-slate-600 tabular-nums dark:text-slate-400">
                        Masuk: {formatClientDate(h.handoverDate)}
                        {h.returnedDate
                          ? ` · Kembali: ${formatClientDate(h.returnedDate)}`
                          : h.expectedReturnDate
                            ? ` · Est. Kembali: ${formatClientDate(h.expectedReturnDate)}`
                            : ''}
                        {h.technicianName ? ` · Teknisi: ${h.technicianName}` : ''}
                      </div>
                      {h.issueOrPurpose && (
                        <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
                          Keperluan: {h.issueOrPurpose}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {onSignDeviceHandover &&
                        (() => {
                          const targetSlot: 'pickup' | 'return' =
                            h.status === 'Dikembalikan ke Klien' || h.status === 'Siap Dikembalikan'
                              ? 'return'
                              : 'pickup';
                          const existingSig =
                            targetSlot === 'return'
                              ? h.returnClientSignature
                              : h.pickupClientSignature;
                          return existingSig ? (
                            <span className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-[11px] font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              TTD {targetSlot === 'return' ? 'Kembali' : 'Serah'} ({existingSig.signerName})
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setSignModal({ kind: 'handover', handover: h, slot: targetSlot })
                              }
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 whitespace-nowrap"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              TTD Klien ({targetSlot === 'return' ? 'Terima Kembali' : 'Serahkan'})
                            </button>
                          );
                        })()}
                      <button
                        type="button"
                        disabled={exportingHandoverId === h.id}
                        onClick={() => handleDownloadHandoverPdf(h)}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-60 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <FileDown className="h-4 w-4 text-brand-700 dark:text-brand-400" />
                        {exportingHandoverId === h.id ? 'Membuat PDF...' : 'Unduh BAST Unit PDF'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {signModal && (
        <SignaturePadModal
          open={true}
          title={
            signModal.kind === 'report'
              ? 'Setujui & Tanda Tangani Berita Acara'
              : signModal.slot === 'return'
                ? 'Tanda Tangan Penerimaan Unit Kembali'
                : 'Tanda Tangan Penyerahan Unit ke Teknisi'
          }
          subtitle={
            signModal.kind === 'report'
              ? `${signModal.report.reportNumber} · ${signModal.report.title}`
              : `${signModal.handover.handoverNumber} · ${signModal.handover.deviceName}`
          }
          defaultSignerName={
            currentUserName ||
            (signModal.kind === 'report'
              ? signModal.report.clientPic
              : signModal.slot === 'return'
                ? signModal.handover.receivedBackByClient || signModal.handover.clientHandedBy
                : signModal.handover.clientHandedBy) ||
            ''
          }
          defaultSignerRole={`PIC / Perwakilan ${company?.name || 'Klien'}`}
          docNumber={
            signModal.kind === 'report'
              ? signModal.report.reportNumber
              : signModal.handover.handoverNumber
          }
          existingSignature={
            signModal.kind === 'report'
              ? signModal.report.clientSignature ?? null
              : signModal.slot === 'return'
                ? signModal.handover.returnClientSignature ?? null
                : signModal.handover.pickupClientSignature ?? null
          }
          onClose={() => setSignModal(null)}
          onConfirm={(stamp) => {
            if (signModal.kind === 'report') {
              onSignServiceReport?.(signModal.report.id, stamp);
            } else {
              onSignDeviceHandover?.(signModal.handover.id, signModal.slot, stamp);
            }
            setSignModal(null);
          }}
        />
      )}
    </div>
  );
}

/* ============================================================================
 * 3. PORTAL KLIEN: TIKET HELPDESK & KELUHAN (client_tickets)
 * ========================================================================== */
export function ClientPortalTicketsView({
  currentUser,
  company,
  tickets,
  assets,
  managedContracts = [],
  onCreateTicket,
  onAddFollowUp,
}: {
  currentUser: AuthUser;
  company: CompanyEntity | null;
  tickets: HelpdeskTicket[];
  assets: VaultEntry[];
  managedContracts?: ManagedServiceContract[];
  onCreateTicket: (payload: {
    title: string;
    category: TicketCategory;
    priority: TicketPriority;
    assetEntryId: string | null;
    managedContractId: string | null;
    description: string;
  }) => void;
  onAddFollowUp: (ticketId: string, message: string) => void;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TicketCategory>('Insiden Hardware');
  const [priority, setPriority] = useState<TicketPriority>('Normal');
  const [assetEntryId, setAssetEntryId] = useState<string>('');
  const [managedContractId, setManagedContractId] = useState<string>('');
  const [description, setDescription] = useState('');

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(
    tickets[0]?.id ?? null
  );
  const [replyText, setReplyText] = useState('');

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) ?? tickets[0] ?? null;
  const companyAssets = assets.filter((e) => e.category === 'asset' || e.category === 'network');
  const activeClientContracts = managedContracts.filter(
    (m) => m.status === 'Aktif' || m.status === 'Akan Berakhir'
  );

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreateTicket({
      title: title.trim(),
      category,
      priority,
      assetEntryId: assetEntryId || null,
      managedContractId: managedContractId || null,
      description: description.trim(),
    });
    setTitle('');
    setDescription('');
    setAssetEntryId('');
    setManagedContractId('');
    setFormOpen(false);
  };

  const handleReplySubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;
    onAddFollowUp(selectedTicket.id, replyText.trim());
    setReplyText('');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Portal Klien · {company?.name || 'Perusahaan'}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Tiket Bantuan &amp; Layanan IT
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Laporkan kendala perangkat atau ajukan permintaan layanan dan pantau progres penanganannya secara langsung.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setFormOpen((v) => !v)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Buat Tiket Baru
          </button>
        </div>

        {formOpen && (
          <form
            onSubmit={handleCreateSubmit}
            className="rounded-2xl border border-brand-300 bg-white p-5 dark:border-brand-700/70 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                Ajukan Tiket Layanan Baru
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup form tiket"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div className="md:col-span-2 lg:col-span-3">
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Judul Keluhan / Permintaan *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Printer Gudang tidak bisa cetak via jaringan"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Kategori
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TicketCategory)}
                  className={inputCls}
                >
                  {TICKET_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Prioritas
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TicketPriority)}
                  className={inputCls}
                >
                  {TICKET_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Perangkat Terkait (Opsional)
                </label>
                <select
                  value={assetEntryId}
                  onChange={(e) => setAssetEntryId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">-- Umum / Tidak spesifik --</option>
                  {companyAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} {a.assetTag ? `(${a.assetTag})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {activeClientContracts.length > 0 && (
                <div className="md:col-span-2 lg:col-span-3">
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Kontrak Layanan Managed Service Terkait (Opsional)
                  </label>
                  <select
                    value={managedContractId}
                    onChange={(e) => setManagedContractId(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">-- Pilih Kontrak Layanan jika terkait paket aktif --</option>
                    {activeClientContracts.map((mc) => (
                      <option key={mc.id} value={mc.id}>
                        [{mc.contractNumber}] {mc.title} ({mc.serviceCategory})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="md:col-span-2 lg:col-span-3">
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Deskripsi Detail Kendala
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan gejala, pesan error, atau lokasi ruangan agar tim teknisi dapat cepat menangani..."
                  className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="inline-flex h-9 items-center rounded-xl border border-zinc-200 px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                Kirim Tiket ke Tim IT
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-5">
            {tickets.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200/90 bg-white p-8 text-center text-xs text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-slate-400">
                Belum ada tiket untuk perusahaan Anda. Klik &ldquo;Buat Tiket Baru&rdquo; untuk memulai.
              </div>
            ) : (
              tickets.map((t) => {
                const isSelected = selectedTicket?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTicketId(t.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                      isSelected
                        ? 'border-brand-500 bg-white dark:border-brand-500 dark:bg-zinc-900'
                        : 'border-zinc-200/90 bg-white hover:border-brand-300 dark:border-zinc-800 dark:bg-zinc-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="tabular-nums font-medium text-brand-700 dark:text-brand-400">
                        {t.ticketNumber}
                      </span>
                      <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                        {t.status}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {t.title}
                    </div>
                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {t.category} · Prioritas {t.priority} · Pelapor: {t.requesterName}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
            {!selectedTicket ? (
              <div className="flex h-48 items-center justify-center text-xs text-slate-600 dark:text-slate-400">
                Pilih salah satu tiket di sebelah kiri untuk melihat detail progres.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="border-b border-zinc-100 pb-3 dark:border-zinc-800">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <span className="tabular-nums font-medium text-brand-700 dark:text-brand-400">
                      {selectedTicket.ticketNumber} · {selectedTicket.status}
                    </span>
                    <span className="tabular-nums">
                      Target SLA: {selectedTicket.slaDueDate || '—'}
                    </span>
                  </div>
                  <h2 className="mt-1 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                    {selectedTicket.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Ditangani oleh: {selectedTicket.assignedAgent || 'Menunggu penugasan teknisi'}
                  </p>
                </div>

                <div className="text-sm text-zinc-700 dark:text-zinc-300">
                  {selectedTicket.description || 'Tidak ada deskripsi tambahan.'}
                </div>

                {selectedTicket.solutionNote && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
                    <div className="font-semibold">Catatan Penyelesaian Tim IT:</div>
                    <p className="mt-1">{selectedTicket.solutionNote}</p>
                  </div>
                )}

                <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <h3 className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    Riwayat Komunikasi &amp; Update ({selectedTicket.updates.length})
                  </h3>
                  <div className="mt-3 max-h-60 space-y-2.5 overflow-y-auto">
                    {selectedTicket.updates.length === 0 ? (
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Belum ada komentar lanjutan.
                      </p>
                    ) : (
                      selectedTicket.updates.map((upd) => (
                        <div
                          key={upd.id}
                          className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60"
                        >
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                              {upd.author}
                            </span>
                            <span className="tabular-nums">
                              {new Date(upd.timestamp).toLocaleString('id-ID')}
                            </span>
                          </div>
                          <p className="mt-1 text-zinc-700 dark:text-zinc-300">{upd.message}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <form onSubmit={handleReplySubmit} className="mt-4 flex gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={`Tambah keterangan sebagai ${currentUser.name}...`}
                      className="h-10 flex-1 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
                    >
                      <MessageSquarePlus className="h-4 w-4" />
                      Kirim
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. PORTAL KLIEN: LAYANAN, PROJECT & BERITA ACARA PDF (client_services)
 * ========================================================================== */
export function ClientPortalServicesView({
  company,
  branches,
  entries,
  maintenanceRecords,
  serviceProjects,
  serviceReports,
  deviceHandovers = [],
  currentUserName,
  onApproveReport,
  onSignServiceReport,
  onSignDeviceHandover,
}: {
  company: CompanyEntity | null;
  branches: ClientBranch[];
  entries: VaultEntry[];
  maintenanceRecords: MaintenanceRecord[];
  serviceProjects: ServiceProject[];
  serviceReports: ServiceReport[];
  deviceHandovers?: DeviceHandover[];
  currentUserName?: string;
  onApproveReport: (reportId: string) => void;
  onSignServiceReport?: (reportId: string, signature: DigitalSignatureStamp) => void;
  onSignDeviceHandover?: (
    handoverId: string,
    slot: 'pickup' | 'return',
    signature: DigitalSignatureStamp
  ) => void;
}) {
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [exportingHandoverId, setExportingHandoverId] = useState<string | null>(null);
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);
  const [signModal, setSignModal] = useState<
    | { kind: 'report'; report: ServiceReport }
    | { kind: 'handover'; handover: DeviceHandover; slot: 'pickup' | 'return' }
    | null
  >(null);
  const publishedReports = serviceReports.filter((r) => r.status !== 'Draft');
  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);

  const handleDownloadPdf = async (report: ServiceReport) => {
    setExportingId(report.id);
    try {
      const branch = report.branchId
        ? branches.find((b) => b.id === report.branchId) ?? null
        : null;
      const assets = entries.filter((e) => report.assetEntryIds.includes(e.id));
      await exportServiceReportPdf(report, { company, branch, assets });
    } finally {
      setExportingId(null);
    }
  };

  const handleDownloadHandoverPdf = async (h: DeviceHandover) => {
    setExportingHandoverId(h.id);
    try {
      const branch = h.branchId ? branches.find((b) => b.id === h.branchId) ?? null : null;
      const asset = h.assetEntryId ? entries.find((e) => e.id === h.assetEntryId) ?? null : null;
      await exportDeviceHandoverPdf(h, { company, branch, asset });
    } finally {
      setExportingHandoverId(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div>
          <div className="text-xs text-slate-600 dark:text-slate-400">
            Portal Klien · {company?.name || 'Perusahaan'}
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Serah Terima Unit, Maintenance, Project &amp; Berita Acara
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Pantau unit laptop/komputer yang sedang dibawa tim IT, jadwal pemeliharaan, progres project, serta unduh Berita Acara PDF.
          </p>
        </div>

        {/* Device Handovers (Serah Terima Unit Perangkat) */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <Laptop className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Unit Perangkat dalam Serah Terima / Workshop ({deviceHandovers.length})
              </h2>
            </div>
          </div>

          {deviceHandovers.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-600 dark:text-slate-400">
              Saat ini belum ada catatan serah terima laptop atau komputer perusahaan Anda yang dibawa tim IT.
            </div>
          ) : (
            <div className="mt-3 divide-y divide-zinc-200/80 dark:divide-zinc-800">
              {deviceHandovers.map((h) => {
                const dibawaItems = [
                  h.checklist.chargerAdapter ? 'Charger' : '',
                  h.checklist.powerCable ? 'Kabel Power' : '',
                  h.checklist.bagOrSleeve ? 'Tas' : '',
                  h.checklist.mouseOrDongle ? 'Mouse/Dongle' : '',
                  h.checklist.externalStorage ? 'Drive Eks' : '',
                  h.checklist.otherAccessories,
                ]
                  .filter(Boolean)
                  .join(', ');

                return (
                  <div
                    key={h.id}
                    className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                          {h.handoverNumber} · {h.identityCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            h.status === 'Dikembalikan ke Klien'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {h.status}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {h.deviceName}
                        {h.unitHolderName ? ` (User: ${h.unitHolderName})` : ''}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        {[
                          h.assetTag ? `Tag ${h.assetTag}` : '',
                          h.serialNumber ? `S/N ${h.serialNumber}` : '',
                          `Teknisi: ${h.technicianName || '—'}`,
                          `Masuk: ${h.handoverDate}`,
                          h.status === 'Dikembalikan ke Klien' && h.returnedDate
                            ? `Kembali: ${h.returnedDate}`
                            : h.expectedReturnDate
                              ? `Target Kembali: ${h.expectedReturnDate}`
                              : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                      {dibawaItems && (
                        <div className="text-[11px] text-zinc-600 dark:text-zinc-400">
                          Kelengkapan Bawaan: {dibawaItems}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {onSignDeviceHandover &&
                        (() => {
                          const targetSlot: 'pickup' | 'return' =
                            h.status === 'Dikembalikan ke Klien' || h.status === 'Siap Dikembalikan'
                              ? 'return'
                              : 'pickup';
                          const existingSig =
                            targetSlot === 'return'
                              ? h.returnClientSignature
                              : h.pickupClientSignature;
                          return existingSig ? (
                            <span className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-[11px] font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              TTD {targetSlot === 'return' ? 'Kembali' : 'Serah'} ({existingSig.signerName})
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setSignModal({ kind: 'handover', handover: h, slot: targetSlot })
                              }
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              TTD Klien
                            </button>
                          );
                        })()}
                      <button
                        type="button"
                        disabled={exportingHandoverId === h.id}
                        onClick={() => handleDownloadHandoverPdf(h)}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <FileDown className="h-4 w-4 text-brand-700 dark:text-brand-400" />
                        {exportingHandoverId === h.id ? 'Membuat PDF...' : 'Unduh BAST Unit PDF'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Service Reports & Approval */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Berita Acara &amp; Dokumentasi Pengerjaan ({publishedReports.length})
              </h2>
            </div>
          </div>

          {publishedReports.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-600 dark:text-slate-400">
              Belum ada Berita Acara pekerjaan yang siap ditinjau.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-zinc-200/80 dark:divide-zinc-800">
              {publishedReports.map((rep) => {
                const isExpanded = expandedReportId === rep.id;
                const coveredAssets = rep.assetEntryIds
                  .map((id) => entryMap.get(id))
                  .filter((e): e is VaultEntry => Boolean(e));

                return (
                  <div key={rep.id} className="py-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="tabular-nums font-semibold text-brand-700 dark:text-brand-400">
                            {rep.reportNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-600 dark:text-slate-400">{rep.sourceType}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              rep.status === 'Disetujui Klien'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {rep.status}
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {rep.title}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          Tanggal: <span className="tabular-nums">{rep.workStartDate}</span> s/d{' '}
                          <span className="tabular-nums">{rep.workEndDate || rep.workStartDate}</span>{' '}
                          · Teknisi: {rep.technician} · Garansi Layanan:{' '}
                          {rep.serviceWarrantyMonths > 0
                            ? `${rep.serviceWarrantyMonths} bln (s/d ${rep.serviceWarrantyExpiry})`
                            : 'Tanpa garansi'}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedReportId(isExpanded ? null : rep.id)
                          }
                          className="inline-flex h-9 items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          {isExpanded ? (
                            <>
                              Tutup Rincian <ChevronUp className="h-3.5 w-3.5" />
                            </>
                          ) : (
                            <>
                              Lihat Rincian <ChevronDown className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>

                        {rep.clientSignature ? (
                          <span className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-[11px] font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Ditandatangani ({rep.clientSignature.signerName})
                          </span>
                        ) : rep.status === 'Final / Siap Kirim' || onSignServiceReport ? (
                          <button
                            type="button"
                            onClick={() =>
                              onSignServiceReport
                                ? setSignModal({ kind: 'report', report: rep })
                                : onApproveReport(rep.id)
                            }
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            {onSignServiceReport ? 'Setujui & Tanda Tangani' : 'Setujui Berita Acara'}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          disabled={exportingId === rep.id}
                          onClick={() => handleDownloadPdf(rep)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 disabled:opacity-60"
                        >
                          <FileDown className="h-4 w-4" />
                          {exportingId === rep.id ? 'Membuat PDF...' : 'Unduh PDF'}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-4 space-y-4 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-950/40">
                        {/* Covered Devices */}
                        {(coveredAssets.length > 0 || rep.manualAssetLabels.length > 0) && (
                          <div>
                            <div className="mb-1.5 font-semibold text-zinc-800 dark:text-zinc-200">
                              Perangkat Tercakup ({coveredAssets.length + rep.manualAssetLabels.length})
                            </div>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                              {coveredAssets.map((asset) => {
                                const devParts = rep.usedParts.filter(
                                  (p) => p.assetEntryId === asset.id
                                );
                                return (
                                  <div
                                    key={asset.id}
                                    className="rounded-lg border border-zinc-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900"
                                  >
                                    <div className="font-semibold text-brand-700 dark:text-brand-400">
                                      {asset.name}
                                    </div>
                                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                                      {[asset.subType, asset.assetTag]
                                        .filter(Boolean)
                                        .join(' · ') || asset.category}
                                    </div>
                                    {devParts.length > 0 && (
                                      <div className="mt-1 text-[11px] text-zinc-700 dark:text-zinc-300">
                                        Part: {devParts.map((p) => `${p.qty}x ${p.partName}`).join(', ')}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                              {rep.manualAssetLabels.map((lbl, idx) => (
                                <div
                                  key={`${lbl}_${idx}`}
                                  className="rounded-lg border border-zinc-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900"
                                >
                                  <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                                    {lbl}
                                  </div>
                                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                                    Perangkat Non-Vault
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Summary & Activities */}
                        {(rep.workSummary || rep.activities.length > 0) && (
                          <div>
                            <div className="mb-1.5 font-semibold text-zinc-800 dark:text-zinc-200">
                              Ringkasan &amp; Aktivitas Pengerjaan
                            </div>
                            {rep.workSummary && (
                              <p className="mb-2 leading-relaxed text-zinc-700 dark:text-zinc-300">
                                {rep.workSummary}
                              </p>
                            )}
                            {rep.activities.length > 0 && (
                              <div className="divide-y divide-zinc-200/80 rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
                                {rep.activities.map((act) => {
                                  const actDev = act.assetEntryId
                                    ? entryMap.get(act.assetEntryId)?.name || act.assetLabel || ''
                                    : act.assetLabel || '';
                                  return (
                                    <div key={act.id} className="px-3 py-2">
                                      {actDev && (
                                        <div className="text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                                          Perangkat: {actDev}
                                        </div>
                                      )}
                                      <div className="font-medium text-zinc-900 dark:text-zinc-100">
                                        {act.title}
                                      </div>
                                      {act.detail && (
                                        <div className="text-[11px] text-slate-600 dark:text-slate-400">
                                          {act.detail}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Spare Parts Table */}
                        {rep.usedParts.length > 0 && (
                          <div>
                            <div className="mb-1.5 font-semibold text-zinc-800 dark:text-zinc-200">
                              Spare Part &amp; Informasi Garansi ({rep.usedParts.length})
                            </div>
                            <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                              <table className="w-full border-collapse text-left text-xs">
                                <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                                  <tr>
                                    <th className="py-2 pl-3 pr-3">Spare Part</th>
                                    <th className="py-2 pr-3">Perangkat Tujuan</th>
                                    <th className="py-2 pr-3">Qty</th>
                                    <th className="py-2 pr-3">Serial Number</th>
                                    <th className="py-2 pr-3">Garansi Part</th>
                                    <th className="py-2 pr-3">Garansi Pasang</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                                  {rep.usedParts.map((p) => {
                                    const partDev = p.assetEntryId
                                      ? entryMap.get(p.assetEntryId)?.name || p.assetLabel || '—'
                                      : p.assetLabel || 'Umum / Semua Perangkat';
                                    return (
                                      <tr key={p.id}>
                                        <td className="py-2 pl-3 pr-3 font-medium text-zinc-900 dark:text-zinc-100">
                                          {p.partCode ? `[${p.partCode}] ` : ''}
                                          {p.partName}
                                        </td>
                                        <td className="py-2 pr-3 font-medium text-brand-700 dark:text-brand-400">
                                          {partDev}
                                        </td>
                                        <td className="py-2 pr-3 tabular-nums">{p.qty}x</td>
                                        <td className="py-2 pr-3 font-mono text-zinc-600 dark:text-zinc-300">
                                          {p.serialNumber || '—'}
                                        </td>
                                        <td className="py-2 pr-3 font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                                          {p.partWarrantyMonths > 0
                                            ? `${p.partWarrantyMonths} bln`
                                            : '—'}
                                          {p.partWarrantyExpiry ? ` (${p.partWarrantyExpiry})` : ''}
                                        </td>
                                        <td className="py-2 pr-3 font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                                          {p.installWarrantyMonths > 0
                                            ? `${p.installWarrantyMonths} bln`
                                            : '—'}
                                          {p.installWarrantyExpiry
                                            ? ` (${p.installWarrantyExpiry})`
                                            : ''}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Projects & Maintenance */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <FolderKanban className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Service Project Base ({serviceProjects.length})
              </h2>
            </div>
            {serviceProjects.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-600 dark:text-slate-400">
                Belum ada project IT untuk perusahaan Anda.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {serviceProjects.map((proj) => {
                  const doneTasks = proj.tasks.filter((t) => t.done).length;
                  const pct =
                    proj.tasks.length > 0 ? Math.round((doneTasks / proj.tasks.length) * 100) : 0;
                  return (
                    <div
                      key={proj.id}
                      className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="tabular-nums font-semibold text-brand-700 dark:text-brand-400">
                          {proj.projectCode}
                        </span>
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {proj.status}
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {proj.title}
                      </div>
                      <div className="mt-1 text-slate-600 dark:text-slate-400">
                        Target Selesai: <span className="tabular-nums">{proj.dueDate || '—'}</span> ·
                        Lead: {proj.leadTechnician || '—'}
                      </div>
                      {proj.tasks.length > 0 && (
                        <div className="mt-2.5">
                          <div className="mb-1 flex justify-between text-slate-600 dark:text-slate-400">
                            <span>Progres Checklist</span>
                            <span className="tabular-nums font-semibold">
                              {doneTasks}/{proj.tasks.length} ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                            <div
                              className="h-full rounded-full bg-brand-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <Wrench className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Jadwal &amp; Riwayat Maintenance ({maintenanceRecords.length})
              </h2>
            </div>
            {maintenanceRecords.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-600 dark:text-slate-400">
                Belum ada catatan maintenance untuk perusahaan Anda.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-zinc-200/80 dark:divide-zinc-800">
                {maintenanceRecords.map((m) => (
                  <div key={m.id} className="py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {m.title}
                      </span>
                      <span className="font-semibold text-brand-700 dark:text-brand-400">
                        {m.status}
                      </span>
                    </div>
                    <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                      {m.maintenanceType} · Jadwal:{' '}
                      <span className="tabular-nums">{m.scheduledDate}</span> · Teknisi:{' '}
                      {m.technician || '—'}
                    </div>
                    {m.resolutionNotes && (
                      <p className="mt-1 text-zinc-700 dark:text-zinc-300">{m.resolutionNotes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {signModal && (
        <SignaturePadModal
          open={true}
          title={
            signModal.kind === 'report'
              ? 'Setujui & Tanda Tangani Berita Acara'
              : signModal.slot === 'return'
                ? 'Tanda Tangan Penerimaan Unit Kembali'
                : 'Tanda Tangan Penyerahan Unit ke Teknisi'
          }
          subtitle={
            signModal.kind === 'report'
              ? `${signModal.report.reportNumber} · ${signModal.report.title}`
              : `${signModal.handover.handoverNumber} · ${signModal.handover.deviceName}`
          }
          defaultSignerName={
            currentUserName ||
            (signModal.kind === 'report'
              ? signModal.report.clientPic
              : signModal.slot === 'return'
                ? signModal.handover.receivedBackByClient || signModal.handover.clientHandedBy
                : signModal.handover.clientHandedBy) ||
            ''
          }
          defaultSignerRole={`PIC / Perwakilan ${company?.name || 'Klien'}`}
          docNumber={
            signModal.kind === 'report'
              ? signModal.report.reportNumber
              : signModal.handover.handoverNumber
          }
          existingSignature={
            signModal.kind === 'report'
              ? signModal.report.clientSignature ?? null
              : signModal.slot === 'return'
                ? signModal.handover.returnClientSignature ?? null
                : signModal.handover.pickupClientSignature ?? null
          }
          onClose={() => setSignModal(null)}
          onConfirm={(stamp) => {
            if (signModal.kind === 'report') {
              onSignServiceReport?.(signModal.report.id, stamp);
            } else {
              onSignDeviceHandover?.(signModal.handover.id, signModal.slot, stamp);
            }
            setSignModal(null);
          }}
        />
      )}
    </div>
  );
}

/* ============================================================================
 * 5. PORTAL KLIEN: PROFIL PERUSAHAAN, CABANG & PIC (client_profile)
 * ========================================================================== */
export function ClientPortalProfileView({
  company,
  branches,
  contacts,
  contracts,
}: {
  company: CompanyEntity | null;
  branches: ClientBranch[];
  contacts: ClientContact[];
  contracts: VendorContract[];
}) {
  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div>
          <div className="text-xs text-slate-600 dark:text-slate-400">
            Portal Klien · Informasi Entitas Terdaftar
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            {company?.name || 'Profil Perusahaan Klien'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Detail profil perusahaan, cabang lokasi kerja, daftar PIC terdaftar, dan perjanjian SLA layanan IT aktif.
          </p>
        </div>

        {company && (
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200/90 bg-white p-5 md:grid-cols-3 dark:border-zinc-800 dark:bg-zinc-900">
            <div>
              <div className="text-xs text-slate-600 dark:text-slate-400">Kode &amp; Industri</div>
              <div className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {company.code} · {company.industry || 'Umum'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-600 dark:text-slate-400">PIC Utama</div>
              <div className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {company.picName || '—'} ({company.picContact || '—'})
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-600 dark:text-slate-400">Alamat Utama</div>
              <div className="mt-1 text-sm text-zinc-800 dark:text-zinc-200">
                {company.address || '—'}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <MapPin className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Lokasi &amp; Cabang ({branches.length})
              </h2>
            </div>
            {branches.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-600 dark:text-slate-400">
                Belum ada cabang terdaftar.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-zinc-200/80 dark:divide-zinc-800">
                {branches.map((b) => (
                  <div key={b.id} className="py-3 text-xs">
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {b.name} ({b.branchCode})
                    </div>
                    <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                      {b.siteType} · {b.city} · {b.address}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <Users className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Kontak &amp; PIC Perusahaan ({contacts.length})
              </h2>
            </div>
            {contacts.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-600 dark:text-slate-400">
                Belum ada kontak PIC terdaftar.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-zinc-200/80 dark:divide-zinc-800">
                {contacts.map((c) => (
                  <div key={c.id} className="py-3 text-xs">
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {c.name} · {c.roleTitle}
                    </div>
                    <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                      {c.escalationLevel} · {c.phone} {c.email ? `· ${c.email}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
            <Building2 className="h-4 w-4 text-brand-700 dark:text-brand-400" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Kontrak &amp; Perjanjian SLA Layanan ({contracts.length})
            </h2>
          </div>
          {contracts.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-600 dark:text-slate-400">
              Belum ada kontrak SLA aktif untuk perusahaan Anda.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-zinc-200/80 dark:divide-zinc-800">
              {contracts.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col gap-1 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {c.serviceTitle} ({c.contractCode})
                    </div>
                    <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                      {c.contractType} · SLA Respon {c.slaResponseHours} jam / Solusi{' '}
                      {c.slaResolutionHours} jam
                    </div>
                  </div>
                  <div className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
                    {c.startDate} s/d {c.endDate} · {c.status}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. PORTAL KLIEN: LAYANAN TERKONTRAK / MANAGED SERVICE (client_managed_services)
 * ========================================================================== */
const CLIENT_MSP_STATUS_STYLES: Record<ManagedServiceContractStatus, string> = {
  Draft:
    'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  Aktif:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  'Akan Berakhir':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
  Berakhir:
    'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300',
  Diperpanjang:
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300',
};

export function ClientPortalManagedServicesView({
  company,
  branches,
  entries,
  tickets,
  contracts,
}: {
  company: CompanyEntity | null;
  branches: ClientBranch[];
  entries: VaultEntry[];
  tickets: HelpdeskTicket[];
  contracts: ManagedServiceContract[];
}) {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [exportingId, setExportingId] = useState<string | null>(null);

  const visibleContracts = useMemo(
    () =>
      contracts.filter((c) => {
        if (c.status === 'Draft') return false;
        if (categoryFilter !== 'all' && c.serviceCategory !== categoryFilter) return false;
        return true;
      }),
    [contracts, categoryFilter]
  );

  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const currentMonthPrefix = new Date().toISOString().slice(0, 7);

  const activeCount = useMemo(
    () =>
      contracts.filter((c) => c.status === 'Aktif' || c.status === 'Akan Berakhir').length,
    [contracts]
  );

  const handleExportPdf = async (contract: ManagedServiceContract) => {
    setExportingId(contract.id);
    try {
      const branch = contract.branchId ? branchMap.get(contract.branchId) ?? null : null;
      const contractAssets = (contract.technicalSpecs.managedAssetIds || [])
        .map((id) => entryMap.get(id))
        .filter((e): e is VaultEntry => Boolean(e));
      const usedTickets = tickets.filter(
        (t) =>
          t.managedContractId === contract.id &&
          (t.createdAt || '').slice(0, 7) === currentMonthPrefix
      ).length;
      const usedVisits = contract.visitSchedules.filter(
        (v) => v.status === 'Selesai' && v.scheduledDate.startsWith(currentMonthPrefix)
      ).length;

      await exportManagedServicePdf(contract, {
        company,
        branch,
        assets: contractAssets,
        usedTicketsThisMonth: usedTickets,
        usedVisitsThisMonth: usedVisits,
      });
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Portal Layanan Klien · {company?.name || 'Perusahaan Klien'}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Layanan Terkontrak &amp; Managed Service SKT
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Pantau kontrak aktif, cakupan layanan, kuota tiket &amp; kunjungan bulanan, jadwal pemeliharaan, serta unduh ringkasan kontrak PDF.
            </p>
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter kategori kontrak"
            className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="all">Semua Layanan ({activeCount} Aktif)</option>
            {MANAGED_SERVICE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {visibleContracts.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-slate-400">
            Belum ada kontrak Managed Service yang diterbitkan untuk perusahaan Anda.
          </div>
        ) : (
          <div className="space-y-4">
            {visibleContracts.map((c) => {
              const contractAssets = (c.technicalSpecs.managedAssetIds || [])
                .map((id) => entryMap.get(id))
                .filter((e): e is VaultEntry => Boolean(e));
              const usedTicketsMonth = tickets.filter(
                (t) =>
                  t.managedContractId === c.id &&
                  (t.createdAt || '').slice(0, 7) === currentMonthPrefix
              ).length;
              const usedVisitsMonth = c.visitSchedules.filter(
                (v) => v.status === 'Selesai' && v.scheduledDate.startsWith(currentMonthPrefix)
              ).length;
              const upcomingVisits = c.visitSchedules
                .filter((v) => v.status === 'Terjadwal')
                .slice(0, 3);

              return (
                <div
                  key={c.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4 sm:flex-row sm:items-start sm:justify-between dark:border-zinc-800">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                          {c.contractNumber}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${CLIENT_MSP_STATUS_STYLES[c.status]}`}
                        >
                          {c.status}
                        </span>
                        <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {c.serviceCategory}
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                        {c.title}
                      </h2>
                      <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        Berlaku {formatClientDate(c.startDate)} s/d {formatClientDate(c.endDate)} · Mode{' '}
                        {c.serviceMode} · PIC Tim SKT: {c.assignedLead || 'Tim SKT'}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={exportingId === c.id}
                      onClick={() => handleExportPdf(c)}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 disabled:opacity-60 whitespace-nowrap"
                    >
                      <FileDown className="h-4 w-4" />
                      {exportingId === c.id ? 'Membuat PDF...' : 'Unduh PDF Ringkasan'}
                    </button>
                  </div>

                  {/* Quotas + Billing */}
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50">
                      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                        <span>Kuota Tiket Bulan Ini</span>
                        <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {usedTicketsMonth} / {c.monthlyTicketQuota}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-brand-500"
                          style={{
                            width: `${
                              c.monthlyTicketQuota > 0
                                ? Math.min(
                                    100,
                                    Math.round((usedTicketsMonth / c.monthlyTicketQuota) * 100)
                                  )
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                      <div className="mt-1.5 text-[11px] text-slate-500">
                        Target SLA Respon {c.slaResponseHours} jam · Solusi {c.slaResolutionHours} jam
                      </div>
                    </div>

                    <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50">
                      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                        <span>Kunjungan / Audit Bulan Ini</span>
                        <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {usedVisitsMonth} / {c.monthlyVisitQuota}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{
                            width: `${
                              c.monthlyVisitQuota > 0
                                ? Math.min(
                                    100,
                                    Math.round((usedVisitsMonth / c.monthlyVisitQuota) * 100)
                                  )
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                      <div className="mt-1.5 text-[11px] text-slate-500">
                        Frekuensi {c.maintenanceFrequency} · {c.serviceMode}
                      </div>
                    </div>

                    <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50">
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        Nilai Paket Berulang
                      </div>
                      <div className="mt-1 font-mono text-base font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatCurrencyIdr(c.recurringFee)}
                        <span className="font-sans text-xs font-normal text-slate-500">
                          {' '}
                          / {c.billingCycle}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {c.billingSchedules.filter((b) => b.status === 'Lunas').length} dari{' '}
                        {c.billingSchedules.length} periode lunas
                      </div>
                    </div>
                  </div>

                  {/* Specs + Upcoming Visits */}
                  <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="space-y-1.5 text-xs">
                      <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                        Spesifikasi &amp; Aset Terkelola
                      </div>
                      <div className="space-y-1 text-slate-600 dark:text-slate-400">
                        {c.technicalSpecs.domainOrUrl && (
                          <div>
                            Domain / URL: <span className="font-mono text-brand-700 dark:text-brand-400">{c.technicalSpecs.domainOrUrl}</span>
                          </div>
                        )}
                        {c.technicalSpecs.serverOrHostingInfo && (
                          <div>Infrastruktur: {c.technicalSpecs.serverOrHostingInfo}</div>
                        )}
                        {(c.technicalSpecs.emailAccountQuota || c.technicalSpecs.storageQuota) && (
                          <div>
                            Kuota / Storage:{' '}
                            <span className="font-mono text-zinc-900 dark:text-zinc-100">
                              {[c.technicalSpecs.emailAccountQuota, c.technicalSpecs.storageQuota]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          </div>
                        )}
                        {c.technicalSpecs.applicationModules && (
                          <div>Modul / Cakupan: {c.technicalSpecs.applicationModules}</div>
                        )}
                        {c.technicalSpecs.sslOrDomainExpiry && (
                          <div className="font-mono text-[11px]">
                            Masa Berlaku Domain / SSL: {c.technicalSpecs.sslOrDomainExpiry}
                          </div>
                        )}
                        {contractAssets.length > 0 && (
                          <div>
                            Aset Terkelola ({contractAssets.length}):{' '}
                            {contractAssets.map((a) => a.name).join(', ')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                        Jadwal Pemeliharaan Berikutnya
                      </div>
                      {upcomingVisits.length === 0 ? (
                        <p className="text-slate-500 dark:text-slate-400">
                          Tidak ada jadwal kunjungan terjadwal dalam antrean.
                        </p>
                      ) : (
                        <div className="space-y-1">
                          {upcomingVisits.map((v) => (
                            <div
                              key={v.id}
                              className="flex items-center justify-between rounded-lg border border-zinc-200/80 px-2.5 py-1.5 dark:border-zinc-800"
                            >
                              <span className="text-zinc-800 dark:text-zinc-200">
                                <span className="font-mono font-semibold">{v.visitNumber}</span> · {v.visitType} ({v.deliveryMode})
                              </span>
                              <span className="font-mono tabular-nums text-slate-500">
                                {v.scheduledDate}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

