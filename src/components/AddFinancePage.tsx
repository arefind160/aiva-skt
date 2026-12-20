import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Plus, Trash2 } from 'lucide-react';
import {
  ClientBranch,
  CompanyEntity,
  FINANCE_BOP_CATEGORIES,
  FINANCE_PAYMENT_METHODS,
  FINANCE_PAYMENT_STATUSES,
  FINANCE_TRANSACTION_TYPES,
  FinanceAccount,
  FinanceBopCategory,
  FinanceLineItem,
  FinancePaymentMethod,
  FinancePaymentStatus,
  FinanceTransaction,
  FinanceTransactionType,
  MaintenanceRecord,
  ServiceProject,
  ServiceReport,
} from '../types/vault';
import { formatCurrencyIdr, generateId } from '../utils/storage';
import { formatSktDocumentNumber } from '../utils/sktLetterhead';

const inputCls =
  'h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder-zinc-500';
const labelCls = 'mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400';

const BOP_PRESETS: string[] = [
  'BBM / Transport Kunjungan',
  'Tol & Parkir',
  'Uang Makan & Harian Teknisi',
  'Penginapan / Akomodasi',
  'Material Consumable (Kabel/Thermal/ATK)',
  'Ekspedisi / Kurir',
];

function getDefaultRecordPrefix(
  type: FinanceTransactionType,
  count: number,
  dateStr?: string,
  existingInvoiceNumbers: string[] = []
): string {
  const cleanDate = (dateStr || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const year = cleanDate.slice(0, 4) || String(new Date().getFullYear());
  const seq = String(count + 1).padStart(3, '0');
  if (type === 'BOP Kunjungan') return `BOP-${year}-${seq}`;
  if (type === 'Pemasukan / Tagihan Klien') {
    return formatSktDocumentNumber('INV', cleanDate, existingInvoiceNumbers, 1);
  }
  return `OPS-${year}-${seq}`;
}

export function AddFinancePage({
  initialTransaction,
  defaultType = 'BOP Kunjungan',
  existingCount,
  existingInvoiceNumbers = [],
  companies,
  branches,
  projects,
  maintenanceRecords,
  reports,
  accounts = [],
  defaultCompanyId,
  restrictToBopOnly = false,
  onSave,
  onCancel,
}: {
  initialTransaction: FinanceTransaction | null;
  defaultType?: FinanceTransactionType;
  existingCount: number;
  existingInvoiceNumbers?: string[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  projects: ServiceProject[];
  maintenanceRecords: MaintenanceRecord[];
  reports: ServiceReport[];
  accounts?: FinanceAccount[];
  defaultCompanyId: string | null;
  restrictToBopOnly?: boolean;
  onSave: (
    data: Omit<FinanceTransaction, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onCancel: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const startType: FinanceTransactionType = restrictToBopOnly
    ? 'BOP Kunjungan'
    : (initialTransaction?.type ?? defaultType);

  const [type, setType] = useState<FinanceTransactionType>(startType);
  const [recordNumber, setRecordNumber] = useState(
    initialTransaction?.recordNumber ??
      getDefaultRecordPrefix(startType, existingCount, today, existingInvoiceNumbers)
  );
  const [isManualRecordNum, setIsManualRecordNum] = useState(Boolean(initialTransaction));
  const [transactionDate, setTransactionDate] = useState(
    initialTransaction?.transactionDate ?? today
  );
  const [category, setCategory] = useState<FinanceBopCategory>(
    initialTransaction?.category ??
      (startType === 'Pemasukan / Tagihan Klien'
        ? 'Tagihan Jasa / Project'
        : startType === 'Operasional Umum'
          ? 'Langganan Tool & Sistem'
          : 'Transport & BBM')
  );
  const [title, setTitle] = useState(initialTransaction?.title ?? '');
  const [companyId, setCompanyId] = useState<string>(
    initialTransaction?.companyId ?? defaultCompanyId ?? ''
  );
  const [branchId, setBranchId] = useState<string>(initialTransaction?.branchId ?? '');
  const [linkedProjectId, setLinkedProjectId] = useState<string | null>(
    initialTransaction?.linkedProjectId ?? null
  );
  const [linkedMaintenanceId, setLinkedMaintenanceId] = useState<string | null>(
    initialTransaction?.linkedMaintenanceId ?? null
  );
  const [linkedReportId, setLinkedReportId] = useState<string | null>(
    initialTransaction?.linkedReportId ?? null
  );
  const [picOrTechnician, setPicOrTechnician] = useState(
    initialTransaction?.picOrTechnician ?? ''
  );
  const [isBillableToClient, setIsBillableToClient] = useState<boolean>(
    initialTransaction?.isBillableToClient ?? startType === 'Pemasukan / Tagihan Klien'
  );
  const [paymentMethod, setPaymentMethod] = useState<FinancePaymentMethod>(
    initialTransaction?.paymentMethod ??
      (startType === 'BOP Kunjungan' ? 'Reimburse Teknisi' : 'Transfer Bank')
  );
  const [paymentStatus, setPaymentStatus] = useState<FinancePaymentStatus>(
    initialTransaction?.paymentStatus ??
      (startType === 'Pemasukan / Tagihan Klien' ? 'Menunggu Pembayaran' : 'Diajukan')
  );
  const defaultAccountId = useMemo(
    () =>
      accounts.find((a) => a.isDefault && a.isActive)?.id ??
      accounts.find((a) => a.isActive)?.id ??
      '',
    [accounts]
  );
  const [bankAccountId, setBankAccountId] = useState<string>(
    initialTransaction?.bankAccountId ?? defaultAccountId
  );
  const [items, setItems] = useState<FinanceLineItem[]>(
    initialTransaction?.items ?? [
      {
        id: generateId('fli'),
        description:
          startType === 'BOP Kunjungan'
            ? 'Transport / BBM Kunjungan'
            : startType === 'Pemasukan / Tagihan Klien'
              ? 'Jasa Layanan / Pelaksanaan IT'
              : 'Pengeluaran Operasional',
        qty: 1,
        unitAmount: 0,
      },
    ]
  );
  const [notes, setNotes] = useState(initialTransaction?.notes ?? '');
  const [formError, setFormError] = useState<string | null>(null);

  const companyBranches = useMemo(
    () => (companyId ? branches.filter((b) => b.companyId === companyId) : branches),
    [branches, companyId]
  );

  const computedTotal = useMemo(
    () => items.reduce((sum, it) => sum + Number(it.qty || 0) * Number(it.unitAmount || 0), 0),
    [items]
  );

  const handleTypeChange = (nextType: FinanceTransactionType) => {
    setType(nextType);
    if (!initialTransaction) {
      if (!isManualRecordNum) {
        setRecordNumber(
          getDefaultRecordPrefix(nextType, existingCount, transactionDate, existingInvoiceNumbers)
        );
      }
      if (nextType === 'Pemasukan / Tagihan Klien') {
        setCategory('Tagihan Jasa / Project');
        setIsBillableToClient(true);
        setPaymentMethod('Transfer Bank');
        setPaymentStatus('Menunggu Pembayaran');
      } else if (nextType === 'BOP Kunjungan') {
        setCategory('Transport & BBM');
        setIsBillableToClient(false);
        setPaymentMethod('Reimburse Teknisi');
        setPaymentStatus('Diajukan');
      } else {
        setCategory('Langganan Tool & Sistem');
        setIsBillableToClient(false);
        setPaymentMethod('Transfer Bank');
        setPaymentStatus('Lunas');
      }
    }
  };

  const handlePrefillProject = (projectId: string) => {
    setLinkedProjectId(projectId || null);
    const prj = projects.find((p) => p.id === projectId);
    if (!prj) return;
    setLinkedMaintenanceId(null);
    if (prj.companyId) setCompanyId(prj.companyId);
    if (!picOrTechnician) setPicOrTechnician(prj.leadTechnician || prj.clientPic || '');
    if (!title.trim()) {
      setTitle(
        type === 'Pemasukan / Tagihan Klien'
          ? `Tagihan Jasa ${prj.title}`
          : `BOP Kunjungan ${prj.title}`
      );
    }
  };

  const handlePrefillMaintenance = (maintenanceId: string) => {
    setLinkedMaintenanceId(maintenanceId || null);
    const rec = maintenanceRecords.find((m) => m.id === maintenanceId);
    if (!rec) return;
    setLinkedProjectId(null);
    if (rec.companyId) setCompanyId(rec.companyId);
    if (!picOrTechnician) setPicOrTechnician(rec.technician || '');
    if (!title.trim()) {
      setTitle(
        type === 'Pemasukan / Tagihan Klien'
          ? `Tagihan Maintenance: ${rec.title}`
          : `BOP Kunjungan: ${rec.title}`
      );
    }
  };

  const handlePrefillReport = (reportId: string) => {
    setLinkedReportId(reportId || null);
    const rpt = reports.find((r) => r.id === reportId);
    if (!rpt) return;
    if (rpt.companyId) setCompanyId(rpt.companyId);
    if (rpt.branchId) setBranchId(rpt.branchId);
    if (!picOrTechnician) setPicOrTechnician(rpt.technician || '');
    if (rpt.linkedProjectId) setLinkedProjectId(rpt.linkedProjectId);
    if (rpt.linkedMaintenanceId) setLinkedMaintenanceId(rpt.linkedMaintenanceId);
    if (!title.trim()) {
      setTitle(
        type === 'Pemasukan / Tagihan Klien'
          ? `Tagihan Pekerjaan (${rpt.reportNumber})`
          : `BOP Kunjungan (${rpt.reportNumber}): ${rpt.title}`
      );
    }
  };

  const addItemRow = (description = '') => {
    setItems((prev) => [
      ...prev,
      { id: generateId('fli'), description, qty: 1, unitAmount: 0 },
    ]);
  };

  const updateItem = (id: string, patch: Partial<FinanceLineItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Judul / keterangan transaksi wajib diisi.');
      return;
    }
    const cleanItems = items
      .filter((it) => it.description.trim() || it.unitAmount > 0)
      .map((it) => ({
        ...it,
        description: it.description.trim() || category,
        qty: Math.max(1, Number(it.qty) || 1),
        unitAmount: Math.max(0, Number(it.unitAmount) || 0),
      }));

    if (cleanItems.length === 0) {
      setFormError('Tambahkan minimal 1 rincian item biaya atau nominal.');
      return;
    }

    const finalTotal = cleanItems.reduce((s, it) => s + it.qty * it.unitAmount, 0);
    setFormError(null);

    onSave(
      {
        recordNumber:
          recordNumber.trim() ||
          getDefaultRecordPrefix(type, existingCount, transactionDate, existingInvoiceNumbers),
        transactionDate,
        type,
        category,
        title: title.trim(),
        companyId: companyId || null,
        branchId: branchId || null,
        linkedProjectId,
        linkedMaintenanceId,
        linkedReportId,
        picOrTechnician: picOrTechnician.trim(),
        isBillableToClient,
        paymentStatus,
        paymentMethod,
        bankAccountId: bankAccountId || null,
        items: cleanItems,
        totalAmount: finalTotal,
        notes: notes.trim(),
      },
      initialTransaction?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form
        onSubmit={handleSubmit}
        className="mx-auto max-w-5xl space-y-6 p-5 sm:p-6 lg:p-8"
      >
        <div className="flex flex-col gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={onCancel}
              aria-label="Kembali"
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">
                {initialTransaction
                  ? `Edit Transaksi: ${initialTransaction.recordNumber}`
                  : 'Catat BOP Kunjungan / Transaksi Kas'}
              </h1>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Rinci biaya operasional pelaksanaan kunjungan (BBM, tol, makan, material) atau catat tagihan jasa klien dan pengeluaran umum.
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
              {initialTransaction ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </div>

        {formError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {formError}
          </div>
        )}

        {/* Section 1: Jenis & Tautan Pekerjaan */}
        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            1. Jenis Transaksi &amp; Tautan Pekerjaan
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className={labelCls}>Jenis Transaksi</label>
              <select
                value={type}
                disabled={restrictToBopOnly}
                onChange={(e) => handleTypeChange(e.target.value as FinanceTransactionType)}
                className={`${inputCls} ${restrictToBopOnly ? 'cursor-not-allowed bg-zinc-100 dark:bg-zinc-900' : ''}`}
              >
                {(restrictToBopOnly ? (['BOP Kunjungan'] as FinanceTransactionType[]) : FINANCE_TRANSACTION_TYPES).map((tp) => (
                  <option key={tp} value={tp}>
                    {tp}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Nomor Voucher / Ref
                </label>
                {!initialTransaction && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsManualRecordNum(false);
                      setRecordNumber(
                        getDefaultRecordPrefix(
                          type,
                          existingCount,
                          transactionDate,
                          existingInvoiceNumbers
                        )
                      );
                    }}
                    className="text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
                  >
                    Auto
                  </button>
                )}
              </div>
              <input
                type="text"
                value={recordNumber}
                onChange={(e) => {
                  setIsManualRecordNum(true);
                  setRecordNumber(e.target.value);
                }}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className={labelCls}>Tanggal Transaksi</label>
              <input
                type="date"
                value={transactionDate}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  setTransactionDate(nextDate);
                  if (!isManualRecordNum && !initialTransaction && nextDate) {
                    setRecordNumber(
                      getDefaultRecordPrefix(type, existingCount, nextDate, existingInvoiceNumbers)
                    );
                  }
                }}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className={labelCls}>Kategori Biaya / Pemasukan</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FinanceBopCategory)}
                className={inputCls}
              >
                {FINANCE_BOP_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label className={labelCls}>Judul / Keterangan Transaksi *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Misal: BOP Kunjungan Maintenance Server Cabang Bandung"
                className={inputCls}
              />
            </div>

            <div className="sm:col-span-3">
              <label className={labelCls}>Perusahaan Klien</label>
              <select
                value={companyId}
                onChange={(e) => {
                  setCompanyId(e.target.value);
                  setBranchId('');
                }}
                className={inputCls}
              >
                <option value="">Internal / Umum</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code ? `[${c.code}] ` : ''}
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className={labelCls}>Lokasi / Cabang Klien</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Opsional --</option>
                {companyBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} {b.city ? `(${b.city})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-3 dark:border-zinc-800">
            <div>
              <label className={labelCls}>Tautkan Service Project (Opsional)</label>
              <select
                value={linkedProjectId ?? ''}
                onChange={(e) => handlePrefillProject(e.target.value)}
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
              <label className={labelCls}>Tautkan Maintenance (Opsional)</label>
              <select
                value={linkedMaintenanceId ?? ''}
                onChange={(e) => handlePrefillMaintenance(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Tidak Ditautkan --</option>
                {maintenanceRecords.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({m.scheduledDate || '-'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Tautkan Berita Acara / Report (Opsional)</label>
              <select
                value={linkedReportId ?? ''}
                onChange={(e) => handlePrefillReport(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Tidak Ditautkan --</option>
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    [{r.reportNumber}] {r.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Section 2: Rincian Item BOP / Biaya */}
        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                2. Rincian Komponen Biaya &amp; Perhitungan Total
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Tambahkan setiap pos pengeluaran (BBM, tol, makan, parkir, atau nilai tagihan jasa) agar total terhitung otomatis.
              </p>
            </div>
            <div className="text-base font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              Total: {formatCurrencyIdr(computedTotal)}
            </div>
          </div>

          {type === 'BOP Kunjungan' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-600 dark:text-slate-400">Tambah cepat pos BOP:</span>
              {BOP_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => addItemRow(preset)}
                  className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  + {preset}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2.5">
            {items.map((item) => {
              const subtotal = (Number(item.qty) || 0) * (Number(item.unitAmount) || 0);
              return (
                <div
                  key={item.id}
                  className="grid grid-cols-1 gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 sm:grid-cols-12 dark:border-zinc-800 dark:bg-zinc-950/40"
                >
                  <div className="sm:col-span-5">
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Keterangan Item / Pos Biaya
                    </label>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => updateItem(item.id, { description: e.target.value })}
                      placeholder="Contoh: BBM Pertamax PP / Uang Makan 2 Teknisi"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Qty / Hari
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={item.qty}
                      onChange={(e) =>
                        updateItem(item.id, { qty: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 font-mono text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Nominal Satuan (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={item.unitAmount}
                      onChange={(e) =>
                        updateItem(item.id, {
                          unitAmount: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 font-mono text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="flex flex-col justify-end sm:col-span-2">
                    <div className="text-xs text-slate-600">Subtotal</div>
                    <div className="flex h-9 items-center text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {formatCurrencyIdr(subtotal)}
                    </div>
                  </div>
                  <div className="flex items-end justify-end sm:col-span-1">
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        title="Hapus baris"
                        className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => addItemRow('')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Baris Item Biaya
            </button>
          </div>
        </section>

        {/* Section 3: Status Pembayaran, Teknisi & Pembebanan */}
        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            3. Status Pembayaran, Teknisi &amp; Pembebanan
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={labelCls}>Teknisi Pelaksana / PIC</label>
              <input
                type="text"
                value={picOrTechnician}
                onChange={(e) => setPicOrTechnician(e.target.value)}
                placeholder="Nama teknisi atau PIC finance"
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Metode Pembayaran</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as FinancePaymentMethod)}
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
              <label className={labelCls}>Rekening / Sumber Kas</label>
              <select
                value={bankAccountId}
                onChange={(e) => setBankAccountId(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Belum Ditentukan --</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.bankName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Status Pembayaran / Reimburse</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as FinancePaymentStatus)}
                className={inputCls}
              >
                {FINANCE_PAYMENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-200">
            <input
              type="checkbox"
              checked={isBillableToClient}
              onChange={(e) => setIsBillableToClient(e.target.checked)}
              className="rounded border-zinc-300 accent-brand-500 text-brand-500"
            />
            Biaya ini ditagihkan / dibebankan ke Perusahaan Klien (Rebillable / Tagihan)
          </label>

          <div>
            <label className={labelCls}>Catatan / Referensi Struk &amp; Bukti</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nomor rekening tujuan reimburse, catatan nota BBM/tol, atau keterangan termin..."
              className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
            />
          </div>
        </section>
      </form>
    </div>
  );
}
