import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Plus, Trash2 } from 'lucide-react';
import {
  BRANCH_SITE_TYPES,
  BranchSiteType,
  COMPANY_STATUSES,
  CONTACT_ESCALATION_LEVELS,
  CONTRACT_STATUSES,
  CONTRACT_TYPES,
  ClientBranch,
  ClientContact,
  CompanyEntity,
  CompanyStatus,
  ContactEscalationLevel,
  ContractStatus,
  ContractType,
  HelpdeskTicket,
  KnowledgeArticle,
  MAINTENANCE_STATUSES,
  MAINTENANCE_TYPES,
  MaintenanceRecord,
  MaintenanceStatus,
  MaintenanceType,
  ManagedServiceContract,
  PROJECT_STATUSES,
  PartInboundLog,
  PartReplacementLog,
  PartUsageItem,
  ProductCatalogItem,
  ProjectStatus,
  ProjectTaskItem,
  SPARE_PART_CATEGORIES,
  ServiceProject,
  SparePartCategory,
  SparePartItem,
  StockOpnameRecord,
  SupplierEntity,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  VaultEntry,
  VendorContract,
} from '../types/vault';
import { addMonthsToIsoDate, formatCurrencyIdr, generateId } from '../utils/storage';

const inputCls =
  'h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder-zinc-500';
const labelCls = 'mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400';

function PageHeader({
  title,
  subtitle,
  submitLabel,
  onCancel,
}: {
  title: string;
  subtitle: string;
  submitLabel: string;
  onCancel: () => void;
}) {
  return (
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
            {title}
          </h1>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{subtitle}</p>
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
          {submitLabel}
        </button>
      </div>
    </div>
  );
}

