import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  CopyPlus,
  Eye,
  EyeOff,
  Link2,
  Pencil,
  Plus,
  Star,
  Terminal,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  DeviceHandover,
  HelpdeskTicket,
  MaintenanceRecord,
  PartReplacementLog,
  ServiceReport,
  VaultEntry,
  VaultFolder,
} from '../types/vault';
import { buildConnectionString } from '../utils/storage';
import { EntryTypeIcon } from './EntryTypeIcon';

interface EntryInspectorProps {
  entry: VaultEntry | null;
  folders: VaultFolder[];
  allEntries: VaultEntry[];
  partReplacementLogs?: PartReplacementLog[];
  maintenanceRecords?: MaintenanceRecord[];
  serviceReports?: ServiceReport[];
  deviceHandovers?: DeviceHandover[];
  helpdeskTickets?: HelpdeskTicket[];
  onEdit: (entry: VaultEntry) => void;
  onDuplicate: (entry: VaultEntry) => void;
  onDelete: (entryId: string) => void;
  onToggleFavorite: (entryId: string) => void;
  onSelectRelatedEntry: (entry: VaultEntry) => void;
  onCreatePartReplacement?: (entry: VaultEntry) => void;
  onCreateMaintenance?: (entry: VaultEntry) => void;
  onOpenRepairModule?: (
    page: 'inv_outbound' | 'maintenance' | 'service_reports' | 'device_handovers'
  ) => void;
  onCloseMobile?: () => void;
  hideCredentials?: boolean;
}

type InspectorTab = 'connection' | 'credentials' | 'asset' | 'repairs' | 'notes';
type RepairSubFilter = 'all' | 'parts' | 'service' | 'workshop';

