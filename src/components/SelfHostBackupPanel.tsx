import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { getAuthToken } from '../utils/authClient';
import { useI18n } from '../utils/i18n';

interface PostgresHealth {
  configured: boolean;
  connected: boolean;
  sslEnabled: boolean;
  latencyMs: number | null;
  serverVersion: string | null;
  tableCounts: Record<string, number>;
  error: string | null;
}

interface BackupHistoryItem {
  id: string;
  backupType: 'full_encrypted' | 'cloud_only' | 'pg_cron' | 'restore';
  exportedBy: string;
  fileCount: number;
  recordCount: number;
  totalBytes: number;
  sha256Manifest: string;
  encrypted: boolean;
  encryptionMode: 'passphrase' | 'server_key';
  status: 'completed' | 'verified' | 'failed';
  notes: string;
  createdAt: string;
}

interface StorageStatusResponse {
  activeBackend: 'postgresql' | 'json_local';
  encryptionKeyConfigured: boolean;
  postgres: PostgresHealth;
  localSummary: {
    users: number;
    auditLogs: number;
    hasVault: boolean;
    companies: number;
    entries: number;
    cloudFolders: number;
    cloudFiles: number;
    cloudBytes: number;
    uploadsCount: number;
  };
  backupHistory: BackupHistoryItem[];
}

interface ArchiveSummaryCounts {
  users: number;
  auditLogs: number;
  companies: number;
  entries: number;
  invoices: number;
  employees: number;
  cloudFolders: number;
  cloudFiles: number;
  uploads: number;
}

interface InspectResponse {
  valid: boolean;
  metadata: {
    createdAt: string;
    exportedBy: string;
    encryptionMode: string;
    sha256: string;
    notes: string;
  };
  counts: ArchiveSummaryCounts;
}

type ActiveTab = 'export' | 'restore' | 'migrate';

