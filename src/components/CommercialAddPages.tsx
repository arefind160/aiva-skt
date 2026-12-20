import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Plus, Trash2 } from 'lucide-react';
import {
  CLIENT_INVOICE_STATUSES,
  COMMERCIAL_LINE_ITEM_TYPES,
  ClientBranch,
  ClientInvoice,
  ClientInvoiceLineItem,
  ClientInvoiceStatus,
  ClientQuotation,
  CommercialLineItemType,
  CompanyEntity,
  FinanceAccount,
  HelpdeskTicket,
  PRODUCT_CATALOG_CATEGORIES,
  PURCHASE_REQUEST_URGENCIES,
  ProductCatalogCategory,
  ProductCatalogItem,
  PurchaseRequest,
  PurchaseRequestItem,
  PurchaseRequestStatus,
  PurchaseRequestUrgency,
  QUOTATION_STATUSES,
  QuotationLineItem,
  QuotationStatus,
  ServiceProject,
  ServiceReport,
  SparePartItem,
  SupplierEntity,
} from '../types/vault';
import { formatCurrencyIdr, generateId } from '../utils/storage';
import { formatSktDocumentNumber } from '../utils/sktLetterhead';

function mapCatalogCategoryToLineType(cat: ProductCatalogCategory): CommercialLineItemType {
  return cat === 'Penjualan Hardware Tanpa Pasang'
    ? 'Spare Part / Hardware'
    : 'Jasa / Layanan';
}

const inputCls =
  'h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder-zinc-500';
const labelCls = 'mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400';

export interface InvoicePrefillDraft {
  companyId?: string | null;
  branchId?: string | null;
  clientPic?: string;
  clientPhone?: string;
  quotationId?: string | null;
  linkedProjectId?: string | null;
  linkedReportId?: string | null;
  linkedManagedContractId?: string | null;
  linkedBillingPeriodId?: string | null;
  title?: string;
  items?: ClientInvoiceLineItem[];
  discountAmount?: number;
  handlingFee?: number;
  taxPercent?: number;
  pphPercent?: number;
  termsAndConditions?: string;
  terminLabel?: string;
  notes?: string;
}

/* ============================================================================
 * 1. ADD / EDIT CLIENT INVOICE PAGE (add_invoice)
 * ========================================================================== */
