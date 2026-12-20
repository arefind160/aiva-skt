import { useMemo, useRef, useState } from 'react';
import {
  ArrowRightCircle,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FileDown,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Pencil,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  CLIENT_INVOICE_STATUSES,
  ClientBranch,
  ClientInvoice,
  ClientInvoiceStatus,
  ClientQuotation,
  CompanyEntity,
  FINANCE_PAYMENT_METHODS,
  FinanceAccount,
  FinancePaymentMethod,
  InvoicePaymentConfirmation,
  InvoicePaymentRecord,
  PURCHASE_REQUEST_STATUSES,
  PurchaseReceiptAttachment,
  PurchaseRequest,
  PurchaseRequestStatus,
  QUOTATION_STATUSES,
  QuotationStatus,
  ServiceProject,
} from '../types/vault';
import {
  exportClientInvoicePdf,
  exportInvoiceReceiptPdf,
  exportPurchaseRequestPdf,
  exportQuotationPdf,
} from '../utils/commercialPdf';
import {
  deleteUploadedFile,
  downloadDataUrlAttachment,
  formatFileSize,
  isPdfMime,
  processReceiptFileUpload,
} from '../utils/fileUpload';
import { exportCsvRows } from '../utils/accountingHelpers';
import { AuthImage, AuthPdfObject } from './AuthAssetMedia';
import { useI18n } from '../utils/i18n';
import { formatCurrencyIdr } from '../utils/storage';
import { InlineClientFilter } from './InlineClientFilter';