function buildHeaders(includeJson = true): Headers {
  const headers = new Headers({ 'X-Requested-With': 'AIVA-SKT' });
  if (includeJson) headers.set('Content-Type', 'application/json');
  const token = getAuthToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return headers;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTime(iso: string): string {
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

function extractFilenameFromHeader(headerVal: string | null): string {
  if (!headerVal) return `aiva-skt-full-backup-${new Date().toISOString().slice(0, 10)}.aivafull.json`;
  const match = headerVal.match(/filename="([^"]+)"/i);
  return match?.[1] || `aiva-skt-full-backup-${new Date().toISOString().slice(0, 10)}.aivafull.json`;
}

const MAX_ARCHIVE_BYTES = 45 * 1024 * 1024;

export function SelfHostBackupPanel() {
  const { t } = useI18n();
  const [status, setStatus] = useState<StorageStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('export');

  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Export state
  const [exportPassword, setExportPassword] = useState('');
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [exportNotes, setExportNotes] = useState('');
  const [exporting, setExporting] = useState(false);

  // Restore state
  const archiveInputRef = useRef<HTMLInputElement>(null);
  const [archiveFileName, setArchiveFileName] = useState('');
  const [archiveContent, setArchiveContent] = useState('');
  const [restorePassword, setRestorePassword] = useState('');
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [inspectResult, setInspectResult] = useState<InspectResponse | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [restoring, setRestoring] = useState(false);

  // Migrate state
  const [migratePassword, setMigratePassword] = useState('');
  const [migrating, setMigrating] = useState(false);
  const [migrationCounts, setMigrationCounts] = useState<Record<string, number> | null>(null);

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/system/storage-status', {
        credentials: 'include',
        headers: buildHeaders(false),
      });
      const data = (await res.json().catch(() => ({}))) as StorageStatusResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memuat status penyimpanan server.');
      }
      setStatus(data);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memuat status penyimpanan server.',
      });
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleFullExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    if (!exportPassword) {
      setBanner({
        type: 'error',
        text: t('Masukkan kata sandi Administrator untuk verifikasi.', 'Enter Administrator password to verify.'),
      });
      return;
    }
    if (exportPassphrase.trim() && exportPassphrase.trim().length < 8) {
      setBanner({
        type: 'error',
        text: t(
          'Passphrase arsip portabel minimal 8 karakter.',
          'Portable archive passphrase must be at least 8 characters.'
        ),
      });
      return;
    }

    setExporting(true);
    try {
      const res = await fetch('/api/backup/full-export', {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({
          adminPassword: exportPassword,
          archivePassphrase: exportPassphrase.trim(),
          notes: exportNotes.trim(),
        }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `Ekspor backup gagal (${res.status}).`);
      }

      const fileCount = res.headers.get('X-Backup-File-Count') || '0';
      const recordCount = res.headers.get('X-Backup-Record-Count') || '0';
      const sha256 = res.headers.get('X-Backup-Manifest-Sha256') || '';
      const mode = res.headers.get('X-Backup-Encryption-Mode') || 'server-key';
      const filename = extractFilenameFromHeader(res.headers.get('Content-Disposition'));

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setExportPassword('');
      setExportPassphrase('');
      setExportNotes('');

      setBanner({
        type: 'success',
        text: t(
          `Backup terenkripsi berhasil diunduh (${recordCount} data utama, ${fileCount} berkas, mode ${mode}${sha256 ? `, SHA-256: ${sha256.slice(0, 12)}...` : ''}).`,
          `Encrypted backup downloaded (${recordCount} core records, ${fileCount} files, mode ${mode}${sha256 ? `, SHA-256: ${sha256.slice(0, 12)}...` : ''}).`
        ),
      });
      await loadStatus();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengekspor backup penuh.',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleArchiveFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setInspectResult(null);
    setConfirmRestore(false);
    setBanner(null);

    if (file.size > MAX_ARCHIVE_BYTES) {
      setBanner({
        type: 'error',
        text: t(
          'Ukuran berkas melebihi batas unggahan konsol (45 MB). Untuk arsip besar gunakan script backup CLI.',
          'File size exceeds console upload limit (45 MB). Use the CLI backup script for larger archives.'
        ),
      });
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setArchiveFileName(file.name);
      setArchiveContent(String(reader.result || ''));
    };
    reader.onerror = () => {
      setBanner({
        type: 'error',
        text: t('Gagal membaca berkas arsip dari perangkat Anda.', 'Failed to read archive file.'),
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleInspectArchive = async () => {
    setBanner(null);
    setInspectResult(null);
    setConfirmRestore(false);

    if (!archiveContent) {
      setBanner({
        type: 'error',
        text: t('Pilih file arsip .aivafull.json terlebih dahulu.', 'Select an .aivafull.json archive file first.'),
      });
      return;
    }
    if (!restorePassword) {
      setBanner({
        type: 'error',
        text: t('Masukkan kata sandi Administrator.', 'Enter Administrator password.'),
      });
      return;
    }

    setInspecting(true);
    try {
      const res = await fetch('/api/backup/full-inspect', {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({
          adminPassword: restorePassword,
          archivePassphrase: restorePassphrase.trim(),
          archiveContent,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as InspectResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Arsip gagal diverifikasi.');
      }
      setInspectResult(data);
      setBanner({
        type: 'info',
        text: t(
          'Arsip valid dan checksum SHA-256 cocok. Periksa ringkasan di bawah sebelum menyetujui pemulihan.',
          'Archive verified with matching SHA-256 checksum. Review the summary below before confirming restore.'
        ),
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memeriksa arsip backup.',
      });
    } finally {
      setInspecting(false);
    }
  };

  const handleExecuteRestore = async () => {
    if (!inspectResult || !confirmRestore) return;
    setBanner(null);
    setRestoring(true);
    try {
      const res = await fetch('/api/backup/full-restore', {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({
          adminPassword: restorePassword,
          archivePassphrase: restorePassphrase.trim(),
          archiveContent,
          confirmRestore: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        postgresSynced?: boolean;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Pemulihan sistem gagal.');
      }

      setRestorePassword('');
      setRestorePassphrase('');
      setArchiveContent('');
      setArchiveFileName('');
      setInspectResult(null);
      setConfirmRestore(false);

      setBanner({
        type: 'success',
        text: t(
          `Sistem berhasil dipulihkan${data.postgresSynced ? ' dan disinkronkan ke PostgreSQL' : ' ke penyimpanan server lokal'}. Muat ulang halaman untuk melihat data terbaru.`,
          `System restored successfully${data.postgresSynced ? ' and synced to PostgreSQL' : ' to local server storage'}. Refresh the page to view updated data.`
        ),
      });
      await loadStatus();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memulihkan arsip backup.',
      });
    } finally {
      setRestoring(false);
    }
  };

  const handleMigratePostgres = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setMigrationCounts(null);

    if (!migratePassword) {
      setBanner({
        type: 'error',
        text: t('Masukkan kata sandi Administrator.', 'Enter Administrator password.'),
      });
      return;
    }

    setMigrating(true);
    try {
      const res = await fetch('/api/system/postgres/migrate', {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(true),
        body: JSON.stringify({ adminPassword: migratePassword }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        counts?: Record<string, number>;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Migrasi ke PostgreSQL gagal.');
      }
      setMigratePassword('');
      setMigrationCounts(data.counts || null);
      setBanner({
        type: 'success',
        text: t(
          'Seluruh data berhasil dimigrasikan secara atomik ke PostgreSQL terenkripsi.',
          'All data was migrated atomically into encrypted PostgreSQL.'
        ),
      });
      await loadStatus();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menjalankan migrasi PostgreSQL.',
      });
    } finally {
      setMigrating(false);
    }
  };

  const tableEntries = status?.postgres.tableCounts ? Object.entries(status.postgres.tableCounts) : [];
  const totalPgRows = tableEntries.reduce((sum, [, count]) => sum + count, 0);

  return (
    <section className="rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200/80 px-6 py-5 dark:border-zinc-800">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-brand-400">
            <Server className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              {t('Konsol Self-Hosted, PostgreSQL & Backup Admin', 'Self-Hosted, PostgreSQL & Admin Backup Console')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {t(
                'Pantau koneksi PostgreSQL lokal, unduh arsip terenkripsi penuh (database + Portal Dokumen), dan uji pemulihan terverifikasi SHA-256.',
                'Monitor local PostgreSQL health, export full encrypted archives (database + Cloud File Manager), and run SHA-256 verified restores.'
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadStatus()}
          disabled={loadingStatus}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
          {t('Perbarui Status', 'Refresh')}
        </button>
      </div>

      {/* Live Posture Summary */}
      <div className="grid grid-cols-1 gap-px bg-zinc-200/80 sm:grid-cols-2 lg:grid-cols-4 dark:bg-zinc-800">
        <div className="bg-white p-4 dark:bg-zinc-900">
          <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Database className="h-3.5 w-3.5" />
            {t('Backend Aktif', 'Active Backend')}
          </div>
          <div className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {status?.activeBackend === 'postgresql'
              ? t('PostgreSQL Terenkripsi', 'Encrypted PostgreSQL')
              : t('Server Lokal (JSON)', 'Local Server (JSON)')}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {status?.postgres.connected
              ? `SSL ${status.postgres.sslEnabled ? 'Aktif' : 'Internal'} · ${status.postgres.latencyMs ?? 0} ms`
              : status?.postgres.configured
              ? t('Koneksi DB gagal — mode cadangan aktif', 'DB unreachable — fallback active')
              : t('Siap migrasi via DATABASE_URL', 'Ready via DATABASE_URL')}
          </div>
        </div>

        <div className="bg-white p-4 dark:bg-zinc-900">
          <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <KeyRound className="h-3.5 w-3.5" />
            {t('Kunci Master Enkripsi', 'Master Encryption Key')}
          </div>
          <div className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {status?.encryptionKeyConfigured
              ? t('AES-256-GCM Permanen', 'AES-256-GCM Persistent')
              : t('Kunci Sementara Memori', 'Temporary Memory Key')}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {status?.encryptionKeyConfigured
              ? t('VAULT_ENCRYPTION_KEY terkonfigurasi', 'VAULT_ENCRYPTION_KEY configured')
              : t('Atur VAULT_ENCRYPTION_KEY di .env', 'Set VAULT_ENCRYPTION_KEY in .env')}
          </div>
        </div>

        <div className="bg-white p-4 dark:bg-zinc-900">
          <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <HardDrive className="h-3.5 w-3.5" />
            {t('Portal Dokumen Cloud', 'Cloud File Manager')}
          </div>
          <div className="mt-1.5 text-sm font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
            {status ? `${status.localSummary.cloudFiles} ${t('berkas', 'files')}` : '—'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
            {status
              ? `${status.localSummary.cloudFolders} folder · ${formatBytes(status.localSummary.cloudBytes)}`
              : '—'}
          </div>
        </div>

        <div className="bg-white p-4 dark:bg-zinc-900">
          <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            {t('Total Data Terpantau', 'Tracked Records')}
          </div>
          <div className="mt-1.5 text-sm font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
            {status
              ? status.postgres.connected
                ? `${totalPgRows.toLocaleString('id-ID')} ${t('baris SQL', 'SQL rows')}`
                : `${status.localSummary.entries.toLocaleString('id-ID')} ${t('aset', 'assets')}`
              : '—'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
            {status
              ? `${status.localSummary.users} ${t('akun', 'users')} · ${status.localSummary.companies} ${t('klien', 'clients')} · ${status.localSummary.uploadsCount} ${t('lampiran', 'uploads')}`
              : '—'}
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`mx-6 mt-5 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs leading-relaxed ${
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              : banner.type === 'info'
              ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300'
              : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
          }`}
        >
          {banner.type === 'success' || banner.type === 'info' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Action Tabs */}
      <div className="px-6 pt-5">
        <div className="flex flex-wrap gap-1 border-b border-zinc-200 dark:border-zinc-800">
          {(
            [
              { id: 'export', label: t('Backup Penuh Terenkripsi', 'Full Encrypted Backup'), icon: Download },
              { id: 'restore', label: t('Verifikasi & Pulihkan', 'Verify & Restore'), icon: RotateCcw },
              { id: 'migrate', label: t('Migrasi ke PostgreSQL', 'Migrate to PostgreSQL'), icon: Database },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setBanner(null);
                }}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-zinc-900 text-zinc-900 dark:border-brand-400 dark:text-brand-400'
                    : 'border-transparent text-slate-500 hover:text-zinc-900 dark:text-slate-400 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      <div className="p-6">
        {activeTab === 'export' && (
          <form onSubmit={handleFullExport} className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t(
                'Mengemas seluruh akun, audit log, data vault/operasional, lampiran upload, dan file terenkripsi Portal Dokumen dalam satu berkas .aivafull.json dengan enkripsi AES-256-GCM dan checksum SHA-256.',
                'Packages all user accounts, audit logs, vault/operational records, uploaded attachments, and encrypted Cloud File Manager blobs into one AES-256-GCM encrypted .aivafull.json archive with SHA-256 manifest.'
              )}
            </p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Kata Sandi Administrator (Wajib)', 'Administrator Password (Required)')}
                </label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={exportPassword}
                  onChange={(e) => setExportPassword(e.target.value)}
                  placeholder={t('Verifikasi kata sandi akun Admin', 'Verify Admin account password')}
                  className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Passphrase Arsip Portabel (Opsional)', 'Portable Archive Passphrase (Optional)')}
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={exportPassphrase}
                  onChange={(e) => setExportPassphrase(e.target.value)}
                  placeholder={t('Min. 8 karakter untuk pindah server', 'Min. 8 chars for cross-server restore')}
                  className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {t('Catatan Backup (Opsional)', 'Backup Notes (Optional)')}
              </label>
              <input
                type="text"
                maxLength={240}
                value={exportNotes}
                onChange={(e) => setExportNotes(e.target.value)}
                placeholder={t('Contoh: Backup bulanan sebelum pemeliharaan server', 'Example: Monthly backup before server maintenance')}
                className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t(
                  'Tip: Isi Passphrase Arsip jika arsip akan dipulihkan di server lokal baru.',
                  'Tip: Set an Archive Passphrase if restoring onto a different local server.'
                )}
              </span>
              <button
                type="submit"
                disabled={exporting}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-zinc-950 transition-colors hover:bg-brand-600 disabled:opacity-60 whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                {exporting
                  ? t('Mengenkripsi & Menyiapkan...', 'Encrypting & Preparing...')
                  : t('Unduh Backup Penuh (.aivafull.json)', 'Download Full Backup (.aivafull.json)')}
              </button>
            </div>
          </form>
        )}

        {activeTab === 'restore' && (
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t(
                'Unggah arsip .aivafull.json untuk memverifikasi integritas checksum SHA-256 terlebih dahulu. Data aktif tidak akan berubah sebelum Anda menekan tombol Pulihkan Sistem.',
                'Upload an .aivafull.json archive to verify its SHA-256 integrity first. Live data remains untouched until you confirm restoration.'
              )}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={archiveInputRef}
                type="file"
                accept=".json,.aivafull.json,application/json"
                onChange={handleArchiveFilePicked}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => archiveInputRef.current?.click()}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <Upload className="h-4 w-4" />
                {t('Pilih Arsip (.aivafull.json)', 'Choose Archive (.aivafull.json)')}
              </button>
              {archiveFileName && (
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {archiveFileName}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Kata Sandi Administrator (Wajib)', 'Administrator Password (Required)')}
                </label>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={restorePassword}
                  onChange={(e) => setRestorePassword(e.target.value)}
                  placeholder={t('Verifikasi kata sandi akun Admin', 'Verify Admin account password')}
                  className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Passphrase Arsip (Jika Dipakai)', 'Archive Passphrase (If Used)')}
                </label>
                <input
                  type="password"
                  autoComplete="off"
                  value={restorePassphrase}
                  onChange={(e) => setRestorePassphrase(e.target.value)}
                  placeholder={t('Kosongkan jika memakai kunci server', 'Leave blank if encrypted with server key')}
                  className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => void handleInspectArchive()}
                disabled={inspecting || !archiveContent}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-zinc-900 bg-zinc-900 px-4 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                <ShieldCheck className="h-4 w-4" />
                {inspecting ? t('Memverifikasi...', 'Verifying...') : t('Periksa & Verifikasi Arsip', 'Inspect & Verify Archive')}
              </button>
            </div>

            {inspectResult && (
              <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/70 pb-3 dark:border-emerald-900/40">
                  <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                    {t('Ringkasan Arsip Terverifikasi', 'Verified Archive Summary')}
                  </div>
                  <div className="font-mono text-[11px] text-emerald-800 dark:text-emerald-400">
                    SHA-256: {inspectResult.metadata.sha256.slice(0, 20)}...
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">{t('Dibuat Oleh', 'Exported By')}</div>
                    <div className="font-medium text-zinc-900 dark:text-zinc-100">{inspectResult.metadata.exportedBy}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">{t('Tanggal Backup', 'Backup Date')}</div>
                    <div className="font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                      {formatDateTime(inspectResult.metadata.createdAt)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">{t('Mode Enkripsi', 'Encryption Mode')}</div>
                    <div className="font-medium text-zinc-900 dark:text-zinc-100">{inspectResult.metadata.encryptionMode}</div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">{t('Catatan', 'Notes')}</div>
                    <div className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                      {inspectResult.metadata.notes || '—'}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 border-t border-emerald-200/70 pt-3 text-xs tabular-nums sm:grid-cols-6 dark:border-emerald-900/40">
                  <div>
                    <div className="text-slate-500">{t('Akun', 'Users')}</div>
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">{inspectResult.counts.users}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">{t('Klien', 'Clients')}</div>
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">{inspectResult.counts.companies}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">{t('Aset', 'Assets')}</div>
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">{inspectResult.counts.entries}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Invoice</div>
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">{inspectResult.counts.invoices}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Cloud Files</div>
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">{inspectResult.counts.cloudFiles}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">{t('Lampiran', 'Uploads')}</div>
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">{inspectResult.counts.uploads}</div>
                  </div>
                </div>
                <label className="flex cursor-pointer items-start gap-2.5 border-t border-emerald-200/70 pt-3 text-xs text-zinc-800 dark:border-emerald-900/40 dark:text-zinc-200">
                  <input
                    type="checkbox"
                    checked={confirmRestore}
                    onChange={(e) => setConfirmRestore(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    {t(
                      'Saya memahami bahwa proses ini akan menimpa data aktif saat ini dengan isi arsip di atas (akun Admin saya tetap dipertahankan).',
                      'I understand this will overwrite live data with the verified archive above (my current Admin account will be preserved).'
                    )}
                  </span>
                </label>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!confirmRestore || restoring}
                    onClick={() => void handleExecuteRestore()}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                  >
                    <RotateCcw className="h-4 w-4" />
                    {restoring ? t('Memulihkan Sistem...', 'Restoring System...') : t('Pulihkan Sistem', 'Restore System')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'migrate' && (
          <form onSubmit={handleMigratePostgres} className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t(
                'Menjalankan migrasi idempoten satu transaksi dari penyimpanan JSON lokal ke PostgreSQL 16 terenkripsi (termasuk mengenkripsi ulang kredensial RDM & PII karyawan menggunakan AES-256-GCM).',
                'Runs an idempotent, single-transaction migration from local JSON storage to encrypted PostgreSQL 16 (re-encrypting RDM credentials & employee PII with AES-256-GCM).'
              )}
            </p>

            {!status?.postgres.configured && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                {t(
                  'DATABASE_URL belum diatur di environment saat ini (mode preview lokal). Untuk server lokal produksi, jalankan docker compose -f docker-compose.selfhost.yml up -d --build lalu kembali ke tab ini.',
                  'DATABASE_URL is not configured in this environment (local preview mode). For your on-premise server, run docker compose -f docker-compose.selfhost.yml up -d --build and return here.'
                )}
              </div>
            )}

            {status?.postgres.configured && status.postgres.error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                {status.postgres.error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto] md:items-end">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Kata Sandi Administrator (Wajib)', 'Administrator Password (Required)')}
                </label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={migratePassword}
                  onChange={(e) => setMigratePassword(e.target.value)}
                  placeholder={t('Verifikasi kata sandi akun Admin', 'Verify Admin account password')}
                  className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
              <button
                type="submit"
                disabled={migrating || !status?.postgres.configured}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 whitespace-nowrap dark:bg-brand-500 dark:text-zinc-950 dark:hover:bg-brand-600"
              >
                <Database className="h-4 w-4" />
                {migrating
                  ? t('Memigrasikan...', 'Migrating...')
                  : t('Migrasi JSON ke PostgreSQL', 'Migrate JSON to PostgreSQL')}
              </button>
            </div>

            {migrationCounts && (
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs tabular-nums sm:grid-cols-4 dark:border-zinc-800 dark:bg-zinc-950">
                {Object.entries(migrationCounts).map(([table, count]) => (
                  <div key={table} className="flex items-center justify-between gap-2 px-2 py-1">
                    <span className="truncate text-slate-600 dark:text-slate-400">{table}</span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">{count}</span>
                  </div>
                ))}
              </div>
            )}

            {status?.postgres.connected && tableEntries.length > 0 && (
              <div className="border-t border-zinc-200/80 pt-4 dark:border-zinc-800">
                <div className="mb-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Jumlah Baris Tabel PostgreSQL Saat Ini', 'Current PostgreSQL Table Counts')}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs tabular-nums sm:grid-cols-4">
                  {tableEntries.map(([table, count]) => (
                    <div
                      key={table}
                      className="flex items-center justify-between rounded-lg border border-zinc-200/80 px-3 py-2 dark:border-zinc-800"
                    >
                      <span className="truncate text-slate-600 dark:text-slate-400">{table}</span>
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>
        )}
      </div>

      {/* Backup & Restore History */}
      <div className="border-t border-zinc-200/80 px-6 py-5 dark:border-zinc-800">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t('Riwayat Backup & Pemulihan Terakhir', 'Recent Backup & Restore History')}
        </h3>
        {!status || status.backupHistory.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {t(
              'Belum ada riwayat backup terenkripsi penuh yang tercatat.',
              'No full encrypted backup history recorded yet.'
            )}
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 text-[11px] font-medium text-slate-500 dark:border-zinc-800 dark:text-slate-400">
                  <th className="py-2 pr-3">{t('Waktu', 'Time')}</th>
                  <th className="py-2 pr-3">{t('Jenis', 'Type')}</th>
                  <th className="py-2 pr-3">{t('Mode Enkripsi', 'Encryption')}</th>
                  <th className="py-2 pr-3">{t('Data / Berkas', 'Records / Files')}</th>
                  <th className="py-2 pr-3">{t('Ukuran', 'Size')}</th>
                  <th className="py-2 pr-3">SHA-256</th>
                  <th className="py-2">{t('Status', 'Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 tabular-nums dark:divide-zinc-800/70">
                {status.backupHistory.map((item) => (
                  <tr key={item.id} className="text-zinc-700 dark:text-zinc-300">
                    <td className="py-2.5 pr-3 whitespace-nowrap">{formatDateTime(item.createdAt)}</td>
                    <td className="py-2.5 pr-3 font-medium">
                      {item.backupType === 'restore'
                        ? t('Restore', 'Restore')
                        : item.backupType === 'full_encrypted'
                        ? t('Backup Penuh', 'Full Backup')
                        : item.backupType === 'pg_cron'
                        ? t('Otomatis PG', 'PG Scheduled')
                        : t('Cloud Dokumen', 'Cloud Only')}
                    </td>
                    <td className="py-2.5 pr-3">
                      {item.encryptionMode === 'passphrase' ? 'Passphrase' : 'Server Key'}
                    </td>
                    <td className="py-2.5 pr-3">
                      {item.recordCount} / {item.fileCount}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">{formatBytes(item.totalBytes)}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500">
                      {item.sha256Manifest ? `${item.sha256Manifest.slice(0, 12)}...` : '—'}
                    </td>
                    <td className="py-2.5 font-medium capitalize text-emerald-700 dark:text-emerald-400">
                      {item.status === 'verified'
                        ? t('Terverifikasi', 'Verified')
                        : item.status === 'completed'
                        ? t('Selesai', 'Completed')
                        : t('Gagal', 'Failed')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