export function AddInvoicePage({
  initialInvoice,
  prefillDraft,
  existingCount,
  existingNumbers = [],
  companies,
  branches,
  quotations,
  projects,
  reports,
  accounts = [],
  productCatalog = [],
  spareParts = [],
  defaultCompanyId,
  currentUserName,
  onSave,
  onCancel,
}: {
  initialInvoice: ClientInvoice | null;
  prefillDraft: InvoicePrefillDraft | null;
  existingCount: number;
  existingNumbers?: string[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  quotations: ClientQuotation[];
  projects: ServiceProject[];
  reports: ServiceReport[];
  accounts?: FinanceAccount[];
  productCatalog?: ProductCatalogItem[];
  spareParts?: SparePartItem[];
  defaultCompanyId: string | null;
  currentUserName: string;
  onSave: (
    data: Omit<ClientInvoice, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onCancel: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const dueDefault = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const defaultNum = formatSktDocumentNumber('INV', today, existingNumbers, 1);

  const initCompanyId =
    initialInvoice?.companyId ?? prefillDraft?.companyId ?? defaultCompanyId ?? companies[0]?.id ?? '';
  const initCompany = companies.find((c) => c.id === initCompanyId);
  const defaultAcc =
    accounts.find((a) => a.isDefault && a.isActive) ?? accounts.find((a) => a.isActive);
  const defaultBankStr = defaultAcc
    ? `${defaultAcc.bankName} | ${defaultAcc.accountNumber} | ${defaultAcc.holderName}`
    : 'BCA | 8881068532 | SKT GLOBAL INDONESIA PT';

  const [invoiceNumber, setInvoiceNumber] = useState(initialInvoice?.invoiceNumber ?? defaultNum);
  const [isManualInvoiceNum, setIsManualInvoiceNum] = useState(Boolean(initialInvoice));
  const [title, setTitle] = useState(initialInvoice?.title ?? prefillDraft?.title ?? '');
  const [companyId, setCompanyId] = useState<string>(initCompanyId);
  const [branchId, setBranchId] = useState<string>(
    initialInvoice?.branchId ?? prefillDraft?.branchId ?? ''
  );
  const [clientPic, setClientPic] = useState(
    initialInvoice?.clientPic ?? prefillDraft?.clientPic ?? initCompany?.picName ?? ''
  );
  const [clientPhone, setClientPhone] = useState(
    initialInvoice?.clientPhone ?? prefillDraft?.clientPhone ?? initCompany?.picContact ?? ''
  );
  const [quotationId, setQuotationId] = useState<string | null>(
    initialInvoice?.quotationId ?? prefillDraft?.quotationId ?? null
  );
  const [linkedProjectId, setLinkedProjectId] = useState<string | null>(
    initialInvoice?.linkedProjectId ?? prefillDraft?.linkedProjectId ?? null
  );
  const [linkedReportId, setLinkedReportId] = useState<string | null>(
    initialInvoice?.linkedReportId ?? prefillDraft?.linkedReportId ?? null
  );
  const [linkedManagedContractId] = useState<string | null>(
    initialInvoice?.linkedManagedContractId ?? prefillDraft?.linkedManagedContractId ?? null
  );
  const [linkedBillingPeriodId] = useState<string | null>(
    initialInvoice?.linkedBillingPeriodId ?? prefillDraft?.linkedBillingPeriodId ?? null
  );
  const [issueDate, setIssueDate] = useState(initialInvoice?.issueDate ?? today);
  const [dueDate, setDueDate] = useState(initialInvoice?.dueDate ?? dueDefault);
  const [paymentTerms, setPaymentTerms] = useState(initialInvoice?.paymentTerms ?? 'NET 14 Hari');
  const [terminLabel, setTerminLabel] = useState(
    initialInvoice?.terminLabel ?? prefillDraft?.terminLabel ?? 'TERMIN I'
  );
  const [status, setStatus] = useState<ClientInvoiceStatus>(
    initialInvoice?.status ?? 'Terkirim / Menunggu Bayar'
  );
  const [discountAmount, setDiscountAmount] = useState<number>(
    initialInvoice?.discountAmount ?? prefillDraft?.discountAmount ?? 0
  );
  const [handlingFee, setHandlingFee] = useState<number>(
    initialInvoice?.handlingFee ?? prefillDraft?.handlingFee ?? 0
  );
  const [taxPercent, setTaxPercent] = useState<number>(
    initialInvoice?.taxPercent ?? prefillDraft?.taxPercent ?? 0
  );
  const [pphPercent, setPphPercent] = useState<number>(
    initialInvoice?.pphPercent ?? prefillDraft?.pphPercent ?? 0.5
  );
  const [bankAccountInfo, setBankAccountInfo] = useState(
    initialInvoice?.bankAccountInfo ?? defaultBankStr
  );
  const [termsAndConditions, setTermsAndConditions] = useState(
    initialInvoice?.termsAndConditions ??
      prefillDraft?.termsAndConditions ??
      '1. Layanan berlaku sesuai ruang lingkup pekerjaan pada kontrak kerja sama.\n2. Pembayaran dilakukan melalui rekening resmi PT. SKT Global Indonesia.'
  );
  const [notes, setNotes] = useState(initialInvoice?.notes ?? prefillDraft?.notes ?? '');
  const [signerName, setSignerName] = useState(
    initialInvoice?.signerName ?? 'A. Haris Nasution'
  );
  const [items, setItems] = useState<ClientInvoiceLineItem[]>(
    initialInvoice?.items ??
      prefillDraft?.items ?? [
        {
          id: generateId('cili'),
          itemType: 'Jasa / Layanan',
          itemCode: 'SKT-SVC-IT001',
          productName: 'SKT PROFESSIONAL MANAGED SERVICE',
          description: '',
          qty: 1,
          unit: 'Paket',
          unitPrice: 0,
        },
      ]
  );
  const [formError, setFormError] = useState<string | null>(null);

  const companyBranches = useMemo(
    () => (companyId ? branches.filter((b) => b.companyId === companyId) : branches),
    [branches, companyId]
  );

  const totals = useMemo(() => {
    const subtotal = items.reduce(
      (s, it) => s + Math.max(1, Number(it.qty) || 1) * Math.max(0, Number(it.unitPrice) || 0),
      0
    );
    const disc = Math.min(subtotal, Math.max(0, Number(discountAmount) || 0));
    const fee = Math.max(0, Number(handlingFee) || 0);
    const dpp = Math.max(0, subtotal - disc);
    const taxAmount = Math.round((dpp * Math.max(0, Number(taxPercent) || 0)) / 100);
    const pphAmount = Math.round((dpp * Math.max(0, Number(pphPercent) || 0)) / 100);
    const totalAmount = Math.max(0, dpp + fee + taxAmount - pphAmount);
    return { subtotal, disc, fee, taxAmount, pphAmount, totalAmount };
  }, [items, discountAmount, handlingFee, taxPercent, pphPercent]);

  const activeCatalogItems = useMemo(
    () => productCatalog.filter((c) => c.isActive),
    [productCatalog]
  );
  const catalogById = useMemo(
    () => new Map(productCatalog.map((c) => [c.id, c])),
    [productCatalog]
  );
  const sparePartById = useMemo(
    () => new Map(spareParts.map((sp) => [sp.id, sp])),
    [spareParts]
  );

  const handleAddFromCatalog = (catalogId: string) => {
    const cat = catalogById.get(catalogId);
    if (!cat) return;
    const newItem: ClientInvoiceLineItem = {
      id: generateId('cili'),
      catalogItemId: cat.id,
      linkedSparePartId: cat.linkedSparePartId ?? null,
      itemType: mapCatalogCategoryToLineType(cat.category),
      itemCode: cat.sku,
      productName: cat.name,
      description: cat.description || cat.name,
      qty: 1,
      unit: cat.unit || 'Paket',
      unitPrice: cat.sellingPrice,
    };
    setItems((prev) => {
      if (
        prev.length === 1 &&
        !prev[0].description.trim() &&
        prev[0].unitPrice === 0 &&
        prev[0].itemCode === 'SKT-SVC-IT001'
      ) {
        return [newItem];
      }
      return [...prev, newItem];
    });
  };

  const handlePrefillQuotation = (qId: string) => {
    setQuotationId(qId || null);
    const quo = quotations.find((q) => q.id === qId);
    if (!quo) return;
    if (quo.companyId) {
      setCompanyId(quo.companyId);
      const cmp = companies.find((c) => c.id === quo.companyId);
      if (cmp?.picContact) setClientPhone(cmp.picContact);
    }
    if (quo.branchId) setBranchId(quo.branchId);
    if (quo.clientPic) setClientPic(quo.clientPic);
    if (!title.trim()) setTitle(quo.title);
    if (quo.termsAndConditions) setTermsAndConditions(quo.termsAndConditions);
    setDiscountAmount(quo.discountAmount);
    setTaxPercent(quo.taxPercent);
    setItems(
      quo.items.map((it, idx) => {
        const matchedCat = it.catalogItemId ? catalogById.get(it.catalogItemId) : undefined;
        return {
          id: generateId('cili'),
          catalogItemId: it.catalogItemId ?? null,
          linkedSparePartId: it.linkedSparePartId ?? matchedCat?.linkedSparePartId ?? null,
          itemType: it.itemType,
          itemCode: it.itemCode?.trim() || `SKT-SVC-${String(idx + 1).padStart(3, '0')}`,
          productName: it.productName?.trim() || it.description,
          description: it.specOrNote || it.description,
          qty: it.qty,
          unit: it.unit?.trim() || 'Unit',
          unitPrice: it.unitPrice,
        };
      })
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Judul invoice wajib diisi.');
      return;
    }
    const cleanItems = items
      .filter((it) => it.description.trim() || it.productName?.trim() || it.unitPrice > 0)
      .map((it) => ({
        ...it,
        itemCode: it.itemCode?.trim() || '',
        productName: it.productName?.trim() || '',
        description: it.description.trim() || it.productName?.trim() || 'Jasa / Item Layanan IT',
        qty: Math.max(1, Number(it.qty) || 1),
        unit: it.unit.trim() || 'Unit',
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      }));
    if (cleanItems.length === 0) {
      setFormError('Tambahkan minimal 1 item tagihan.');
      return;
    }

    onSave(
      {
        invoiceNumber: invoiceNumber.trim() || defaultNum,
        companyId: companyId || null,
        branchId: branchId || null,
        clientPic: clientPic.trim(),
        clientPhone: clientPhone.trim(),
        quotationId,
        linkedProjectId,
        linkedReportId,
        linkedManagedContractId,
        linkedBillingPeriodId,
        title: title.trim(),
        issueDate,
        dueDate,
        paymentTerms: paymentTerms.trim(),
        terminLabel: terminLabel.trim(),
        status,
        items: cleanItems,
        discountAmount: totals.disc,
        handlingFee: totals.fee,
        taxPercent: Math.max(0, Number(taxPercent) || 0),
        taxAmount: totals.taxAmount,
        pphPercent: Math.max(0, Number(pphPercent) || 0),
        pphAmount: totals.pphAmount,
        subtotal: totals.subtotal,
        totalAmount: totals.totalAmount,
        paidAmount: initialInvoice?.paidAmount ?? 0,
        payments: initialInvoice?.payments ?? [],
        bankAccountInfo: bankAccountInfo.trim(),
        termsAndConditions: termsAndConditions.trim(),
        notes: notes.trim(),
        signerName: signerName.trim() || 'A. Haris Nasution',
        createdBy: initialInvoice?.createdBy ?? currentUserName,
      },
      initialInvoice?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={onCancel}
              aria-label="Kembali"
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">
                {initialInvoice
                  ? `Edit Invoice: ${initialInvoice.invoiceNumber}`
                  : 'Terbitkan Invoice Tagihan Klien Baru'}
              </h1>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Susun rincian jasa, spare part, PPN, termin pembayaran, serta tautan ke Quotation atau Berita Acara.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={onCancel}
              className="h-10 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-5 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
            >
              <Check className="h-4 w-4" />
              {initialInvoice ? 'Simpan Perubahan' : 'Simpan Invoice'}
            </button>
          </div>
        </div>

        {formError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {formError}
          </div>
        )}

        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            1. Identitas Invoice &amp; Perusahaan Klien
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Nomor Invoice *
                </label>
                {!initialInvoice && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsManualInvoiceNum(false);
                      setInvoiceNumber(formatSktDocumentNumber('INV', issueDate, existingNumbers, 1));
                    }}
                    className="text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
                  >
                    Auto
                  </button>
                )}
              </div>
              <input
                type="text"
                required
                value={invoiceNumber}
                onChange={(e) => {
                  setIsManualInvoiceNum(true);
                  setInvoiceNumber(e.target.value);
                }}
                placeholder="INV-26120001-SKT"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Tanggal Terbit</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  setIssueDate(nextDate);
                  if (!isManualInvoiceNum && !initialInvoice && nextDate) {
                    setInvoiceNumber(
                      formatSktDocumentNumber('INV', nextDate, existingNumbers, 1)
                    );
                  }
                }}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Jatuh Tempo</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Status Invoice</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ClientInvoiceStatus)}
                className={inputCls}
              >
                {CLIENT_INVOICE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label className={labelCls}>Judul / Perihal Tagihan *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Misal: Annual IT Services – Payment 1"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-3">
              <label className={labelCls}>Perusahaan Klien</label>
              <select
                value={companyId}
                onChange={(e) => {
                  const nextComp = e.target.value;
                  setCompanyId(nextComp);
                  setBranchId('');
                  const cmp = companies.find((c) => c.id === nextComp);
                  if (cmp) {
                    setClientPic(cmp.picName);
                    setClientPhone(cmp.picContact || '');
                  }
                }}
                className={inputCls}
              >
                <option value="">-- Umum --</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code ? `[${c.code}] ` : ''}{c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Order Name / PIC</label>
              <input
                type="text"
                value={clientPic}
                onChange={(e) => setClientPic(e.target.value)}
                placeholder="Nama PIC Klien"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>No. Telepon Klien</label>
              <input
                type="text"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+62 8xx-xxxx-xxxx"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className={labelCls}>Cabang / Site Klien</label>
              <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={inputCls}>
                <option value="">-- Opsional --</option>
                {companyBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Impor dari Quotation</label>
              <select
                value={quotationId ?? ''}
                onChange={(e) => handlePrefillQuotation(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Tidak Ada --</option>
                {quotations.map((q) => (
                  <option key={q.id} value={q.id}>
                    [{q.quotationNumber}] {q.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Tautan Service Project</label>
              <select
                value={linkedProjectId ?? ''}
                onChange={(e) => setLinkedProjectId(e.target.value || null)}
                className={inputCls}
              >
                <option value="">-- Opsional --</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.projectCode}] {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Tautan Berita Acara</label>
              <select
                value={linkedReportId ?? ''}
                onChange={(e) => setLinkedReportId(e.target.value || null)}
                className={inputCls}
              >
                <option value="">-- Opsional --</option>
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    [{r.reportNumber}] {r.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              2. Rincian Item Tagihan, Pajak &amp; Ketentuan Invoice
            </h2>
            <div className="text-base font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              Grand Total: {formatCurrencyIdr(totals.totalAmount)}
            </div>
          </div>

          {activeCatalogItems.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/50">
              <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Tambah cepat dari Master Katalog SKU (auto-isi SKU, nama, satuan &amp; harga):
              </div>
              <select
                value=""
                aria-label="Pilih dari Master Katalog SKU"
                onChange={(e) => {
                  if (e.target.value) handleAddFromCatalog(e.target.value);
                }}
                className="h-9 min-w-[260px] rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                <option value="">+ Pilih Produk / Jasa SKU...</option>
                {PRODUCT_CATALOG_CATEGORIES.map((cat) => {
                  const groupItems = activeCatalogItems.filter((c) => c.category === cat);
                  if (groupItems.length === 0) return null;
                  return (
                    <optgroup key={cat} label={cat}>
                      {groupItems.map((c) => {
                        const sp = c.linkedSparePartId
                          ? sparePartById.get(c.linkedSparePartId)
                          : undefined;
                        const stockInfo = sp ? ` · Stok ${sp.stockQty} ${sp.unit}` : '';
                        return (
                          <option key={c.id} value={c.id}>
                            [{c.sku}] {c.name} — {formatCurrencyIdr(c.sellingPrice)}/{c.unit}
                            {stockInfo}
                          </option>
                        );
                      })}
                    </optgroup>
                  );
                })}
              </select>
            </div>
          )}

          <div className="space-y-2.5">
            {items.map((item) => {
              const linkedCatalog = item.catalogItemId
                ? catalogById.get(item.catalogItemId)
                : undefined;
              const resolvedPartId =
                item.linkedSparePartId ?? linkedCatalog?.linkedSparePartId ?? null;
              const linkedPart = resolvedPartId ? sparePartById.get(resolvedPartId) : undefined;
              const stockShortage = Boolean(linkedPart && item.qty > linkedPart.stockQty);

              return (
                <div
                  key={item.id}
                  className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/40"
                >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Kode SKU
                      </label>
                      <input
                        type="text"
                        value={item.itemCode ?? ''}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id ? { ...x, itemCode: e.target.value } : x
                            )
                          )
                        }
                        placeholder="SKT-SVC-001"
                        className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Product Name
                      </label>
                      <input
                        type="text"
                        value={item.productName ?? ''}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id ? { ...x, productName: e.target.value } : x
                            )
                          )
                        }
                        placeholder="SKT PROFESSIONAL MANAGED SERVICE"
                        className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Description
                      </label>
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id ? { ...x, description: e.target.value } : x
                            )
                          )
                        }
                        placeholder="Annual IT Services – Payment 1"
                        className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <label className="mb-1 block text-xs font-medium text-slate-600">Qty</label>
                      <input
                        type="number"
                        min={1}
                        value={item.qty}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id
                                ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) }
                                : x
                            )
                          )
                        }
                        className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2 font-mono text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Harga (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        value={item.unitPrice}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id
                                ? { ...x, unitPrice: Math.max(0, Number(e.target.value) || 0) }
                                : x
                            )
                          )
                        }
                        className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2 font-mono text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </div>
                    <div className="flex items-end justify-between gap-1 sm:col-span-1">
                      <select
                        aria-label="Kategori item"
                        value={item.itemType}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id
                                ? { ...x, itemType: e.target.value as CommercialLineItemType }
                                : x
                            )
                          )
                        }
                        className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-900 sm:hidden"
                      >
                        {COMMERCIAL_LINE_ITEM_TYPES.map((tp) => (
                          <option key={tp} value={tp}>
                            {tp}
                          </option>
                        ))}
                      </select>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                          className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  {linkedPart && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/70 pt-1.5 text-[11px] dark:border-zinc-800">
                      <span className="text-slate-600 dark:text-slate-400">
                        Tautan Gudang: <span className="font-mono font-medium">{linkedPart.partCode}</span> ·{' '}
                        {linkedPart.name} (Otomatis potong stok saat Invoice aktif)
                      </span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          stockShortage
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        Stok Tersedia: {linkedPart.stockQty} {linkedPart.unit}
                        {stockShortage ? ` (Kurang ${item.qty - linkedPart.stockQty})` : ''}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() =>
                setItems((prev) => [
                  ...prev,
                  {
                    id: generateId('cili'),
                    itemType: 'Jasa / Layanan',
                    itemCode: '',
                    productName: '',
                    description: '',
                    qty: 1,
                    unit: 'Unit',
                    unitPrice: 0,
                  },
                ])
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Baris Item
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-6 dark:border-zinc-800">
            <div>
              <label className={labelCls}>Diskon (Rp)</label>
              <input
                type="number"
                min={0}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value) || 0))}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelCls}>Handling Fee (Rp)</label>
              <input
                type="number"
                min={0}
                value={handlingFee}
                onChange={(e) => setHandlingFee(Math.max(0, Number(e.target.value) || 0))}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelCls}>PPN (% +)</label>
              <input
                type="number"
                min={0}
                max={30}
                step="0.5"
                value={taxPercent}
                onChange={(e) => setTaxPercent(Math.max(0, Number(e.target.value) || 0))}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelCls}>PPh (% - Potong)</label>
              <input
                type="number"
                min={0}
                max={20}
                step="0.1"
                value={pphPercent}
                onChange={(e) => setPphPercent(Math.max(0, Number(e.target.value) || 0))}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelCls}>Label Status / Termin</label>
              <input
                type="text"
                value={terminLabel}
                onChange={(e) => setTerminLabel(e.target.value)}
                placeholder="TERMIN I / LUNAS"
                className={inputCls}
              />
            </div>
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrencyIdr(totals.subtotal)}</span>
              </div>
              {totals.fee > 0 && (
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Handling</span>
                  <span className="tabular-nums">+ {formatCurrencyIdr(totals.fee)}</span>
                </div>
              )}
              {taxPercent > 0 && (
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>PPN ({taxPercent}%)</span>
                  <span className="tabular-nums">+ {formatCurrencyIdr(totals.taxAmount)}</span>
                </div>
              )}
              {pphPercent > 0 && (
                <div className="flex justify-between text-red-600 dark:text-red-400">
                  <span>PPh ({pphPercent}%)</span>
                  <span className="tabular-nums">- {formatCurrencyIdr(totals.pphAmount)}</span>
                </div>
              )}
              <div className="mt-1 flex justify-between font-semibold text-zinc-900 dark:text-zinc-50">
                <span>Grand Total</span>
                <span className="tabular-nums">{formatCurrencyIdr(totals.totalAmount)}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls}>Rekening Tujuan Pembayaran</label>
              {accounts.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    const acc = accounts.find((a) => a.id === e.target.value);
                    if (acc) {
                      setBankAccountInfo(`${acc.bankName} | ${acc.accountNumber} | ${acc.holderName}`);
                    }
                  }}
                  className="mb-1.5 h-8 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
                >
                  <option value="">Pilih cepat dari Rekening Kas...</option>
                  {accounts
                    .filter((a) => a.isActive)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.bankName} · {a.accountNumber} ({a.holderName})
                      </option>
                    ))}
                </select>
              )}
              <input
                type="text"
                value={bankAccountInfo}
                onChange={(e) => setBankAccountInfo(e.target.value)}
                placeholder="BCA | 8881068532 | SKT GLOBAL INDONESIA PT"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Termin Pembayaran</label>
              <input
                type="text"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Penanda Tangan Resmi (PT. SKT)</label>
              <input
                type="text"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="A. Haris Nasution"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Terms &amp; Conditions (Ditampilkan di PDF)</label>
              <textarea
                rows={3}
                value={termsAndConditions}
                onChange={(e) => setTermsAndConditions(e.target.value)}
                placeholder="1. Total biaya layanan...&#10;2. Pembayaran dilakukan dalam 2 tahap..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className={labelCls}>Note / Catatan Invoice</label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan referensi BAST, kontrak, atau keterangan khusus..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
          </div>
        </section>
      </form>
    </div>
  );
}