const INVOICE_STATUS_STYLES: Record<ClientInvoiceStatus, string> = {
  Draft: 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300',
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

const QUOTATION_STATUS_STYLES: Record<QuotationStatus, string> = {
  Draft: 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300',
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

const PR_STATUS_STYLES: Record<PurchaseRequestStatus, string> = {
  Draft: 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300',
  'Menunggu Approval Admin':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300',
  'Menunggu Approval Finance':
    'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-300',
  'Disetujui / Siap Beli':
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  Ditolak:
    'border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300',
  'Sudah Dibeli':
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-300',
};

/* ============================================================================
 * 1. FINANCE INVOICES VIEW (fin_invoices)
 * ========================================================================== */
export function FinanceInvoicesView({
  invoices,
  companies,
  branches,
  projects,
  accounts = [],
  paymentConfirmations = [],
  activeCompanyId,
  onChangeActiveCompany,
  canEdit,
  onAddNew,
  onEdit,
  onDelete,
  onChangeStatus,
  onRecordPayment,
  onVerifyPaymentConfirmation,
  onRejectPaymentConfirmation,
}: {
  invoices: ClientInvoice[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  projects: ServiceProject[];
  accounts?: FinanceAccount[];
  paymentConfirmations?: InvoicePaymentConfirmation[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  canEdit: boolean;
  onAddNew: () => void;
  onEdit: (inv: ClientInvoice) => void;
  onDelete: (invoiceId: string) => void;
  onChangeStatus: (invoiceId: string, status: ClientInvoiceStatus) => void;
  onRecordPayment: (
    invoiceId: string,
    payment: Omit<InvoicePaymentRecord, 'id' | 'recordedBy'>,
    syncToLedger: boolean
  ) => void;
  onVerifyPaymentConfirmation?: (
    confirmationId: string,
    bankAccountId: string | null,
    reviewNote: string
  ) => void;
  onRejectPaymentConfirmation?: (confirmationId: string, reviewNote: string) => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ClientInvoiceStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [payModalInvoice, setPayModalInvoice] = useState<ClientInvoice | null>(null);

  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<FinancePaymentMethod>('Transfer Bank');
  const [payAccountId, setPayAccountId] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [syncToLedger, setSyncToLedger] = useState(true);

  const [reviewTarget, setReviewTarget] = useState<{
    conf: InvoicePaymentConfirmation;
    action: 'verify' | 'reject';
  } | null>(null);
  const [reviewAccountId, setReviewAccountId] = useState('');
  const [reviewNote, setReviewNote] = useState('');

  const scopedInvoices = useMemo(() => {
    const byComp =
      activeCompanyId === 'all'
        ? invoices
        : invoices.filter((inv) => inv.companyId === activeCompanyId);
    const q = search.trim().toLowerCase();
    return byComp.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      const cmp = companies.find((c) => c.id === inv.companyId)?.name ?? '';
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.title.toLowerCase().includes(q) ||
        inv.clientPic.toLowerCase().includes(q) ||
        cmp.toLowerCase().includes(q)
      );
    });
  }, [invoices, activeCompanyId, statusFilter, search, companies]);

  const kpi = useMemo(() => {
    const base =
      activeCompanyId === 'all'
        ? invoices
        : invoices.filter((inv) => inv.companyId === activeCompanyId);
    const activeNonCancelled = base.filter((i) => i.status !== 'Dibatalkan');
    const totalBilled = activeNonCancelled.reduce((s, i) => s + i.totalAmount, 0);
    const totalCollected = activeNonCancelled.reduce((s, i) => s + i.paidAmount, 0);
    const totalOutstanding = activeNonCancelled.reduce(
      (s, i) => s + Math.max(0, i.totalAmount - i.paidAmount),
      0
    );
    const overdueCount = activeNonCancelled.filter((i) => i.status === 'Jatuh Tempo').length;
    const overdueAmount = activeNonCancelled
      .filter((i) => i.status === 'Jatuh Tempo')
      .reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0);
    return { totalBilled, totalCollected, totalOutstanding, overdueCount, overdueAmount };
  }, [invoices, activeCompanyId]);

  const selectedInvoice =
    scopedInvoices.find((i) => i.id === selectedId) ?? scopedInvoices[0] ?? null;

  const defaultActiveAccountId = useMemo(
    () =>
      accounts.find((a) => a.isDefault && a.isActive)?.id ??
      accounts.find((a) => a.isActive)?.id ??
      '',
    [accounts]
  );

  const scopedConfirmations = useMemo(() => {
    return activeCompanyId === 'all'
      ? paymentConfirmations
      : paymentConfirmations.filter((c) => c.companyId === activeCompanyId);
  }, [paymentConfirmations, activeCompanyId]);

  const pendingConfirmations = useMemo(
    () => scopedConfirmations.filter((c) => c.status === 'Menunggu Verifikasi'),
    [scopedConfirmations]
  );

  const openPaymentModal = (inv: ClientInvoice) => {
    const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
    setPayModalInvoice(inv);
    setPaidAt(new Date().toISOString().slice(0, 10));
    setPayAmount(remaining);
    setPayMethod('Transfer Bank');
    setPayAccountId(defaultActiveAccountId);
    setPayRef('');
    setPayNotes(`Pembayaran ${inv.invoiceNumber}`);
    setSyncToLedger(true);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Manajemen Invoice & Piutang Klien', 'Client Invoice & Receivables Management')}
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {t(
                'Terbitkan invoice resmi, lacak termin & jatuh tempo, catat pembayaran cicilan/lunas, dan cetak Kwitansi PDF.',
                'Issue official invoices, track terms & due dates, log partial/full payments, and export Receipt PDFs.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const headers = [
                  'No. Invoice',
                  'Judul Tagihan',
                  'Klien',
                  'PIC Klien',
                  'Tgl Terbit',
                  'Jatuh Tempo',
                  'Status',
                  'Subtotal',
                  'Diskon',
                  'PPN (%)',
                  'PPN (Rp)',
                  'PPh (Rp)',
                  'Total Tagihan',
                  'Sudah Dibayar',
                  'Sisa Piutang',
                ];
                const rows = scopedInvoices.map((inv) => [
                  inv.invoiceNumber,
                  inv.title,
                  companies.find((c) => c.id === inv.companyId)?.name ?? '',
                  inv.clientPic,
                  inv.issueDate,
                  inv.dueDate,
                  inv.status,
                  inv.subtotal,
                  inv.discountAmount,
                  inv.taxPercent,
                  inv.taxAmount,
                  inv.pphAmount ?? 0,
                  inv.totalAmount,
                  inv.paidAmount,
                  Math.max(0, inv.totalAmount - inv.paidAmount),
                ]);
                exportCsvRows(`invoice-klien-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {t('Ekspor CSV', 'Export CSV')}
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={onAddNew}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                {t('Buat Invoice Baru', 'New Invoice')}
              </button>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">{t('Piutang Belum Terbayar', 'Outstanding Receivables')}</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {formatCurrencyIdr(kpi.totalOutstanding)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">{t('Sisa tagihan berjalan', 'Open balance remaining')}</div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Invoice Jatuh Tempo</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-red-600 dark:text-red-400">
              {formatCurrencyIdr(kpi.overdueAmount)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">{kpi.overdueCount} invoice terlambat</div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Pembayaran Diterima</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatCurrencyIdr(kpi.totalCollected)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">Akumulasi pelunasan klien</div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total Nilai Tagihan</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(kpi.totalBilled)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">{scopedInvoices.length} dokumen ditampilkan</div>
          </div>
        </div>

        {/* Client Payment Confirmations Verification Queue */}
        {scopedConfirmations.length > 0 && (
          <section className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Konfirmasi Pembayaran dari Portal Klien ({pendingConfirmations.length} Menunggu Verifikasi)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Periksa bukti/referensi transfer yang dikirim User Client Finance sebelum memposting pelunasan ke Invoice &amp; Rekening Kas.
                </p>
              </div>
            </div>

            <div className="mt-3 space-y-2">
              {scopedConfirmations.slice(0, 6).map((conf) => {
                const cmpName = companies.find((c) => c.id === conf.companyId)?.name ?? 'Klien';
                const isPending = conf.status === 'Menunggu Verifikasi';
                return (
                  <div
                    key={conf.id}
                    className={`flex flex-col gap-3 rounded-xl border p-3 text-xs sm:flex-row sm:items-center sm:justify-between ${
                      isPending
                        ? 'border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20'
                        : 'border-zinc-200/80 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-950/50'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                          {conf.confirmationNumber}
                        </span>
                        <span className="font-mono text-brand-700 dark:text-brand-400">
                          {conf.invoiceNumber}
                        </span>
                        <span
                          className={`font-semibold ${
                            conf.status === 'Diverifikasi'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : conf.status === 'Ditolak'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          · {conf.status}
                        </span>
                      </div>
                      <div className="font-medium text-zinc-800 dark:text-zinc-200">
                        {cmpName} ·{' '}
                        <span className="font-semibold tabular-nums">
                          {formatCurrencyIdr(conf.amount)}
                        </span>{' '}
                        ({conf.transferDate} · Ref: {conf.referenceNo || '-'})
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Pengirim: {conf.submittedByName} ({conf.senderBankOrNote || conf.method})
                        {conf.notes ? ` · ${conf.notes}` : ''}
                        {conf.reviewNote ? ` · Catatan Finance: ${conf.reviewNote}` : ''}
                      </div>
                    </div>

                    {isPending && canEdit && onVerifyPaymentConfirmation && onRejectPaymentConfirmation && (
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setReviewTarget({ conf, action: 'verify' });
                            setReviewAccountId(defaultActiveAccountId);
                            setReviewNote(`Dana terverifikasi masuk (${conf.referenceNo || conf.confirmationNumber})`);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verifikasi &amp; Posting
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReviewTarget({ conf, action: 'reject' });
                            setReviewAccountId('');
                            setReviewNote('');
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:bg-zinc-900 dark:text-red-400"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Tolak
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor invoice, judul, klien, atau PIC..."
              className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>
          <InlineClientFilter
            companies={companies}
            value={activeCompanyId}
            onChange={onChangeActiveCompany}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ClientInvoiceStatus)}
            className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="all">Semua Status Invoice</option>
            {CLIENT_INVOICE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {/* Master-Detail Split */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">No. Invoice &amp; Klien</th>
                    <th className="px-4 py-3 font-medium">Jatuh Tempo</th>
                    <th className="px-4 py-3 text-right font-medium">Total / Sisa</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {scopedInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-xs text-slate-500">
                        Belum ada invoice yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    scopedInvoices.map((inv) => {
                      const cmp = companies.find((c) => c.id === inv.companyId);
                      const remaining = Math.max(0, inv.totalAmount - inv.paidAmount);
                      const isSelected = selectedInvoice?.id === inv.id;
                      return (
                        <tr
                          key={inv.id}
                          onClick={() => setSelectedId(inv.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-brand-50/70 dark:bg-brand-500/10'
                              : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                              {inv.invoiceNumber}
                            </div>
                            <div className="mt-0.5 line-clamp-1 font-medium text-zinc-700 dark:text-zinc-300">
                              {inv.title}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {cmp?.name ?? 'Klien Umum'}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                            <div>Terbit: {inv.issueDate}</div>
                            <div>Tempo: {inv.dueDate}</div>
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {formatCurrencyIdr(inv.totalAmount)}
                            </div>
                            <div
                              className={`text-[11px] ${
                                remaining > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-600'
                              }`}
                            >
                              {remaining > 0 ? `Sisa ${formatCurrencyIdr(remaining)}` : 'Lunas'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${INVOICE_STATUS_STYLES[inv.status]}`}
                            >
                              {inv.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Inspector */}
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
            {!selectedInvoice ? (
              <div className="flex h-64 flex-col items-center justify-center text-center text-xs text-slate-500">
                <Receipt className="mb-2 h-8 w-8 text-zinc-300 dark:text-zinc-700" />
                Pilih salah satu invoice untuk melihat rincian &amp; histori pembayaran.
              </div>
            ) : (
              (() => {
                const cmp = companies.find((c) => c.id === selectedInvoice.companyId) ?? null;
                const br = branches.find((b) => b.id === selectedInvoice.branchId) ?? null;
                const prj = projects.find((p) => p.id === selectedInvoice.linkedProjectId) ?? null;
                const remaining = Math.max(
                  0,
                  selectedInvoice.totalAmount - selectedInvoice.paidAmount
                );

                return (
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-3 dark:border-zinc-800">
                      <div>
                        <div className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400">
                          {selectedInvoice.invoiceNumber}
                        </div>
                        <h3 className="mt-0.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {selectedInvoice.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          {cmp?.name ?? 'Klien Umum'} {selectedInvoice.clientPic ? `· PIC ${selectedInvoice.clientPic}` : ''}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${INVOICE_STATUS_STYLES[selectedInvoice.status]}`}
                      >
                        {selectedInvoice.status}
                      </span>
                    </div>

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          exportClientInvoicePdf(selectedInvoice, { company: cmp, branch: br })
                        }
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-950 px-3 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                      >
                        <FileDown className="h-3.5 w-3.5 text-brand-400 dark:text-brand-600" />
                        Unduh Invoice PDF
                      </button>

                      {canEdit &&
                        remaining > 0 &&
                        selectedInvoice.status !== 'Dibatalkan' && (
                          <button
                            type="button"
                            onClick={() => openPaymentModal(selectedInvoice)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            Catat Pembayaran
                          </button>
                        )}

                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEdit(selectedInvoice)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(selectedInvoice.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>

                    {canEdit && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/50">
                        <span className="text-slate-600 dark:text-slate-400">Ubah Status:</span>
                        <select
                          value={selectedInvoice.status}
                          onChange={(e) =>
                            onChangeStatus(
                              selectedInvoice.id,
                              e.target.value as ClientInvoiceStatus
                            )
                          }
                          className="h-8 rounded-lg border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                        >
                          {CLIENT_INVOICE_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Line Items */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        Rincian Item ({selectedInvoice.items.length})
                      </div>
                      <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200/80 dark:divide-zinc-800 dark:border-zinc-800">
                        {selectedInvoice.items.map((it) => (
                          <div
                            key={it.id}
                            className="flex items-start justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <div>
                              <div className="font-medium text-zinc-800 dark:text-zinc-200">
                                {it.itemCode ? (
                                  <span className="mr-1.5 font-mono text-[11px] text-brand-700 dark:text-brand-400">
                                    [{it.itemCode}]
                                  </span>
                                ) : null}
                                {it.productName || it.description}
                              </div>
                              {it.productName && it.description && it.description !== it.productName && (
                                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                                  {it.description}
                                </div>
                              )}
                              <div className="text-[11px] text-slate-500">
                                {it.itemType} · {it.qty} {it.unit} x {formatCurrencyIdr(it.unitPrice)}
                              </div>
                            </div>
                            <div className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                              {formatCurrencyIdr(it.qty * it.unitPrice)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Summary */}
                    <div className="space-y-1 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>Subtotal</span>
                        <span className="tabular-nums">{formatCurrencyIdr(selectedInvoice.subtotal)}</span>
                      </div>
                      {selectedInvoice.discountAmount > 0 && (
                        <div className="flex justify-between text-slate-600 dark:text-slate-400">
                          <span>Diskon</span>
                          <span className="tabular-nums">- {formatCurrencyIdr(selectedInvoice.discountAmount)}</span>
                        </div>
                      )}
                      {(selectedInvoice.handlingFee ?? 0) > 0 && (
                        <div className="flex justify-between text-slate-600 dark:text-slate-400">
                          <span>Handling Fee</span>
                          <span className="tabular-nums">+ {formatCurrencyIdr(selectedInvoice.handlingFee ?? 0)}</span>
                        </div>
                      )}
                      {selectedInvoice.taxPercent > 0 && (
                        <div className="flex justify-between text-slate-600 dark:text-slate-400">
                          <span>PPN ({selectedInvoice.taxPercent}%)</span>
                          <span className="tabular-nums">{formatCurrencyIdr(selectedInvoice.taxAmount)}</span>
                        </div>
                      )}
                      {(selectedInvoice.pphPercent ?? 0) > 0 && (
                        <div className="flex justify-between text-red-600 dark:text-red-400">
                          <span>PPh ({selectedInvoice.pphPercent}%)</span>
                          <span className="tabular-nums">- {formatCurrencyIdr(selectedInvoice.pphAmount ?? 0)}</span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-zinc-200 pt-1.5 font-semibold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
                        <span>Total Tagihan</span>
                        <span className="tabular-nums">{formatCurrencyIdr(selectedInvoice.totalAmount)}</span>
                      </div>
                      <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                        <span>Sudah Dibayar</span>
                        <span className="tabular-nums">{formatCurrencyIdr(selectedInvoice.paidAmount)}</span>
                      </div>
                      <div className="flex justify-between font-semibold text-amber-700 dark:text-amber-400">
                        <span>Sisa Piutang</span>
                        <span className="tabular-nums">{formatCurrencyIdr(remaining)}</span>
                      </div>
                    </div>

                    {prj && (
                      <div className="text-[11px] text-slate-500">
                        Tautan Project: <span className="font-medium text-zinc-700 dark:text-zinc-300">[{prj.projectCode}] {prj.title}</span>
                      </div>
                    )}

                    {/* Payment History & Kwitansi */}
                    <div className="space-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                      <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        Riwayat Pembayaran &amp; Kwitansi ({selectedInvoice.payments.length})
                      </div>
                      {selectedInvoice.payments.length === 0 ? (
                        <div className="text-xs text-slate-500">
                          Belum ada pembayaran yang tercatat untuk invoice ini.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {selectedInvoice.payments.map((pm) => (
                            <div
                              key={pm.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200/80 px-3 py-2 text-xs dark:border-zinc-800"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                                  {formatCurrencyIdr(pm.amount)}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {pm.paidAt} · {pm.method} {pm.referenceNo ? `· Ref ${pm.referenceNo}` : ''}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  exportInvoiceReceiptPdf(selectedInvoice, pm, { company: cmp })
                                }
                                className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                              >
                                <FileDown className="h-3 w-3" />
                                Kwitansi PDF
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      </div>

      {/* Record Payment Modal */}
      {payModalInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
            <form
            onSubmit={(e) => {
              e.preventDefault();
              if (payAmount <= 0) return;
              onRecordPayment(
                payModalInvoice.id,
                {
                  paidAt,
                  amount: payAmount,
                  method: payMethod,
                  bankAccountId: payAccountId || null,
                  referenceNo: payRef.trim(),
                  notes: payNotes.trim(),
                },
                syncToLedger
              );
              setPayModalInvoice(null);
            }}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Catat Pembayaran Invoice
                </h3>
                <p className="text-xs text-slate-500">{payModalInvoice.invoiceNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setPayModalInvoice(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Tanggal Bayar
                </label>
                <input
                  type="date"
                  required
                  value={paidAt}
                  onChange={(e) => setPaidAt(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Metode Pembayaran
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as FinancePaymentMethod)}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                >
                  {FINANCE_PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {accounts.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Masuk ke Rekening Kas / Bank
                </label>
                <select
                  value={payAccountId}
                  onChange={(e) => setPayAccountId(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                >
                  <option value="">-- Belum Ditentukan --</option>
                  {accounts
                    .filter((a) => a.isActive)
                    .map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.bankName})
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Nominal Diterima (Rp)
              </label>
              <input
                type="number"
                required
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(Math.max(0, Number(e.target.value) || 0))}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm font-semibold tabular-nums dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Nomor Referensi / Mutasi Bank
              </label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Misal: TRF-BCA-992104"
                className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Catatan Pembayaran
              </label>
              <input
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>

            <label className="flex items-center gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3 py-2 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/50 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={syncToLedger}
                onChange={(e) => setSyncToLedger(e.target.checked)}
                className="h-4 w-4 accent-brand-500"
              />
              Otomatis catat Pemasukan di Buku Kas Finance
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPayModalInvoice(null)}
                className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                Simpan Pembayaran
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Verify / Reject Client Payment Confirmation Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (reviewTarget.action === 'verify' && onVerifyPaymentConfirmation) {
                onVerifyPaymentConfirmation(
                  reviewTarget.conf.id,
                  reviewAccountId || null,
                  reviewNote.trim()
                );
              } else if (reviewTarget.action === 'reject' && onRejectPaymentConfirmation) {
                onRejectPaymentConfirmation(reviewTarget.conf.id, reviewNote.trim());
              }
              setReviewTarget(null);
            }}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {reviewTarget.action === 'verify'
                    ? 'Verifikasi & Posting Pembayaran Klien'
                    : 'Tolak Konfirmasi Pembayaran Klien'}
                </h3>
                <p className="text-xs text-slate-500">
                  {reviewTarget.conf.confirmationNumber} · {reviewTarget.conf.invoiceNumber} ·{' '}
                  {formatCurrencyIdr(reviewTarget.conf.amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {reviewTarget.action === 'verify' && accounts.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Posting Dana Masuk ke Rekening Kas / Bank
                </label>
                <select
                  value={reviewAccountId}
                  onChange={(e) => setReviewAccountId(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                >
                  <option value="">-- Pilih Rekening Kas --</option>
                  {accounts
                    .filter((a) => a.isActive)
                    .map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.bankName})
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {reviewTarget.action === 'verify'
                  ? 'Catatan Verifikasi Finance'
                  : 'Alasan Penolakan (Ditampilkan ke Klien) *'}
              </label>
              <textarea
                rows={2}
                required={reviewTarget.action === 'reject'}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder={
                  reviewTarget.action === 'verify'
                    ? 'Dana mutasi terverifikasi sesuai bukti transfer.'
                    : 'Contoh: Mutasi dana belum masuk atau nomor referensi tidak cocok.'
                }
                className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className={`h-9 rounded-xl px-4 text-xs font-semibold text-white ${
                  reviewTarget.action === 'verify'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {reviewTarget.action === 'verify' ? 'Verifikasi & Posting' : 'Tolak Konfirmasi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. QUOTATIONS MANAGEMENT VIEW (com_quotations)
 * ========================================================================== */
export function QuotationsView({
  quotations,
  companies,
  branches,
  activeCompanyId,
  onChangeActiveCompany,
  canEdit,
  canConvertToInvoice,
  canConvertToProject,
  onAddNew,
  onEdit,
  onDelete,
  onChangeStatus,
  onConvertToInvoice,
  onConvertToProject,
}: {
  quotations: ClientQuotation[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  canEdit: boolean;
  canConvertToInvoice: boolean;
  canConvertToProject: boolean;
  onAddNew: () => void;
  onEdit: (qtn: ClientQuotation) => void;
  onDelete: (quotationId: string) => void;
  onChangeStatus: (quotationId: string, status: QuotationStatus) => void;
  onConvertToInvoice: (qtn: ClientQuotation) => void;
  onConvertToProject: (qtn: ClientQuotation) => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | QuotationStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const scopedQuotations = useMemo(() => {
    const byComp =
      activeCompanyId === 'all'
        ? quotations
        : quotations.filter((q) => q.companyId === activeCompanyId);
    const q = search.trim().toLowerCase();
    return byComp.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      const cmp = companies.find((c) => c.id === item.companyId)?.name ?? '';
      return (
        item.quotationNumber.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.clientPic.toLowerCase().includes(q) ||
        cmp.toLowerCase().includes(q)
      );
    });
  }, [quotations, activeCompanyId, statusFilter, search, companies]);

  const kpi = useMemo(() => {
    const base =
      activeCompanyId === 'all'
        ? quotations
        : quotations.filter((q) => q.companyId === activeCompanyId);
    const openPipeline = base
      .filter((q) => q.status === 'Dikirim ke Klien' || q.status === 'Draft')
      .reduce((s, q) => s + q.totalAmount, 0);
    const approvedValue = base
      .filter((q) => q.status === 'Disetujui Klien' || q.status === 'Dikonversi ke Invoice')
      .reduce((s, q) => s + q.totalAmount, 0);
    const approvedCount = base.filter(
      (q) => q.status === 'Disetujui Klien' || q.status === 'Dikonversi ke Invoice'
    ).length;
    return {
      totalCount: base.length,
      openPipeline,
      approvedValue,
      approvedCount,
    };
  }, [quotations, activeCompanyId]);

  const selectedQtn =
    scopedQuotations.find((q) => q.id === selectedId) ?? scopedQuotations[0] ?? null;

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Manajemen Surat Penawaran (Quotation)', 'Quotation Management')}
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {t(
                'Susun penawaran proyek & pengadaan untuk klien, ekspor PDF, dan konversi 1-klik ke Invoice atau Service Project.',
                'Prepare client project & procurement quotes, export PDF, and convert in 1 click to Invoice or Service Project.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const headers = [
                  'No. Quotation',
                  'Judul Penawaran',
                  'Klien',
                  'PIC Klien',
                  'Sales / Admin',
                  'Tgl Penawaran',
                  'Berlaku Hingga',
                  'Status',
                  'Subtotal',
                  'Diskon',
                  'PPN (%)',
                  'PPN (Rp)',
                  'Total Penawaran',
                ];
                const rows = scopedQuotations.map((qt) => [
                  qt.quotationNumber,
                  qt.title,
                  companies.find((c) => c.id === qt.companyId)?.name ?? '',
                  qt.clientPic,
                  qt.salesOrAdminName,
                  qt.quoteDate,
                  qt.validUntil,
                  qt.status,
                  qt.subtotal,
                  qt.discountAmount,
                  qt.taxPercent,
                  qt.taxAmount,
                  qt.totalAmount,
                ]);
                exportCsvRows(`quotation-klien-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {t('Ekspor CSV', 'Export CSV')}
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={onAddNew}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                {t('Buat Quotation Baru', 'New Quotation')}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">{t('Pipeline Penawaran Aktif', 'Active Quote Pipeline')}</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {formatCurrencyIdr(kpi.openPipeline)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">{t('Menunggu keputusan klien', 'Awaiting client decision')}</div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">{t('Nilai Disetujui / Deal', 'Approved / Won Value')}</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatCurrencyIdr(kpi.approvedValue)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">{kpi.approvedCount} penawaran closing</div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total Dokumen Quotation</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {kpi.totalCount}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">Riwayat penawaran terekam</div>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor quotation, judul, atau nama perusahaan..."
              className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>
          <InlineClientFilter
            companies={companies}
            value={activeCompanyId}
            onChange={onChangeActiveCompany}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | QuotationStatus)}
            className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="all">Semua Status Quotation</option>
            {QUOTATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">No. Quotation &amp; Klien</th>
                    <th className="px-4 py-3 font-medium">Masa Berlaku</th>
                    <th className="px-4 py-3 text-right font-medium">Total Penawaran</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {scopedQuotations.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-xs text-slate-500">
                        Belum ada dokumen Quotation.
                      </td>
                    </tr>
                  ) : (
                    scopedQuotations.map((qtn) => {
                      const cmp = companies.find((c) => c.id === qtn.companyId);
                      const isSelected = selectedQtn?.id === qtn.id;
                      return (
                        <tr
                          key={qtn.id}
                          onClick={() => setSelectedId(qtn.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-brand-50/70 dark:bg-brand-500/10'
                              : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                              {qtn.quotationNumber}
                            </div>
                            <div className="mt-0.5 line-clamp-1 font-medium text-zinc-700 dark:text-zinc-300">
                              {qtn.title}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {cmp?.name ?? 'Prospek / Umum'}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                            <div>Tgl: {qtn.quoteDate}</div>
                            <div>s/d: {qtn.validUntil}</div>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatCurrencyIdr(qtn.totalAmount)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${QUOTATION_STATUS_STYLES[qtn.status]}`}
                            >
                              {qtn.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
            {!selectedQtn ? (
              <div className="flex h-64 flex-col items-center justify-center text-center text-xs text-slate-500">
                <FileSpreadsheet className="mb-2 h-8 w-8 text-zinc-300 dark:text-zinc-700" />
                Pilih quotation untuk meninjau item, mengunduh PDF, atau konversi ke Invoice/Project.
              </div>
            ) : (
              (() => {
                const cmp = companies.find((c) => c.id === selectedQtn.companyId) ?? null;
                const br = branches.find((b) => b.id === selectedQtn.branchId) ?? null;
                return (
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-3 dark:border-zinc-800">
                      <div>
                        <div className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400">
                          {selectedQtn.quotationNumber}
                        </div>
                        <h3 className="mt-0.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {selectedQtn.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          {cmp?.name ?? 'Prospek / Umum'} · PIC {selectedQtn.clientPic || '-'}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${QUOTATION_STATUS_STYLES[selectedQtn.status]}`}
                      >
                        {selectedQtn.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => exportQuotationPdf(selectedQtn, { company: cmp, branch: br })}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-950 px-3 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                      >
                        <FileDown className="h-3.5 w-3.5 text-brand-400 dark:text-brand-600" />
                        Unduh PDF
                      </button>

                      {canConvertToInvoice && !selectedQtn.convertedInvoiceId && (
                        <button
                          type="button"
                          onClick={() => onConvertToInvoice(selectedQtn)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                        >
                          <ArrowRightCircle className="h-3.5 w-3.5" />
                          Konversi ke Invoice
                        </button>
                      )}

                      {canConvertToProject && !selectedQtn.convertedProjectId && (
                        <button
                          type="button"
                          onClick={() => onConvertToProject(selectedQtn)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                        >
                          <ArrowRightCircle className="h-3.5 w-3.5 text-brand-600" />
                          Buat Project
                        </button>
                      )}

                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEdit(selectedQtn)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(selectedQtn.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>

                    {canEdit && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/50">
                        <span className="text-slate-600 dark:text-slate-400">Status Penawaran:</span>
                        <select
                          value={selectedQtn.status}
                          onChange={(e) =>
                            onChangeStatus(selectedQtn.id, e.target.value as QuotationStatus)
                          }
                          className="h-8 rounded-lg border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                        >
                          {QUOTATION_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        Item Penawaran ({selectedQtn.items.length})
                      </div>
                      <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200/80 dark:divide-zinc-800 dark:border-zinc-800">
                        {selectedQtn.items.map((it) => (
                          <div
                            key={it.id}
                            className="flex items-start justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <div>
                              <div className="font-medium text-zinc-800 dark:text-zinc-200">
                                {it.itemCode ? (
                                  <span className="mr-1.5 font-mono text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                                    [{it.itemCode}]
                                  </span>
                                ) : null}
                                {it.productName || it.description}
                              </div>
                              {it.specOrNote && (
                                <div className="text-[11px] text-slate-500">{it.specOrNote}</div>
                              )}
                              <div className="text-[11px] text-slate-500">
                                {it.qty} x {formatCurrencyIdr(it.unitPrice)}
                              </div>
                            </div>
                            <div className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                              {formatCurrencyIdr(it.qty * it.unitPrice)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>Subtotal</span>
                        <span className="tabular-nums">{formatCurrencyIdr(selectedQtn.subtotal)}</span>
                      </div>
                      {selectedQtn.discountAmount > 0 && (
                        <div className="flex justify-between text-slate-600 dark:text-slate-400">
                          <span>Diskon</span>
                          <span className="tabular-nums">- {formatCurrencyIdr(selectedQtn.discountAmount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-zinc-200 pt-1.5 font-semibold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
                        <span>Total Penawaran</span>
                        <span className="tabular-nums">
                          {formatCurrencyIdr(
                            Math.max(0, selectedQtn.subtotal - selectedQtn.discountAmount)
                          )}
                        </span>
                      </div>
                    </div>

                    {selectedQtn.termsAndConditions && (
                      <div className="rounded-xl border border-zinc-200/80 p-3 text-[11px] text-slate-600 dark:border-zinc-800 dark:text-slate-400">
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          Syarat &amp; Ketentuan:
                        </span>{' '}
                        {selectedQtn.termsAndConditions}
                      </div>
                    )}

                    {(selectedQtn.clientDecisionNote || selectedQtn.clientDecidedBy) && (
                      <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-3 text-[11px] text-zinc-700 dark:border-brand-900/50 dark:bg-brand-950/20 dark:text-zinc-300">
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                          Keputusan Finance Klien ({selectedQtn.clientDecidedBy || 'PIC Klien'})
                          {selectedQtn.clientDecidedAt
                            ? ` · ${selectedQtn.clientDecidedAt.slice(0, 10)}`
                            : ''}
                        </div>
                        {selectedQtn.clientDecisionNote && (
                          <div className="mt-1">{selectedQtn.clientDecisionNote}</div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. PURCHASE REQUESTS VIEW (com_purchase_requests)
 * ========================================================================== */
export interface PrPurchaseCompletionMeta {
  actualPurchaseAmount?: number | null;
  purchaseTaxAmount?: number | null;
  purchaseInvoiceNumber?: string;
  receiptAttachments?: PurchaseReceiptAttachment[];
}

export function PurchaseRequestsView({
  purchaseRequests,
  companies,
  projects,
  accounts = [],
  activeCompanyId,
  onChangeActiveCompany,
  currentUserName = 'Finance',
  canCreate,
  canApproveAdmin,
  canApproveFinance,
  onAddNew,
  onEdit,
  onDelete,
  onApproveAdminStage,
  onApproveFinanceStage,
  onRejectPr,
  onCompletePurchase,
  onUpdateReceipts,
}: {
  purchaseRequests: PurchaseRequest[];
  companies: CompanyEntity[];
  projects: ServiceProject[];
  accounts?: FinanceAccount[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  currentUserName?: string;
  canCreate: boolean;
  canApproveAdmin: boolean;
  canApproveFinance: boolean;
  onAddNew: () => void;
  onEdit: (pr: PurchaseRequest) => void;
  onDelete: (prId: string) => void;
  onApproveAdminStage: (prId: string) => void;
  onApproveFinanceStage: (prId: string) => void;
  onRejectPr: (prId: string, reason: string) => void;
  onCompletePurchase: (
    prId: string,
    syncStockInbound: boolean,
    bankAccountId?: string | null,
    meta?: PrPurchaseCompletionMeta
  ) => void;
  onUpdateReceipts?: (prId: string, attachments: PurchaseReceiptAttachment[], invoiceNumber?: string) => void;
}) {
  const { t, getStatusLabel } = useI18n();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PurchaseRequestStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejectModalPr, setRejectModalPr] = useState<PurchaseRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [syncInboundOnPurchase, setSyncInboundOnPurchase] = useState(true);
  const defaultPurchaseAccountId =
    accounts.find((a) => a.isActive && a.isDefault)?.id ??
    accounts.find((a) => a.isActive)?.id ??
    '';
  const [purchaseAccountId, setPurchaseAccountId] = useState<string>(defaultPurchaseAccountId);

  // Disbursement proof upload state (keyed by selected PR id)
  const [draftReceipts, setDraftReceipts] = useState<Record<string, PurchaseReceiptAttachment[]>>({});
  const [draftActualAmount, setDraftActualAmount] = useState<Record<string, string>>({});
  const [draftTaxAmount, setDraftTaxAmount] = useState<Record<string, string>>({});
  const [draftInvoiceNo, setDraftInvoiceNo] = useState<Record<string, string>>({});
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [previewAttachment, setPreviewAttachment] = useState<PurchaseReceiptAttachment | null>(null);
  const stage3FileInputRef = useRef<HTMLInputElement | null>(null);
  const postPurchaseFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFilesSelected = async (
    pr: PurchaseRequest,
    files: FileList | null,
    mode: 'draft' | 'persist'
  ) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setUploading(true);
    try {
      const processed: PurchaseReceiptAttachment[] = [];
      for (const file of Array.from(files)) {
        const att = await processReceiptFileUpload(file, currentUserName);
        processed.push(att);
      }
      if (mode === 'draft') {
        setDraftReceipts((prev) => ({
          ...prev,
          [pr.id]: [...(prev[pr.id] ?? pr.receiptAttachments ?? []), ...processed],
        }));
      } else if (onUpdateReceipts) {
        const nextList = [...(pr.receiptAttachments ?? []), ...processed];
        onUpdateReceipts(pr.id, nextList, pr.purchaseInvoiceNumber);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : t('Gagal memproses file bukti.', 'Failed to process receipt file.')
      );
    } finally {
      setUploading(false);
    }
  };

  const scopedPrs = useMemo(() => {
    const byComp =
      activeCompanyId === 'all'
        ? purchaseRequests
        : purchaseRequests.filter(
            (pr) => !pr.companyId || pr.companyId === activeCompanyId
          );
    const q = search.trim().toLowerCase();
    return byComp.filter((pr) => {
      if (statusFilter !== 'all' && pr.status !== statusFilter) return false;
      if (!q) return true;
      return (
        pr.prNumber.toLowerCase().includes(q) ||
        pr.requesterName.toLowerCase().includes(q) ||
        pr.purpose.toLowerCase().includes(q) ||
        pr.preferredSupplierName.toLowerCase().includes(q)
      );
    });
  }, [purchaseRequests, activeCompanyId, statusFilter, search]);

  const kpi = useMemo(() => {
    const waitAdmin = purchaseRequests.filter(
      (p) => p.status === 'Menunggu Approval Admin'
    ).length;
    const waitFinance = purchaseRequests.filter(
      (p) => p.status === 'Menunggu Approval Finance'
    ).length;
    const readyBuy = purchaseRequests.filter(
      (p) => p.status === 'Disetujui / Siap Beli'
    ).length;
    const activeBudget = purchaseRequests
      .filter(
        (p) =>
          p.status === 'Menunggu Approval Admin' ||
          p.status === 'Menunggu Approval Finance' ||
          p.status === 'Disetujui / Siap Beli'
      )
      .reduce((s, p) => s + p.totalEstimate, 0);
    return { waitAdmin, waitFinance, readyBuy, activeBudget };
  }, [purchaseRequests]);

  const selectedPr = scopedPrs.find((p) => p.id === selectedId) ?? scopedPrs[0] ?? null;

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Manajemen Purchase Request (PR)', 'Purchase Request (PR) Management')}
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {t(
                'Alur persetujuan 2 tahap: Pengajuan Tim → Verifikasi Staff Admin → Persetujuan Finance → Pencairan & Upload Bukti Nota/Invoice.',
                '2-stage approval flow: Team Request → Admin Verification → Finance Approval → Disbursement & Receipt/Invoice Upload.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const headers = [
                  'No. PR',
                  'Tanggal Pengajuan',
                  'Dibutuhkan',
                  'Pemohon',
                  'Divisi / Lingkup',
                  'Supplier Pilihan',
                  'Urgensi',
                  'Status',
                  'Tujuan',
                  'Total Estimasi',
                  'Realisasi Aktual',
                  'PPN Masukan',
                  'No. Nota / Invoice',
                  'Jumlah Lampiran',
                ];
                const rows = scopedPrs.map((pr) => [
                  pr.prNumber,
                  pr.requestDate,
                  pr.neededByDate,
                  pr.requesterName,
                  pr.departmentOrScope,
                  pr.preferredSupplierName,
                  pr.urgency,
                  pr.status,
                  pr.purpose,
                  pr.totalEstimate,
                  pr.actualPurchaseAmount ?? '',
                  pr.purchaseTaxAmount ?? 0,
                  pr.purchaseInvoiceNumber ?? '',
                  pr.receiptAttachments?.length ?? 0,
                ]);
                exportCsvRows(`purchase-request-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {t('Ekspor CSV', 'Export CSV')}
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={onAddNew}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                {t('Ajukan PR Baru', 'New Purchase Request')}
              </button>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">{t('Menunggu Staff Admin', 'Awaiting Admin')}</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {kpi.waitAdmin}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">{t('Verifikasi kebutuhan tahap 1', 'Stage 1 verification')}</div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">{t('Menunggu Divisi Finance', 'Awaiting Finance')}</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-indigo-700 dark:text-indigo-400">
              {kpi.waitFinance}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">{t('Approval anggaran tahap 2', 'Stage 2 budget approval')}</div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">{t('Siap Dibeli / Disetujui', 'Approved / Ready to Buy')}</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {kpi.readyBuy}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">{t('Menunggu realisasi & nota', 'Awaiting purchase & receipt')}</div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">{t('Estimasi Anggaran Aktif', 'Active Budget Estimate')}</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(kpi.activeBudget)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">{t('PR berjalan & disetujui', 'Active & approved PRs')}</div>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('Cari nomor PR, pemohon, tujuan, atau supplier...', 'Search PR #, requester, purpose, or supplier...')}
              className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>
          <InlineClientFilter
            companies={companies}
            value={activeCompanyId}
            onChange={onChangeActiveCompany}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | PurchaseRequestStatus)}
            className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="all">{t('Semua Status PR', 'All PR Statuses')}</option>
            {PURCHASE_REQUEST_STATUSES.map((st) => (
              <option key={st} value={st}>
                {getStatusLabel(st)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">{t('No. PR & Tujuan', 'PR # & Purpose')}</th>
                    <th className="px-4 py-3 font-medium">{t('Pemohon', 'Requester')}</th>
                    <th className="px-4 py-3 text-right font-medium">{t('Nominal', 'Amount')}</th>
                    <th className="px-4 py-3 font-medium">{t('Status', 'Status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {scopedPrs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-xs text-slate-500">
                        {t('Belum ada pengajuan Purchase Request.', 'No Purchase Requests yet.')}
                      </td>
                    </tr>
                  ) : (
                    scopedPrs.map((pr) => {
                      const isSelected = selectedPr?.id === pr.id;
                      const receiptCount = pr.receiptAttachments?.length ?? 0;
                      return (
                        <tr
                          key={pr.id}
                          onClick={() => setSelectedId(pr.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-brand-50/70 dark:bg-brand-500/10'
                              : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                                {pr.prNumber}
                              </span>
                              {pr.urgency !== 'Normal' && (
                                <span className="text-[10px] font-semibold text-red-600 dark:text-red-400">
                                  [{getStatusLabel(pr.urgency)}]
                                </span>
                              )}
                              {receiptCount > 0 && (
                                <span
                                  title={t(`${receiptCount} bukti nota/invoice terlampir`, `${receiptCount} receipt/invoice attached`)}
                                  className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                >
                                  <Paperclip className="h-2.5 w-2.5" />
                                  {receiptCount}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 line-clamp-1 font-medium text-zinc-700 dark:text-zinc-300">
                              {pr.purpose}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {t('Butuh:', 'Needed:')} {pr.neededByDate} · {pr.items.length} item
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                            <div className="font-medium text-zinc-800 dark:text-zinc-200">
                              {pr.requesterName}
                            </div>
                            <div className="text-[11px]">{pr.departmentOrScope}</div>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatCurrencyIdr(pr.actualPurchaseAmount ?? pr.totalEstimate)}
                            {pr.actualPurchaseAmount != null && pr.actualPurchaseAmount !== pr.totalEstimate && (
                              <div className="text-[10px] font-normal text-slate-400 line-through">
                                {formatCurrencyIdr(pr.totalEstimate)}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${PR_STATUS_STYLES[pr.status]}`}
                            >
                              {getStatusLabel(pr.status)}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
            {!selectedPr ? (
              <div className="flex h-64 flex-col items-center justify-center text-center text-xs text-slate-500">
                <ShoppingCart className="mb-2 h-8 w-8 text-zinc-300 dark:text-zinc-700" />
                Pilih salah satu Purchase Request untuk verifikasi &amp; persetujuan.
              </div>
            ) : (
              (() => {
                const cmp = companies.find((c) => c.id === selectedPr.companyId) ?? null;
                const prj = projects.find((p) => p.id === selectedPr.linkedProjectId) ?? null;

                return (
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-3 dark:border-zinc-800">
                      <div>
                        <div className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400">
                          {selectedPr.prNumber} · Urgensi {selectedPr.urgency}
                        </div>
                        <h3 className="mt-0.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {selectedPr.purpose}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          Pemohon: {selectedPr.requesterName} ({selectedPr.requesterRole})
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${PR_STATUS_STYLES[selectedPr.status]}`}
                      >
                        {selectedPr.status}
                      </span>
                    </div>

                    {/* Action & Workflow Controls */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => exportPurchaseRequestPdf(selectedPr, { company: cmp })}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-950 px-3 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                      >
                        <FileDown className="h-3.5 w-3.5 text-brand-400 dark:text-brand-600" />
                        Unduh PR PDF
                      </button>

                      {selectedPr.status !== 'Sudah Dibeli' && canCreate && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEdit(selectedPr)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(selectedPr.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>

                    {/* Stage 1: Admin Approval */}
                    {canApproveAdmin &&
                      (selectedPr.status === 'Draft' ||
                        selectedPr.status === 'Menunggu Approval Admin') && (
                        <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-800/60 dark:bg-amber-950/25">
                          <div className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                            Persetujuan Tahap 1 (Staff Admin / Operasional)
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => onApproveAdminStage(selectedPr.id)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Setujui Admin → Teruskan ke Finance
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectModalPr(selectedPr);
                                setRejectReason('');
                              }}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-300 bg-white px-3 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-zinc-900 dark:text-red-400"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Tolak PR
                            </button>
                          </div>
                        </div>
                      )}

                    {/* Stage 2: Finance Approval */}
                    {canApproveFinance &&
                      selectedPr.status === 'Menunggu Approval Finance' && (
                        <div className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-800/60 dark:bg-indigo-950/25">
                          <div className="text-xs font-semibold text-indigo-900 dark:text-indigo-300">
                            Persetujuan Tahap 2 (Divisi Finance)
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => onApproveFinanceStage(selectedPr.id)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Setujui Anggaran (Siap Beli)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectModalPr(selectedPr);
                                setRejectReason('');
                              }}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-300 bg-white px-3 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-zinc-900 dark:text-red-400"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Tolak PR
                            </button>
                          </div>
                        </div>
                      )}

                    {/* Stage 3: Complete Purchase + Upload Receipt/Invoice */}
                    {canApproveFinance && selectedPr.status === 'Disetujui / Siap Beli' && (() => {
                      const currentDraftReceipts = draftReceipts[selectedPr.id] ?? selectedPr.receiptAttachments ?? [];
                      const actualVal = draftActualAmount[selectedPr.id] ?? String(selectedPr.totalEstimate);
                      const taxVal = draftTaxAmount[selectedPr.id] ?? '0';
                      const invNoVal = draftInvoiceNo[selectedPr.id] ?? selectedPr.purchaseInvoiceNumber ?? '';

                      return (
                        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-800/60 dark:bg-emerald-950/25">
                          <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                            {t('Realisasi Pembelian, Pencairan & Bukti Nota', 'Purchase Disbursement & Receipt Proof')}
                          </div>

                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-emerald-900 dark:text-emerald-200">
                                {t('Nominal Realisasi (Rp)', 'Actual Amount (IDR)')}
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={actualVal}
                                onChange={(e) =>
                                  setDraftActualAmount((prev) => ({ ...prev, [selectedPr.id]: e.target.value }))
                                }
                                className="h-8 w-full rounded-lg border border-emerald-300 bg-white px-2.5 text-xs tabular-nums text-zinc-900 dark:border-emerald-800 dark:bg-zinc-900 dark:text-zinc-100"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-emerald-900 dark:text-emerald-200">
                                {t('PPN Masukan (opsional)', 'Input VAT (optional)')}
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={taxVal}
                                onChange={(e) =>
                                  setDraftTaxAmount((prev) => ({ ...prev, [selectedPr.id]: e.target.value }))
                                }
                                className="h-8 w-full rounded-lg border border-emerald-300 bg-white px-2.5 text-xs tabular-nums text-zinc-900 dark:border-emerald-800 dark:bg-zinc-900 dark:text-zinc-100"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-emerald-900 dark:text-emerald-200">
                              {t('No. Nota / Invoice Supplier', 'Supplier Receipt / Invoice #')}
                            </label>
                            <input
                              type="text"
                              value={invNoVal}
                              onChange={(e) =>
                                setDraftInvoiceNo((prev) => ({ ...prev, [selectedPr.id]: e.target.value }))
                              }
                              placeholder={t('Contoh: INV/SUP/2026/001', 'e.g. INV/SUP/2026/001')}
                              className="h-8 w-full rounded-lg border border-emerald-300 bg-white px-2.5 text-xs text-zinc-900 dark:border-emerald-800 dark:bg-zinc-900 dark:text-zinc-100"
                            />
                          </div>

                          {accounts.some((a) => a.isActive) && (
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-emerald-900 dark:text-emerald-200">
                                {t('Sumber Rekening Kas / Bank Pembayaran', 'Source Cash / Bank Account')}
                              </label>
                              <select
                                value={purchaseAccountId || defaultPurchaseAccountId}
                                onChange={(e) => setPurchaseAccountId(e.target.value)}
                                className="h-8 w-full rounded-lg border border-emerald-300 bg-white px-2.5 text-xs text-zinc-900 dark:border-emerald-800 dark:bg-zinc-900 dark:text-zinc-100"
                              >
                                {accounts
                                  .filter((a) => a.isActive)
                                  .map((acc) => (
                                    <option key={acc.id} value={acc.id}>
                                      {acc.name} ({acc.bankName})
                                    </option>
                                  ))}
                              </select>
                            </div>
                          )}

                          {/* Upload Bukti Nota / Invoice */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <label className="text-[11px] font-medium text-emerald-900 dark:text-emerald-200">
                                {t('Upload Bukti Nota / Invoice (JPG, PNG, WebP, PDF)', 'Upload Receipt / Invoice Proof (JPG, PNG, WebP, PDF)')}
                              </label>
                              <span className="text-[10px] text-emerald-700 dark:text-emerald-400">
                                {currentDraftReceipts.length} {t('file', 'files')}
                              </span>
                            </div>
                            <input
                              ref={stage3FileInputRef}
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              multiple
                              className="hidden"
                              onChange={(e) => {
                                void handleFilesSelected(selectedPr, e.target.files, 'draft');
                                e.target.value = '';
                              }}
                            />
                            <button
                              type="button"
                              disabled={uploading}
                              onClick={() => stage3FileInputRef.current?.click()}
                              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-400 bg-white/80 px-3 py-2.5 text-xs font-medium text-emerald-800 hover:bg-white dark:border-emerald-700 dark:bg-zinc-900/60 dark:text-emerald-300"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              {uploading
                                ? t('Memproses file...', 'Processing files...')
                                : t('Pilih File Nota / Invoice Pembelian', 'Select Receipt / Invoice Files')}
                            </button>
                            {uploadError && (
                              <div className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700 dark:bg-red-950/40 dark:text-red-300">
                                {uploadError}
                              </div>
                            )}
                            {currentDraftReceipts.length > 0 && (
                              <div className="space-y-1.5">
                                {currentDraftReceipts.map((att) => (
                                  <div
                                    key={att.id}
                                    className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200/80 bg-white px-2.5 py-1.5 text-[11px] dark:border-emerald-800/50 dark:bg-zinc-900"
                                  >
                                    <div className="flex min-w-0 items-center gap-2">
                                      {isPdfMime(att.mimeType) ? (
                                        <FileText className="h-4 w-4 shrink-0 text-red-500" />
                                      ) : (
                                        <AuthImage
                                          src={att.dataUrl}
                                          alt={att.fileName}
                                          className="h-6 w-6 shrink-0 rounded object-cover"
                                        />
                                      )}
                                      <div className="min-w-0">
                                        <div className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                                          {att.fileName}
                                        </div>
                                        <div className="text-[10px] text-slate-500">{formatFileSize(att.sizeBytes)}</div>
                                      </div>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => setPreviewAttachment(att)}
                                        className="rounded p-1 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800"
                                        title={t('Lihat', 'Preview')}
                                      >
                                        <Eye className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDraftReceipts((prev) => ({
                                            ...prev,
                                            [selectedPr.id]: currentDraftReceipts.filter((x) => x.id !== att.id),
                                          }))
                                        }
                                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                        title={t('Hapus', 'Remove')}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <label className="flex items-center gap-2 text-xs text-emerald-900 dark:text-emerald-200">
                            <input
                              type="checkbox"
                              checked={syncInboundOnPurchase}
                              onChange={(e) => setSyncInboundOnPurchase(e.target.checked)}
                              className="h-4 w-4 accent-brand-500"
                            />
                            {t('Tambah stok master spare part otomatis untuk item gudang', 'Auto-add stock inbound for warehouse items')}
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              onCompletePurchase(
                                selectedPr.id,
                                syncInboundOnPurchase,
                                (purchaseAccountId || defaultPurchaseAccountId) || null,
                                {
                                  actualPurchaseAmount: Number(actualVal) || selectedPr.totalEstimate,
                                  purchaseTaxAmount: Number(taxVal) || 0,
                                  purchaseInvoiceNumber: invNoVal.trim(),
                                  receiptAttachments: currentDraftReceipts,
                                }
                              )
                            }
                            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <ShoppingCart className="h-3.5 w-3.5" />
                            {t('Tandai Sudah Dibeli & Catat Kas Keluar', 'Mark Purchased & Post Cash Out')}
                          </button>
                        </div>
                      );
                    })()}

                    {/* Post-Purchase Receipts & Realization Card */}
                    {(selectedPr.status === 'Sudah Dibeli' || (selectedPr.receiptAttachments?.length ?? 0) > 0) && (
                      <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {t('Bukti Nota / Invoice Pembelian', 'Purchase Receipts / Invoices')} ({selectedPr.receiptAttachments?.length ?? 0})
                          </div>
                          {canApproveFinance && onUpdateReceipts && (
                            <>
                              <input
                                ref={postPurchaseFileInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp,application/pdf"
                                multiple
                                className="hidden"
                                onChange={(e) => {
                                  void handleFilesSelected(selectedPr, e.target.files, 'persist');
                                  e.target.value = '';
                                }}
                              />
                              <button
                                type="button"
                                disabled={uploading}
                                onClick={() => postPurchaseFileInputRef.current?.click()}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline dark:text-brand-400"
                              >
                                <Upload className="h-3 w-3" />
                                {t('Tambah Bukti', 'Add Receipt')}
                              </button>
                            </>
                          )}
                        </div>
                        {(selectedPr.purchaseInvoiceNumber || selectedPr.actualPurchaseAmount != null || (selectedPr.purchaseTaxAmount ?? 0) > 0) && (
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                            {selectedPr.purchaseInvoiceNumber && (
                              <span>{t('No. Nota:', 'Receipt #')} <strong className="font-mono text-zinc-800 dark:text-zinc-200">{selectedPr.purchaseInvoiceNumber}</strong></span>
                            )}
                            {selectedPr.actualPurchaseAmount != null && (
                              <span>{t('Realisasi:', 'Actual:')} <strong className="tabular-nums text-zinc-800 dark:text-zinc-200">{formatCurrencyIdr(selectedPr.actualPurchaseAmount)}</strong></span>
                            )}
                            {(selectedPr.purchaseTaxAmount ?? 0) > 0 && (
                              <span>{t('PPN Masukan:', 'Input VAT:')} <strong className="tabular-nums text-emerald-700 dark:text-emerald-400">{formatCurrencyIdr(selectedPr.purchaseTaxAmount ?? 0)}</strong></span>
                            )}
                          </div>
                        )}
                        {(selectedPr.receiptAttachments?.length ?? 0) === 0 ? (
                          <p className="text-[11px] text-slate-500">
                            {t('Belum ada bukti nota/invoice yang diunggah.', 'No receipt or invoice uploaded yet.')}
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {(selectedPr.receiptAttachments ?? []).map((att) => (
                              <div
                                key={att.id}
                                className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  {isPdfMime(att.mimeType) ? (
                                    <FileText className="h-4 w-4 shrink-0 text-red-500" />
                                  ) : (
                                    <AuthImage
                                      src={att.dataUrl}
                                      alt={att.fileName}
                                      className="h-7 w-7 shrink-0 rounded object-cover"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <div className="truncate font-medium text-zinc-800 dark:text-zinc-200">{att.fileName}</div>
                                    <div className="text-[10px] text-slate-500">{formatFileSize(att.sizeBytes)} · {att.uploadedBy}</div>
                                  </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewAttachment(att)}
                                    className="rounded p-1 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800"
                                    title={t('Lihat', 'Preview')}
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => downloadDataUrlAttachment(att)}
                                    className="rounded p-1 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800"
                                    title={t('Unduh', 'Download')}
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                  </button>
                                  {canApproveFinance && onUpdateReceipts && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (att.storageFileId) {
                                          void deleteUploadedFile(att.storageFileId);
                                        }
                                        onUpdateReceipts(
                                          selectedPr.id,
                                          (selectedPr.receiptAttachments ?? []).filter((x) => x.id !== att.id),
                                          selectedPr.purchaseInvoiceNumber
                                        );
                                      }}
                                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                      title={t('Hapus', 'Remove')}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Approval Trail */}
                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 text-[11px] dark:border-zinc-800 dark:bg-zinc-950/50">
                      <div>
                        <span className="text-slate-500">Approval Admin:</span>
                        <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {selectedPr.adminApprovedBy || 'Menunggu'}
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-500">Approval Finance:</span>
                        <div className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {selectedPr.financeApprovedBy || 'Menunggu'}
                        </div>
                      </div>
                      {selectedPr.rejectionReason && (
                        <div className="col-span-2 mt-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-red-700 dark:bg-red-950/40 dark:text-red-300">
                          Alasan Ditolak: {selectedPr.rejectionReason}
                        </div>
                      )}
                    </div>

                    {/* Items */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        Daftar Barang Diminta ({selectedPr.items.length})
                      </div>
                      <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200/80 dark:divide-zinc-800 dark:border-zinc-800">
                        {selectedPr.items.map((it) => (
                          <div
                            key={it.id}
                            className="flex items-start justify-between gap-2 px-3 py-2 text-xs"
                          >
                            <div>
                              <div className="font-medium text-zinc-800 dark:text-zinc-200">
                                {it.partCode ? (
                                  <span className="mr-1.5 font-mono text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                                    [{it.partCode}]
                                  </span>
                                ) : null}
                                {it.itemName}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {it.spec ? `${it.spec} · ` : ''}
                                {it.qty} {it.unit} x {formatCurrencyIdr(it.estimatedUnitPrice)}
                              </div>
                            </div>
                            <div className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                              {formatCurrencyIdr(it.qty * it.estimatedUnitPrice)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs font-semibold text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-100">
                      <span>Total Estimasi Anggaran</span>
                      <span className="tabular-nums text-brand-700 dark:text-brand-400">
                        {formatCurrencyIdr(selectedPr.totalEstimate)}
                      </span>
                    </div>

                    <div className="space-y-0.5 text-[11px] text-slate-500">
                      <div>Supplier Referensi: {selectedPr.preferredSupplierName || '-'}</div>
                      {cmp && <div>Klien Terkait: {cmp.name}</div>}
                      {prj && <div>Project: [{prj.projectCode}] {prj.title}</div>}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      </div>

      {/* Reject PR Modal */}
      {rejectModalPr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!rejectReason.trim()) return;
              onRejectPr(rejectModalPr.id, rejectReason.trim());
              setRejectModalPr(null);
            }}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Tolak Pengajuan {rejectModalPr.prNumber}
              </h3>
              <button
                type="button"
                onClick={() => setRejectModalPr(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Alasan Penolakan *
              </label>
              <textarea
                rows={3}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Tuliskan alasan revisi / penolakan agar pemohon dapat menindaklanjuti..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalPr(null)}
                className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
              >
                {t('Batal', 'Cancel')}
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700"
              >
                {t('Konfirmasi Tolak PR', 'Confirm Reject PR')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Receipt / Invoice Preview Lightbox Modal */}
      {previewAttachment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/75 p-4 backdrop-blur-[2px]"
          onClick={() => setPreviewAttachment(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {previewAttachment.fileName}
                </div>
                <div className="text-[11px] text-slate-500">
                  {formatFileSize(previewAttachment.sizeBytes)} · {previewAttachment.uploadedBy}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadDataUrlAttachment(previewAttachment)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t('Unduh', 'Download')}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewAttachment(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-zinc-100 p-4 dark:bg-zinc-950">
              {isPdfMime(previewAttachment.mimeType) ? (
                <AuthPdfObject
                  data={previewAttachment.dataUrl}
                  className="h-[70vh] w-full rounded-xl bg-white"
                  fallbackText={t(
                    'Browser tidak dapat menampilkan PDF langsung. Gunakan tombol Unduh di atas.',
                    'Browser cannot preview PDF inline. Use the Download button above.'
                  )}
                />
              ) : (
                <AuthImage
                  src={previewAttachment.dataUrl}
                  alt={previewAttachment.fileName}
                  className="mx-auto max-h-[72vh] rounded-xl object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
