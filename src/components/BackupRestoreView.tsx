import React, { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Trash2, Upload } from 'lucide-react';
import { AuthUser } from '../types/auth';
import { VaultData } from '../types/vault';
import { useI18n } from '../utils/i18n';
import { exportEntriesAsCsv, exportVaultAsJson, normalizeVaultData } from '../utils/storage';
import { SelfHostBackupPanel } from './SelfHostBackupPanel';

interface BackupRestoreViewProps {
  vault: VaultData;
  currentUser?: AuthUser | null;
  onImportVault: (incoming: VaultData, mode: 'replace' | 'merge') => void;
  onClearAll: () => void;
}

export function BackupRestoreView({
  vault,
  currentUser,
  onImportVault,
  onClearAll,
}: BackupRestoreViewProps) {
  const { isEn, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<VaultData>;
        if (!parsed || !Array.isArray(parsed.entries) || !Array.isArray(parsed.folders)) {
          setFeedback({
            type: 'error',
            text: t(
              'Format file JSON tidak valid. Pastikan file berasal dari ekspor AIVA SKT.',
              'Invalid JSON file format. Make sure the file comes from an AIVA SKT export.'
            ),
          });
          return;
        }
        const normalized = normalizeVaultData({
          ...parsed,
          updatedAt: new Date().toISOString(),
        });
        onImportVault(normalized, importMode);
        setFeedback({
          type: 'success',
          text: isEn
            ? `Successfully imported ${parsed.entries.length} asset entries, ${parsed.folders.length} folders, and operational data (${
                importMode === 'merge' ? 'merged with current vault' : 'replaced current vault'
              }).`
            : `Berhasil mengimpor ${parsed.entries.length} entri aset, ${parsed.folders.length} folder, dan data operasional (${
                importMode === 'merge' ? 'digabungkan' : 'mengganti vault saat ini'
              }).`,
        });
      } catch {
        setFeedback({
          type: 'error',
          text: t(
            'Gagal membaca file JSON. Periksa kembali isi berkas cadangan Anda.',
            'Failed to read JSON file. Please verify your backup file contents.'
          ),
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 p-6 lg:p-8 dark:bg-zinc-950">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {t('Cadangan, Ekspor & Pemulihan Data', 'Backup, Export & Data Restore')}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t(
              'Seluruh data aset, koneksi, perusahaan klien, stok spare part & supplier, riwayat pergantian part, maintenance, service project, kontrak vendor, dan tiket helpdesk disimpan aman di server PostgreSQL tanpa menyimpan data sensitif mentah di localStorage browser.',
              'All asset data, connections, client companies, spare part stock & suppliers, part replacement logs, maintenance, service projects, vendor contracts, and helpdesk tickets are stored securely on the PostgreSQL server without storing raw sensitive data in browser localStorage.'
            )}
          </p>
        </div>

        {feedback && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Self-Hosted PostgreSQL & Encrypted Backup (Admin only) */}
        {currentUser?.role === 'admin' && <SelfHostBackupPanel />}

        {/* Ekspor */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {t('Ekspor Data Vault & Operasional', 'Export Vault & Operational Data')}
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {t('Tersimpan', 'Stored')}{' '}
            <span className="font-semibold">{vault.companies.length}</span>{' '}
            {t('klien', 'clients')} (
            <span className="font-semibold">{vault.clientBranches.length}</span>{' '}
            {t('cabang', 'branches')},{' '}
            <span className="font-semibold">{vault.clientContacts.length}</span>{' '}
            {t('kontak PIC', 'PIC contacts')}),{' '}
            <span className="font-semibold">{vault.suppliers.length}</span>{' '}
            {t('supplier', 'suppliers')},{' '}
            <span className="font-semibold">{vault.entries.length}</span>{' '}
            {t('entri aset', 'asset entries')},{' '}
            <span className="font-semibold">{vault.spareParts.length}</span>{' '}
            {t('spare part', 'spare parts')},{' '}
            <span className="font-semibold">{vault.partReplacementLogs.length}</span>{' '}
            {t('log ganti part', 'part replacement logs')},{' '}
            <span className="font-semibold">{vault.stockOpnames.length}</span>{' '}
            {t('stok opname', 'stock opnames')},{' '}
            <span className="font-semibold">{vault.maintenanceRecords.length}</span>{' '}
            {t('maintenance', 'maintenance logs')},{' '}
            <span className="font-semibold">{vault.serviceProjects.length}</span>{' '}
            {t('project', 'projects')},{' '}
            <span className="font-semibold">{vault.serviceReports.length}</span>{' '}
            {t('berita acara', 'service reports')},{' '}
            <span className="font-semibold">{vault.deviceHandovers.length}</span>{' '}
            {t('serah terima unit', 'unit handovers')},{' '}
            <span className="font-semibold">{vault.clientInvoices.length}</span>{' '}
            {t('invoice klien', 'client invoices')},{' '}
            <span className="font-semibold">{vault.clientQuotations.length}</span>{' '}
            {t('quotation', 'quotations')},{' '}
            <span className="font-semibold">{vault.purchaseRequests.length}</span>{' '}
            {t('purchase request', 'purchase requests')},{' '}
            <span className="font-semibold">{vault.financeAccounts.length}</span>{' '}
            {t('rekening kas', 'cash accounts')},{' '}
            <span className="font-semibold">{vault.financeTransfers.length}</span>{' '}
            {t('transfer kas', 'cash transfers')},{' '}
            <span className="font-semibold">{vault.supplierPayables.length}</span>{' '}
            {t('hutang supplier (AP)', 'supplier payables (AP)')},{' '}
            <span className="font-semibold">{vault.invoicePaymentConfirmations.length}</span>{' '}
            {t('konfirmasi bayar klien', 'payment confirmations')},{' '}
            <span className="font-semibold">{vault.financeTransactions.length}</span>{' '}
            {t('transaksi BOP/kas', 'BOP/cash transactions')},{' '}
            <span className="font-semibold">{vault.employeeProfiles.length}</span>{' '}
            {t('profil karyawan', 'employee profiles')},{' '}
            <span className="font-semibold">{vault.attendanceRecords.length}</span>{' '}
            {t('log absensi', 'attendance logs')},{' '}
            <span className="font-semibold">{vault.vendorContracts.length}</span>{' '}
            {t('kontrak vendor', 'vendor contracts')},{' '}
            <span className="font-semibold">{vault.managedServiceContracts.length}</span>{' '}
            {t('kontrak managed service', 'managed service contracts')},{' '}
            <span className="font-semibold">{vault.helpdeskTickets.length}</span>{' '}
            {t('tiket helpdesk', 'helpdesk tickets')}, {t('dan', 'and')}{' '}
            <span className="font-semibold">{vault.knowledgeArticles.length}</span>{' '}
            {t('artikel SOP', 'SOP articles')}.
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => exportVaultAsJson(vault)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              {t('Unduh Cadangan Lengkap (JSON)', 'Download Full Backup (JSON)')}
            </button>

            <button
              type="button"
              onClick={() => exportEntriesAsCsv(vault.entries, vault.folders, vault.companies)}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {t('Ekspor Tabel Inventaris (CSV)', 'Export Inventory Table (CSV)')}
            </button>
          </div>
        </div>

        {/* Impor */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {t('Impor / Pulihkan dari File JSON', 'Import / Restore from JSON File')}
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {t('Pilih mode impor sebelum mengunggah berkas cadangan', 'Choose import mode before uploading your')}{' '}
            <code className="font-mono">.json</code> {t('Anda.', 'backup file.')}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
              <input
                type="radio"
                name="importMode"
                checked={importMode === 'merge'}
                onChange={() => setImportMode('merge')}
                className="text-brand-700"
              />
              {t('Gabungkan dengan data saat ini', 'Merge with current data')}
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
              <input
                type="radio"
                name="importMode"
                checked={importMode === 'replace'}
                onChange={() => setImportMode('replace')}
                className="text-brand-700"
              />
              {t('Timpa seluruh data saat ini', 'Overwrite all current data')}
            </label>
          </div>

          <div className="mt-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <Upload className="h-4 w-4" />
              {t('Pilih File Cadangan (.json)', 'Choose Backup File (.json)')}
            </button>
          </div>
        </div>

        {/* Pengaturan Data Lokal */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {t('Pengaturan Ulang Penyimpanan Lokal', 'Reset Local Storage')}
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {t(
              'Anda dapat mengosongkan seluruh data operasional untuk mulai mencatat aset dan layanan dari nol.',
              'You can clear all operational data to start recording assets and services from scratch.'
            )}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-red-200 bg-white px-4 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 whitespace-nowrap dark:border-red-900/60 dark:bg-zinc-800 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-4 w-4" />
                {t('Kosongkan Semua Data', 'Clear All Data')}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                    setFeedback({
                      type: 'success',
                      text: t(
                        'Seluruh entri dan folder berhasil dikosongkan.',
                        'All entries and folders have been cleared.'
                      ),
                    });
                  }}
                  className="h-10 rounded-xl bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700 whitespace-nowrap"
                >
                  {t('Ya, Hapus Semuanya', 'Yes, Delete Everything')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="h-10 rounded-xl border border-zinc-200 px-3 text-sm text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  {t('Batal', 'Cancel')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