/* ============================================================================
 * 2. ADD / EDIT QUOTATION PAGE (add_quotation)
 * ========================================================================== */
export function AddQuotationPage({
  initialQuotation,
  existingCount,
  existingNumbers = [],
  companies,
  branches,
  spareParts,
  productCatalog = [],
  defaultCompanyId,
  currentUserName,
  onSave,
  onCancel,
}: {
  initialQuotation: ClientQuotation | null;
  existingCount: number;
  existingNumbers?: string[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  spareParts: SparePartItem[];
  productCatalog?: ProductCatalogItem[];
  defaultCompanyId: string | null;
  currentUserName: string;
  onSave: (
    data: Omit<ClientQuotation, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onCancel: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const validDefault = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const defaultNum = formatSktDocumentNumber('QTN', today, existingNumbers, 1);

  const [quotationNumber, setQuotationNumber] = useState(
    initialQuotation?.quotationNumber ?? defaultNum
  );
  const [isManualQtnNum, setIsManualQtnNum] = useState(Boolean(initialQuotation));
  const [title, setTitle] = useState(initialQuotation?.title ?? '');
  const [companyId, setCompanyId] = useState<string>(
    initialQuotation?.companyId ?? defaultCompanyId ?? companies[0]?.id ?? ''
  );
  const [branchId, setBranchId] = useState<string>(initialQuotation?.branchId ?? '');
  const [clientPic, setClientPic] = useState(initialQuotation?.clientPic ?? '');
  const [salesOrAdminName, setSalesOrAdminName] = useState(
    initialQuotation?.salesOrAdminName ?? currentUserName
  );
  const [quoteDate, setQuoteDate] = useState(initialQuotation?.quoteDate ?? today);
  const [validUntil, setValidUntil] = useState(initialQuotation?.validUntil ?? validDefault);
  const [status, setStatus] = useState<QuotationStatus>(
    initialQuotation?.status ?? 'Dikirim ke Klien'
  );
  const [discountAmount, setDiscountAmount] = useState<number>(
    initialQuotation?.discountAmount ?? 0
  );
  const [termsAndConditions, setTermsAndConditions] = useState(
    initialQuotation?.termsAndConditions ??
      'Masa berlaku penawaran 21 hari kalender. Pembayaran NET 14 hari setelah pekerjaan & Berita Acara selesai.'
  );
  const [notes, setNotes] = useState(initialQuotation?.notes ?? '');
  const [items, setItems] = useState<QuotationLineItem[]>(
    initialQuotation?.items ?? [
      {
        id: generateId('qli'),
        itemType: 'Jasa / Layanan',
        itemCode: '',
        productName: '',
        description: '',
        specOrNote: '',
        qty: 1,
        unit: '',
        unitPrice: 0,
      },
    ]
  );
  const [formError, setFormError] = useState<string | null>(null);

  const companyBranches = useMemo(
    () => (companyId ? branches.filter((b) => b.companyId === companyId) : branches),
    [branches, companyId]
  );

  const totals = useMemo(() => {
    const subtotal = items.reduce(
      (s, it) => s + Math.max(1, Number(it.qty) || 1) * Math.max(0, Number(it.unitPrice) || 0),
      0
    );
    const disc = Math.min(subtotal, Math.max(0, Number(discountAmount) || 0));
    const dpp = Math.max(0, subtotal - disc);
    return { subtotal, disc, taxAmount: 0, totalAmount: dpp };
  }, [items, discountAmount]);

  const activeCatalogItems = useMemo(
    () => productCatalog.filter((c) => c.isActive),
    [productCatalog]
  );

  const addFromCatalog = (catalogId: string) => {
    const cat = productCatalog.find((c) => c.id === catalogId);
    if (!cat) return;
    const newItem: QuotationLineItem = {
      id: generateId('qli'),
      catalogItemId: cat.id,
      linkedSparePartId: cat.linkedSparePartId ?? null,
      itemCode: cat.sku,
      productName: cat.name,
      itemType: mapCatalogCategoryToLineType(cat.category),
      description: cat.name,
      specOrNote:
        cat.description ||
        (cat.warrantyMonths > 0 ? `Garansi ${cat.warrantyMonths} bulan` : ''),
      qty: 1,
      unit: '',
      unitPrice: cat.sellingPrice,
    };
    setItems((prev) => {
      if (prev.length === 1 && !prev[0].description.trim() && prev[0].unitPrice === 0) {
        return [newItem];
      }
      return [...prev, newItem];
    });
  };

  const addFromSparePart = (partId: string) => {
    const sp = spareParts.find((p) => p.id === partId);
    if (!sp) return;
    setItems((prev) => [
      ...prev,
      {
        id: generateId('qli'),
        linkedSparePartId: sp.id,
        itemCode: sp.partCode,
        productName: sp.name,
        itemType: 'Spare Part / Hardware',
        description: `${sp.name} (${sp.brandModel || sp.partCode})`,
        specOrNote: `Garansi distributor ${sp.supplierWarrantyMonths} bulan`,
        qty: 1,
        unit: '',
        unitPrice: Math.round(sp.unitPrice * 1.25),
      },
    ]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Judul penawaran (Quotation) wajib diisi.');
      return;
    }
    const cleanItems = items
      .filter((it) => it.description.trim() || it.productName?.trim() || it.unitPrice > 0)
      .map((it) => ({
        ...it,
        itemCode: it.itemCode?.trim() || '',
        productName: it.productName?.trim() || it.description.trim() || '',
        description: it.description.trim() || it.productName?.trim() || 'Item Penawaran',
        qty: Math.max(1, Number(it.qty) || 1),
        unit: '',
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      }));
    if (cleanItems.length === 0) {
      setFormError('Tambahkan minimal 1 item penawaran.');
      return;
    }

    onSave(
      {
        quotationNumber: quotationNumber.trim() || defaultNum,
        companyId: companyId || null,
        branchId: branchId || null,
        clientPic: clientPic.trim(),
        salesOrAdminName: salesOrAdminName.trim() || currentUserName,
        title: title.trim(),
        quoteDate,
        validUntil,
        status,
        items: cleanItems,
        discountAmount: totals.disc,
        taxPercent: 0,
        taxAmount: 0,
        subtotal: totals.subtotal,
        totalAmount: totals.totalAmount,
        termsAndConditions: termsAndConditions.trim(),
        notes: notes.trim(),
        convertedInvoiceId: initialQuotation?.convertedInvoiceId ?? null,
        convertedProjectId: initialQuotation?.convertedProjectId ?? null,
      },
      initialQuotation?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={onCancel}
              aria-label="Kembali"
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">
                {initialQuotation
                  ? `Edit Quotation: ${initialQuotation.quotationNumber}`
                  : 'Buat Surat Penawaran Harga (Quotation)'}
              </h1>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Siapkan penawaran layanan/perangkat untuk klien dan konversi langsung ke Invoice atau Service Project setelah disetujui.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={onCancel}
              className="h-10 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-5 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
            >
              <Check className="h-4 w-4" />
              {initialQuotation ? 'Simpan Perubahan' : 'Simpan Quotation'}
            </button>
          </div>
        </div>

        {formError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {formError}
          </div>
        )}

        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            1. Informasi Penawaran &amp; Target Klien
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Nomor Quotation *
                </label>
                {!initialQuotation && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsManualQtnNum(false);
                      setQuotationNumber(formatSktDocumentNumber('QTN', quoteDate, existingNumbers, 1));
                    }}
                    className="text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
                  >
                    Auto
                  </button>
                )}
              </div>
              <input
                type="text"
                required
                value={quotationNumber}
                onChange={(e) => {
                  setIsManualQtnNum(true);
                  setQuotationNumber(e.target.value);
                }}
                placeholder="QTN-26120001-SKT"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Tanggal Penawaran</label>
              <input
                type="date"
                value={quoteDate}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  setQuoteDate(nextDate);
                  if (!isManualQtnNum && !initialQuotation && nextDate) {
                    setQuotationNumber(
                      formatSktDocumentNumber('QTN', nextDate, existingNumbers, 1)
                    );
                  }
                }}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Berlaku Hingga</label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Status Quotation</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as QuotationStatus)}
                className={inputCls}
              >
                {QUOTATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label className={labelCls}>Judul Penawaran *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Misal: Penawaran Upgrade 10 PC & Kontrak Maintenance Tahunan"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-3">
              <label className={labelCls}>Perusahaan Klien</label>
              <select
                value={companyId}
                onChange={(e) => {
                  const val = e.target.value;
                  setCompanyId(val);
                  setBranchId('');
                  const cmp = companies.find((c) => c.id === val);
                  if (cmp && !clientPic) setClientPic(cmp.picName);
                }}
                className={inputCls}
              >
                <option value="">-- Umum / Prospek --</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code ? `[${c.code}] ` : ''}{c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className={labelCls}>Cabang / Site</label>
              <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={inputCls}>
                <option value="">-- Opsional --</option>
                {companyBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>PIC Klien Penerima Penawaran</label>
              <input
                type="text"
                value={clientPic}
                onChange={(e) => setClientPic(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Disiapkan Oleh (Admin / Sales)</label>
              <input
                type="text"
                value={salesOrAdminName}
                onChange={(e) => setSalesOrAdminName(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                2. Rincian Barang &amp; Jasa Penawaran
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Pilih cepat dari master spare part (otomatis kalkulasi markup dasar) atau isi item jasa manual.
              </p>
            </div>
            <div className="text-base font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              Total Penawaran: {formatCurrencyIdr(totals.totalAmount)}
            </div>
          </div>

          {(activeCatalogItems.length > 0 || spareParts.length > 0) && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/50">
              {activeCatalogItems.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Master Katalog SKU:
                  </span>
                  <select
                    value=""
                    aria-label="Pilih dari Master Katalog SKU"
                    onChange={(e) => {
                      if (e.target.value) addFromCatalog(e.target.value);
                    }}
                    className="h-9 min-w-[240px] rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <option value="">+ Pilih Produk / Jasa SKU...</option>
                    {PRODUCT_CATALOG_CATEGORIES.map((cat) => {
                      const groupItems = activeCatalogItems.filter((c) => c.category === cat);
                      if (groupItems.length === 0) return null;
                      return (
                        <optgroup key={cat} label={cat}>
                          {groupItems.map((c) => (
                            <option key={c.id} value={c.id}>
                              [{c.sku}] {c.name} — {formatCurrencyIdr(c.sellingPrice)}
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>
                </div>
              )}

              {spareParts.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-600 dark:text-slate-400">
                    atau Spare Part:
                  </span>
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) addFromSparePart(e.target.value);
                    }}
                    className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <option value="">+ Pilih Spare Part Gudang...</option>
                    {spareParts.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        [{sp.partCode}] {sp.name} (Modal {formatCurrencyIdr(sp.unitPrice)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            {items.map((item) => (
              <div
                key={item.id}
                className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/40"
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-600">Kode SKU</label>
                    <input
                      type="text"
                      value={item.itemCode ?? ''}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, itemCode: e.target.value } : x))
                        )
                      }
                      placeholder="SKT-SW-001"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-600">Tipe</label>
                    <select
                      value={item.itemType}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) =>
                            x.id === item.id
                              ? { ...x, itemType: e.target.value as CommercialLineItemType }
                              : x
                          )
                        )
                      }
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      {COMMERCIAL_LINE_ITEM_TYPES.map((tp) => (
                        <option key={tp} value={tp}>
                          {tp}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Nama / Deskripsi Item
                    </label>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) =>
                            x.id === item.id
                              ? { ...x, description: e.target.value, productName: e.target.value }
                              : x
                          )
                        )
                      }
                      placeholder="Misal: SSD NVMe 512GB / Jasa Setup & Konfigurasi"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="mb-1 block text-xs font-medium text-slate-600">Qty</label>
                    <input
                      type="number"
                      min={1}
                      value={item.qty}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) =>
                            x.id === item.id ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x
                          )
                        )
                      }
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2 font-mono text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-600">Harga (Rp)</label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={item.unitPrice}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) =>
                            x.id === item.id
                              ? { ...x, unitPrice: Math.max(0, Number(e.target.value) || 0) }
                              : x
                          )
                        )
                      }
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 font-mono text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="flex items-end justify-end sm:col-span-1">
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                        className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 items-center gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-9">
                    <input
                      type="text"
                      value={item.specOrNote}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, specOrNote: e.target.value } : x))
                        )
                      }
                      placeholder="Spesifikasi / Catatan item (opsional: garansi, SLA, ruang lingkup...)"
                      className="h-8 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="text-right text-xs font-semibold tabular-nums text-zinc-700 sm:col-span-3 dark:text-zinc-300">
                    Subtotal: {formatCurrencyIdr(item.qty * item.unitPrice)}
                  </div>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setItems((prev) => [
                  ...prev,
                  {
                    id: generateId('qli'),
                    itemType: 'Jasa / Layanan',
                    itemCode: '',
                    productName: '',
                    description: '',
                    specOrNote: '',
                    qty: 1,
                    unit: '',
                    unitPrice: 0,
                  },
                ])
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Baris Penawaran
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-2 dark:border-zinc-800">
            <div>
              <label className={labelCls}>Diskon (Rp)</label>
              <input
                type="number"
                min={0}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Math.max(0, Number(e.target.value) || 0))}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrencyIdr(totals.subtotal)}</span>
              </div>
              {totals.disc > 0 && (
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Diskon</span>
                  <span className="tabular-nums">- {formatCurrencyIdr(totals.disc)}</span>
                </div>
              )}
              <div className="mt-1 flex justify-between font-semibold text-zinc-900 dark:text-zinc-50">
                <span>Total Penawaran</span>
                <span className="tabular-nums">{formatCurrencyIdr(totals.totalAmount)}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Syarat &amp; Ketentuan Penawaran</label>
              <textarea
                rows={2}
                value={termsAndConditions}
                onChange={(e) => setTermsAndConditions(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className={labelCls}>Catatan Internal</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan margin, estimasi pengerjaan, dll..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
          </div>
        </section>
      </form>
    </div>
  );
}

