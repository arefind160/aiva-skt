import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileCheck2,
  FileDown,
  FileSpreadsheet,
  FolderKanban,
  Receipt,
  Search,
  Send,
  X,
  XCircle,
} from 'lucide-react';
import { AuthUser } from '../types/auth';
import {
  CLIENT_INVOICE_STATUSES,
  ClientBranch,
  ClientInvoice,
  ClientInvoiceStatus,
  ClientQuotation,
  CompanyEntity,
  DigitalSignatureStamp,
  FINANCE_PAYMENT_METHODS,
  FinanceAccount,
  FinancePaymentMethod,
  InvoicePaymentConfirmation,
  ManagedServiceContract,
  PaymentConfirmationStatus,
  QUOTATION_STATUSES,
  QuotationStatus,
  ServiceProject,
  ServiceReport,
} from '../types/vault';
import {
  exportClientInvoicePdf,
  exportInvoiceReceiptPdf,
  exportQuotationPdf,
} from '../utils/commercialPdf';
import { useI18n } from '../utils/i18n';
import { formatCurrencyIdr } from '../utils/storage';
import { SignatureCaptureField } from './SignaturePadModal';
import { AppPage } from './SystemSidebar';

const QUOTATION_STATUS_STYLES: Record<QuotationStatus, string> = {
  Draft:
    'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300',
  'Dikirim ke Klien':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300',
  'Disetujui Klien':
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  'Ditolak / Revisi':
    'border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300',
  Kedaluwarsa:
    'border-zinc-200 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400',
  'Dikonversi ke Invoice':
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-300',
};

const INVOICE_STATUS_STYLES: Record<ClientInvoiceStatus, string> = {
  Draft:
    'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300',
  'Terkirim / Menunggu Bayar':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300',
  'Sebagian Dibayar':
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-300',
  Lunas:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  'Jatuh Tempo':
    'border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300',
  Dibatalkan:
    'border-zinc-200 bg-zinc-100 text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400',
};

const CONFIRMATION_STATUS_STYLES: Record<PaymentConfirmationStatus, string> = {
  'Menunggu Verifikasi':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300',
  Diverifikasi:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  Ditolak:
    'border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300',
};

const inputCls =
  'h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100';
const labelCls = 'mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400';

/* ============================================================================
 * 1. PORTAL CLIENT FINANCE: RINGKASAN & PROGRES KOMERSIAL (client_portal)
 * ========================================================================== */
