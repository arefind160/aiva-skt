import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Globe } from 'lucide-react';
import { USER_ROLE_DESCRIPTIONS, USER_ROLE_LABELS, UserRole } from '../types/auth';
import { CATEGORY_LABELS, EntryCategory } from '../types/vault';

export type AppLanguage = 'id' | 'en';

const LANGUAGE_STORAGE_KEY = 'aiva_skt_language_v1';

const USER_ROLE_LABELS_EN: Record<UserRole, string> = {
  admin: 'Admin / Owner',
  staff_admin: 'Admin / Operations Staff',
  finance: 'Finance Division',
  technician: 'Technician / IT Staff',
  hr: 'Human Resources (HR)',
  employee: 'Employee (Non-Operational)',
  client: 'Client User (IT / General)',
  client_finance: 'Client Finance User',
};

const USER_ROLE_DESCRIPTIONS_EN: Record<UserRole, string> = {
  admin:
    'Full access to all operational modules, RDM credentials, Finance & Invoices, Quotations/PR, HRMS, KPI Quest Arena, user management, and Audit Logs.',
  staff_admin:
    'Manages clients, non-credential assets, warehouse inventory, Helpdesk, Service Reports, Quotations & PR (Admin stage), HRIS, and KPI Quest Arena.',
  finance:
    'Finance Division focus: Cash Accounts, Cash Flow & Transfers, Invoices & Payment Verification, Supplier Payables (AP) & AR Aging, P&L & Tax Reports, PR, BOP, KPI Cashback, and Payroll.',
  technician:
    'Access to IT operations, assets & remote sessions, RDM credentials, stock inbound/outbound, helpdesk tickets, PDF Service Reports, unit handovers, PR & BOP, and KPI Quest Arena.',
  hr:
    'Human Resources focus: Full HRMS management (employee directory, attendance, shift & holiday schedules, leave/overtime/attendance correction approvals, contracts, HR announcements, and payroll) plus Operations Portal access.',
  employee:
    'Self-Service employee access: Daily Check-In/Out attendance, personal profile view, leave/permission/overtime/attendance correction requests, personal payslip downloads, and HR announcements.',
  client:
    'Client Company IT/PIC Portal: View company devices, licenses & repair history, submit IT helpdesk tickets, and review/download Service Reports PDF.',
  client_finance:
    'Client Finance Portal: Review & approve/request revisions on Quotations, download Quotation/Invoice/Receipt PDFs, submit payment confirmations, and monitor Project Progress.',
};

const CATEGORY_LABELS_EN: Record<EntryCategory, string> = {
  session: 'Remote Session',
  asset: 'Hardware Asset',
  credential: 'Credentials',
  network: 'Network & VPN',
  license: 'Software License',
};

const COMMON_STATUS_EN: Record<string, string> = {
  Aktif: 'Active',
  Nonaktif: 'Inactive',
  Cadangan: 'Standby',
  Maintenance: 'Maintenance',
  Terjadwal: 'Scheduled',
  Proses: 'In Progress',
  Selesai: 'Completed',
  Ditutup: 'Closed',
  Ditunda: 'On Hold',
  Draft: 'Draft',
  'Akan Berakhir': 'Expiring Soon',
  Berakhir: 'Expired',
  Lunas: 'Paid',
  'Jatuh Tempo': 'Overdue',
  'Sebagian Dibayar': 'Partially Paid',
  'Terkirim / Menunggu Bayar': 'Sent / Awaiting Payment',
  Dibatalkan: 'Cancelled',
  'Dikirim ke Klien': 'Sent to Client',
  'Disetujui Klien': 'Client Approved',
  'Ditolak / Revisi': 'Rejected / Revision',
  Kedaluwarsa: 'Expired',
  'Dikonversi ke Invoice': 'Converted to Invoice',
  'Menunggu Verifikasi': 'Pending Verification',
  Diverifikasi: 'Verified',
  Ditolak: 'Rejected',
  Disetujui: 'Approved',
  Menunggu: 'Pending',
  'Dikembalikan ke Klien': 'Returned to Client',
  'Final / Siap Kirim': 'Final / Ready to Send',
  'Menunggu Approval Admin': 'Awaiting Admin Approval',
  'Menunggu Approval Finance': 'Awaiting Finance Approval',
  'Disetujui / Siap Beli': 'Approved / Ready to Buy',
  'Sudah Dibeli': 'Purchased',
  Baru: 'New',
  Diproses: 'In Progress',
  'Menunggu Vendor': 'Awaiting Vendor',
  Rendah: 'Low',
  Normal: 'Normal',
  Tinggi: 'High',
  Kritis: 'Critical',
  'Urgent / Segera': 'Urgent',
  Diajukan: 'Submitted',
  'Siap Lapor': 'Ready to File',
  'Sudah Lapor': 'Filed',
  Posted: 'Posted',
  Diperpanjang: 'Renewed',
  'Menunggu Owner': 'Awaiting Owner',
  'Disetujui Owner': 'Owner Approved',
  'Dicairkan Finance': 'Disbursed by Finance',
  'Diterima di Workshop': 'Received at Workshop',
  'Sedang Diperbaiki': 'Under Repair',
  'Siap Diambil': 'Ready for Pickup',
  'Menunggu Spare Part': 'Awaiting Spare Part',
};