/* ============================================================================
 * 3. ADD / EDIT PURCHASE REQUEST PAGE (add_purchase_request)
 * ========================================================================== */
export function AddPurchaseRequestPage({
  initialPr,
  existingCount,
  existingNumbers = [],
  companies,
  projects,
  tickets,
  suppliers,
  spareParts,
  defaultCompanyId,
  currentUserId,
  currentUserName,
  currentUserRoleLabel,
  onSave,
  onCancel,
}: {
  initialPr: PurchaseRequest | null;
  existingCount: number;
  existingNumbers?: string[];
  companies: CompanyEntity[];
  projects: ServiceProject[];
  tickets: HelpdeskTicket[];
  suppliers: SupplierEntity[];
  spareParts: SparePartItem[];
  defaultCompanyId: string | null;
  currentUserId: string;
  currentUserName: string;
  currentUserRoleLabel: string;
  onSave: (
    data: Omit<PurchaseRequest, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onCancel: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const needDefault = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const defaultNum = formatSktDocumentNumber('PR', today, existingNumbers, 1);

  const [prNumber, setPrNumber] = useState(initialPr?.prNumber ?? defaultNum);
  const [isManualPrNum, setIsManualPrNum] = useState(Boolean(initialPr));
  const [requestDate, setRequestDate] = useState(initialPr?.requestDate ?? today);
  const [neededByDate, setNeededByDate] = useState(initialPr?.neededByDate ?? needDefault);
  const [departmentOrScope, setDepartmentOrScope] = useState(
    initialPr?.departmentOrScope ?? 'Operasional IT & Gudang'
  );
  const [companyId, setCompanyId] = useState<string>(
    initialPr?.companyId ?? defaultCompanyId ?? ''
  );
  const [linkedProjectId, setLinkedProjectId] = useState<string | null>(
    initialPr?.linkedProjectId ?? null
  );
  const [linkedTicketId, setLinkedTicketId] = useState<string | null>(
    initialPr?.linkedTicketId ?? null
  );
  const [supplierId, setSupplierId] = useState<string>(initialPr?.supplierId ?? '');
  const [preferredSupplierName, setPreferredSupplierName] = useState(
    initialPr?.preferredSupplierName ?? ''
  );
  const [urgency, setUrgency] = useState<PurchaseRequestUrgency>(initialPr?.urgency ?? 'Normal');
  const [status, setStatus] = useState<PurchaseRequestStatus>(
    initialPr?.status ?? 'Menunggu Approval Admin'
  );
  const [purpose, setPurpose] = useState(initialPr?.purpose ?? '');
  const [notes, setNotes] = useState(initialPr?.notes ?? '');
  const [items, setItems] = useState<PurchaseRequestItem[]>(
    initialPr?.items ?? [
      {
        id: generateId('pri'),
        partId: null,
        partCode: '',
        itemName: '',
        spec: '',
        qty: 1,
        unit: 'Unit',
        estimatedUnitPrice: 0,
      },
    ]
  );
  const [formError, setFormError] = useState<string | null>(null);

  const totalEstimate = useMemo(
    () =>
      items.reduce(
        (s, it) => s + Math.max(1, Number(it.qty) || 1) * Math.max(0, Number(it.estimatedUnitPrice) || 0),
        0
      ),
    [items]
  );

  const addMasterPart = (partId: string) => {
    const sp = spareParts.find((p) => p.id === partId);
    if (!sp) return;
    setItems((prev) => [
      ...prev,
      {
        id: generateId('pri'),
        partId: sp.id,
        partCode: sp.partCode,
        itemName: sp.name,
        spec: sp.brandModel,
        qty: Math.max(1, sp.minStock - sp.stockQty + 2),
        unit: sp.unit || 'Unit',
        estimatedUnitPrice: sp.unitPrice,
      },
    ]);
    if (!preferredSupplierName && sp.supplierName) {
      setPreferredSupplierName(sp.supplierName);
    }
  };

  const handleSubmit = (e: React.FormEvent, submitStatus?: PurchaseRequestStatus) => {
    e.preventDefault();
    if (!purpose.trim()) {
      setFormError('Tujuan pengajuan pembelian (Purchase Request) wajib diisi.');
      return;
    }
    const cleanItems = items
      .filter((it) => it.itemName.trim() || it.estimatedUnitPrice > 0)
      .map((it) => ({
        ...it,
        itemName: it.itemName.trim() || 'Barang / Spare Part',
        qty: Math.max(1, Number(it.qty) || 1),
        unit: it.unit.trim() || 'Unit',
        estimatedUnitPrice: Math.max(0, Number(it.estimatedUnitPrice) || 0),
      }));
    if (cleanItems.length === 0) {
      setFormError('Tambahkan minimal 1 item barang yang diajukan.');
      return;
    }

    const total = cleanItems.reduce((s, it) => s + it.qty * it.estimatedUnitPrice, 0);
    onSave(
      {
        prNumber: prNumber.trim() || defaultNum,
        requestDate,
        neededByDate,
        requesterUserId: initialPr?.requesterUserId ?? currentUserId,
        requesterName: initialPr?.requesterName ?? currentUserName,
        requesterRole: initialPr?.requesterRole ?? currentUserRoleLabel,
        departmentOrScope: departmentOrScope.trim(),
        companyId: companyId || null,
        linkedProjectId,
        linkedTicketId,
        supplierId: supplierId || null,
        preferredSupplierName: preferredSupplierName.trim(),
        urgency,
        status: submitStatus ?? status,
        purpose: purpose.trim(),
        items: cleanItems,
        totalEstimate: total,
        adminApprovedBy: initialPr?.adminApprovedBy ?? '',
        adminApprovedAt: initialPr?.adminApprovedAt ?? '',
        financeApprovedBy: initialPr?.financeApprovedBy ?? '',
        financeApprovedAt: initialPr?.financeApprovedAt ?? '',
        rejectionReason: initialPr?.rejectionReason ?? '',
        convertedTransactionId: initialPr?.convertedTransactionId ?? null,
        notes: notes.trim(),
      },
      initialPr?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form
        onSubmit={(e) => handleSubmit(e)}
        className="mx-auto max-w-5xl space-y-6 p-5 sm:p-6 lg:p-8"
      >
        <div className="flex flex-col gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={onCancel}
              aria-label="Kembali"
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">
                {initialPr
                  ? `Edit Purchase Request: ${initialPr.prNumber}`
                  : 'Ajukan Purchase Request (PR) Baru'}
              </h1>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Pengajuan pengadaan barang/spare part akan melalui verifikasi Staff Admin lalu persetujuan Divisi Finance.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={onCancel}
              className="h-10 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              Batal
            </button>
            {!initialPr && (
              <button
                type="button"
                onClick={(e) => handleSubmit(e, 'Draft')}
                className="h-10 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                Simpan Draft
              </button>
            )}
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-5 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
            >
              <Check className="h-4 w-4" />
              {initialPr ? 'Simpan Perubahan' : 'Ajukan ke Approval Admin'}
            </button>
          </div>
        </div>

        {formError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {formError}
          </div>
        )}

        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            1. Informasi Pengajuan &amp; Supplier Referensi
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Nomor PR *
                </label>
                {!initialPr && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsManualPrNum(false);
                      setPrNumber(formatSktDocumentNumber('PR', requestDate, existingNumbers, 1));
                    }}
                    className="text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
                  >
                    Auto
                  </button>
                )}
              </div>
              <input
                type="text"
                required
                value={prNumber}
                onChange={(e) => {
                  setIsManualPrNum(true);
                  setPrNumber(e.target.value);
                }}
                placeholder="PR-26120001-SKT"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Tanggal Pengajuan</label>
              <input
                type="date"
                value={requestDate}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  setRequestDate(nextDate);
                  if (!isManualPrNum && !initialPr && nextDate) {
                    setPrNumber(formatSktDocumentNumber('PR', nextDate, existingNumbers, 1));
                  }
                }}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Dibutuhkan Tanggal</label>
              <input
                type="date"
                value={neededByDate}
                onChange={(e) => setNeededByDate(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Tingkat Urgensi</label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as PurchaseRequestUrgency)}
                className={inputCls}
              >
                {PURCHASE_REQUEST_URGENCIES.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls}>Divisi / Unit Pemohon</label>
              <input
                type="text"
                value={departmentOrScope}
                onChange={(e) => setDepartmentOrScope(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Pilih Supplier Referensi</label>
              <select
                value={supplierId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSupplierId(id);
                  const sup = suppliers.find((s) => s.id === id);
                  if (sup) setPreferredSupplierName(sup.name);
                }}
                className={inputCls}
              >
                <option value="">-- Ketik Manual / Pilih Supplier --</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.categoryFocus})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Nama Supplier / Vendor Tujuan</label>
              <input
                type="text"
                value={preferredSupplierName}
                onChange={(e) => setPreferredSupplierName(e.target.value)}
                placeholder="Nama toko / distributor"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls}>Untuk Perusahaan Klien (Opsional)</label>
              <select
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
                className={inputCls}
              >
                <option value="">Stok Gudang / Internal</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code ? `[${c.code}] ` : ''}{c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Tautan Service Project (Opsional)</label>
              <select
                value={linkedProjectId ?? ''}
                onChange={(e) => setLinkedProjectId(e.target.value || null)}
                className={inputCls}
              >
                <option value="">-- Tidak Ditautkan --</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.projectCode}] {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Tautan Tiket Helpdesk (Opsional)</label>
              <select
                value={linkedTicketId ?? ''}
                onChange={(e) => setLinkedTicketId(e.target.value || null)}
                className={inputCls}
              >
                <option value="">-- Tidak Ditautkan --</option>
                {tickets.map((t) => (
                  <option key={t.id} value={t.id}>
                    [{t.ticketNumber}] {t.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelCls}>Tujuan &amp; Alasan Pengajuan Pembelian *</label>
            <textarea
              rows={2}
              required
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Jelaskan kebutuhan operasional, restock gudang, atau penggantian unit klien..."
              className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
            />
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              2. Daftar Barang &amp; Estimasi Anggaran
            </h2>
            <div className="text-base font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              Total Estimasi: {formatCurrencyIdr(totalEstimate)}
            </div>
          </div>

          {spareParts.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-600 dark:text-slate-400">Pilih dari Master Spare Part:</span>
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) addMasterPart(e.target.value);
                }}
                className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
              >
                <option value="">+ Tambah Barang dari Stok Gudang...</option>
                {spareParts.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    [{sp.partCode}] {sp.name} (Sisa {sp.stockQty} · Min {sp.minStock})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-2.5">
            {items.map((item) => (
              <div
                key={item.id}
                className="grid grid-cols-1 gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 sm:grid-cols-12 dark:border-zinc-800 dark:bg-zinc-950/40"
              >
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600">Kode SKU</label>
                  <input
                    type="text"
                    value={item.partCode}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, partCode: e.target.value } : x))
                      )
                    }
                    placeholder="SPR-001"
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-medium text-slate-600">Nama Barang / Part</label>
                  <input
                    type="text"
                    value={item.itemName}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, itemName: e.target.value } : x))
                      )
                    }
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600">Spesifikasi / Merek</label>
                  <input
                    type="text"
                    value={item.spec}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, spec: e.target.value } : x))
                      )
                    }
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="mb-1 block text-xs font-medium text-slate-600">Qty</label>
                  <input
                    type="number"
                    min={1}
                    value={item.qty}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) =>
                          x.id === item.id ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x
                        )
                      )
                    }
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2 font-mono text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="mb-1 block text-xs font-medium text-slate-600">Satuan</label>
                  <input
                    type="text"
                    value={item.unit}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, unit: e.target.value } : x))
                      )
                    }
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600">Est. Harga (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={item.estimatedUnitPrice}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) =>
                          x.id === item.id
                            ? { ...x, estimatedUnitPrice: Math.max(0, Number(e.target.value) || 0) }
                            : x
                        )
                      )
                    }
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2 font-mono text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                  />
                </div>
                <div className="flex items-end justify-end sm:col-span-1">
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                      className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                setItems((prev) => [
                  ...prev,
                  {
                    id: generateId('pri'),
                    partId: null,
                    partCode: '',
                    itemName: '',
                    spec: '',
                    qty: 1,
                    unit: 'Unit',
                    estimatedUnitPrice: 0,
                  },
                ])
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Barang Manual
            </button>
          </div>

          <div>
            <label className={labelCls}>Catatan Tambahan Pengadaan</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan pengiriman, syarat garansi supplier, atau referensi link..."
              className={inputCls}
            />
          </div>
        </section>
      </form>
    </div>
  );
}