/* 1. TAMBAH / EDIT PERUSAHAAN */
export function AddCompanyPage({
  initialCompany,
  onSave,
  onCancel,
}: {
  initialCompany: CompanyEntity | null;
  onSave: (data: Omit<CompanyEntity, 'id' | 'createdAt'>, existingId?: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initialCompany?.name ?? '');
  const [code, setCode] = useState(initialCompany?.code ?? '');
  const [industry, setIndustry] = useState(initialCompany?.industry ?? '');
  const [status, setStatus] = useState<CompanyStatus>(initialCompany?.status ?? 'Aktif');
  const [accountManager, setAccountManager] = useState(initialCompany?.accountManager ?? '');
  const [picName, setPicName] = useState(initialCompany?.picName ?? '');
  const [picContact, setPicContact] = useState(initialCompany?.picContact ?? '');
  const [address, setAddress] = useState(initialCompany?.address ?? '');
  const [notes, setNotes] = useState(initialCompany?.notes ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave(
      {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        industry: industry.trim(),
        status,
        accountManager: accountManager.trim(),
        picName: picName.trim(),
        picContact: picContact.trim(),
        address: address.trim(),
        notes: notes.trim(),
      },
      initialCompany?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6 p-5 sm:p-6 lg:p-8">
        <PageHeader
          title={initialCompany ? `Edit Klien: ${initialCompany.name}` : 'Tambah Perusahaan Klien'}
          subtitle="Daftarkan perusahaan klien baru untuk mencatat cabang, kontak PIC, aset, pengeluaran spare part, maintenance, project, dan tiket helpdesk."
          submitLabel={initialCompany ? 'Simpan Perubahan' : 'Simpan Perusahaan Klien'}
          onCancel={onCancel}
        />

        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="sm:col-span-2">
            <label className={labelCls}>Nama Perusahaan Klien *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: PT Nusantara Logistik Tbk"
              className={inputCls}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Kode Entitas</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="NLT-HQ"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Status Klien</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as CompanyStatus)}
              className={inputCls}
            >
              {COMPANY_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Bidang / Industri</label>
            <input
              type="text"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="Logistik, Manufaktur, Ritel..."
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Account Manager Internal</label>
            <input
              type="text"
              value={accountManager}
              onChange={(e) => setAccountManager(e.target.value)}
              placeholder="Nama AM / Lead IT"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>PIC Utama</label>
            <input
              type="text"
              value={picName}
              onChange={(e) => setPicName(e.target.value)}
              placeholder="Nama & jabatan penanggung jawab"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Kontak PIC</label>
            <input
              type="text"
              value={picContact}
              onChange={(e) => setPicContact(e.target.value)}
              placeholder="Nomor telepon / email"
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Alamat Kantor</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Alamat lengkap operasional"
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Catatan Tambahan</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan struktur IT atau ketentuan khusus perusahaan..."
              className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
            />
          </div>
        </div>
      </form>
    </div>
  );
}

/* 2. TAMBAH / EDIT MASTER SPARE PART (GUDANG MANDIRI + SUPPLIER) */
export function AddSparePartPage({
  initialPart,
  suppliers = [],
  onSave,
  onCancel,
}: {
  initialPart: SparePartItem | null;
  suppliers?: SupplierEntity[];
  onSave: (data: Omit<SparePartItem, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => void;
  onCancel: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [partCode, setPartCode] = useState(initialPart?.partCode ?? '');
  const [name, setName] = useState(initialPart?.name ?? '');
  const [category, setCategory] = useState<SparePartCategory>(
    initialPart?.category ?? 'Komputer & Server'
  );
  const [brandModel, setBrandModel] = useState(initialPart?.brandModel ?? '');
  const [unit, setUnit] = useState(initialPart?.unit ?? 'Pcs');
  const [stockQty, setStockQty] = useState(String(initialPart?.stockQty ?? 1));
  const [minStock, setMinStock] = useState(String(initialPart?.minStock ?? 2));
  const [location, setLocation] = useState(initialPart?.location ?? '');
  const [unitPrice, setUnitPrice] = useState(String(initialPart?.unitPrice ?? 0));

  const [supplierName, setSupplierName] = useState(initialPart?.supplierName ?? '');
  const [supplierContact, setSupplierContact] = useState(initialPart?.supplierContact ?? '');
  const [supplierInvoice, setSupplierInvoice] = useState(initialPart?.supplierInvoice ?? '');
  const [purchaseDate, setPurchaseDate] = useState(initialPart?.purchaseDate ?? today);
  const [supplierWarrantyMonths, setSupplierWarrantyMonths] = useState(
    String(initialPart?.supplierWarrantyMonths ?? 12)
  );
  const [supplierWarrantyExpiry, setSupplierWarrantyExpiry] = useState(
    initialPart?.supplierWarrantyExpiry ?? addMonthsToIsoDate(today, 12)
  );
  const [notes, setNotes] = useState(initialPart?.notes ?? '');

  const handlePurchaseDateOrWarrantyChange = (nextDate: string, nextMonths: string) => {
    setPurchaseDate(nextDate);
    setSupplierWarrantyMonths(nextMonths);
    const monthsNum = Number(nextMonths);
    if (nextDate && Number.isFinite(monthsNum) && monthsNum > 0) {
      setSupplierWarrantyExpiry(addMonthsToIsoDate(nextDate, monthsNum));
    } else if (!monthsNum) {
      setSupplierWarrantyExpiry('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave(
      {
        partCode: partCode.trim().toUpperCase() || `SPR-${Date.now().toString().slice(-4)}`,
        name: name.trim(),
        category,
        brandModel: brandModel.trim(),
        unit: unit.trim() || 'Pcs',
        stockQty: Math.max(0, Number(stockQty) || 0),
        minStock: Math.max(0, Number(minStock) || 0),
        location: location.trim(),
        unitPrice: Math.max(0, Number(unitPrice) || 0),
        supplierName: supplierName.trim(),
        supplierContact: supplierContact.trim(),
        supplierInvoice: supplierInvoice.trim(),
        purchaseDate,
        supplierWarrantyMonths: Math.max(0, Number(supplierWarrantyMonths) || 0),
        supplierWarrantyExpiry,
        notes: notes.trim(),
      },
      initialPart?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-6 p-5 sm:p-6 lg:p-8">
        <PageHeader
          title={initialPart ? `Pengaturan Stok Gudang: ${initialPart.name}` : 'Tambah Item Gudang'}
          subtitle="Atur lokasi rak, batas minimum stok, serta referensi supplier gudang. Pembuatan master item & SKU terpusat di Master Katalog SKU."
          submitLabel={initialPart ? 'Simpan Pengaturan Stok' : 'Simpan ke Stok Gudang'}
          onCancel={onCancel}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:grid-cols-2 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="sm:col-span-2">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Spesifikasi Komponen &amp; Persediaan
              </h2>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Nama Komponen / Spare Part *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: SSD NVMe 512GB atau Printhead Epson L3110"
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Kode SKU / Part</label>
              <input
                type="text"
                value={partCode}
                onChange={(e) => setPartCode(e.target.value)}
                placeholder="SPR-STR-001"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Kategori Komponen</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SparePartCategory)}
                className={inputCls}
              >
                {SPARE_PART_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Merek / Tipe Kompatibel</label>
              <input
                type="text"
                value={brandModel}
                onChange={(e) => setBrandModel(e.target.value)}
                placeholder="Samsung / Kingston / HP / Epson"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Harga Modal Beli Satuan (IDR)</label>
              <input
                type="number"
                min={0}
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className={`${inputCls} font-mono`}
              />
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Referensi HPP stok masuk gudang (harga jual diinput terpisah saat barang keluar).
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:col-span-2">
              <div>
                <label className={labelCls}>Jumlah Stok</label>
                <input
                  type="number"
                  min={0}
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Batas Min.</label>
                <input
                  type="number"
                  min={0}
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Satuan</label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="Pcs / Unit"
                  className={inputCls}
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Lokasi Rak / Gudang Internal</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Gudang Internal · Rak A2"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Catatan</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Data Supplier &amp; Garansi dari Supplier
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Informasi toko/distributor asal dan masa berlaku garansi supplier untuk klaim RMA jika komponen bermasalah.
            </p>
            {suppliers.length > 0 && (
              <div>
                <label className={labelCls}>Pilih Supplier Terdaftar (Isi Otomatis)</label>
                <select
                  value=""
                  onChange={(e) => {
                    const found = suppliers.find((s) => s.id === e.target.value);
                    if (found) {
                      setSupplierName(found.name);
                      setSupplierContact(
                        [found.phone, found.picName].filter(Boolean).join(' · ')
                      );
                    }
                  }}
                  className={inputCls}
                >
                  <option value="">-- Pilih dari Direktori Supplier --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.code}] {s.name} ({s.categoryFocus})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className={labelCls}>Nama Supplier / Distributor</label>
              <input
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="Contoh: PT Metrodata / CV Jaya Komputindo"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Kontak / Sales Supplier</label>
              <input
                type="text"
                value={supplierContact}
                onChange={(e) => setSupplierContact(e.target.value)}
                placeholder="Nomor telp / WhatsApp / PIC supplier"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>No. Nota / Invoice Pembelian</label>
              <input
                type="text"
                value={supplierInvoice}
                onChange={(e) => setSupplierInvoice(e.target.value)}
                placeholder="INV-2026-XXXX"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Tanggal Pembelian</label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) =>
                    handlePurchaseDateOrWarrantyChange(e.target.value, supplierWarrantyMonths)
                  }
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Garansi Supplier (Bulan)</label>
                <input
                  type="number"
                  min={0}
                  value={supplierWarrantyMonths}
                  onChange={(e) =>
                    handlePurchaseDateOrWarrantyChange(purchaseDate, e.target.value)
                  }
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>Tanggal Berakhir Garansi Supplier</label>
              <input
                type="date"
                value={supplierWarrantyExpiry}
                onChange={(e) => setSupplierWarrantyExpiry(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

/* 3. TAMBAH / EDIT MAINTENANCE */
export function AddMaintenancePage({
  initialRecord,
  prefillRecord,
  companies,
  entries,
  spareParts,
  defaultCompanyId,
  onSave,
  onCancel,
}: {
  initialRecord: MaintenanceRecord | null;
  prefillRecord?: Partial<MaintenanceRecord> | null;
  companies: CompanyEntity[];
  entries: VaultEntry[];
  spareParts: SparePartItem[];
  defaultCompanyId: string | null;
  onSave: (data: Omit<MaintenanceRecord, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => void;
  onCancel: () => void;
}) {
  const seed = initialRecord ?? prefillRecord ?? null;
  const [companyId, setCompanyId] = useState<string | null>(
    seed?.companyId !== undefined ? seed.companyId : defaultCompanyId ?? companies[0]?.id ?? null
  );
  const [assetEntryId, setAssetEntryId] = useState<string | null>(seed?.assetEntryId ?? null);
  const [title, setTitle] = useState(seed?.title ?? '');
  const [maintenanceType, setMaintenanceType] = useState<MaintenanceType>(
    seed?.maintenanceType ?? 'Korektif / Perbaikan'
  );
  const [status, setStatus] = useState<MaintenanceStatus>(seed?.status ?? 'Proses');
  const [scheduledDate, setScheduledDate] = useState(
    seed?.scheduledDate ?? new Date().toISOString().slice(0, 10)
  );
  const [completedDate, setCompletedDate] = useState(seed?.completedDate ?? '');
  const [technician, setTechnician] = useState(seed?.technician ?? '');
  const [vendorOrInternal, setVendorOrInternal] = useState<'Tim Internal' | 'Vendor Eksternal'>(
    seed?.vendorOrInternal ?? 'Tim Internal'
  );
  const [cost, setCost] = useState(String(seed?.cost ?? 0));
  const [diagnosis, setDiagnosis] = useState(seed?.diagnosis ?? '');
  const [resolutionNotes, setResolutionNotes] = useState(seed?.resolutionNotes ?? '');
  const [usedParts, setUsedParts] = useState<PartUsageItem[]>(seed?.usedParts ?? []);
  const [pickPartId, setPickPartId] = useState('');
  const [pickPartQty, setPickPartQty] = useState('1');

  const assetChoices = useMemo(() => {
    return entries.filter((e) => !companyId || e.companyId === companyId);
  }, [entries, companyId]);

  const handleAddUsedPart = () => {
    if (!pickPartId) return;
    const part = spareParts.find((p) => p.id === pickPartId);
    if (!part) return;
    const qty = Math.max(1, Number(pickPartQty) || 1);
    setUsedParts((prev) => {
      const existing = prev.find((u) => u.partId === part.id);
      if (existing) {
        return prev.map((u) => (u.partId === part.id ? { ...u, qty: u.qty + qty } : u));
      }
      return [...prev, { partId: part.id, partName: part.name, qty }];
    });
    setPickPartId('');
    setPickPartQty('1');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave(
      {
        companyId,
        assetEntryId,
        managedContractId: seed?.managedContractId ?? null,
        managedVisitId: seed?.managedVisitId ?? null,
        title: title.trim(),
        maintenanceType,
        status,
        scheduledDate,
        completedDate,
        technician: technician.trim(),
        vendorOrInternal,
        cost: Math.max(0, Number(cost) || 0),
        usedParts,
        diagnosis: diagnosis.trim(),
        resolutionNotes: resolutionNotes.trim(),
      },
      initialRecord?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-6 p-5 sm:p-6 lg:p-8">
        <PageHeader
          title={initialRecord ? `Edit Maintenance: ${initialRecord.title}` : 'Tambah Catatan Maintenance / Perbaikan'}
          subtitle="Hubungkan dengan perangkat aset dan komponen spare part yang dipakai (stok otomatis terpotong saat disimpan)."
          submitLabel={initialRecord ? 'Simpan Perubahan' : 'Simpan Maintenance'}
          onCancel={onCancel}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:grid-cols-2 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="sm:col-span-2">
              <label className={labelCls}>Judul Pekerjaan / Perbaikan *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Penggantian SSD & Instalasi Ulang PC Finance"
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Tipe Maintenance</label>
              <select
                value={maintenanceType}
                onChange={(e) => setMaintenanceType(e.target.value as MaintenanceType)}
                className={inputCls}
              >
                {MAINTENANCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MaintenanceStatus)}
                className={inputCls}
              >
                {MAINTENANCE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Tanggal Jadwal</label>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Tanggal Selesai</label>
              <input
                type="date"
                value={completedDate}
                onChange={(e) => setCompletedDate(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Pelaksana / Teknisi</label>
              <input
                type="text"
                value={technician}
                onChange={(e) => setTechnician(e.target.value)}
                placeholder="Nama teknisi atau vendor"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Jenis Pelaksana &amp; Biaya (IDR)</label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={vendorOrInternal}
                  onChange={(e) =>
                    setVendorOrInternal(e.target.value as 'Tim Internal' | 'Vendor Eksternal')
                  }
                  className={inputCls}
                >
                  <option value="Tim Internal">Tim Internal</option>
                  <option value="Vendor Eksternal">Vendor Eksternal</option>
                </select>
                <input
                  type="number"
                  min={0}
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Diagnosa / Keluhan Awal</label>
              <textarea
                rows={2}
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Tindakan &amp; Hasil Perbaikan</label>
              <textarea
                rows={2}
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
          </div>

          {/* Right 5 Cols: Integrasi Perusahaan, Perangkat & Spare Part */}
          <div className="space-y-4 lg:col-span-5">
            <section className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Integrasi Perusahaan &amp; Aset
              </h2>
              <div>
                <label className={labelCls}>Perusahaan</label>
                <select
                  value={companyId ?? ''}
                  onChange={(e) => setCompanyId(e.target.value || null)}
                  className={inputCls}
                >
                  <option value="">Umum / Tanpa Perusahaan</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Perangkat Aset yang Diperbaiki</label>
                <select
                  value={assetEntryId ?? ''}
                  onChange={(e) => setAssetEntryId(e.target.value || null)}
                  className={inputCls}
                >
                  <option value="">Tidak ditautkan ke aset tertentu</option>
                  {assetChoices.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.subType})
                    </option>
                  ))}
                </select>
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Pemakaian Spare Part dari Stok
              </h2>
              <div className="flex gap-2">
                <select
                  value={pickPartId}
                  onChange={(e) => setPickPartId(e.target.value)}
                  aria-label="Pilih spare part"
                  className="h-9 min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                >
                  <option value="">Pilih komponen...</option>
                  {spareParts.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name} (Stok: {sp.stockQty} {sp.unit})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={pickPartQty}
                  onChange={(e) => setPickPartQty(e.target.value)}
                  className="h-9 w-16 rounded-xl border border-zinc-200 bg-white px-2 font-mono text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={handleAddUsedPart}
                  className="h-9 rounded-xl bg-zinc-900 px-3 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
                >
                  Pakai
                </button>
              </div>

              {usedParts.length > 0 && (
                <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                  {usedParts.map((up) => (
                    <div
                      key={up.partId}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <span className="truncate text-zinc-800 dark:text-zinc-200">{up.partName}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-semibold">{up.qty}x</span>
                        <button
                          type="button"
                          onClick={() =>
                            setUsedParts((prev) => prev.filter((p) => p.partId !== up.partId))
                          }
                          className="text-slate-500 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </form>
    </div>
  );
}

/* 4. TAMBAH / EDIT SERVICE PROJECT BASE */
export function AddProjectPage({
  initialProject,
  companies,
  entries,
  spareParts,
  defaultCompanyId,
  onSave,
  onCancel,
}: {
  initialProject: ServiceProject | null;
  companies: CompanyEntity[];
  entries: VaultEntry[];
  spareParts: SparePartItem[];
  defaultCompanyId: string | null;
  onSave: (data: Omit<ServiceProject, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => void;
  onCancel: () => void;
}) {
  const [companyId, setCompanyId] = useState<string | null>(
    initialProject ? initialProject.companyId : defaultCompanyId ?? companies[0]?.id ?? null
  );
  const [projectCode, setProjectCode] = useState(
    initialProject?.projectCode ?? `PRJ-IT-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 90 + 10))}`
  );
  const [title, setTitle] = useState(initialProject?.title ?? '');
  const [clientPic, setClientPic] = useState(initialProject?.clientPic ?? '');
  const [leadTechnician, setLeadTechnician] = useState(initialProject?.leadTechnician ?? '');
  const [status, setStatus] = useState<ProjectStatus>(initialProject?.status ?? 'Perencanaan');
  const [startDate, setStartDate] = useState(
    initialProject?.startDate ?? new Date().toISOString().slice(0, 10)
  );
  const [dueDate, setDueDate] = useState(initialProject?.dueDate ?? '');
  const [budgetEstimate, setBudgetEstimate] = useState(String(initialProject?.budgetEstimate ?? 0));
  const [scopeOfWork, setScopeOfWork] = useState(initialProject?.scopeOfWork ?? '');
  const [notes, setNotes] = useState(initialProject?.notes ?? '');
  const [tasks, setTasks] = useState<ProjectTaskItem[]>(initialProject?.tasks ?? []);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [linkedAssetIds, setLinkedAssetIds] = useState<string[]>(initialProject?.linkedAssetIds ?? []);
  const [usedParts, setUsedParts] = useState<PartUsageItem[]>(initialProject?.usedParts ?? []);
  const [pickPartId, setPickPartId] = useState('');
  const [pickAssetId, setPickAssetId] = useState('');
  const [pickPartQty, setPickPartQty] = useState('1');

  const companyAssets = useMemo(
    () => entries.filter((e) => !companyId || e.companyId === companyId),
    [entries, companyId]
  );

  const handleAddTask = () => {
    if (!newTaskTitle.trim()) return;
    setTasks((prev) => [
      ...prev,
      { id: generateId('tsk'), title: newTaskTitle.trim(), done: false, assignee: leadTechnician },
    ]);
    setNewTaskTitle('');
  };

  const handleAddPart = () => {
    const part = spareParts.find((p) => p.id === pickPartId);
    if (!part) return;
    const qty = Math.max(1, Number(pickPartQty) || 1);
    const resolvedAssetId =
      pickAssetId || (linkedAssetIds.length === 1 ? linkedAssetIds[0] : '') || null;
    const targetAsset = resolvedAssetId
      ? companyAssets.find((a) => a.id === resolvedAssetId) ??
        entries.find((a) => a.id === resolvedAssetId)
      : undefined;

    if (resolvedAssetId && !linkedAssetIds.includes(resolvedAssetId)) {
      setLinkedAssetIds((prev) => [...prev, resolvedAssetId]);
    }

    setUsedParts((prev) => {
      const existing = prev.find(
        (u) => u.partId === part.id && (u.assetEntryId ?? null) === resolvedAssetId
      );
      if (existing) {
        return prev.map((u) =>
          u.partId === part.id && (u.assetEntryId ?? null) === resolvedAssetId
            ? { ...u, qty: u.qty + qty }
            : u
        );
      }
      return [
        ...prev,
        {
          id: generateId('pu'),
          partId: part.id,
          partName: part.name,
          qty,
          assetEntryId: resolvedAssetId,
          assetLabel: targetAsset?.name ?? '',
        },
      ];
    });
    setPickPartId('');
    setPickAssetId('');
    setPickPartQty('1');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave(
      {
        companyId,
        projectCode: projectCode.trim().toUpperCase(),
        title: title.trim(),
        clientPic: clientPic.trim(),
        status,
        startDate,
        dueDate,
        leadTechnician: leadTechnician.trim(),
        budgetEstimate: Math.max(0, Number(budgetEstimate) || 0),
        scopeOfWork: scopeOfWork.trim(),
        tasks,
        linkedAssetIds,
        usedParts,
        notes: notes.trim(),
      },
      initialProject?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-6 p-5 sm:p-6 lg:p-8">
        <PageHeader
          title={initialProject ? `Edit Project: ${initialProject.title}` : 'Tambah Service Komputer (Project Base)'}
          subtitle="Susun proyek service komputer atau infrastruktur, daftar milestone tugas, dan alokasi spare part."
          submitLabel={initialProject ? 'Simpan Perubahan' : 'Simpan Service Project'}
          onCancel={onCancel}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:grid-cols-2 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="sm:col-span-2">
              <label className={labelCls}>Nama Proyek Service *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Peremajaan & Setup 15 PC Finance Cabang Bandung"
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Kode Project</label>
              <input
                type="text"
                value={projectCode}
                onChange={(e) => setProjectCode(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Status Project</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className={inputCls}
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Lead Teknisi</label>
              <input
                type="text"
                value={leadTechnician}
                onChange={(e) => setLeadTechnician(e.target.value)}
                placeholder="Nama koordinator teknisi"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>PIC Klien</label>
              <input
                type="text"
                value={clientPic}
                onChange={(e) => setClientPic(e.target.value)}
                placeholder="Nama perwakilan perusahaan"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Tanggal Mulai</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Target Selesai</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Estimasi Anggaran (IDR)</label>
              <input
                type="number"
                min={0}
                value={budgetEstimate}
                onChange={(e) => setBudgetEstimate(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Ruang Lingkup Pekerjaan (Scope of Work)</label>
              <textarea
                rows={3}
                value={scopeOfWork}
                onChange={(e) => setScopeOfWork(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Catatan Tambahan</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <section className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Perusahaan &amp; Milestone Tugas
              </h2>
              <div>
                <label className={labelCls}>Perusahaan Klien</label>
                <select
                  value={companyId ?? ''}
                  onChange={(e) => setCompanyId(e.target.value || null)}
                  className={inputCls}
                >
                  <option value="">Umum</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTask();
                    }
                  }}
                  placeholder="Tambah langkah kerja proyek..."
                  className="h-9 min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={handleAddTask}
                  className="h-9 rounded-xl bg-zinc-900 px-3 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              {tasks.length > 0 && (
                <div className="space-y-1.5">
                  {tasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 px-3 py-2 text-xs dark:border-zinc-800"
                    >
                      <span className="truncate text-zinc-800 dark:text-zinc-200">{t.title}</span>
                      <button
                        type="button"
                        onClick={() => setTasks((prev) => prev.filter((x) => x.id !== t.id))}
                        className="text-slate-500 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Aset Terkait &amp; Alokasi Spare Part per Perangkat
              </h2>

              <div className="max-h-36 space-y-1 overflow-y-auto rounded-xl border border-zinc-200/80 p-2.5 dark:border-zinc-800">
                <div className="mb-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                  Pilih Aset Perangkat Tercakup ({linkedAssetIds.length} dipilih)
                </div>
                {companyAssets.length === 0 ? (
                  <div className="text-xs text-slate-500">Belum ada aset pada klien terpilih.</div>
                ) : (
                  companyAssets.map((a) => {
                    const checked = linkedAssetIds.includes(a.id);
                    return (
                      <label key={a.id} className="flex cursor-pointer items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setLinkedAssetIds((prev) =>
                              checked ? prev.filter((id) => id !== a.id) : [...prev, a.id]
                            )
                          }
                          className="h-3.5 w-3.5 rounded border-zinc-300 accent-brand-500 text-brand-500"
                        />
                        <span className="truncate text-zinc-700 dark:text-zinc-300">{a.name}</span>
                      </label>
                    );
                  })
                )}
              </div>

              <div className="space-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <div className="flex gap-2">
                  <select
                    value={pickPartId}
                    onChange={(e) => setPickPartId(e.target.value)}
                    className="h-9 min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                  >
                    <option value="">Pilih spare part...</option>
                    {spareParts.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name} (Stok: {sp.stockQty})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={pickPartQty}
                    onChange={(e) => setPickPartQty(e.target.value)}
                    className="h-9 w-16 rounded-xl border border-zinc-200 bg-white px-2 font-mono text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                  />
                </div>
                <div className="flex gap-2">
                  <select
                    value={pickAssetId}
                    onChange={(e) => setPickAssetId(e.target.value)}
                    aria-label="Pilih perangkat tujuan spare part"
                    className="h-9 min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                  >
                    <option value="">
                      {linkedAssetIds.length === 1
                        ? `Otomatis ke ${companyAssets.find((a) => a.id === linkedAssetIds[0])?.name ?? 'aset terpilih'}`
                        : '-- Pilih Perangkat Tujuan (Pasang di Mana?) --'}
                    </option>
                    {companyAssets.map((a) => (
                      <option key={a.id} value={a.id}>
                        Pasang ke: {a.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddPart}
                    className="h-9 rounded-xl bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                  >
                    Pakai
                  </button>
                </div>
              </div>

              {usedParts.length > 0 && (
                <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 text-xs dark:divide-zinc-800 dark:border-zinc-800">
                  {usedParts.map((up, idx) => {
                    const rowKey = up.id ?? `${up.partId}_${idx}`;
                    return (
                      <div key={rowKey} className="space-y-1.5 px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                            {up.partName}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-semibold tabular-nums">{up.qty}x</span>
                            <button
                              type="button"
                              onClick={() =>
                                setUsedParts((prev) =>
                                  prev.filter((item, i) =>
                                    up.id ? item.id !== up.id : i !== idx
                                  )
                                )
                              }
                              title="Hapus alokasi spare part"
                              className="text-slate-500 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <select
                          value={up.assetEntryId ?? ''}
                          onChange={(e) => {
                            const nextId = e.target.value || null;
                            const found = nextId
                              ? companyAssets.find((a) => a.id === nextId)
                              : undefined;
                            if (nextId && !linkedAssetIds.includes(nextId)) {
                              setLinkedAssetIds((prev) => [...prev, nextId]);
                            }
                            setUsedParts((prev) =>
                              prev.map((item, i) =>
                                (up.id ? item.id === up.id : i === idx)
                                  ? {
                                      ...item,
                                      assetEntryId: nextId,
                                      assetLabel: found?.name ?? '',
                                    }
                                  : item
                              )
                            );
                          }}
                          className="h-7 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
                        >
                          <option value="">Umum / Belum ditentukan ke perangkat</option>
                          {companyAssets.map((a) => (
                            <option key={a.id} value={a.id}>
                              Perangkat: {a.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      </form>
    </div>
  );
}

/* 5. TAMBAH / EDIT KONTRAK VENDOR IT */
export function AddContractPage({
  initialContract,
  companies,
  defaultCompanyId,
  onSave,
  onCancel,
}: {
  initialContract: VendorContract | null;
  companies: CompanyEntity[];
  defaultCompanyId: string | null;
  onSave: (data: Omit<VendorContract, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => void;
  onCancel: () => void;
}) {
  const [companyId, setCompanyId] = useState<string | null>(
    initialContract ? initialContract.companyId : defaultCompanyId ?? companies[0]?.id ?? null
  );
  const [contractCode, setContractCode] = useState(
    initialContract?.contractCode ?? `KTR-IT-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 90 + 10))}`
  );
  const [vendorName, setVendorName] = useState(initialContract?.vendorName ?? '');
  const [serviceTitle, setServiceTitle] = useState(initialContract?.serviceTitle ?? '');
  const [contractType, setContractType] = useState<ContractType>(
    initialContract?.contractType ?? 'Managed Service (MSP)'
  );
  const [status, setStatus] = useState<ContractStatus>(initialContract?.status ?? 'Aktif');
  const [startDate, setStartDate] = useState(
    initialContract?.startDate ?? new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(initialContract?.endDate ?? '');
  const [slaResponseHours, setSlaResponseHours] = useState(String(initialContract?.slaResponseHours ?? 4));
  const [slaResolutionHours, setSlaResolutionHours] = useState(
    String(initialContract?.slaResolutionHours ?? 24)
  );
  const [monthlyFee, setMonthlyFee] = useState(String(initialContract?.monthlyFee ?? 0));
  const [picVendor, setPicVendor] = useState(initialContract?.picVendor ?? '');
  const [contactPhone, setContactPhone] = useState(initialContract?.contactPhone ?? '');
  const [contactEmail, setContactEmail] = useState(initialContract?.contactEmail ?? '');
  const [notes, setNotes] = useState(initialContract?.notes ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceTitle.trim() || !vendorName.trim()) return;
    onSave(
      {
        companyId,
        contractCode: contractCode.trim().toUpperCase(),
        vendorName: vendorName.trim(),
        serviceTitle: serviceTitle.trim(),
        contractType,
        status,
        startDate,
        endDate,
        slaResponseHours: Math.max(1, Number(slaResponseHours) || 4),
        slaResolutionHours: Math.max(1, Number(slaResolutionHours) || 24),
        monthlyFee: Math.max(0, Number(monthlyFee) || 0),
        picVendor: picVendor.trim(),
        contactPhone: contactPhone.trim(),
        contactEmail: contactEmail.trim(),
        notes: notes.trim(),
      },
      initialContract?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6 p-5 sm:p-6 lg:p-8">
        <PageHeader
          title={initialContract ? `Edit Kontrak: ${initialContract.contractCode}` : 'Tambah Kontrak Vendor IT'}
          subtitle="Catat kontrak langganan vendor IT beserta SLA respons & penyelesaian untuk digunakan pada modul Helpdesk."
          submitLabel={initialContract ? 'Simpan Perubahan' : 'Simpan Kontrak'}
          onCancel={onCancel}
        />

        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="sm:col-span-2">
            <label className={labelCls}>Nama Layanan Kontrak *</label>
            <input
              type="text"
              value={serviceTitle}
              onChange={(e) => setServiceTitle(e.target.value)}
              placeholder="Contoh: Managed IT Support & Server Maintenance 24/7"
              className={inputCls}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Nama Vendor IT *</label>
            <input
              type="text"
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              placeholder="PT Solusi Awan Nusantara"
              className={inputCls}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Perusahaan Klien</label>
            <select
              value={companyId ?? ''}
              onChange={(e) => setCompanyId(e.target.value || null)}
              className={inputCls}
            >
              <option value="">Berlaku Multi Company</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Nomor Kontrak</label>
            <input
              type="text"
              value={contractCode}
              onChange={(e) => setContractCode(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Jenis Kontrak</label>
              <select
                value={contractType}
                onChange={(e) => setContractType(e.target.value as ContractType)}
                className={inputCls}
              >
                {CONTRACT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ContractStatus)}
                className={inputCls}
              >
                {CONTRACT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>Tanggal Mulai</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Tanggal Berakhir</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>SLA Respons (Jam)</label>
              <input
                type="number"
                min={1}
                value={slaResponseHours}
                onChange={(e) => setSlaResponseHours(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>SLA Selesai (Jam)</label>
              <input
                type="number"
                min={1}
                value={slaResolutionHours}
                onChange={(e) => setSlaResolutionHours(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>Biaya Langganan / Bulan (IDR)</label>
            <input
              type="number"
              min={0}
              value={monthlyFee}
              onChange={(e) => setMonthlyFee(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>PIC Vendor</label>
            <input
              type="text"
              value={picVendor}
              onChange={(e) => setPicVendor(e.target.value)}
              placeholder="Nama Account Manager / Teknisi"
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Telepon Vendor</label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Email Support</label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Cakupan &amp; Catatan Kontrak</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
            />
          </div>
        </div>
      </form>
    </div>
  );
}

/* 6. BUAT / EDIT TIKET HELPDESK */
export function AddTicketPage({
  initialTicket,
  companies,
  contracts,
  managedServiceContracts = [],
  entries,
  defaultCompanyId,
  defaultContractId,
  defaultManagedContractId = null,
  onSave,
  onCancel,
}: {
  initialTicket: HelpdeskTicket | null;
  companies: CompanyEntity[];
  contracts: VendorContract[];
  managedServiceContracts?: ManagedServiceContract[];
  entries: VaultEntry[];
  defaultCompanyId: string | null;
  defaultContractId: string | null;
  defaultManagedContractId?: string | null;
  onSave: (
    data: Omit<HelpdeskTicket, 'id' | 'ticketNumber' | 'updates' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onCancel: () => void;
}) {
  const [companyId, setCompanyId] = useState<string | null>(
    initialTicket ? initialTicket.companyId : defaultCompanyId ?? companies[0]?.id ?? null
  );
  const [contractId, setContractId] = useState<string | null>(
    initialTicket ? initialTicket.contractId : defaultContractId
  );
  const [managedContractId, setManagedContractId] = useState<string | null>(
    initialTicket ? initialTicket.managedContractId ?? null : defaultManagedContractId
  );
  const [assetEntryId, setAssetEntryId] = useState<string | null>(initialTicket?.assetEntryId ?? null);
  const [title, setTitle] = useState(initialTicket?.title ?? '');
  const [category, setCategory] = useState<TicketCategory>(
    initialTicket?.category ?? 'Insiden Hardware'
  );
  const [priority, setPriority] = useState<TicketPriority>(initialTicket?.priority ?? 'Normal');
  const [status, setStatus] = useState<TicketStatus>(initialTicket?.status ?? 'Baru');
  const [requesterName, setRequesterName] = useState(initialTicket?.requesterName ?? '');
  const [assignedAgent, setAssignedAgent] = useState(initialTicket?.assignedAgent ?? '');
  const [slaDueDate, setSlaDueDate] = useState(
    initialTicket?.slaDueDate ?? new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [description, setDescription] = useState(initialTicket?.description ?? '');

  const availableContracts = useMemo(
    () => contracts.filter((c) => !companyId || !c.companyId || c.companyId === companyId),
    [contracts, companyId]
  );

  const availableManagedContracts = useMemo(
    () =>
      managedServiceContracts.filter(
        (m) => !companyId || !m.companyId || m.companyId === companyId
      ),
    [managedServiceContracts, companyId]
  );

  const availableAssets = useMemo(
    () => entries.filter((e) => !companyId || e.companyId === companyId),
    [entries, companyId]
  );

  const selectedContract = contracts.find((c) => c.id === contractId) ?? null;
  const selectedManagedContract =
    managedServiceContracts.find((m) => m.id === managedContractId) ?? null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave(
      {
        companyId,
        contractId,
        managedContractId,
        assetEntryId,
        requesterName: requesterName.trim(),
        title: title.trim(),
        category,
        priority,
        status,
        assignedAgent:
          assignedAgent.trim() ||
          selectedManagedContract?.assignedLead ||
          selectedContract?.picVendor ||
          '',
        slaDueDate,
        description: description.trim(),
      },
      initialTicket?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-6 p-5 sm:p-6 lg:p-8">
        <PageHeader
          title={initialTicket ? `Edit Tiket: ${initialTicket.ticketNumber}` : 'Buat Tiket Helpdesk Kontrak'}
          subtitle="Catat keluhan atau permintaan layanan dan tautkan ke kontrak vendor IT serta perangkat terdampak."
          submitLabel={initialTicket ? 'Simpan Perubahan' : 'Buat Tiket'}
          onCancel={onCancel}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:grid-cols-2 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="sm:col-span-2">
              <label className={labelCls}>Subjek / Keluhan Tiket *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Printer kasir macet atau latensi VPN cabang tinggi"
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Kategori Tiket</label>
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
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Prioritas</label>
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
                <label className={labelCls}>Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TicketStatus)}
                  className={inputCls}
                >
                  {TICKET_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls}>Nama Pemohon</label>
              <input
                type="text"
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                placeholder="Nama user / divisi"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Ditugaskan ke Teknisi / Vendor</label>
              <input
                type="text"
                value={assignedAgent}
                onChange={(e) => setAssignedAgent(e.target.value)}
                placeholder="Kosongkan untuk mengikuti PIC Kontrak"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Target Batas SLA</label>
              <input
                type="date"
                value={slaDueDate}
                onChange={(e) => setSlaDueDate(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Deskripsi Detail Masalah</label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Jelaskan kronologi gangguan, pesan error, atau detail permintaan..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <section className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Integrasi Kontrak Vendor &amp; Aset
              </h2>
              <div>
                <label className={labelCls}>Perusahaan</label>
                <select
                  value={companyId ?? ''}
                  onChange={(e) => setCompanyId(e.target.value || null)}
                  className={inputCls}
                >
                  <option value="">Umum</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Langganan Kontrak Vendor IT</label>
                <select
                  value={contractId ?? ''}
                  onChange={(e) => setContractId(e.target.value || null)}
                  className={inputCls}
                >
                  <option value="">Tanpa kontrak vendor (internal)</option>
                  {availableContracts.map((ctr) => (
                    <option key={ctr.id} value={ctr.id}>
                      {ctr.vendorName} — {ctr.serviceTitle}
                    </option>
                  ))}
                </select>
              </div>

              {selectedContract && (
                <div className="rounded-xl border border-brand-200 bg-brand-50/70 p-3 text-xs dark:border-brand-900/60 dark:bg-brand-950/30">
                  <div className="font-medium text-brand-800 dark:text-brand-300">
                    {selectedContract.contractCode} · {selectedContract.vendorName}
                  </div>
                  <div className="mt-1 text-zinc-600 dark:text-zinc-400">
                    SLA Respons {selectedContract.slaResponseHours} jam · Penyelesaian{' '}
                    {selectedContract.slaResolutionHours} jam
                  </div>
                  <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                    PIC Vendor: {selectedContract.picVendor || '—'} ({selectedContract.contactPhone || '—'})
                  </div>
                </div>
              )}

              <div>
                <label className={labelCls}>Kontrak Managed Service SKT</label>
                <select
                  value={managedContractId ?? ''}
                  onChange={(e) => setManagedContractId(e.target.value || null)}
                  className={inputCls}
                >
                  <option value="">Tidak ditautkan ke kontrak Managed Service</option>
                  {availableManagedContracts.map((mc) => (
                    <option key={mc.id} value={mc.id}>
                      [{mc.contractNumber}] {mc.title}
                    </option>
                  ))}
                </select>
              </div>

              {selectedManagedContract && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <div className="font-medium text-emerald-800 dark:text-emerald-300">
                    {selectedManagedContract.contractNumber} · {selectedManagedContract.serviceCategory}
                  </div>
                  <div className="mt-1 text-zinc-600 dark:text-zinc-400">
                    SLA Respon {selectedManagedContract.slaResponseHours}j / Solusi{' '}
                    {selectedManagedContract.slaResolutionHours}j · Kuota{' '}
                    {selectedManagedContract.monthlyTicketQuota} tiket/bln
                  </div>
                  <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                    PIC Tim SKT: {selectedManagedContract.assignedLead || 'Tim SKT'}
                  </div>
                </div>
              )}

              <div>
                <label className={labelCls}>Perangkat Aset Terdampak (Opsional)</label>
                <select
                  value={assetEntryId ?? ''}
                  onChange={(e) => setAssetEntryId(e.target.value || null)}
                  className={inputCls}
                >
                  <option value="">Tidak memilih perangkat</option>
                  {availableAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.subType})
                    </option>
                  ))}
                </select>
              </div>
            </section>
          </div>
        </div>
      </form>
    </div>
  );
}

/* 7. CATAT BARANG MASUK / PEMBELIAN DARI SUPPLIER (SUMBER MASTER KATALOG SKU) */
export function AddPartInboundPage({
  spareParts,
  productCatalog = [],
  suppliers = [],
  defaultPartId,
  onSave,
  onCancel,
}: {
  spareParts: SparePartItem[];
  productCatalog?: ProductCatalogItem[];
  suppliers?: SupplierEntity[];
  defaultPartId?: string | null;
  onSave: (data: Omit<PartInboundLog, 'id' | 'createdAt'>) => void;
  onCancel: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);

  const sparePartMap = useMemo(
    () => new Map(spareParts.map((p) => [p.id, p])),
    [spareParts]
  );

  const hardwareStockSkus = useMemo(
    () =>
      productCatalog.filter(
        (c) =>
          c.isActive &&
          (c.category === 'Penjualan Hardware Tanpa Pasang' ||
            Boolean(c.trackStock) ||
            Boolean(c.linkedSparePartId))
      ),
    [productCatalog]
  );

  const otherHardwareOrServiceSkus = useMemo(
    () =>
      productCatalog.filter(
        (c) =>
          c.isActive &&
          c.category !== 'Jasa Software' &&
          !hardwareStockSkus.some((h) => h.id === c.id)
      ),
    [productCatalog, hardwareStockSkus]
  );

  const unlinkedLegacyParts = useMemo(() => {
    const linkedIds = new Set(
      productCatalog.map((c) => c.linkedSparePartId).filter((id): id is string => Boolean(id))
    );
    return spareParts.filter((p) => !linkedIds.has(p.id));
  }, [productCatalog, spareParts]);

  const initialSelectionKey = (() => {
    if (defaultPartId) {
      const catMatch = productCatalog.find((c) => c.linkedSparePartId === defaultPartId);
      if (catMatch) return `sku:${catMatch.id}`;
      const legacyMatch = spareParts.find((p) => p.id === defaultPartId);
      if (legacyMatch) return `part:${legacyMatch.id}`;
    }
    if (hardwareStockSkus[0]) return `sku:${hardwareStockSkus[0].id}`;
    if (otherHardwareOrServiceSkus[0]) return `sku:${otherHardwareOrServiceSkus[0].id}`;
    if (unlinkedLegacyParts[0]) return `part:${unlinkedLegacyParts[0].id}`;
    return '';
  })();

  const resolveSelection = (key: string) => {
    if (key.startsWith('sku:')) {
      const catId = key.slice(4);
      const cat = productCatalog.find((c) => c.id === catId) ?? null;
      const part = cat?.linkedSparePartId ? sparePartMap.get(cat.linkedSparePartId) ?? null : null;
      return { cat, part };
    }
    if (key.startsWith('part:')) {
      const pId = key.slice(5);
      const part = sparePartMap.get(pId) ?? null;
      const cat = part
        ? productCatalog.find((c) => c.linkedSparePartId === part.id) ?? null
        : null;
      return { cat, part };
    }
    return { cat: null, part: null };
  };

  const initialResolved = resolveSelection(initialSelectionKey);
  const initialMonths =
    initialResolved.part?.supplierWarrantyMonths || initialResolved.cat?.warrantyMonths || 12;

  const [selectionKey, setSelectionKey] = useState<string>(initialSelectionKey);
  const [qty, setQty] = useState('1');
  const [unitPrice, setUnitPrice] = useState(
    String(initialResolved.part?.unitPrice || initialResolved.cat?.costPrice || 0)
  );
  const [supplierName, setSupplierName] = useState(initialResolved.part?.supplierName ?? '');
  const [supplierContact, setSupplierContact] = useState(
    initialResolved.part?.supplierContact ?? ''
  );
  const [invoiceNo, setInvoiceNo] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(today);
  const [supplierWarrantyMonths, setSupplierWarrantyMonths] = useState(String(initialMonths));
  const [supplierWarrantyExpiry, setSupplierWarrantyExpiry] = useState(
    addMonthsToIsoDate(today, initialMonths)
  );
  const [notes, setNotes] = useState('');

  const selected = useMemo(
    () => resolveSelection(selectionKey),
    [selectionKey, productCatalog, sparePartMap]
  );

  const handleSelectItem = (nextKey: string) => {
    setSelectionKey(nextKey);
    const { cat, part } = resolveSelection(nextKey);
    const nextPrice = part?.unitPrice || cat?.costPrice || 0;
    setUnitPrice(String(nextPrice));
    if (part?.supplierName) setSupplierName(part.supplierName);
    if (part?.supplierContact) setSupplierContact(part.supplierContact);
    const months = part?.supplierWarrantyMonths || cat?.warrantyMonths || 12;
    setSupplierWarrantyMonths(String(months));
    setSupplierWarrantyExpiry(addMonthsToIsoDate(purchaseDate, months));
  };

  const handleWarrantyCalc = (nextDate: string, nextMonths: string) => {
    setPurchaseDate(nextDate);
    setSupplierWarrantyMonths(nextMonths);
    const m = Number(nextMonths);
    if (nextDate && Number.isFinite(m) && m > 0) {
      setSupplierWarrantyExpiry(addMonthsToIsoDate(nextDate, m));
    } else if (!m) {
      setSupplierWarrantyExpiry('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected.cat && !selected.part) return;
    const skuCode = selected.cat?.sku || selected.part?.partCode || '';
    const partName = selected.cat?.name || selected.part?.name || 'Produk Gudang';
    onSave({
      catalogItemId: selected.cat?.id ?? null,
      sku: skuCode,
      partId: selected.part?.id ?? '',
      partCode: selected.part?.partCode || skuCode,
      partName,
      qty: Math.max(1, Number(qty) || 1),
      unitPrice: Math.max(0, Number(unitPrice) || 0),
      supplierName: supplierName.trim(),
      supplierContact: supplierContact.trim(),
      invoiceNo: invoiceNo.trim(),
      purchaseDate,
      supplierWarrantyMonths: Math.max(0, Number(supplierWarrantyMonths) || 0),
      supplierWarrantyExpiry,
      notes: notes.trim(),
    });
  };

  const hasAnySelectableItem =
    hardwareStockSkus.length > 0 ||
    otherHardwareOrServiceSkus.length > 0 ||
    unlinkedLegacyParts.length > 0;

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6 p-5 sm:p-6 lg:p-8">
        <PageHeader
          title="Catat Barang Masuk (Pembelian Supplier)"
          subtitle="Pilih produk dari Master Katalog SKU untuk menambah stok fisik gudang beserta supplier, nomor invoice, dan masa garansi."
          submitLabel="Simpan Barang Masuk"
          onCancel={onCancel}
        />

        {!hasAnySelectableItem ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-8 text-center text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            Belum ada produk aktif pada Master Katalog SKU. Silakan tambahkan item di menu Master Katalog SKU terlebih dahulu.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="sm:col-span-2">
              <label className={labelCls}>Pilih Produk dari Master Katalog SKU *</label>
              <select
                value={selectionKey}
                onChange={(e) => handleSelectItem(e.target.value)}
                className={inputCls}
                required
              >
                {hardwareStockSkus.length > 0 && (
                  <optgroup label="Master SKU — Hardware &amp; Stok Gudang">
                    {hardwareStockSkus.map((c) => {
                      const sp = c.linkedSparePartId ? sparePartMap.get(c.linkedSparePartId) : null;
                      return (
                        <option key={c.id} value={`sku:${c.id}`}>
                          [{c.sku}] {c.name} · {sp ? `Stok: ${sp.stockQty} ${sp.unit}` : 'Stok baru (0)'}
                        </option>
                      );
                    })}
                  </optgroup>
                )}
                {otherHardwareOrServiceSkus.length > 0 && (
                  <optgroup label="Master SKU Lainnya (Jasa Hardware / Service)">
                    {otherHardwareOrServiceSkus.map((c) => (
                      <option key={c.id} value={`sku:${c.id}`}>
                        [{c.sku}] {c.name} ({c.category})
                      </option>
                    ))}
                  </optgroup>
                )}
                {unlinkedLegacyParts.length > 0 && (
                  <optgroup label="Stok Gudang Legacy (Belum Tertaut SKU)">
                    {unlinkedLegacyParts.map((p) => (
                      <option key={p.id} value={`part:${p.id}`}>
                        [{p.partCode}] {p.name} · Stok: {p.stockQty} {p.unit}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              {selected.cat && (
                <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                  SKU: <span className="font-mono font-semibold">{selected.cat.sku}</span> · Kategori:{' '}
                  {selected.cat.category}
                  {selected.part
                    ? ` · Stok saat ini: ${selected.part.stockQty} ${selected.part.unit}`
                    : ' · Item stok gudang akan dibuat otomatis saat disimpan'}
                </div>
              )}
            </div>
            <div>
              <label className={labelCls}>Jumlah Masuk (Qty) *</label>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className={`${inputCls} font-mono`}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Harga Modal Beli Satuan (IDR) *</label>
              <input
                type="number"
                min={0}
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className={`${inputCls} font-mono`}
                required
              />
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50/70 px-4 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/50">
              <span className="text-zinc-600 dark:text-zinc-400">
                Total Biaya Modal Beli (Stok Masuk):
              </span>
              <span className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                {formatCurrencyIdr(Math.max(1, Number(qty) || 0) * Math.max(0, Number(unitPrice) || 0))}
              </span>
            </div>
            {suppliers.length > 0 && (
              <div className="sm:col-span-2">
                <label className={labelCls}>Pilih Supplier Terdaftar (Isi Otomatis)</label>
                <select
                  value=""
                  onChange={(e) => {
                    const found = suppliers.find((s) => s.id === e.target.value);
                    if (found) {
                      setSupplierName(found.name);
                      setSupplierContact(
                        [found.phone, found.picName].filter(Boolean).join(' · ')
                      );
                    }
                  }}
                  className={inputCls}
                >
                  <option value="">-- Pilih dari Direktori Supplier --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.code}] {s.name} ({s.categoryFocus})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className={labelCls}>Nama Supplier *</label>
              <input
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="Nama toko / distributor resmi"
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Kontak Supplier</label>
              <input
                type="text"
                value={supplierContact}
                onChange={(e) => setSupplierContact(e.target.value)}
                placeholder="No. telp / WhatsApp / Sales"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>No. Invoice / PO Pembelian</label>
              <input
                type="text"
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                placeholder="INV-SUP-2026-001"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Tanggal Pembelian / Masuk *</label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => handleWarrantyCalc(e.target.value, supplierWarrantyMonths)}
                className={`${inputCls} font-mono`}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Durasi Garansi Supplier (Bulan)</label>
              <input
                type="number"
                min={0}
                value={supplierWarrantyMonths}
                onChange={(e) => handleWarrantyCalc(purchaseDate, e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Tanggal Berakhir Garansi Supplier</label>
              <input
                type="date"
                value={supplierWarrantyExpiry}
                onChange={(e) => setSupplierWarrantyExpiry(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Catatan Pembelian</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Keterangan batch, nomor seri dus, atau syarat klaim garansi supplier..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

/* 8. CATAT PENGELUARAN BARANG & LOG PERGANTIAN PART KLIEN (SUMBER MASTER KATALOG SKU) */
export function AddPartOutboundPage({
  initialLog,
  spareParts,
  productCatalog = [],
  companies,
  entries,
  defaultCompanyId,
  defaultPartId,
  defaultAssetId,
  onSave,
  onCancel,
}: {
  initialLog: PartReplacementLog | null;
  spareParts: SparePartItem[];
  productCatalog?: ProductCatalogItem[];
  companies: CompanyEntity[];
  entries: VaultEntry[];
  defaultCompanyId: string | null;
  defaultPartId?: string | null;
  defaultAssetId?: string | null;
  onSave: (
    data: Omit<PartReplacementLog, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onCancel: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);

  const sparePartMap = useMemo(
    () => new Map(spareParts.map((p) => [p.id, p])),
    [spareParts]
  );

  const hardwareStockSkus = useMemo(
    () =>
      productCatalog.filter(
        (c) =>
          c.isActive &&
          (c.category === 'Penjualan Hardware Tanpa Pasang' ||
            Boolean(c.trackStock) ||
            Boolean(c.linkedSparePartId))
      ),
    [productCatalog]
  );

  const otherHardwareOrServiceSkus = useMemo(
    () =>
      productCatalog.filter(
        (c) =>
          c.isActive &&
          c.category !== 'Jasa Software' &&
          !hardwareStockSkus.some((h) => h.id === c.id)
      ),
    [productCatalog, hardwareStockSkus]
  );

  const unlinkedLegacyParts = useMemo(() => {
    const linkedIds = new Set(
      productCatalog.map((c) => c.linkedSparePartId).filter((id): id is string => Boolean(id))
    );
    return spareParts.filter((p) => !linkedIds.has(p.id));
  }, [productCatalog, spareParts]);

  const initialSelectionKey = (() => {
    if (initialLog?.catalogItemId) {
      const catById = productCatalog.find((c) => c.id === initialLog.catalogItemId);
      if (catById) return `sku:${catById.id}`;
    }
    const targetPartId = initialLog?.partId ?? defaultPartId ?? null;
    if (targetPartId) {
      const catMatch = productCatalog.find((c) => c.linkedSparePartId === targetPartId);
      if (catMatch) return `sku:${catMatch.id}`;
      const legacyMatch = spareParts.find((p) => p.id === targetPartId);
      if (legacyMatch) return `part:${legacyMatch.id}`;
    }
    if (hardwareStockSkus[0]) return `sku:${hardwareStockSkus[0].id}`;
    if (otherHardwareOrServiceSkus[0]) return `sku:${otherHardwareOrServiceSkus[0].id}`;
    if (unlinkedLegacyParts[0]) return `part:${unlinkedLegacyParts[0].id}`;
    return '';
  })();

  const resolveSelection = (key: string) => {
    if (key.startsWith('sku:')) {
      const catId = key.slice(4);
      const cat = productCatalog.find((c) => c.id === catId) ?? null;
      const part = cat?.linkedSparePartId ? sparePartMap.get(cat.linkedSparePartId) ?? null : null;
      return { cat, part };
    }
    if (key.startsWith('part:')) {
      const pId = key.slice(5);
      const part = sparePartMap.get(pId) ?? null;
      const cat = part
        ? productCatalog.find((c) => c.linkedSparePartId === part.id) ?? null
        : null;
      return { cat, part };
    }
    return { cat: null, part: null };
  };

  const initialResolved = resolveSelection(initialSelectionKey);
  const prefilledAsset =
    !initialLog && defaultAssetId
      ? entries.find((e) => e.id === defaultAssetId) ?? null
      : null;

  const [companyId, setCompanyId] = useState<string | null>(
    initialLog
      ? initialLog.companyId
      : prefilledAsset?.companyId ?? defaultCompanyId ?? companies[0]?.id ?? null
  );
  const [assetEntryId, setAssetEntryId] = useState<string | null>(
    initialLog?.assetEntryId ?? prefilledAsset?.id ?? null
  );
  const [assetLabel, setAssetLabel] = useState(
    initialLog?.assetLabel ??
      (prefilledAsset
        ? prefilledAsset.assetTag
          ? `${prefilledAsset.name} (${prefilledAsset.assetTag})`
          : prefilledAsset.name
        : '')
  );
  const [selectionKey, setSelectionKey] = useState<string>(initialSelectionKey);
  const [qty, setQty] = useState(String(initialLog?.qty ?? 1));
  const [sellingPrice, setSellingPrice] = useState(
    initialLog && typeof initialLog.sellingPrice === 'number'
      ? String(initialLog.sellingPrice)
      : initialResolved.cat?.sellingPrice
        ? String(initialResolved.cat.sellingPrice)
        : ''
  );
  const [partSerialNumber, setPartSerialNumber] = useState(initialLog?.partSerialNumber ?? '');

  const [replacementDate, setReplacementDate] = useState(initialLog?.replacementDate ?? today);
  const defaultPartWarranty =
    initialLog?.partWarrantyMonths ??
    initialResolved.cat?.warrantyMonths ??
    initialResolved.part?.supplierWarrantyMonths ??
    12;
  const [partWarrantyMonths, setPartWarrantyMonths] = useState(String(defaultPartWarranty));
  const [partWarrantyExpiry, setPartWarrantyExpiry] = useState(
    initialLog?.partWarrantyExpiry ?? addMonthsToIsoDate(today, defaultPartWarranty)
  );

  const [installedBy, setInstalledBy] = useState(initialLog?.installedBy ?? '');
  const [installationDate, setInstallationDate] = useState(initialLog?.installationDate ?? today);
  const [installWarrantyMonths, setInstallWarrantyMonths] = useState(
    String(initialLog?.installWarrantyMonths ?? 3)
  );
  const [installWarrantyExpiry, setInstallWarrantyExpiry] = useState(
    initialLog?.installWarrantyExpiry ?? addMonthsToIsoDate(today, 3)
  );
  const [installationNotes, setInstallationNotes] = useState(initialLog?.installationNotes ?? '');

  const availableClientAssets = useMemo(() => {
    const hardwareAndServers = entries.filter(
      (e) => e.category === 'asset' || e.category === 'network' || e.category === 'session'
    );
    if (!companyId) return hardwareAndServers;
    return hardwareAndServers.filter((e) => !e.companyId || e.companyId === companyId);
  }, [entries, companyId]);

  const selected = useMemo(
    () => resolveSelection(selectionKey),
    [selectionKey, productCatalog, sparePartMap]
  );

  const unitCostPrice =
    initialLog?.costPrice ?? selected.part?.unitPrice ?? selected.cat?.costPrice ?? 0;
  const parsedQty = Math.max(1, Number(qty) || 1);
  const hasManualSellingPrice = sellingPrice.trim() !== '';
  const parsedSellingPrice = Math.max(0, Number(sellingPrice) || 0);
  const totalCostAmount = parsedQty * unitCostPrice;
  const totalSellingAmount = parsedQty * parsedSellingPrice;
  const marginAmount = totalSellingAmount - totalCostAmount;

  const handleSelectItem = (nextKey: string) => {
    setSelectionKey(nextKey);
    const { cat, part } = resolveSelection(nextKey);
    if (!initialLog) {
      const m = cat?.warrantyMonths ?? part?.supplierWarrantyMonths ?? 12;
      setPartWarrantyMonths(String(m));
      setPartWarrantyExpiry(addMonthsToIsoDate(replacementDate, m));
      if (cat && cat.sellingPrice > 0) {
        setSellingPrice(String(cat.sellingPrice));
      }
    }
  };

  const handleSelectAsset = (nextAssetId: string) => {
    const val = nextAssetId || null;
    setAssetEntryId(val);
    if (val) {
      const found = entries.find((e) => e.id === val);
      if (found) {
        setAssetLabel(found.assetTag ? `${found.name} (${found.assetTag})` : found.name);
      }
    }
  };

  const handleReplacementDateOrWarranty = (nextDate: string, nextMonths: string) => {
    setReplacementDate(nextDate);
    setPartWarrantyMonths(nextMonths);
    const m = Number(nextMonths);
    if (nextDate && Number.isFinite(m) && m > 0) {
      setPartWarrantyExpiry(addMonthsToIsoDate(nextDate, m));
    } else if (!m) {
      setPartWarrantyExpiry('');
    }
  };

  const handleInstallDateOrWarranty = (nextDate: string, nextMonths: string) => {
    setInstallationDate(nextDate);
    setInstallWarrantyMonths(nextMonths);
    const m = Number(nextMonths);
    if (nextDate && Number.isFinite(m) && m > 0) {
      setInstallWarrantyExpiry(addMonthsToIsoDate(nextDate, m));
    } else if (!m) {
      setInstallWarrantyExpiry('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected.cat && !selected.part) return;
    const skuCode = selected.cat?.sku || selected.part?.partCode || '';
    const partName = selected.cat?.name || selected.part?.name || 'Produk Gudang';
    onSave(
      {
        catalogItemId: selected.cat?.id ?? initialLog?.catalogItemId ?? null,
        sku: skuCode,
        partId: selected.part?.id ?? '',
        partCode: selected.part?.partCode || skuCode,
        partName,
        qty: parsedQty,
        costPrice: unitCostPrice,
        sellingPrice: parsedSellingPrice,
        partSerialNumber: partSerialNumber.trim(),
        companyId,
        assetEntryId,
        assetLabel: assetLabel.trim() || 'Perangkat Klien',
        replacementDate,
        partWarrantyMonths: Math.max(0, Number(partWarrantyMonths) || 0),
        partWarrantyExpiry,
        installedBy: installedBy.trim(),
        installationDate,
        installWarrantyMonths: Math.max(0, Number(installWarrantyMonths) || 0),
        installWarrantyExpiry,
        installationNotes: installationNotes.trim(),
        maintenanceId: initialLog?.maintenanceId ?? null,
        projectId: initialLog?.projectId ?? null,
      },
      initialLog?.id
    );
  };

  const hasAnySelectableItem =
    hardwareStockSkus.length > 0 ||
    otherHardwareOrServiceSkus.length > 0 ||
    unlinkedLegacyParts.length > 0;

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-6 p-5 sm:p-6 lg:p-8">
        <PageHeader
          title={
            initialLog
              ? `Edit Log Pergantian Part: ${initialLog.partName}`
              : 'Catat Pengeluaran Barang & Pergantian Part'
          }
          subtitle="Pilih item dari Master Katalog SKU untuk mengeluarkan stok gudang ke aset klien beserta pencatatan garansi part dan pemasangan."
          submitLabel={initialLog ? 'Simpan Perubahan Log' : 'Simpan Pengeluaran & Log Part'}
          onCancel={onCancel}
        />

        {!hasAnySelectableItem ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-8 text-center text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            Belum ada produk pada Master Katalog SKU untuk dikeluarkan.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Kiri: Spare Part & Target Client/Asset */}
            <div className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                1. Produk Keluar (Master SKU) &amp; Aset Perusahaan Klien
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Pilih Barang dari Master Katalog SKU *</label>
                  <select
                    value={selectionKey}
                    onChange={(e) => handleSelectItem(e.target.value)}
                    className={inputCls}
                    required
                  >
                    {hardwareStockSkus.length > 0 && (
                      <optgroup label="Master SKU — Hardware &amp; Stok Gudang">
                        {hardwareStockSkus.map((c) => {
                          const sp = c.linkedSparePartId
                            ? sparePartMap.get(c.linkedSparePartId)
                            : null;
                          return (
                            <option key={c.id} value={`sku:${c.id}`}>
                              [{c.sku}] {c.name} — {sp ? `Sisa Stok: ${sp.stockQty} ${sp.unit}` : 'Stok: 0'}
                            </option>
                          );
                        })}
                      </optgroup>
                    )}
                    {otherHardwareOrServiceSkus.length > 0 && (
                      <optgroup label="Master SKU Lainnya (Jasa Hardware / Service)">
                        {otherHardwareOrServiceSkus.map((c) => (
                          <option key={c.id} value={`sku:${c.id}`}>
                            [{c.sku}] {c.name} ({c.category})
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {unlinkedLegacyParts.length > 0 && (
                      <optgroup label="Stok Gudang Legacy (Belum Tertaut SKU)">
                        {unlinkedLegacyParts.map((p) => (
                          <option key={p.id} value={`part:${p.id}`}>
                            [{p.partCode}] {p.name} — Sisa Stok: {p.stockQty} {p.unit}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  {(selected.part || selected.cat) && (
                    <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                      {selected.cat ? `SKU: ${selected.cat.sku}` : ''}
                      {selected.part
                        ? ` · Supplier: ${selected.part.supplierName || '—'} · Garansi Supplier: ${
                            selected.part.supplierWarrantyMonths > 0
                              ? `${selected.part.supplierWarrantyMonths} bln`
                              : 'Tidak tercatat'
                          }`
                        : ' · Stok gudang akan ditautkan otomatis'}
                    </div>
                  )}
                </div>

                <div>
                  <label className={labelCls}>Jumlah Keluar (Qty) *</label>
                  <input
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className={`${inputCls} font-mono`}
                    required
                  />
                </div>
                <div>
                  <label className={labelCls}>Serial Number / Batch Part Baru</label>
                  <input
                    type="text"
                    value={partSerialNumber}
                    onChange={(e) => setPartSerialNumber(e.target.value)}
                    placeholder="S/N pada stiker part (untuk klaim garansi)"
                    className={`${inputCls} font-mono`}
                  />
                </div>

                <div className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 space-y-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Harga Jual &amp; Modal HPP (Terisi dari Master SKU · Dapat Diedit)
                    </span>
                    <span className="text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      Modal Beli Gudang: {formatCurrencyIdr(unitCostPrice)} / unit
                    </span>
                  </div>

                  <div>
                    <label className={labelCls}>Harga Jual Satuan (IDR) *</label>
                    <input
                      type="number"
                      min={0}
                      value={sellingPrice}
                      onChange={(e) => setSellingPrice(e.target.value)}
                      placeholder="Masukkan harga jual per unit (Rp)"
                      className={`${inputCls} font-mono`}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3 border-t border-zinc-200/80 pt-3 text-xs dark:border-zinc-800">
                    <div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">Total Modal (HPP)</div>
                      <div className="mt-0.5 font-medium tabular-nums text-zinc-700 dark:text-zinc-300">
                        {formatCurrencyIdr(totalCostAmount)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">Total Harga Jual</div>
                      <div className="mt-0.5 font-semibold tabular-nums text-brand-700 dark:text-brand-400">
                        {formatCurrencyIdr(totalSellingAmount)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">Selisih / Margin</div>
                      <div
                        className={`mt-0.5 font-mono font-semibold tabular-nums ${
                          !hasManualSellingPrice
                            ? 'text-slate-500 dark:text-zinc-500'
                            : marginAmount >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {hasManualSellingPrice
                          ? `${marginAmount > 0 ? '+' : ''}${formatCurrencyIdr(marginAmount)}`
                          : '—'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  <label className={labelCls}>Perusahaan Klien Penerima *</label>
                  <select
                    value={companyId ?? ''}
                    onChange={(e) => {
                      setCompanyId(e.target.value || null);
                      setAssetEntryId(null);
                    }}
                    className={inputCls}
                  >
                    <option value="">Klien Umum / Non-Terdaftar</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code ? `[${c.code}] ` : ''}{c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className={labelCls}>Pilih Aset Klien di Vault (Opsional)</label>
                  <select
                    value={assetEntryId ?? ''}
                    onChange={(e) => handleSelectAsset(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Input nama perangkat manual di bawah</option>
                    {availableClientAssets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} {a.assetTag ? `(${a.assetTag})` : ''} — {a.subType}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className={labelCls}>Nama / Identitas Perangkat yang Diganti *</label>
                  <input
                    type="text"
                    value={assetLabel}
                    onChange={(e) => setAssetLabel(e.target.value)}
                    placeholder="Contoh: PC-FIN-03 (Divisi Akuntansi) atau Printer Kasir Loket 2"
                    className={inputCls}
                    required
                  />
                </div>
              </div>
            </div>

            {/* Kanan: Tanggal Pergantian, Garansi Part & Pemasangan */}
            <div className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                2. Garansi Part &amp; Data Pemasangan
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Tanggal Pergantian *</label>
                  <input
                    type="date"
                    value={replacementDate}
                    onChange={(e) =>
                      handleReplacementDateOrWarranty(e.target.value, partWarrantyMonths)
                    }
                    className={`${inputCls} font-mono`}
                    required
                  />
                </div>
                <div>
                  <label className={labelCls}>Garansi Part (Bulan)</label>
                  <input
                    type="number"
                    min={0}
                    value={partWarrantyMonths}
                    onChange={(e) =>
                      handleReplacementDateOrWarranty(replacementDate, e.target.value)
                    }
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Garansi Part Berakhir Tanggal</label>
                <input
                  type="date"
                  value={partWarrantyExpiry}
                  onChange={(e) => setPartWarrantyExpiry(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <label className={labelCls}>Teknisi Pemasang</label>
                <input
                  type="text"
                  value={installedBy}
                  onChange={(e) => setInstalledBy(e.target.value)}
                  placeholder="Nama teknisi yang melakukan pemasangan"
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Tanggal Pemasangan</label>
                  <input
                    type="date"
                    value={installationDate}
                    onChange={(e) =>
                      handleInstallDateOrWarranty(e.target.value, installWarrantyMonths)
                    }
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Garansi Pasang (Bulan)</label>
                  <input
                    type="number"
                    min={0}
                    value={installWarrantyMonths}
                    onChange={(e) =>
                      handleInstallDateOrWarranty(installationDate, e.target.value)
                    }
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Garansi Pemasangan Berakhir Tanggal</label>
                <input
                  type="date"
                  value={installWarrantyExpiry}
                  onChange={(e) => setInstallWarrantyExpiry(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label className={labelCls}>Catatan Pemasangan &amp; Kondisi Part Lama</label>
                <textarea
                  rows={3}
                  value={installationNotes}
                  onChange={(e) => setInstallationNotes(e.target.value)}
                  placeholder="Contoh: Part lama bad sector/hangus, sudah diganti & uji operasional berjalan normal."
                  className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

/* 9. CATAT STOK OPNAME & AUDIT FISIK GUDANG */
export function AddStockOpnamePage({
  spareParts,
  onSave,
  onCancel,
}: {
  spareParts: SparePartItem[];
  onSave: (data: Omit<StockOpnameRecord, 'id' | 'createdAt'>) => void;
  onCancel: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const firstPart = spareParts[0] ?? null;

  const [partId, setPartId] = useState(firstPart?.id ?? '');
  const [opnameDate, setOpnameDate] = useState(today);
  const [physicalQty, setPhysicalQty] = useState(String(firstPart?.stockQty ?? 0));
  const [auditor, setAuditor] = useState('');
  const [reason, setReason] = useState('');

  const selectedPart = useMemo(
    () => spareParts.find((p) => p.id === partId) ?? null,
    [spareParts, partId]
  );

  const systemQty = selectedPart?.stockQty ?? 0;
  const parsedPhysical = Math.max(0, Number(physicalQty) || 0);
  const difference = parsedPhysical - systemQty;

  const handleSelectPart = (nextId: string) => {
    setPartId(nextId);
    const found = spareParts.find((p) => p.id === nextId);
    if (found) {
      setPhysicalQty(String(found.stockQty));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPart) return;
    onSave({
      opnameDate,
      partId: selectedPart.id,
      partCode: selectedPart.partCode,
      partName: selectedPart.name,
      systemQty,
      physicalQty: parsedPhysical,
      difference,
      auditor: auditor.trim() || 'Tim Gudang',
      reason: reason.trim(),
    });
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-3xl space-y-6 p-5 sm:p-6 lg:p-8">
        <PageHeader
          title="Catat Stok Opname & Audit Fisik"
          subtitle="Sesuaikan jumlah stok sistem dengan hasil penghitungan fisik di rak gudang."
          submitLabel="Simpan Hasil Opname"
          onCancel={onCancel}
        />

        {spareParts.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-8 text-center text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            Belum ada master spare part di gudang untuk diaudit.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="sm:col-span-2">
              <label className={labelCls}>Pilih Komponen Spare Part *</label>
              <select
                value={partId}
                onChange={(e) => handleSelectPart(e.target.value)}
                className={inputCls}
                required
              >
                {spareParts.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.partCode}] {p.name} — Stok Sistem: {p.stockQty} {p.unit}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Tanggal Audit Opname *</label>
              <input
                type="date"
                value={opnameDate}
                onChange={(e) => setOpnameDate(e.target.value)}
                className={`${inputCls} font-mono`}
                required
              />
            </div>

            <div>
              <label className={labelCls}>Nama Auditor / Petugas *</label>
              <input
                type="text"
                value={auditor}
                onChange={(e) => setAuditor(e.target.value)}
                placeholder="Contoh: Dimas Pratama"
                className={inputCls}
                required
              />
            </div>

            <div>
              <label className={labelCls}>Stok Tercatat di Sistem</label>
              <input
                type="text"
                readOnly
                value={`${systemQty} ${selectedPart?.unit ?? 'Pcs'}`}
                className={`${inputCls} bg-zinc-50 font-mono text-slate-600 dark:bg-zinc-950/80 dark:text-zinc-400`}
              />
            </div>

            <div>
              <label className={labelCls}>Hasil Hitung Fisik Gudang *</label>
              <input
                type="number"
                min={0}
                value={physicalQty}
                onChange={(e) => setPhysicalQty(e.target.value)}
                className={`${inputCls} font-mono`}
                required
              />
            </div>

            <div className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-400">Selisih Penyesuaian Stok:</span>
                <span
                  className={`text-sm font-semibold tabular-nums ${
                    difference === 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : difference > 0
                        ? 'text-brand-700 dark:text-brand-400'
                        : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {difference === 0 ? '0 (Sesuai)' : difference > 0 ? `+${difference}` : difference}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Menyimpan audit ini akan memperbarui stok komponen menjadi {parsedPhysical}{' '}
                {selectedPart?.unit ?? 'Pcs'}.
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className={labelCls}>Keterangan / Penyebab Selisih</label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: Stok fisik di rak sesuai, atau terdapat 1 unit terpakai darurat..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

/* 10. TAMBAH / EDIT SUPPLIER */
export function AddSupplierPage({
  initialSupplier,
  onSave,
  onCancel,
}: {
  initialSupplier: SupplierEntity | null;
  onSave: (data: Omit<SupplierEntity, 'id' | 'createdAt'>, existingId?: string) => void;
  onCancel: () => void;
}) {
  const [code, setCode] = useState(initialSupplier?.code ?? '');
  const [name, setName] = useState(initialSupplier?.name ?? '');
  const [categoryFocus, setCategoryFocus] = useState<string>(
    initialSupplier?.categoryFocus ?? 'Komputer & Server'
  );
  const [picName, setPicName] = useState(initialSupplier?.picName ?? '');
  const [phone, setPhone] = useState(initialSupplier?.phone ?? '');
  const [email, setEmail] = useState(initialSupplier?.email ?? '');
  const [address, setAddress] = useState(initialSupplier?.address ?? '');
  const [notes, setNotes] = useState(initialSupplier?.notes ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave(
      {
        code: code.trim().toUpperCase() || `SUP-${Date.now().toString().slice(-3)}`,
        name: name.trim(),
        categoryFocus: categoryFocus.trim() || 'Umum',
        picName: picName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        notes: notes.trim(),
      },
      initialSupplier?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6 p-5 sm:p-6 lg:p-8">
        <PageHeader
          title={initialSupplier ? `Edit Supplier: ${initialSupplier.name}` : 'Tambah Supplier Baru'}
          subtitle="Simpan data distributor atau toko spare part beserta kontak PIC sales dan alamat klaim garansi."
          submitLabel={initialSupplier ? 'Simpan Perubahan' : 'Simpan Supplier'}
          onCancel={onCancel}
        />

        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="sm:col-span-2">
            <label className={labelCls}>Nama Perusahaan / Toko Supplier *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: PT Metrodata Distribusi Teknologi"
              className={inputCls}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Kode Supplier</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="SUP-005"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Fokus Kategori Komponen</label>
            <select
              value={categoryFocus}
              onChange={(e) => setCategoryFocus(e.target.value)}
              className={inputCls}
            >
              {SPARE_PART_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              <option value="Multi Kategori">Multi Kategori</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Nama PIC / Account Executive</label>
            <input
              type="text"
              value={picName}
              onChange={(e) => setPicName(e.target.value)}
              placeholder="Nama sales / teknisi RMA"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Nomor Telepon / WhatsApp</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="021-XXXX-XXXX / 0812-XXXX-XXXX"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Email Sales / RMA</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="sales@supplier.co.id"
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Alamat Kantor / Gudang Supplier</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Alamat lengkap untuk pengiriman atau klaim garansi"
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Catatan Tambahan</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Termin pembayaran, estimasi kirim, atau syarat garansi RMA..."
              className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
            />
          </div>
        </div>
      </form>
    </div>
  );
}

/* 11. TAMBAH / EDIT ARTIKEL BASIS PENGETAHUAN (SOP HELPDESK) */
export function AddKnowledgeArticlePage({
  initialArticle,
  onSave,
  onCancel,
}: {
  initialArticle: KnowledgeArticle | null;
  onSave: (
    data: Omit<KnowledgeArticle, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onCancel: () => void;
}) {
  const [articleCode, setArticleCode] = useState(initialArticle?.articleCode ?? '');
  const [title, setTitle] = useState(initialArticle?.title ?? '');
  const [category, setCategory] = useState<TicketCategory>(
    initialArticle?.category ?? 'Insiden Hardware'
  );
  const [author, setAuthor] = useState(initialArticle?.author ?? 'Tim Helpdesk IT');
  const [symptoms, setSymptoms] = useState(initialArticle?.symptoms ?? '');
  const [solutionSteps, setSolutionSteps] = useState(initialArticle?.solutionSteps ?? '');
  const [tagsRaw, setTagsRaw] = useState((initialArticle?.tags ?? []).join(', '));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !solutionSteps.trim()) return;
    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    onSave(
      {
        articleCode: articleCode.trim().toUpperCase() || `KB-${Date.now().toString().slice(-4)}`,
        title: title.trim(),
        category,
        symptoms: symptoms.trim(),
        solutionSteps: solutionSteps.trim(),
        tags,
        author: author.trim() || 'Tim Helpdesk IT',
      },
      initialArticle?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6 p-5 sm:p-6 lg:p-8">
        <PageHeader
          title={
            initialArticle
              ? `Edit Artikel SOP: ${initialArticle.articleCode}`
              : 'Tambah Artikel Basis Pengetahuan (SOP)'
          }
          subtitle="Dokumentasikan gejala masalah dan panduan langkah penyelesaian agar dapat disisipkan langsung ke tindak lanjut tiket Helpdesk."
          submitLabel={initialArticle ? 'Simpan Perubahan SOP' : 'Simpan Artikel SOP'}
          onCancel={onCancel}
        />

        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="sm:col-span-2">
            <label className={labelCls}>Judul Panduan / Artikel SOP *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: SOP Reset Spooler Printer & Penanganan Error Offline"
              className={inputCls}
              required
            />
          </div>

          <div>
            <label className={labelCls}>Kode Artikel (KB)</label>
            <input
              type="text"
              value={articleCode}
              onChange={(e) => setArticleCode(e.target.value)}
              placeholder="KB-HW-005"
              className={`${inputCls} font-mono`}
            />
          </div>

          <div>
            <label className={labelCls}>Kategori Masalah</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TicketCategory)}
              className={inputCls}
            >
              {TICKET_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Penulis / Teknisi Penyusun</label>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Tim Helpdesk / Network Ops"
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Tag Kata Kunci (pisahkan koma)</label>
            <input
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="Printer, VPN, RDP, SOP"
              className={inputCls}
            />
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}>Gejala / Kondisi Awal Masalah</label>
            <textarea
              rows={2}
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              placeholder="Jelaskan ciri gangguan atau pesan error yang sering dilaporkan user..."
              className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
            />
          </div>

          <div className="sm:col-span-2">
            <label className={labelCls}>Langkah Penanganan / Solusi Standar *</label>
            <textarea
              rows={6}
              value={solutionSteps}
              onChange={(e) => setSolutionSteps(e.target.value)}
              placeholder="1. Periksa koneksi kabel...&#10;2. Lakukan restart layanan...&#10;3. Catat hasil pengujian..."
              className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              required
            />
          </div>
        </div>
      </form>
    </div>
  );
}

/* 12. TAMBAH / EDIT LOKASI & CABANG KLIEN */
export function AddClientBranchPage({
  initialBranch,
  companies,
  defaultCompanyId,
  onSave,
  onCancel,
}: {
  initialBranch: ClientBranch | null;
  companies: CompanyEntity[];
  defaultCompanyId: string | null;
  onSave: (
    data: Omit<ClientBranch, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onCancel: () => void;
}) {
  const [companyId, setCompanyId] = useState(
    initialBranch?.companyId ?? defaultCompanyId ?? companies[0]?.id ?? ''
  );
  const [branchCode, setBranchCode] = useState(initialBranch?.branchCode ?? '');
  const [name, setName] = useState(initialBranch?.name ?? '');
  const [siteType, setSiteType] = useState<BranchSiteType>(
    initialBranch?.siteType ?? 'Kantor Cabang'
  );
  const [city, setCity] = useState(initialBranch?.city ?? '');
  const [address, setAddress] = useState(initialBranch?.address ?? '');
  const [subnetCidr, setSubnetCidr] = useState(initialBranch?.subnetCidr ?? '');
  const [picName, setPicName] = useState(initialBranch?.picName ?? '');
  const [picPhone, setPicPhone] = useState(initialBranch?.picPhone ?? '');
  const [isPrimary, setIsPrimary] = useState(initialBranch?.isPrimary ?? false);
  const [notes, setNotes] = useState(initialBranch?.notes ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !name.trim()) return;
    onSave(
      {
        companyId,
        branchCode: branchCode.trim().toUpperCase() || `BR-${Date.now().toString().slice(-4)}`,
        name: name.trim(),
        siteType,
        city: city.trim(),
        address: address.trim(),
        subnetCidr: subnetCidr.trim(),
        picName: picName.trim(),
        picPhone: picPhone.trim(),
        isPrimary,
        notes: notes.trim(),
      },
      initialBranch?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6 p-5 sm:p-6 lg:p-8">
        <PageHeader
          title={
            initialBranch
              ? `Edit Cabang: ${initialBranch.name}`
              : 'Tambah Lokasi & Cabang Klien'
          }
          subtitle="Catat lokasi operasional kantor cabang, pabrik, gerai, atau rack data center milik perusahaan klien."
          submitLabel={initialBranch ? 'Simpan Perubahan' : 'Simpan Lokasi Cabang'}
          onCancel={onCancel}
        />

        {companies.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-8 text-center text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            Silakan tambahkan data Perusahaan Klien terlebih dahulu sebelum menambah lokasi cabang.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="sm:col-span-2">
              <label className={labelCls}>Perusahaan Klien *</label>
              <select
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
                className={inputCls}
                required
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code ? `[${c.code}] ` : ''}{c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Nama Lokasi / Cabang *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Kantor Cabang Bandung / Gudang Cikarang"
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Kode Cabang</label>
              <input
                type="text"
                value={branchCode}
                onChange={(e) => setBranchCode(e.target.value)}
                placeholder="CKM-BDG-01"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Tipe Lokasi</label>
              <select
                value={siteType}
                onChange={(e) => setSiteType(e.target.value as BranchSiteType)}
                className={inputCls}
              >
                {BRANCH_SITE_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Kota / Wilayah</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Jakarta Selatan, Bandung, Surabaya..."
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Subnet LAN / CIDR</label>
              <input
                type="text"
                value={subnetCidr}
                onChange={(e) => setSubnetCidr(e.target.value)}
                placeholder="10.20.15.0/24"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>PIC Lokasi</label>
              <input
                type="text"
                value={picName}
                onChange={(e) => setPicName(e.target.value)}
                placeholder="Nama penanggung jawab lokasi"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Telepon / WhatsApp Lokasi</label>
              <input
                type="text"
                value={picPhone}
                onChange={(e) => setPicPhone(e.target.value)}
                placeholder="0812-XXXX-XXXX"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Alamat Lengkap Lokasi</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Jalan, gedung, lantai..."
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={isPrimary}
                  onChange={(e) => setIsPrimary(e.target.checked)}
                  className="rounded border-zinc-300 accent-brand-500 text-brand-500"
                />
                Tandai sebagai lokasi utama (Headquarters) perusahaan ini
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Catatan Jaringan / Akses Gedung</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Jam operasional, prosedur izin akses server room, dll..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

/* 13. TAMBAH / EDIT KONTAK & PIC KLIEN */
export function AddClientContactPage({
  initialContact,
  companies,
  branches,
  defaultCompanyId,
  onSave,
  onCancel,
}: {
  initialContact: ClientContact | null;
  companies: CompanyEntity[];
  branches: ClientBranch[];
  defaultCompanyId: string | null;
  onSave: (
    data: Omit<ClientContact, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onCancel: () => void;
}) {
  const [companyId, setCompanyId] = useState(
    initialContact?.companyId ?? defaultCompanyId ?? companies[0]?.id ?? ''
  );
  const [branchId, setBranchId] = useState<string | null>(initialContact?.branchId ?? null);
  const [name, setName] = useState(initialContact?.name ?? '');
  const [roleTitle, setRoleTitle] = useState(initialContact?.roleTitle ?? '');
  const [department, setDepartment] = useState(initialContact?.department ?? '');
  const [phone, setPhone] = useState(initialContact?.phone ?? '');
  const [email, setEmail] = useState(initialContact?.email ?? '');
  const [escalationLevel, setEscalationLevel] = useState<ContactEscalationLevel>(
    initialContact?.escalationLevel ?? 'Utama (PIC)'
  );
  const [notes, setNotes] = useState(initialContact?.notes ?? '');

  const availableBranches = useMemo(
    () => branches.filter((b) => b.companyId === companyId),
    [branches, companyId]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyId || !name.trim()) return;
    onSave(
      {
        companyId,
        branchId,
        name: name.trim(),
        roleTitle: roleTitle.trim(),
        department: department.trim(),
        phone: phone.trim(),
        email: email.trim(),
        escalationLevel,
        notes: notes.trim(),
      },
      initialContact?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6 p-5 sm:p-6 lg:p-8">
        <PageHeader
          title={initialContact ? `Edit Kontak: ${initialContact.name}` : 'Tambah Kontak & PIC Klien'}
          subtitle="Simpan daftar kontak pengambil keputusan, IT lokal, finance approver, dan kontak eskalasi darurat dari perusahaan klien."
          submitLabel={initialContact ? 'Simpan Perubahan' : 'Simpan Kontak PIC'}
          onCancel={onCancel}
        />

        {companies.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-8 text-center text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            Silakan tambahkan data Perusahaan Klien terlebih dahulu sebelum menambah kontak PIC.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200/90 bg-white p-6 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
            <div>
              <label className={labelCls}>Perusahaan Klien *</label>
              <select
                value={companyId}
                onChange={(e) => {
                  setCompanyId(e.target.value);
                  setBranchId(null);
                }}
                className={inputCls}
                required
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code ? `[${c.code}] ` : ''}{c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Lokasi Cabang (Opsional)</label>
              <select
                value={branchId ?? ''}
                onChange={(e) => setBranchId(e.target.value || null)}
                className={inputCls}
              >
                <option value="">Semua Lokasi / Kantor Pusat</option>
                {availableBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    [{b.branchCode}] {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Nama Lengkap Kontak *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Budi Santoso"
                className={inputCls}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Level Peran / Eskalasi</label>
              <select
                value={escalationLevel}
                onChange={(e) => setEscalationLevel(e.target.value as ContactEscalationLevel)}
                className={inputCls}
              >
                {CONTACT_ESCALATION_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Jabatan / Role</label>
              <input
                type="text"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="IT Manager, Finance Head, Supervisor..."
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Departemen / Divisi</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Sistem Informasi, Keuangan..."
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Nomor Telepon / WhatsApp</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812-XXXX-XXXX"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Alamat Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@perusahaan.co.id"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Catatan Kewenangan / Eskalasi</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan ruang lingkup persetujuan PO, akses server, atau jam kontak..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
          </div>
        )}
      </form>
    </div>
  );
}