function formatDateDisplay(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTimeDisplay(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getWarrantyStatusInfo(expiryIso: string): {
  label: string;
  toneClass: string;
  isActive: boolean;
} {
  if (!expiryIso) {
    return {
      label: 'Tanpa info garansi',
      toneClass: 'text-slate-500 dark:text-slate-400',
      isActive: false,
    };
  }
  const todayStr = new Date().toISOString().slice(0, 10);
  if (expiryIso < todayStr) {
    return {
      label: 'Garansi habis',
      toneClass: 'text-slate-500 dark:text-slate-400',
      isActive: false,
    };
  }
  const expMs = new Date(expiryIso).getTime();
  const diffDays = Math.ceil((expMs - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 30) {
    return {
      label: `Segera habis (${diffDays} hr)`,
      toneClass: 'text-amber-700 dark:text-amber-400',
      isActive: true,
    };
  }
  return {
    label: 'Garansi aktif',
    toneClass: 'text-emerald-700 dark:text-emerald-400',
    isActive: true,
  };
}

export function EntryInspector({
  entry,
  folders,
  allEntries,
  partReplacementLogs = [],
  maintenanceRecords = [],
  serviceReports = [],
  deviceHandovers = [],
  helpdeskTickets = [],
  onEdit,
  onDuplicate,
  onDelete,
  onToggleFavorite,
  onSelectRelatedEntry,
  onCreatePartReplacement,
  onCreateMaintenance,
  onOpenRepairModule,
  onCloseMobile,
  hideCredentials = false,
}: EntryInspectorProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>('connection');
  const [repairFilter, setRepairFilter] = useState<RepairSubFilter>('all');
  const [showPassword, setShowPassword] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [revealedCustomIds, setRevealedCustomIds] = useState<Set<string>>(new Set());
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const assetHistory = useMemo(() => {
    if (!entry) {
      return {
        replacements: [] as PartReplacementLog[],
        maintenances: [] as MaintenanceRecord[],
        reports: [] as Array<{
          report: ServiceReport;
          assetParts: ServiceReport['usedParts'];
          assetActivities: ServiceReport['activities'];
        }>,
        handovers: [] as DeviceHandover[],
        tickets: [] as HelpdeskTicket[],
      };
    }

    const entryNameLower = entry.name.trim().toLowerCase();
    const entryTagLower = entry.assetTag.trim().toLowerCase();
    const entrySerialLower = entry.serialNumber.trim().toLowerCase();

    const replacements = partReplacementLogs
      .filter((log) => {
        if (log.assetEntryId) return log.assetEntryId === entry.id;
        if (entry.companyId && log.companyId && log.companyId !== entry.companyId) {
          return false;
        }
        const lbl = log.assetLabel.trim().toLowerCase();
        if (!lbl) return false;
        if (entryTagLower && lbl.includes(entryTagLower)) return true;
        return Boolean(entryNameLower && lbl === entryNameLower);
      })
      .sort((a, b) =>
        (b.replacementDate || b.createdAt).localeCompare(a.replacementDate || a.createdAt)
      );

    const maintenances = maintenanceRecords
      .filter(
        (rec) =>
          rec.assetEntryId === entry.id ||
          rec.usedParts.some((p) => p.assetEntryId === entry.id)
      )
      .sort((a, b) =>
        (b.completedDate || b.scheduledDate || b.createdAt).localeCompare(
          a.completedDate || a.scheduledDate || a.createdAt
        )
      );

    const reports = serviceReports
      .filter(
        (rep) =>
          rep.assetEntryIds.includes(entry.id) ||
          rep.usedParts.some((p) => p.assetEntryId === entry.id) ||
          rep.activities.some((a) => a.assetEntryId === entry.id)
      )
      .sort((a, b) =>
        (b.workEndDate || b.workStartDate || b.createdAt).localeCompare(
          a.workEndDate || a.workStartDate || a.createdAt
        )
      )
      .map((report) => {
        const isSingleBoundAsset =
          report.assetEntryIds.length <= 1 && report.assetEntryIds.includes(entry.id);
        const assetParts = report.usedParts.filter((p) =>
          p.assetEntryId ? p.assetEntryId === entry.id : isSingleBoundAsset
        );
        const assetActivities = report.activities.filter((a) =>
          a.assetEntryId ? a.assetEntryId === entry.id : isSingleBoundAsset
        );
        return { report, assetParts, assetActivities };
      });

    const handovers = deviceHandovers
      .filter((h) => {
        if (h.assetEntryId) return h.assetEntryId === entry.id;
        if (entry.companyId && h.companyId && h.companyId !== entry.companyId) {
          return false;
        }
        if (entrySerialLower && h.serialNumber.trim().toLowerCase() === entrySerialLower) {
          return true;
        }
        if (entryTagLower && h.assetTag.trim().toLowerCase() === entryTagLower) {
          return true;
        }
        return false;
      })
      .sort((a, b) =>
        (b.handoverDate || b.createdAt).localeCompare(a.handoverDate || a.createdAt)
      );

    const tickets = helpdeskTickets
      .filter((t) => t.assetEntryId === entry.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return { replacements, maintenances, reports, handovers, tickets };
  }, [
    entry,
    partReplacementLogs,
    maintenanceRecords,
    serviceReports,
    deviceHandovers,
    helpdeskTickets,
  ]);

  if (!entry) {
    return (
      <aside className="hidden w-[390px] shrink-0 flex-col items-center justify-center border-l border-zinc-200 bg-zinc-50/70 p-8 text-center xl:flex dark:border-zinc-800 dark:bg-zinc-950/60">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-white text-slate-500 dark:border-zinc-800 dark:bg-zinc-900">
          <Terminal className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Inspektor Detail Aset
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Pilih salah satu entri di tabel untuk melihat detail koneksi remote, kredensial akses, spesifikasi perangkat keras, dan riwayat perbaikan part.
        </p>
      </aside>
    );
  }

  const totalRepairHistoryCount =
    assetHistory.replacements.length +
    assetHistory.maintenances.length +
    assetHistory.reports.length +
    assetHistory.handovers.length +
    assetHistory.tickets.length;

  const showRepairsTab = entry.category === 'asset' || totalRepairHistoryCount > 0;

  const effectiveTab: InspectorTab =
    activeTab === 'credentials' && hideCredentials
      ? 'connection'
      : activeTab === 'repairs' && !showRepairsTab
        ? 'connection'
        : activeTab;

  const folderName = entry.folderId
    ? folders.find((f) => f.id === entry.folderId)?.name ?? 'Root'
    : 'Root';
  const connectionCmd = buildConnectionString(entry);

  const linkedAsset = entry.linkedAssetId
    ? allEntries.find((e) => e.id === entry.linkedAssetId) ?? null
    : null;
  const linkedCredential = entry.linkedCredentialId
    ? allEntries.find((e) => e.id === entry.linkedCredentialId) ?? null
    : null;

  const explicitRelated = allEntries.filter(
    (other) =>
      other.id !== entry.id &&
      (entry.relatedEntryIds.includes(other.id) ||
        other.relatedEntryIds.includes(entry.id) ||
        other.id === entry.linkedAssetId ||
        other.id === entry.linkedCredentialId ||
        other.linkedAssetId === entry.id ||
        other.linkedCredentialId === entry.id)
  );

  const sameScopePeers = entry.scope.trim()
    ? allEntries.filter(
        (other) =>
          other.id !== entry.id &&
          other.scope.trim().toLowerCase() === entry.scope.trim().toLowerCase() &&
          !explicitRelated.some((r) => r.id === other.id)
      )
    : [];

  const handleCopy = (fieldKey: string, value: string) => {
    if (!value) return;
    navigator.clipboard.writeText(value).then(() => {
      setCopiedField(fieldKey);
      setTimeout(() => setCopiedField(null), 1600);
    });
  };

  const toggleCustomReveal = (id: string) => {
    setRevealedCustomIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderFieldRow = (label: string, value: string, copyKey?: string, mono = false) => (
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
        {copyKey && value && (
          <button
            type="button"
            onClick={() => handleCopy(copyKey, value)}
            title={`Salin ${label}`}
            className="shrink-0 rounded p-1 text-slate-500 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            {copiedField === copyKey ? (
              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <aside className="flex h-full w-full shrink-0 flex-col border-l border-zinc-200 bg-white xl:w-[500px] dark:border-zinc-800 dark:bg-zinc-900">
      {/* Header Detail */}
      <div className="border-b border-zinc-200 p-4 dark:border-zinc-800">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-brand-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-brand-400">
              <EntryTypeIcon category={entry.category} subType={entry.subType} className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {entry.name}
              </h2>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                <span>{CATEGORY_LABELS[entry.category]}</span>
                <span aria-hidden="true">·</span>
                <span>{entry.subType}</span>
                <span aria-hidden="true">·</span>
                <span>{entry.status}</span>
              </div>
              {entry.scope && (
                <div className="mt-1 text-xs font-medium text-brand-700 dark:text-brand-400">
                  Ruang Lingkup: {entry.scope}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(entry.id)}
              title={entry.favorite ? 'Hapus favorit' : 'Tandai favorit'}
              className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-zinc-100 hover:text-amber-500 dark:hover:bg-zinc-800"
            >
              <Star className={`h-4 w-4 ${entry.favorite ? 'fill-amber-400 text-amber-500' : ''}`} />
            </button>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Tutup detail"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-700 xl:hidden dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Action Toolbar */}
        {!hideCredentials && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(entry)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Data
            </button>
            <button
              type="button"
              onClick={() => onDuplicate(entry)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <CopyPlus className="h-3.5 w-3.5" />
              Duplikat
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus
              </button>
            ) : (
              <div className="ml-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onDelete(entry.id);
                    setConfirmDelete(false);
                  }}
                  className="h-9 rounded-xl bg-red-600 px-3 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap"
                >
                  Konfirmasi Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="h-9 rounded-xl border border-zinc-200 px-2.5 text-xs text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        )}

        {/* Quick Connection Command Box */}
        {connectionCmd && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950">
            <code className="min-w-0 truncate font-mono text-xs text-zinc-800 dark:text-zinc-200">
              {connectionCmd}
            </code>
            <button
              type="button"
              onClick={() => handleCopy('cmd', connectionCmd)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50 whitespace-nowrap shrink-0 dark:text-brand-400 dark:hover:bg-brand-950/60"
            >
              {copiedField === 'cmd' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Salin Perintah
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b border-zinc-200 px-3 dark:border-zinc-800">
        {(
          [
            { id: 'connection' as InspectorTab, label: 'Koneksi' },
            ...(!hideCredentials
              ? [{ id: 'credentials' as InspectorTab, label: 'Kredensial' }]
              : []),
            { id: 'asset' as InspectorTab, label: 'Data Aset' },
            ...(showRepairsTab
              ? [
                  {
                    id: 'repairs' as InspectorTab,
                    label:
                      totalRepairHistoryCount > 0
                        ? `Riwayat Part (${totalRepairHistoryCount})`
                        : 'Riwayat Part',
                  },
                ]
              : []),
            { id: 'notes' as InspectorTab, label: 'Relasi & Catatan' },
          ]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`border-b-2 px-2.5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              effectiveTab === tab.id
                ? 'border-brand-500 text-brand-700 dark:border-brand-400 dark:text-brand-400'
                : 'border-transparent text-slate-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {effectiveTab === 'connection' && (
          <div>
            {linkedAsset && (
              <div className="mb-3 rounded-xl border border-brand-200 bg-brand-50/70 p-3 dark:border-brand-900/60 dark:bg-brand-950/30">
                <div className="text-xs font-medium text-brand-700 dark:text-brand-300">
                  Perangkat Hardware Tertaut
                </div>
                <button
                  type="button"
                  onClick={() => onSelectRelatedEntry(linkedAsset)}
                  className="mt-1 flex w-full items-center justify-between gap-2 text-left text-xs font-semibold text-zinc-900 hover:text-brand-800 dark:text-zinc-100 dark:hover:text-brand-300"
                >
                  <span className="truncate">{linkedAsset.name}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                </button>
                <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {linkedAsset.location || 'Lokasi belum diisi'} · {linkedAsset.assetTag || linkedAsset.host || '—'}
                </div>
              </div>
            )}
            {renderFieldRow('Ruang Lingkup', entry.scope)}
            {renderFieldRow('Folder Vault', folderName)}
            {renderFieldRow('Host / IP Address', entry.host, 'host', true)}
            {renderFieldRow('Port', entry.port, 'port', true)}
            {renderFieldRow('Protokol', entry.protocol)}
            {renderFieldRow('Domain / Realm', entry.domain, 'domain')}
            {renderFieldRow('Gateway / Subnet', entry.gateway, 'gateway', true)}
            {renderFieldRow('MAC Address', entry.macAddress, 'mac', true)}
            {renderFieldRow('Lokasi Fisik', entry.location)}
            {renderFieldRow('Rack / Meja', entry.rackUnit)}
          </div>
        )}

        {effectiveTab === 'credentials' && !hideCredentials && (
          <div className="space-y-4">
            {linkedCredential && (
              <div className="rounded-xl border border-brand-200 bg-brand-50/70 p-3 dark:border-brand-900/60 dark:bg-brand-950/30">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-brand-700 dark:text-brand-300">
                    Kredensial Tertaut
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectRelatedEntry(linkedCredential)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-300"
                  >
                    Buka Akun
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                </div>
                <div className="mt-1 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {linkedCredential.name}
                </div>
                <div className="mt-2 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">Username</span>
                    <div className="flex items-center gap-1">
                      <span className="font-mono text-zinc-900 dark:text-zinc-100">
                        {linkedCredential.username || '—'}
                      </span>
                      {linkedCredential.username && (
                        <button
                          type="button"
                          onClick={() => handleCopy('linked_user', linkedCredential.username)}
                          className="rounded p-1 text-slate-500 hover:bg-white dark:hover:bg-zinc-800"
                        >
                          {copiedField === 'linked_user' ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                  {linkedCredential.password && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400">Password</span>
                      <div className="flex items-center gap-1">
                        <span className="font-mono text-zinc-900 dark:text-zinc-100">
                          {showPassword ? linkedCredential.password : '••••••••••••'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowPassword((p) => !p)}
                          className="rounded p-1 text-slate-500 hover:bg-white dark:hover:bg-zinc-800"
                        >
                          {showPassword ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy('linked_pwd', linkedCredential.password)}
                          className="rounded p-1 text-slate-500 hover:bg-white dark:hover:bg-zinc-800"
                        >
                          {copiedField === 'linked_pwd' ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              {renderFieldRow('Username / Akun', entry.username, 'username', true)}

              <div className="flex items-start justify-between gap-4 border-b border-zinc-100 py-2.5 dark:border-zinc-800/70">
                <span className="shrink-0 text-xs text-slate-600 dark:text-slate-400">Password</span>
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="break-all font-mono text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    {entry.password
                      ? showPassword
                        ? entry.password
                        : '••••••••••••'
                      : '—'}
                  </span>
                  {entry.password && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                        className="rounded p-1 text-slate-500 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                      >
                        {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy('password', entry.password)}
                        title="Salin Password"
                        className="rounded p-1 text-slate-500 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                      >
                        {copiedField === 'password' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {renderFieldRow('Catatan MFA / 2FA', entry.mfaNote)}
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Private Key / API Token
                </span>
                {entry.privateKeyOrToken && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setShowKey((k) => !k)}
                      className="rounded px-2 py-0.5 text-xs text-slate-600 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      {showKey ? 'Sembunyikan' : 'Tampilkan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy('key', entry.privateKeyOrToken)}
                      className="rounded px-2 py-0.5 text-xs text-brand-700 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-950/50"
                    >
                      {copiedField === 'key' ? 'Tersalin' : 'Salin'}
                    </button>
                  </div>
                )}
              </div>
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 font-mono text-xs break-all text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                {entry.privateKeyOrToken
                  ? showKey
                    ? entry.privateKeyOrToken
                    : '••••••••••••••••••••••••••••••••'
                  : 'Tidak ada kunci atau token tersimpan.'}
              </div>
            </div>
          </div>
        )}

        {effectiveTab === 'asset' && (
          <div>
            {renderFieldRow('Asset Tag', entry.assetTag, 'assetTag', true)}
            {renderFieldRow('Serial Number', entry.serialNumber, 'serial', true)}
            {renderFieldRow('Pabrikan / Merek', entry.manufacturer)}
            {renderFieldRow('Model / Tipe Unit', entry.model)}
            {renderFieldRow('OS / Firmware', entry.osVersion)}
            {renderFieldRow('Prosesor (CPU)', entry.cpu)}
            {renderFieldRow('Memori (RAM)', entry.ram)}
            {renderFieldRow('Penyimpanan', entry.storage)}
            {renderFieldRow('Penanggung Jawab (PIC)', entry.assignedTo)}
            {renderFieldRow('Tanggal Pembelian', formatDateDisplay(entry.purchaseDate), undefined, true)}
            {renderFieldRow('Garansi / Masa Berlaku', formatDateDisplay(entry.warrantyExpiry), undefined, true)}
            {renderFieldRow('Kunci Lisensi', entry.licenseKey, 'licenseKey', true)}
            {renderFieldRow('Jumlah Lisensi / Seat', entry.seatCount)}
          </div>
        )}

        {effectiveTab === 'repairs' && showRepairsTab && (
          <div className="space-y-4">
            {/* Ringkasan Angka Riwayat Aset */}
            <div className="grid grid-cols-3 divide-x divide-zinc-200 rounded-xl border border-zinc-200 bg-zinc-50/70 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="px-3 py-2.5">
                <div className="text-[11px] text-slate-600 dark:text-slate-400">Ganti Part</div>
                <div className="mt-0.5 text-base font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                  {assetHistory.replacements.length}
                </div>
                <div className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {
                    assetHistory.replacements.filter(
                      (r) => getWarrantyStatusInfo(r.partWarrantyExpiry).isActive
                    ).length
                  }{' '}
                  garansi aktif
                </div>
              </div>
              <div className="px-3 py-2.5">
                <div className="text-[11px] text-slate-600 dark:text-slate-400">Servis &amp; BAST</div>
                <div className="mt-0.5 text-base font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                  {assetHistory.maintenances.length + assetHistory.reports.length}
                </div>
                <div className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {assetHistory.maintenances.length} mnt · {assetHistory.reports.length} bast
                </div>
              </div>
              <div className="px-3 py-2.5">
                <div className="text-[11px] text-slate-600 dark:text-slate-400">Unit &amp; Tiket</div>
                <div className="mt-0.5 text-base font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                  {assetHistory.handovers.length + assetHistory.tickets.length}
                </div>
                <div className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {assetHistory.handovers.length} workshop · {assetHistory.tickets.length} tiket
                </div>
              </div>
            </div>

            {/* Aksi Cepat Pencatatan */}
            {(onCreatePartReplacement || onCreateMaintenance) && (
              <div className="flex flex-wrap items-center gap-2">
                {onCreatePartReplacement && (
                  <button
                    type="button"
                    onClick={() => onCreatePartReplacement(entry)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Catat Ganti Part
                  </button>
                )}
                {onCreateMaintenance && (
                  <button
                    type="button"
                    onClick={() => onCreateMaintenance(entry)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    Buat Maintenance
                  </button>
                )}
              </div>
            )}

            {totalRepairHistoryCount === 0 ? (
              <div className="rounded-xl border border-zinc-200 bg-zinc-50/50 px-4 py-8 text-center dark:border-zinc-800 dark:bg-zinc-950/40">
                <div className="mx-auto mb-2.5 flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-slate-500 dark:border-zinc-700 dark:bg-zinc-900">
                  <Wrench className="h-4 w-4" />
                </div>
                <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Belum ada riwayat perbaikan atau pergantian part
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Riwayat pergantian spare part, jadwal maintenance, BAST pengerjaan, serah terima unit, dan tiket yang tertaut ke {entry.name} akan muncul otomatis di sini.
                </p>
              </div>
            ) : (
              <>
                {/* Segmented Filter */}
                <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800/80">
                  {(
                    [
                      { id: 'all' as RepairSubFilter, label: `Semua (${totalRepairHistoryCount})` },
                      {
                        id: 'parts' as RepairSubFilter,
                        label: `Part (${assetHistory.replacements.length})`,
                      },
                      {
                        id: 'service' as RepairSubFilter,
                        label: `Servis & BAST (${assetHistory.maintenances.length + assetHistory.reports.length})`,
                      },
                      {
                        id: 'workshop' as RepairSubFilter,
                        label: `Unit & Tiket (${assetHistory.handovers.length + assetHistory.tickets.length})`,
                      },
                    ]
                  ).map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setRepairFilter(btn.id)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                        repairFilter === btn.id
                          ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-900 dark:text-zinc-100'
                          : 'text-slate-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                {/* 1. Riwayat Pergantian & Upgrade Spare Part */}
                {(repairFilter === 'all' || repairFilter === 'parts') && (
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Pergantian &amp; Upgrade Spare Part ({assetHistory.replacements.length})
                      </h4>
                      {onOpenRepairModule && assetHistory.replacements.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onOpenRepairModule('inv_outbound')}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
                        >
                          Buka Log Part
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    {assetHistory.replacements.length === 0 ? (
                      <div className="border-t border-zinc-200 py-4 text-xs text-slate-500 dark:border-zinc-800 dark:text-slate-400">
                        Belum ada komponen spare part yang tercatat diganti pada unit ini.
                      </div>
                    ) : (
                      <div className="divide-y divide-zinc-200/80 border-t border-b border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                        {assetHistory.replacements.map((log) => {
                          const partWarr = getWarrantyStatusInfo(log.partWarrantyExpiry);
                          const sourceLabel = log.reportId
                            ? 'Dari BAST Report'
                            : log.maintenanceId
                              ? 'Dari Maintenance'
                              : log.projectId
                                ? 'Dari Project'
                                : 'Stok Keluar Langsung';
                          return (
                            <div key={log.id} className="py-3">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                    {log.partName}
                                  </div>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 tabular-nums dark:text-slate-400">
                                    <span>{formatDateDisplay(log.replacementDate)}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{log.qty} unit</span>
                                    {log.partCode && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-mono">{log.partCode}</span>
                                      </>
                                    )}
                                  </div>
                                </div>
                                <span
                                  className={`shrink-0 text-[11px] font-medium whitespace-nowrap ${partWarr.toneClass}`}
                                >
                                  {partWarr.label}
                                </span>
                              </div>

                              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] tabular-nums">
                                <div className="flex items-center justify-between gap-1 text-slate-600 dark:text-slate-400">
                                  <span>S/N Part</span>
                                  <span className="flex items-center gap-1 font-mono font-medium text-zinc-800 dark:text-zinc-200">
                                    {log.partSerialNumber || '—'}
                                    {log.partSerialNumber && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleCopy(`psn_${log.id}`, log.partSerialNumber)
                                        }
                                        title="Salin S/N Part"
                                        className="rounded p-0.5 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                                      >
                                        {copiedField === `psn_${log.id}` ? (
                                          <Check className="h-3 w-3 text-emerald-600" />
                                        ) : (
                                          <Copy className="h-3 w-3" />
                                        )}
                                      </button>
                                    )}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-1 text-slate-600 dark:text-slate-400">
                                  <span>Teknisi</span>
                                  <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                                    {log.installedBy || 'Tim IT'}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-1 text-slate-600 dark:text-slate-400">
                                  <span>Garansi Part</span>
                                  <span className="font-medium text-zinc-800 dark:text-zinc-200">
                                    {formatDateDisplay(log.partWarrantyExpiry)}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between gap-1 text-slate-600 dark:text-slate-400">
                                  <span>Garansi Pasang</span>
                                  <span className="font-medium text-zinc-800 dark:text-zinc-200">
                                    {formatDateDisplay(log.installWarrantyExpiry)}
                                  </span>
                                </div>
                              </div>

                              <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                {sourceLabel}
                                {log.installationNotes ? ` · ${log.installationNotes}` : ''}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* 2. Riwayat Maintenance & BAST Report */}
                {(repairFilter === 'all' || repairFilter === 'service') && (
                  <div className="space-y-4">
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          Maintenance &amp; Perbaikan ({assetHistory.maintenances.length})
                        </h4>
                        {onOpenRepairModule && assetHistory.maintenances.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onOpenRepairModule('maintenance')}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
                          >
                            Buka Maintenance
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>

                      {assetHistory.maintenances.length === 0 ? (
                        <div className="border-t border-zinc-200 py-4 text-xs text-slate-500 dark:border-zinc-800 dark:text-slate-400">
                          Belum ada log maintenance tercatat untuk aset ini.
                        </div>
                      ) : (
                        <div className="divide-y divide-zinc-200/80 border-t border-b border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                          {assetHistory.maintenances.map((mnt) => {
                            const statusTone =
                              mnt.status === 'Selesai'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : mnt.status === 'Proses'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : mnt.status === 'Dibatalkan'
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-slate-600 dark:text-slate-400';
                            const relevantParts = mnt.usedParts.filter((p) =>
                              p.assetEntryId
                                ? p.assetEntryId === entry.id
                                : mnt.assetEntryId === entry.id
                            );
                            return (
                              <div key={mnt.id} className="py-3">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                      {mnt.title}
                                    </div>
                                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 tabular-nums dark:text-slate-400">
                                      <span>{mnt.maintenanceType}</span>
                                      <span aria-hidden="true">·</span>
                                      <span>
                                        {formatDateDisplay(mnt.completedDate || mnt.scheduledDate)}
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span>{mnt.technician || mnt.vendorOrInternal}</span>
                                    </div>
                                  </div>
                                  <span
                                    className={`shrink-0 text-[11px] font-semibold whitespace-nowrap ${statusTone}`}
                                  >
                                    {mnt.status}
                                  </span>
                                </div>
                                {(mnt.diagnosis || mnt.resolutionNotes) && (
                                  <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                                    {[mnt.diagnosis, mnt.resolutionNotes].filter(Boolean).join(' — ')}
                                  </p>
                                )}
                                {relevantParts.length > 0 && (
                                  <div className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                                    Part:{' '}
                                    {relevantParts.map((p) => `${p.partName} (${p.qty}x)`).join(', ')}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          Berita Acara Pekerjaan / BAST ({assetHistory.reports.length})
                        </h4>
                        {onOpenRepairModule && assetHistory.reports.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onOpenRepairModule('service_reports')}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
                          >
                            Buka BAST Report
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>

                      {assetHistory.reports.length === 0 ? (
                        <div className="border-t border-zinc-200 py-4 text-xs text-slate-500 dark:border-zinc-800 dark:text-slate-400">
                          Belum ada BAST Service Report yang tertaut ke aset ini.
                        </div>
                      ) : (
                        <div className="divide-y divide-zinc-200/80 border-t border-b border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                          {assetHistory.reports.map(({ report, assetParts, assetActivities }) => {
                            const repTone =
                              report.status === 'Disetujui Klien'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : report.status === 'Final / Siap Kirim'
                                  ? 'text-brand-700 dark:text-brand-400'
                                  : 'text-slate-600 dark:text-slate-400';
                            return (
                              <div key={report.id} className="py-3">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                      {report.title}
                                    </div>
                                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 tabular-nums dark:text-slate-400">
                                      <span className="font-mono">{report.reportNumber}</span>
                                      <span aria-hidden="true">·</span>
                                      <span>
                                        {formatDateDisplay(
                                          report.workEndDate || report.workStartDate
                                        )}
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span>{report.technician || 'Tim IT'}</span>
                                    </div>
                                  </div>
                                  <span
                                    className={`shrink-0 text-[11px] font-semibold whitespace-nowrap ${repTone}`}
                                  >
                                    {report.status}
                                  </span>
                                </div>

                                {assetActivities.length > 0 && (
                                  <ul className="mt-1.5 space-y-0.5 text-[11px] text-zinc-700 dark:text-zinc-300">
                                    {assetActivities.map((act) => (
                                      <li key={act.id}>
                                        · {act.title}
                                        {act.detail ? ` — ${act.detail}` : ''}
                                      </li>
                                    ))}
                                  </ul>
                                )}

                                {assetParts.length > 0 && (
                                  <div className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                                    Part unit ini:{' '}
                                    {assetParts
                                      .map((p) => `${p.partName} (${p.qty}x)`)
                                      .join(', ')}
                                  </div>
                                )}

                                {assetActivities.length === 0 &&
                                  assetParts.length === 0 &&
                                  report.workSummary && (
                                    <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                                      {report.workSummary}
                                    </p>
                                  )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 3. Serah Terima Unit (Workshop) & Tiket Helpdesk */}
                {(repairFilter === 'all' || repairFilter === 'workshop') && (
                  <div className="space-y-4">
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          Serah Terima Unit / Workshop ({assetHistory.handovers.length})
                        </h4>
                        {onOpenRepairModule && assetHistory.handovers.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onOpenRepairModule('device_handovers')}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
                          >
                            Buka Serah Terima
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>

                      {assetHistory.handovers.length === 0 ? (
                        <div className="border-t border-zinc-200 py-4 text-xs text-slate-500 dark:border-zinc-800 dark:text-slate-400">
                          Unit ini belum pernah dibawa dalam pencatatan Serah Terima Unit.
                        </div>
                      ) : (
                        <div className="divide-y divide-zinc-200/80 border-t border-b border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                          {assetHistory.handovers.map((h) => {
                            const hTone =
                              h.status === 'Dikembalikan ke Klien'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400';
                            return (
                              <div key={h.id} className="py-3">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                      {h.handoverNumber} · {h.identityCode}
                                    </div>
                                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 tabular-nums dark:text-slate-400">
                                      <span>{h.handoverType}</span>
                                      <span aria-hidden="true">·</span>
                                      <span>Ambil: {formatDateDisplay(h.handoverDate)}</span>
                                      {h.returnedDate && (
                                        <>
                                          <span aria-hidden="true">·</span>
                                          <span>Kembali: {formatDateDisplay(h.returnedDate)}</span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                  <span
                                    className={`shrink-0 text-[11px] font-semibold whitespace-nowrap ${hTone}`}
                                  >
                                    {h.status}
                                  </span>
                                </div>
                                {h.issueOrPurpose && (
                                  <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                                    {h.issueOrPurpose}
                                  </p>
                                )}
                                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                  Teknisi: {h.technicianName || '—'} · Pemegang:{' '}
                                  {h.unitHolderName || h.clientHandedBy || '—'}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {assetHistory.tickets.length > 0 && (
                      <div>
                        <h4 className="mb-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          Tiket Keluhan &amp; Insiden ({assetHistory.tickets.length})
                        </h4>
                        <div className="divide-y divide-zinc-200/80 border-t border-b border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                          {assetHistory.tickets.map((t) => (
                            <div key={t.id} className="py-3">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                    {t.ticketNumber} — {t.title}
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-slate-600 tabular-nums dark:text-slate-400">
                                    {t.category} · {formatDateDisplay(t.createdAt)} ·{' '}
                                    {t.assignedAgent || 'Belum ditugaskan'}
                                  </div>
                                </div>
                                <span className="shrink-0 text-[11px] font-semibold text-zinc-700 whitespace-nowrap dark:text-zinc-300">
                                  {t.status}
                                </span>
                              </div>
                              {t.solutionNote && (
                                <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                                  Solusi: {t.solutionNote}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {effectiveTab === 'notes' && (
          <div className="space-y-5">
            {(explicitRelated.length > 0 || sameScopePeers.length > 0) && (
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                  <Link2 className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" />
                  Terkait dalam Satu Ruang Lingkup
                </h4>
                <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                  {[...explicitRelated, ...sameScopePeers].map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => onSelectRelatedEntry(rel)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <EntryTypeIcon
                          category={rel.category}
                          subType={rel.subType}
                          className="h-3.5 w-3.5 shrink-0 text-slate-500"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                            {rel.name}
                          </div>
                          <div className="truncate text-xs text-slate-600 dark:text-slate-400">
                            {CATEGORY_LABELS[rel.category]}
                          </div>
                        </div>
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h4 className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                Catatan Teknis
              </h4>
              <div className="whitespace-pre-wrap rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
                {entry.notes || 'Belum ada catatan teknis.'}
              </div>
            </div>

            {entry.customFields.filter((cf) => !hideCredentials || !cf.isSecret).length > 0 && (
              <div>
                <h4 className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                  Atribut Kustom
                </h4>
                <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 px-3 dark:divide-zinc-800 dark:border-zinc-800">
                  {entry.customFields
                    .filter((cf) => !hideCredentials || !cf.isSecret)
                    .map((cf) => {
                      const isVisible = !cf.isSecret || revealedCustomIds.has(cf.id);
                      return (
                        <div key={cf.id} className="flex items-center justify-between gap-3 py-2">
                          <span className="text-xs text-slate-600 dark:text-slate-400">{cf.label}</span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-medium text-zinc-900 dark:text-zinc-100">
                              {isVisible ? cf.value : '••••••••'}
                            </span>
                            {cf.isSecret && (
                              <button
                                type="button"
                                onClick={() => toggleCustomReveal(cf.id)}
                                className="rounded p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                              >
                                {isVisible ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleCopy(`cf_${cf.id}`, cf.value)}
                              className="rounded p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            >
                              {copiedField === `cf_${cf.id}` ? (
                                <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {entry.tags.length > 0 && (
              <div>
                <h4 className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                  Tag Data
                </h4>
                <p className="text-xs text-zinc-700 dark:text-zinc-300">
                  {entry.tags.join(' · ')}
                </p>
              </div>
            )}

            <div className="border-t border-zinc-200 pt-3 text-xs text-slate-500 dark:border-zinc-800 dark:text-zinc-500">
              <div>Dibuat: {formatDateTimeDisplay(entry.createdAt)}</div>
              <div className="mt-0.5">Diperbarui: {formatDateTimeDisplay(entry.updatedAt)}</div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