export function ClientFinanceOverviewView({
  currentUser,
  company,
  quotations,
  invoices,
  paymentConfirmations,
  serviceProjects,
  serviceReports,
  managedContracts = [],
  onNavigate,
}: {
  currentUser: AuthUser;
  company: CompanyEntity | null;
  quotations: ClientQuotation[];
  invoices: ClientInvoice[];
  paymentConfirmations: InvoicePaymentConfirmation[];
  serviceProjects: ServiceProject[];
  serviceReports: ServiceReport[];
  managedContracts?: ManagedServiceContract[];
  onNavigate: (page: AppPage) => void;
}) {
  const { t, isEn, getStatusLabel } = useI18n();
  const activeManagedCount = useMemo(
    () =>
      managedContracts.filter((m) => m.status === 'Aktif' || m.status === 'Akan Berakhir')
        .length,
    [managedContracts]
  );
  const publishedQuotations = useMemo(
    () => quotations.filter((q) => q.status !== 'Draft'),
    [quotations]
  );
  const publishedInvoices = useMemo(
    () => invoices.filter((i) => i.status !== 'Draft' && i.status !== 'Dibatalkan'),
    [invoices]
  );

  const todayIso = new Date().toISOString().slice(0, 10);

  const unpaidInvoices = useMemo(
    () =>
      publishedInvoices.filter(
        (i) => i.status !== 'Lunas' && Math.max(0, i.totalAmount - i.paidAmount) > 0
      ),
    [publishedInvoices]
  );

  const totalUnpaidAmount = useMemo(
    () => unpaidInvoices.reduce((sum, i) => sum + Math.max(0, i.totalAmount - i.paidAmount), 0),
    [unpaidInvoices]
  );

  const overdueInvoices = useMemo(
    () =>
      unpaidInvoices.filter(
        (i) => i.status === 'Jatuh Tempo' || (Boolean(i.dueDate) && i.dueDate < todayIso)
      ),
    [unpaidInvoices, todayIso]
  );
  const overdueAmount = useMemo(
    () => overdueInvoices.reduce((sum, i) => sum + Math.max(0, i.totalAmount - i.paidAmount), 0),
    [overdueInvoices]
  );

  const pendingDecisionQuotations = useMemo(
    () => publishedQuotations.filter((q) => q.status === 'Dikirim ke Klien'),
    [publishedQuotations]
  );

  const pendingConfirmations = useMemo(
    () => paymentConfirmations.filter((c) => c.status === 'Menunggu Verifikasi'),
    [paymentConfirmations]
  );

  const activeProjects = useMemo(
    () => serviceProjects.filter((p) => p.status !== 'Selesai'),
    [serviceProjects]
  );
  const publishedReportsCount = useMemo(
    () => serviceReports.filter((r) => r.status !== 'Draft').length,
    [serviceReports]
  );

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1440px] space-y-6 p-5 sm:p-6 lg:p-8">
        {/* Welcome Banner */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                <Building2 className="h-3.5 w-3.5" />
                {t('Portal Client Finance · PT. SKT Global Indonesia', 'Client Finance Portal · PT. SKT Global Indonesia')}
              </div>
              <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                {t('Halo,', 'Hello,')} {currentUser.name}
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {company
                  ? t(
                      `Ringkasan penawaran harga, tagihan invoice, konfirmasi pembayaran, dan progres project untuk ${company.name}.`,
                      `Summary of price quotations, invoices, payment confirmations, and project progress for ${company.name}.`
                    )
                  : t(
                      'Akun Anda belum ditautkan ke entitas perusahaan klien. Hubungi administrator PT. SKT Global Indonesia.',
                      'Your account is not linked to a client company entity yet. Contact PT. SKT Global Indonesia administrator.'
                    )}
              </p>
              {company && (
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {t('Kode Klien:', 'Client Code:')}{' '}
                    <strong className="text-zinc-800 dark:text-zinc-200">{company.code || '-'}</strong>
                  </span>
                  {company.taxId && (
                    <span>
                      {t('NPWP:', 'Tax ID:')}{' '}
                      <strong className="font-mono text-zinc-800 dark:text-zinc-200">{company.taxId}</strong>
                    </span>
                  )}
                  <span>
                    PIC: <strong className="text-zinc-800 dark:text-zinc-200">{company.picName || '-'}</strong>
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('client_managed_services')}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <FileCheck2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                {t('Layanan Terkontrak', 'Contracted Services')} ({activeManagedCount})
              </button>
              <button
                type="button"
                onClick={() => onNavigate('client_quotations')}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <FileSpreadsheet className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                {t('Tinjau Penawaran', 'Review Quotations')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('client_invoices')}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap"
              >
                <Receipt className="h-4 w-4" />
                {t('Lihat Tagihan & Konfirmasi Bayar', 'View Invoices & Confirm Payment')}
              </button>
            </div>
          </div>
        </div>

        {/* 4 Financial KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Total Tagihan Belum Lunas', 'Total Unpaid Balance')}</span>
              <Receipt className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-zinc-900 tabular-nums dark:text-zinc-50">
              {formatCurrencyIdr(totalUnpaidAmount)}
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {t(
                `${unpaidInvoices.length} invoice aktif menunggu pelunasan`,
                `${unpaidInvoices.length} active invoice(s) awaiting settlement`
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Tagihan Jatuh Tempo', 'Overdue Invoices')}</span>
              <AlertCircle
                className={`h-4 w-4 ${
                  overdueInvoices.length > 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              />
            </div>
            <div
              className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
                overdueInvoices.length > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-zinc-900 dark:text-zinc-50'
              }`}
            >
              {formatCurrencyIdr(overdueAmount)}
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {overdueInvoices.length > 0
                ? t(
                    `${overdueInvoices.length} invoice melewati tanggal jatuh tempo`,
                    `${overdueInvoices.length} invoice(s) past due date`
                  )
                : t('Tidak ada tagihan jatuh tempo', 'No overdue invoices')}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Penawaran Menunggu Keputusan', 'Quotations Awaiting Decision')}</span>
              <FileSpreadsheet className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-zinc-900 tabular-nums dark:text-zinc-50">
              {pendingDecisionQuotations.length}
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {t(
                `Dari total ${publishedQuotations.length} surat penawaran resmi`,
                `Out of ${publishedQuotations.length} official quotation(s)`
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Konfirmasi Pembayaran Diproses', 'Payment Confirmations Processing')}</span>
              <Clock className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-zinc-900 tabular-nums dark:text-zinc-50">
              {pendingConfirmations.length}
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {t('Menunggu verifikasi tim Finance PT. SKT', 'Awaiting PT. SKT Finance team verification')}
            </div>
          </div>
        </div>

        {/* Pending Quotations & Unpaid Invoices */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-brand-700 dark:text-brand-400" />
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {t('Penawaran Harga Terbaru', 'Latest Quotations')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('client_quotations')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400"
              >
                {t('Semua Penawaran', 'All Quotations')} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {publishedQuotations.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                {t(
                  'Belum ada dokumen penawaran harga yang dikirimkan untuk perusahaan Anda.',
                  'No price quotations have been sent to your company yet.'
                )}
              </div>
            ) : (
              <div className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800">
                {publishedQuotations.slice(0, 5).map((q) => (
                  <div
                    key={q.id}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                          {q.quotationNumber}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${QUOTATION_STATUS_STYLES[q.status]}`}
                        >
                          {getStatusLabel(q.status)}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {q.title}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {t('Tanggal:', 'Date:')} {q.quoteDate} · {t('Berlaku s/d', 'Valid until')} {q.validUntil || '-'}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                        {formatCurrencyIdr(q.totalAmount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('client_quotations')}
                        className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        {t('Buka', 'Open')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-brand-700 dark:text-brand-400" />
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {t('Tagihan Invoice Aktif', 'Active Invoices')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('client_invoices')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400"
              >
                {t('Semua Invoice', 'All Invoices')} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {publishedInvoices.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                {t(
                  'Belum ada tagihan invoice yang diterbitkan untuk perusahaan Anda.',
                  'No invoices have been issued for your company yet.'
                )}
              </div>
            ) : (
              <div className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800">
                {publishedInvoices.slice(0, 5).map((inv) => {
                  const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
                  return (
                    <div
                      key={inv.id}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                            {inv.invoiceNumber}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${INVOICE_STATUS_STYLES[inv.status]}`}
                          >
                            {getStatusLabel(inv.status)}
                          </span>
                        </div>
                        <div className="mt-1 truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {inv.title}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          {t('Jatuh Tempo:', 'Due Date:')} {inv.dueDate || '-'} · Total: {formatCurrencyIdr(inv.totalAmount)}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {remaining > 0 ? t('Sisa Tagihan', 'Remaining') : 'Status'}
                          </div>
                          <div className="text-sm font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                            {remaining > 0 ? formatCurrencyIdr(remaining) : getStatusLabel('Lunas')}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('client_invoices')}
                          className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          {t('Buka', 'Open')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Project Progress Summary */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {isEn
                  ? `Project Progress & Service Reports (${serviceProjects.length} Projects · ${publishedReportsCount} Reports)`
                  : `Progres Project & Berita Acara (${serviceProjects.length} Project · ${publishedReportsCount} Berita Acara)`}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('client_services')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400"
            >
              {t('Detail Progres & BA', 'Progress & Reports Detail')} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {serviceProjects.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {t(
                'Belum ada project implementasi atau layanan aktif untuk perusahaan Anda.',
                'No active implementation projects or services for your company yet.'
              )}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {(activeProjects.length > 0 ? activeProjects : serviceProjects)
                .slice(0, 6)
                .map((proj) => {
                  const doneTasks = proj.tasks.filter((task) => task.done).length;
                  const pct =
                    proj.tasks.length > 0 ? Math.round((doneTasks / proj.tasks.length) * 100) : 0;
                  return (
                    <div
                      key={proj.id}
                      className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-950/60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                          {proj.projectCode}
                        </span>
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {getStatusLabel(proj.status)}
                        </span>
                      </div>
                      <div className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {proj.title}
                      </div>
                      <div className="mt-1 text-slate-500 tabular-nums dark:text-slate-400">
                        Target: {proj.dueDate || '-'} · Lead: {proj.leadTechnician || '-'}
                      </div>
                      {proj.tasks.length > 0 && (
                        <div className="mt-3">
                          <div className="mb-1 flex justify-between text-slate-600 dark:text-slate-400">
                            <span>{t('Progres Pengerjaan', 'Work Progress')}</span>
                            <span className="font-semibold tabular-nums">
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
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. PORTAL CLIENT FINANCE: PENAWARAN HARGA (client_quotations)
 * ========================================================================== */
export function ClientFinanceQuotationsView({
  company,
  branches,
  quotations,
  onQuotationDecision,
}: {
  company: CompanyEntity | null;
  branches: ClientBranch[];
  quotations: ClientQuotation[];
  onQuotationDecision: (
    quotationId: string,
    decision: 'approve' | 'revision',
    note: string,
    signature?: DigitalSignatureStamp | null
  ) => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | QuotationStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [decisionModal, setDecisionModal] = useState<{
    quotation: ClientQuotation;
    mode: 'approve' | 'revision';
  } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [decisionSignature, setDecisionSignature] = useState<DigitalSignatureStamp | null>(null);
  const [decisionError, setDecisionError] = useState('');

  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  const visibleQuotations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotations.filter((item) => {
      if (item.status === 'Draft') return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.quotationNumber.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.clientPic.toLowerCase().includes(q)
      );
    });
  }, [quotations, search, statusFilter]);

  const selectedQuotation = useMemo(
    () => visibleQuotations.find((q) => q.id === selectedId) ?? visibleQuotations[0] ?? null,
    [visibleQuotations, selectedId]
  );

  const openDecisionModal = (quotation: ClientQuotation, mode: 'approve' | 'revision') => {
    setDecisionModal({ quotation, mode });
    setDecisionNote('');
    setDecisionSignature(quotation.clientSignature ?? null);
    setDecisionError('');
  };

  const handleSubmitDecision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionModal) return;
    if (decisionModal.mode === 'revision' && !decisionNote.trim()) {
      setDecisionError('Tuliskan catatan bagian mana yang perlu direvisi.');
      return;
    }
    onQuotationDecision(
      decisionModal.quotation.id,
      decisionModal.mode,
      decisionNote.trim(),
      decisionModal.mode === 'approve' ? decisionSignature : null
    );
    setDecisionModal(null);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1440px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div>
          <div className="text-xs text-slate-600 dark:text-slate-400">
            Portal Client Finance · {company?.name || 'Perusahaan Klien'}
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Penawaran Harga (Quotation)
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Tinjau rincian item penawaran, unduh dokumen PDF resmi, serta setujui atau ajukan permintaan revisi.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor QTN, judul penawaran, atau PIC..."
              className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | QuotationStatus)}
            className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="all">Semua Status Penawaran</option>
            {QUOTATION_STATUSES.filter((st) => st !== 'Draft').map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {visibleQuotations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white py-14 text-center dark:border-zinc-700 dark:bg-zinc-900">
            <FileSpreadsheet className="mx-auto h-8 w-8 text-slate-400" />
            <div className="mt-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Belum ada penawaran yang cocok
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Dokumen penawaran yang sudah dikirim oleh PT. SKT Global Indonesia akan muncul di sini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Master List */}
            <div className="space-y-2.5 lg:col-span-5">
              {visibleQuotations.map((q) => {
                const isSelected = selectedQuotation?.id === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setSelectedId(q.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                      isSelected
                        ? 'border-brand-500 bg-white ring-1 ring-brand-500/40 dark:bg-zinc-900'
                        : 'border-zinc-200/90 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-400">
                        {q.quotationNumber}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${QUOTATION_STATUS_STYLES[q.status]}`}
                      >
                        {q.status}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {q.title}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="tabular-nums">Berlaku s/d {q.validUntil || '-'}</span>
                      <span className="font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                        {formatCurrencyIdr(q.totalAmount)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Detail Inspector */}
            {selectedQuotation && (
              <div className="rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4 sm:flex-row sm:items-start sm:justify-between dark:border-zinc-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-400">
                        {selectedQuotation.quotationNumber}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${QUOTATION_STATUS_STYLES[selectedQuotation.status]}`}
                      >
                        {selectedQuotation.status}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                      {selectedQuotation.title}
                    </h2>
                    <div className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      Tanggal: {selectedQuotation.quoteDate} · Berlaku s/d{' '}
                      {selectedQuotation.validUntil || '-'} · PIC SKT:{' '}
                      {selectedQuotation.salesOrAdminName || '-'}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      exportQuotationPdf(selectedQuotation, {
                        company,
                        branch: selectedQuotation.branchId
                          ? branchMap.get(selectedQuotation.branchId) ?? null
                          : null,
                      })
                    }
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <FileDown className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                    Unduh PDF Penawaran
                  </button>
                </div>

                {/* Action Bar for Client Finance */}
                {(selectedQuotation.status === 'Dikirim ke Klien' ||
                  selectedQuotation.status === 'Ditolak / Revisi') && (
                  <div className="mt-4 flex flex-col gap-3 rounded-xl border border-brand-500/40 bg-brand-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-xs text-zinc-800 dark:text-zinc-200">
                      <div className="font-semibold">Menunggu Keputusan Perusahaan Klien</div>
                      <div className="text-slate-600 dark:text-slate-400">
                        Setujui penawaran ini untuk melanjutkan ke proses project/invoice, atau kirim catatan revisi.
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openDecisionModal(selectedQuotation, 'revision')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:bg-zinc-900 dark:text-red-300 dark:hover:bg-red-950/40"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Minta Revisi
                      </button>
                      <button
                        type="button"
                        onClick={() => openDecisionModal(selectedQuotation, 'approve')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Setujui Penawaran
                      </button>
                    </div>
                  </div>
                )}

                {/* Decision Audit Block */}
                {(selectedQuotation.clientDecidedBy || selectedQuotation.clientDecisionNote) && (
                  <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                    <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                      Keputusan Klien: {selectedQuotation.status}
                    </div>
                    {selectedQuotation.clientDecidedBy && (
                      <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                        Oleh {selectedQuotation.clientDecidedBy}
                        {selectedQuotation.clientDecidedAt
                          ? ` · ${new Date(selectedQuotation.clientDecidedAt).toLocaleString('id-ID')}`
                          : ''}
                      </div>
                    )}
                    {selectedQuotation.clientDecisionNote && (
                      <p className="mt-1.5 text-zinc-700 dark:text-zinc-300">
                        Catatan: {selectedQuotation.clientDecisionNote}
                      </p>
                    )}
                  </div>
                )}

                {/* Items Table */}
                <div className="mt-5 overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 pl-3 pr-3">Kode SKU</th>
                        <th className="py-2.5 pr-3">Item &amp; Spesifikasi</th>
                        <th className="py-2.5 pr-3 text-right">Qty</th>
                        <th className="py-2.5 pr-3 text-right">Harga Satuan</th>
                        <th className="py-2.5 pr-3 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {selectedQuotation.items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 pl-3 pr-3 font-mono text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                            {item.itemCode || '-'}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="font-medium text-zinc-900 dark:text-zinc-100">
                              {item.description}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {item.itemType}
                              {item.specOrNote ? ` · ${item.specOrNote}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                            {item.qty}
                          </td>
                          <td className="py-2.5 pr-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                            {formatCurrencyIdr(item.unitPrice)}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatCurrencyIdr(item.qty * item.unitPrice)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Summary & Terms */}
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                    <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                      Syarat &amp; Ketentuan
                    </div>
                    <p className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-600 dark:text-slate-400">
                      {selectedQuotation.termsAndConditions || '-'}
                    </p>
                    {selectedQuotation.notes && (
                      <p className="mt-2 text-slate-500 dark:text-slate-400">
                        Catatan: {selectedQuotation.notes}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Subtotal</span>
                      <span className="tabular-nums">
                        {formatCurrencyIdr(selectedQuotation.subtotal)}
                      </span>
                    </div>
                    {selectedQuotation.discountAmount > 0 && (
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>Diskon</span>
                        <span className="tabular-nums">
                          - {formatCurrencyIdr(selectedQuotation.discountAmount)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-zinc-200 pt-2 text-sm font-bold text-zinc-900 dark:border-zinc-800 dark:text-zinc-50">
                      <span>Total Penawaran</span>
                      <span className="tabular-nums">
                        {formatCurrencyIdr(
                          Math.max(
                            0,
                            selectedQuotation.subtotal - selectedQuotation.discountAmount
                          )
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quotation Decision Modal */}
      {decisionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                {decisionModal.mode === 'approve'
                  ? 'Setujui Penawaran Harga'
                  : 'Minta Revisi Penawaran'}
              </h3>
              <button
                type="button"
                onClick={() => setDecisionModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitDecision} className="mt-4 space-y-4">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                <div className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                  {decisionModal.quotation.quotationNumber}
                </div>
                <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                  {decisionModal.quotation.title}
                </div>
                <div className="mt-1 font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                  {formatCurrencyIdr(decisionModal.quotation.totalAmount)}
                </div>
              </div>

              <div>
                <label className={labelCls}>
                  {decisionModal.mode === 'approve'
                    ? 'Catatan Persetujuan (Opsional)'
                    : 'Catatan Revisi yang Diminta (Wajib)'}
                </label>
                <textarea
                  rows={3}
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder={
                    decisionModal.mode === 'approve'
                      ? 'Mis. Disetujui sesuai termin pembayaran 14 hari...'
                      : 'Jelaskan item, qty, atau harga yang perlu disesuaikan...'
                  }
                  className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>

              {decisionModal.mode === 'approve' && (
                <SignatureCaptureField
                  label="Tanda Tangan Persetujuan Klien (Opsional)"
                  signerNameHint={decisionModal.quotation.clientPic || 'PIC Klien'}
                  signerRoleHint={`Perwakilan ${company?.name || 'Klien'}`}
                  docNumber={decisionModal.quotation.quotationNumber}
                  value={decisionSignature}
                  onChange={setDecisionSignature}
                />
              )}

              {decisionError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {decisionError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDecisionModal(null)}
                  className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white ${
                    decisionModal.mode === 'approve'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  <FileCheck2 className="h-3.5 w-3.5" />
                  {decisionModal.mode === 'approve'
                    ? 'Konfirmasi Setujui'
                    : 'Kirim Permintaan Revisi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 3. PORTAL CLIENT FINANCE: INVOICE, KWITANSI & KONFIRMASI BAYAR (client_invoices)
 * ========================================================================== */
export function ClientFinanceInvoicesView({
  company,
  branches,
  invoices,
  accounts,
  paymentConfirmations,
  onSubmitPaymentConfirmation,
}: {
  company: CompanyEntity | null;
  branches: ClientBranch[];
  invoices: ClientInvoice[];
  accounts: FinanceAccount[];
  paymentConfirmations: InvoicePaymentConfirmation[];
  onSubmitPaymentConfirmation: (payload: {
    invoiceId: string;
    transferDate: string;
    amount: number;
    method: FinancePaymentMethod;
    senderBankOrNote: string;
    targetBankAccountInfo: string;
    referenceNo: string;
    notes: string;
  }) => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ClientInvoiceStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Payment confirmation modal
  const [confirmInvoice, setConfirmInvoice] = useState<ClientInvoice | null>(null);
  const [transferDate, setTransferDate] = useState(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState(0);
  const [method, setMethod] = useState<FinancePaymentMethod>('Transfer Bank');
  const [senderBankOrNote, setSenderBankOrNote] = useState('');
  const [targetBankAccountInfo, setTargetBankAccountInfo] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  const defaultCompanyBankInfo = useMemo(() => {
    const defAcc = accounts.find((a) => a.isActive && a.isDefault) ?? accounts.find((a) => a.isActive);
    return defAcc
      ? `${defAcc.bankName || defAcc.name} · ${defAcc.accountNumber} a.n. ${defAcc.holderName}`
      : '';
  }, [accounts]);

  const visibleInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (inv.status === 'Draft') return false;
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.title.toLowerCase().includes(q) ||
        inv.clientPic.toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  const selectedInvoice = useMemo(
    () => visibleInvoices.find((i) => i.id === selectedId) ?? visibleInvoices[0] ?? null,
    [visibleInvoices, selectedId]
  );

  const selectedInvoiceConfirmations = useMemo(() => {
    if (!selectedInvoice) return [];
    return paymentConfirmations.filter((c) => c.invoiceId === selectedInvoice.id);
  }, [paymentConfirmations, selectedInvoice]);

  const openConfirmModal = (inv: ClientInvoice) => {
    const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
    setConfirmInvoice(inv);
    setTransferDate(new Date().toISOString().slice(0, 10));
    setAmount(remaining);
    setMethod('Transfer Bank');
    setSenderBankOrNote('');
    setTargetBankAccountInfo(inv.bankAccountInfo || defaultCompanyBankInfo);
    setReferenceNo('');
    setNotes('');
    setFormError('');
  };

  const handleSubmitConfirmation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmInvoice) return;
    if (!transferDate) {
      setFormError('Tanggal transfer wajib diisi.');
      return;
    }
    if (amount <= 0) {
      setFormError('Nominal pembayaran harus lebih besar dari Rp 0.');
      return;
    }
    if (!senderBankOrNote.trim()) {
      setFormError('Masukkan nama bank / pengirim pembayaran.');
      return;
    }
    onSubmitPaymentConfirmation({
      invoiceId: confirmInvoice.id,
      transferDate,
      amount,
      method,
      senderBankOrNote: senderBankOrNote.trim(),
      targetBankAccountInfo: targetBankAccountInfo.trim(),
      referenceNo: referenceNo.trim(),
      notes: notes.trim(),
    });
    setConfirmInvoice(null);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1440px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div>
          <div className="text-xs text-slate-600 dark:text-slate-400">
            Portal Client Finance · {company?.name || 'Perusahaan Klien'}
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Invoice Tagihan &amp; Kwitansi Pembayaran
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Unduh PDF invoice resmi, kirim bukti konfirmasi transfer untuk diverifikasi Finance, dan cetak kwitansi pelunasan.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor invoice atau judul tagihan..."
              className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ClientInvoiceStatus)}
            className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          >
            <option value="all">Semua Status Invoice</option>
            {CLIENT_INVOICE_STATUSES.filter((st) => st !== 'Draft').map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {visibleInvoices.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white py-14 text-center dark:border-zinc-700 dark:bg-zinc-900">
            <Receipt className="mx-auto h-8 w-8 text-slate-400" />
            <div className="mt-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Belum ada invoice ditemukan
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Tagihan invoice resmi yang sudah diterbitkan untuk perusahaan Anda akan muncul di sini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Master List */}
            <div className="space-y-2.5 lg:col-span-5">
              {visibleInvoices.map((inv) => {
                const isSelected = selectedInvoice?.id === inv.id;
                const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => setSelectedId(inv.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                      isSelected
                        ? 'border-brand-500 bg-white ring-1 ring-brand-500/40 dark:bg-zinc-900'
                        : 'border-zinc-200/90 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-400">
                        {inv.invoiceNumber}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${INVOICE_STATUS_STYLES[inv.status]}`}
                      >
                        {inv.status}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {inv.title}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="tabular-nums">Jatuh Tempo: {inv.dueDate || '-'}</span>
                      <span className="font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                        {remaining > 0 ? `Sisa ${formatCurrencyIdr(remaining)}` : formatCurrencyIdr(inv.totalAmount)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Detail Inspector */}
            {selectedInvoice && (() => {
              const remaining = Math.max(
                0,
                selectedInvoice.totalAmount - selectedInvoice.paidAmount
              );
              const canSubmitConfirmation =
                remaining > 0 &&
                selectedInvoice.status !== 'Dibatalkan' &&
                selectedInvoice.status !== 'Lunas';

              return (
                <div className="rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4 sm:flex-row sm:items-start sm:justify-between dark:border-zinc-800">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-400">
                          {selectedInvoice.invoiceNumber}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${INVOICE_STATUS_STYLES[selectedInvoice.status]}`}
                        >
                          {selectedInvoice.status}
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                        {selectedInvoice.title}
                      </h2>
                      <div className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        Terbit: {selectedInvoice.issueDate} · Jatuh Tempo:{' '}
                        {selectedInvoice.dueDate || '-'} · Termin: {selectedInvoice.paymentTerms}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          exportClientInvoicePdf(selectedInvoice, {
                            company,
                            branch: selectedInvoice.branchId
                              ? branchMap.get(selectedInvoice.branchId) ?? null
                              : null,
                          })
                        }
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <FileDown className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                        Unduh Invoice PDF
                      </button>

                      {canSubmitConfirmation && (
                        <button
                          type="button"
                          onClick={() => openConfirmModal(selectedInvoice)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Konfirmasi Pembayaran
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Line Items */}
                  <div className="mt-5 overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                        <tr>
                          <th className="py-2.5 pl-3 pr-3">Deskripsi Tagihan</th>
                          <th className="py-2.5 pr-3 text-right">Qty</th>
                          <th className="py-2.5 pr-3 text-right">Harga Satuan</th>
                          <th className="py-2.5 pr-3 text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                        {selectedInvoice.items.map((item) => (
                          <tr key={item.id}>
                            <td className="py-2.5 pl-3 pr-3">
                              <div className="font-medium text-zinc-900 dark:text-zinc-100">
                                {item.itemCode ? (
                                  <span className="mr-1.5 font-mono text-[11px] text-brand-700 dark:text-brand-400">
                                    [{item.itemCode}]
                                  </span>
                                ) : null}
                                {item.productName || item.description}
                              </div>
                              {item.productName && item.description && item.description !== item.productName && (
                                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                                  {item.description}
                                </div>
                              )}
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {item.itemType}
                              </div>
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                              {item.qty} {item.unit || 'Unit'}
                            </td>
                            <td className="py-2.5 pr-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                              {formatCurrencyIdr(item.unitPrice)}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                              {formatCurrencyIdr(item.qty * item.unitPrice)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Payment Instructions & Totals */}
                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                      <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                        Rekening Tujuan Transfer
                      </div>
                      <p className="mt-1.5 whitespace-pre-line leading-relaxed text-slate-600 dark:text-slate-400">
                        {selectedInvoice.bankAccountInfo ||
                          defaultCompanyBankInfo ||
                          'Hubungi tim Finance PT. SKT Global Indonesia.'}
                      </p>
                      {selectedInvoice.notes && (
                        <p className="mt-2 text-slate-500 dark:text-slate-400">
                          Catatan: {selectedInvoice.notes}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>Subtotal</span>
                        <span className="tabular-nums">
                          {formatCurrencyIdr(selectedInvoice.subtotal)}
                        </span>
                      </div>
                      {selectedInvoice.discountAmount > 0 && (
                        <div className="flex justify-between text-slate-600 dark:text-slate-400">
                          <span>Diskon</span>
                          <span className="tabular-nums">
                            - {formatCurrencyIdr(selectedInvoice.discountAmount)}
                          </span>
                        </div>
                      )}
                      {(selectedInvoice.handlingFee ?? 0) > 0 && (
                        <div className="flex justify-between text-slate-600 dark:text-slate-400">
                          <span>Handling Fee</span>
                          <span className="tabular-nums">
                            + {formatCurrencyIdr(selectedInvoice.handlingFee ?? 0)}
                          </span>
                        </div>
                      )}
                      {selectedInvoice.taxPercent > 0 && (
                        <div className="flex justify-between text-slate-600 dark:text-slate-400">
                          <span>PPN ({selectedInvoice.taxPercent}%)</span>
                          <span className="tabular-nums">
                            {formatCurrencyIdr(selectedInvoice.taxAmount)}
                          </span>
                        </div>
                      )}
                      {(selectedInvoice.pphPercent ?? 0) > 0 && (
                        <div className="flex justify-between text-red-600 dark:text-red-400">
                          <span>PPh ({selectedInvoice.pphPercent}%)</span>
                          <span className="tabular-nums">
                            - {formatCurrencyIdr(selectedInvoice.pphAmount ?? 0)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-zinc-200 pt-1.5 font-semibold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
                        <span>Total Tagihan</span>
                        <span className="tabular-nums">
                          {formatCurrencyIdr(selectedInvoice.totalAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                        <span>Sudah Diverifikasi</span>
                        <span className="tabular-nums">
                          {formatCurrencyIdr(selectedInvoice.paidAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-zinc-200 pt-1.5 text-sm font-bold text-zinc-900 dark:border-zinc-800 dark:text-zinc-50">
                        <span>Sisa Tagihan</span>
                        <span className="tabular-nums">{formatCurrencyIdr(remaining)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Verified Receipts (Kwitansi PDF) */}
                  <div className="mt-6 border-t border-zinc-100 pt-5 dark:border-zinc-800">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Riwayat Pembayaran Terverifikasi &amp; Kwitansi ({selectedInvoice.payments.length})
                    </h3>
                    {selectedInvoice.payments.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                        Belum ada pembayaran yang diverifikasi Finance untuk invoice ini.
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {selectedInvoice.payments.map((pay) => (
                          <div
                            key={pay.id}
                            className="flex flex-col gap-2 rounded-xl border border-zinc-200/90 bg-zinc-50/70 p-3 text-xs sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-950/60"
                          >
                            <div>
                              <div className="flex items-center gap-2 font-semibold text-zinc-900 dark:text-zinc-100">
                                <span className="tabular-nums">{formatCurrencyIdr(pay.amount)}</span>
                                <span className="text-slate-500 dark:text-slate-400">
                                  · {pay.method}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                                Tanggal: {pay.paidAt}
                                {pay.referenceNo ? ` · Ref: ${pay.referenceNo}` : ''}
                                {pay.notes ? ` · ${pay.notes}` : ''}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                exportInvoiceReceiptPdf(selectedInvoice, pay, { company })
                              }
                              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                            >
                              <FileDown className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                              Unduh Kwitansi PDF
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Submitted Payment Confirmations */}
                  {selectedInvoiceConfirmations.length > 0 && (
                    <div className="mt-5 border-t border-zinc-100 pt-5 dark:border-zinc-800">
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        Status Konfirmasi Pembayaran Anda ({selectedInvoiceConfirmations.length})
                      </h3>
                      <div className="mt-3 space-y-2">
                        {selectedInvoiceConfirmations.map((conf) => (
                          <div
                            key={conf.id}
                            className="rounded-xl border border-zinc-200/90 bg-zinc-50/70 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                                {conf.confirmationNumber} · {formatCurrencyIdr(conf.amount)}
                              </span>
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${CONFIRMATION_STATUS_STYLES[conf.status]}`}
                              >
                                {conf.status}
                              </span>
                            </div>
                            <div className="mt-1 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                              Tanggal Transfer: {conf.transferDate} · Pengirim: {conf.senderBankOrNote}
                              {conf.referenceNo ? ` · Ref: ${conf.referenceNo}` : ''}
                            </div>
                            {conf.reviewNote && (
                              <div className="mt-1 text-[11px] text-zinc-700 dark:text-zinc-300">
                                Catatan Finance: {conf.reviewNote}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </div>

      {/* Submit Payment Confirmation Modal */}
      {confirmInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  Kirim Konfirmasi Pembayaran
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmInvoice(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitConfirmation} className="mt-4 space-y-3.5">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                <div className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                  {confirmInvoice.invoiceNumber}
                </div>
                <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                  {confirmInvoice.title}
                </div>
                <div className="mt-1 text-slate-500 tabular-nums dark:text-slate-400">
                  Sisa Tagihan:{' '}
                  <strong className="text-zinc-900 dark:text-zinc-100">
                    {formatCurrencyIdr(Math.max(0, confirmInvoice.totalAmount - confirmInvoice.paidAmount))}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Tanggal Transfer *</label>
                  <input
                    type="date"
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Nominal Dibayar (IDR) *</label>
                  <input
                    type="number"
                    min={1}
                    value={amount || ''}
                    onChange={(e) => setAmount(Number(e.target.value) || 0)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Metode Pembayaran</label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as FinancePaymentMethod)}
                    className={inputCls}
                  >
                    {FINANCE_PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Nomor Referensi / Bukti Transfer</label>
                  <input
                    type="text"
                    value={referenceNo}
                    onChange={(e) => setReferenceNo(e.target.value)}
                    placeholder="Mis. TRF-2026-8841"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Bank &amp; Nama Pengirim *</label>
                <input
                  type="text"
                  value={senderBankOrNote}
                  onChange={(e) => setSenderBankOrNote(e.target.value)}
                  placeholder="Mis. Bank Mandiri a.n. PT Nusantara Raya"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Rekening Tujuan Transfer (PT. SKT)</label>
                <input
                  type="text"
                  value={targetBankAccountInfo}
                  onChange={(e) => setTargetBankAccountInfo(e.target.value)}
                  placeholder="Mis. Bank BCA · 5210-8812-34"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Catatan Tambahan (Opsional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Informasi termin atau bukti setor tambahan..."
                  className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>

              {formError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmInvoice(null)}
                  className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                >
                  <Send className="h-3.5 w-3.5" />
                  Kirim untuk Verifikasi Finance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