export function loadLanguagePreference(): AppLanguage {
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'en' || saved === 'id') return saved;
  } catch {
    // Ignore storage failures
  }
  return 'id';
}

export function saveLanguagePreference(lang: AppLanguage): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage failures
  }
}

interface I18nContextValue {
  lang: AppLanguage;
  isEn: boolean;
  locale: 'id-ID' | 'en-US';
  setLang: (lang: AppLanguage) => void;
  toggleLang: () => void;
  t: (idText: string, enText: string) => string;
  formatDate: (
    value: string | Date | null | undefined,
    options?: Intl.DateTimeFormatOptions
  ) => string;
  formatTime: (
    value: string | Date | null | undefined,
    options?: Intl.DateTimeFormatOptions
  ) => string;
  getRoleLabel: (role: UserRole) => string;
  getRoleDescription: (role: UserRole) => string;
  getCategoryLabel: (category: EntryCategory) => string;
  getStatusLabel: (status: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => loadLanguagePreference());

  useEffect(() => {
    saveLanguagePreference(lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'id' ? 'en' : 'id'));
  }, []);

  const value = useMemo<I18nContextValue>(() => {
    const isEn = lang === 'en';
    const locale: 'id-ID' | 'en-US' = isEn ? 'en-US' : 'id-ID';

    const t = (idText: string, enText: string) => (isEn ? enText : idText);

    const formatDate = (
      value: string | Date | null | undefined,
      options: Intl.DateTimeFormatOptions = {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }
    ) => {
      if (!value) return '—';
      const d = value instanceof Date ? value : new Date(value);
      if (Number.isNaN(d.getTime())) return typeof value === 'string' ? value : '—';
      return d.toLocaleDateString(locale, options);
    };

    const formatTime = (
      value: string | Date | null | undefined,
      options: Intl.DateTimeFormatOptions = {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }
    ) => {
      if (!value) return '—';
      const d = value instanceof Date ? value : new Date(value);
      if (Number.isNaN(d.getTime())) return typeof value === 'string' ? value : '—';
      return d.toLocaleTimeString(locale, options);
    };

    const getRoleLabel = (role: UserRole) =>
      isEn ? USER_ROLE_LABELS_EN[role] : USER_ROLE_LABELS[role];

    const getRoleDescription = (role: UserRole) =>
      isEn ? USER_ROLE_DESCRIPTIONS_EN[role] : USER_ROLE_DESCRIPTIONS[role];

    const getCategoryLabel = (category: EntryCategory) =>
      isEn ? CATEGORY_LABELS_EN[category] : CATEGORY_LABELS[category];

    const getStatusLabel = (status: string) =>
      isEn ? COMMON_STATUS_EN[status] ?? status : status;

    return {
      lang,
      isEn,
      locale,
      setLang,
      toggleLang,
      t,
      formatDate,
      formatTime,
      getRoleLabel,
      getRoleDescription,
      getCategoryLabel,
      getStatusLabel,
    };
  }, [lang, setLang, toggleLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within LanguageProvider');
  }
  return ctx;
}

export function LanguageSwitcher({
  variant = 'surface',
  compact = false,
}: {
  variant?: 'surface' | 'dark';
  compact?: boolean;
}) {
  const { lang, setLang, t } = useI18n();

  const wrapperClass =
    variant === 'dark'
      ? 'inline-flex h-9 items-center gap-0.5 rounded-xl border border-zinc-800 bg-zinc-950/85 p-0.5 whitespace-nowrap shrink-0'
      : 'inline-flex h-9 items-center gap-0.5 rounded-xl border border-zinc-200 bg-zinc-50 p-0.5 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800/80';

  const getBtnClass = (active: boolean) => {
    if (variant === 'dark') {
      return active
        ? 'inline-flex h-7 items-center justify-center rounded-lg bg-brand-500 px-2.5 text-[11px] font-bold text-zinc-950 transition-colors'
        : 'inline-flex h-7 items-center justify-center rounded-lg px-2.5 text-[11px] font-semibold text-zinc-300 transition-colors hover:text-white';
    }
    return active
      ? 'inline-flex h-7 items-center justify-center rounded-lg bg-zinc-950 px-2.5 text-[11px] font-bold text-white transition-colors dark:bg-brand-500 dark:text-zinc-950'
      : 'inline-flex h-7 items-center justify-center rounded-lg px-2.5 text-[11px] font-semibold text-slate-600 transition-colors hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white';
  };

  return (
    <div
      role="group"
      aria-label={t('Pilih bahasa tampilan', 'Select interface language')}
      title={t('Bahasa Indonesia / English', 'Indonesian / English')}
      className={wrapperClass}
    >
      {!compact && (
        <Globe
          className={`ml-1.5 mr-0.5 h-3.5 w-3.5 shrink-0 ${
            variant === 'dark' ? 'text-brand-500' : 'text-slate-500 dark:text-zinc-400'
          }`}
          aria-hidden="true"
        />
      )}
      <button
        type="button"
        onClick={() => setLang('id')}
        aria-pressed={lang === 'id'}
        className={getBtnClass(lang === 'id')}
      >
        ID
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={getBtnClass(lang === 'en')}
      >
        EN
      </button>
    </div>
  );
}
