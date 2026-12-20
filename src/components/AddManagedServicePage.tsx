import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  ClientBranch,
  CompanyEntity,
  MANAGED_SERVICE_BILLING_CYCLES,
  MANAGED_SERVICE_CATEGORIES,
  MANAGED_SERVICE_CONTRACT_STATUSES,
  MANAGED_SERVICE_FREQUENCIES,
  MANAGED_SERVICE_MODES,
  MANAGED_SERVICE_PRESETS,
  MANAGED_SERVICE_VISIT_TYPES,
  ManagedServiceBillingCycle,
  ManagedServiceCatalogItem,
  ManagedServiceCategory,
  ManagedServiceContract,
  ManagedServiceContractStatus,
  ManagedServiceMaintenanceFrequency,
  ManagedServiceMode,
  ManagedServicePreset,
  ManagedServiceTechnicalSpecs,
  ManagedServiceVisitType,
  ProductCatalogItem,
  VaultEntry,
} from '../types/vault';
import {
  addMonthsToIsoDate,
  formatCurrencyIdr,
  generateId,
  generateManagedBillingSchedules,
  generateManagedVisitSchedules,
  mergeManagedBillingSchedulesForEdit,
  mergeManagedVisitSchedulesForEdit,
} from '../utils/storage';
import { formatSktDocumentNumber } from '../utils/sktLetterhead';

const inputCls =
  'h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder-zinc-500';
const labelCls = 'mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400';

interface AddManagedServicePageProps {
  initialContract: ManagedServiceContract | null;
  renewFromContract?: ManagedServiceContract | null;
  existingNumbers?: string[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  entries: VaultEntry[];
  productCatalog: ProductCatalogItem[];
  defaultCompanyId: string | null;
  currentUserName: string;
  onSave: (
    data: Omit<ManagedServiceContract, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onCancel: () => void;
}

export function AddManagedServicePage({
  initialContract,
  renewFromContract = null,
  existingNumbers = [],
  companies,
  branches,
  entries,
  productCatalog,
  defaultCompanyId,
  currentUserName,
  onSave,
  onCancel,
}: AddManagedServicePageProps) {
  const seed = initialContract ?? renewFromContract ?? null;
  const isRenewal = !initialContract && Boolean(renewFromContract);
  const today = new Date().toISOString().slice(0, 10);

  const defaultStartDate = isRenewal && renewFromContract?.endDate
    ? addMonthsToIsoDate(renewFromContract.endDate, 0)
    : initialContract?.startDate ?? today;
  const defaultEndDate = isRenewal
    ? addMonthsToIsoDate(defaultStartDate, 12)
    : initialContract?.endDate ?? addMonthsToIsoDate(today, 12);

  const defaultNum = formatSktDocumentNumber('MSP', defaultStartDate, existingNumbers, 1);

  const initCompanyId =
    seed?.companyId ?? defaultCompanyId ?? companies[0]?.id ?? '';
  const initCompany = companies.find((c) => c.id === initCompanyId);

  const [contractNumber, setContractNumber] = useState(
    initialContract?.contractNumber ?? defaultNum
  );
  const [isManualNum, setIsManualNum] = useState(Boolean(initialContract));
  const [title, setTitle] = useState(
    isRenewal && renewFromContract
      ? `${renewFromContract.title} (Perpanjangan)`
      : initialContract?.title ?? ''
  );
  const [serviceCategory, setServiceCategory] = useState<ManagedServiceCategory>(
    seed?.serviceCategory ?? 'IT Maintenance & Support'
  );
  const [serviceMode, setServiceMode] = useState<ManagedServiceMode>(
    seed?.serviceMode ?? 'On-Site & Remote'
  );
  const [status, setStatus] = useState<ManagedServiceContractStatus>(
    isRenewal ? 'Aktif' : initialContract?.status ?? 'Aktif'
  );

  const [companyId, setCompanyId] = useState<string>(initCompanyId);
  const [branchId, setBranchId] = useState<string>(seed?.branchId ?? '');
  const [clientPic, setClientPic] = useState(
    seed?.clientPic ?? initCompany?.picName ?? ''
  );
  const [clientPhone, setClientPhone] = useState(
    seed?.clientPhone ?? initCompany?.picContact ?? ''
  );
  const [assignedLead, setAssignedLead] = useState(
    seed?.assignedLead ?? currentUserName ?? ''
  );
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [endDate, setEndDate] = useState(defaultEndDate);
  const [reminderDaysBeforeExpiry, setReminderDaysBeforeExpiry] = useState(
    String(seed?.reminderDaysBeforeExpiry ?? 30)
  );

  const [billingCycle, setBillingCycle] = useState<ManagedServiceBillingCycle>(
    seed?.billingCycle ?? 'Bulanan'
  );
  const [recurringFee, setRecurringFee] = useState(String(seed?.recurringFee ?? 5000000));
  const [taxPercent, setTaxPercent] = useState(String(seed?.taxPercent ?? 11));

  const [maintenanceFrequency, setMaintenanceFrequency] =
    useState<ManagedServiceMaintenanceFrequency>(
      seed?.maintenanceFrequency ?? 'Bulanan'
    );
  const [visitType, setVisitType] = useState<ManagedServiceVisitType>(
    seed?.visitSchedules?.[0]?.visitType ?? 'Preventive Maintenance On-Site'
  );
  const [slaResponseHours, setSlaResponseHours] = useState(
    String(seed?.slaResponseHours ?? 2)
  );
  const [slaResolutionHours, setSlaResolutionHours] = useState(
    String(seed?.slaResolutionHours ?? 8)
  );
  const [supportWindow, setSupportWindow] = useState(
    seed?.supportWindow ?? 'Senin–Sabtu (08:30–17:30 WIB)'
  );
  const [monthlyTicketQuota, setMonthlyTicketQuota] = useState(
    String(seed?.monthlyTicketQuota ?? 15)
  );
  const [monthlyVisitQuota, setMonthlyVisitQuota] = useState(
    String(seed?.monthlyVisitQuota ?? 1)
  );
  const [overageNote, setOverageNote] = useState(seed?.overageNote ?? '');

  const [technicalSpecs, setTechnicalSpecs] = useState<ManagedServiceTechnicalSpecs>(
    seed?.technicalSpecs ?? {
      domainOrUrl: '',
      serverOrHostingInfo: '',
      emailAccountQuota: '',
      storageQuota: '',
      sslOrDomainExpiry: '',
      applicationModules: '',
      backupSchedule: '',
      managedAssetIds: [],
    }
  );
  const [assetSearch, setAssetSearch] = useState('');

  const [catalogLineItems, setCatalogLineItems] = useState<ManagedServiceCatalogItem[]>(
    seed?.catalogLineItems ?? []
  );
  const [selectedSkuId, setSelectedSkuId] = useState('');

  const [termsAndConditions, setTermsAndConditions] = useState(
    seed?.termsAndConditions ??
      '1. Layanan diberikan sesuai SLA dan cakupan spesifikasi pada kontrak ini.\n2. Tagihan diterbitkan sesuai siklus penagihan dan diselesaikan sesuai jatuh tempo.'
  );
  const [notes, setNotes] = useState(seed?.notes ?? '');
  const [formError, setFormError] = useState<string | null>(null);

  const companyBranches = useMemo(
    () => (companyId ? branches.filter((b) => b.companyId === companyId) : branches),
    [branches, companyId]
  );

  const companyAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return entries.filter((e) => {
      if (companyId && e.companyId && e.companyId !== companyId) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.subType.toLowerCase().includes(q) ||
        (e.host || '').toLowerCase().includes(q) ||
        (e.assetTag || '').toLowerCase().includes(q)
      );
    });
  }, [entries, companyId, assetSearch]);

  const activeSkus = useMemo(
    () => productCatalog.filter((c) => c.isActive),
    [productCatalog]
  );

  const applyPreset = (preset: ManagedServicePreset) => {
    setServiceCategory(preset.category);
    setServiceMode(preset.mode);
    setBillingCycle(preset.billingCycle);
    setMaintenanceFrequency(preset.maintenanceFrequency);
    setVisitType(preset.defaultVisitType);
    setSlaResponseHours(String(preset.slaResponseHours));
    setSlaResolutionHours(String(preset.slaResolutionHours));
    setSupportWindow(preset.supportWindow);
    setMonthlyTicketQuota(String(preset.monthlyTicketQuota));
    setMonthlyVisitQuota(String(preset.monthlyVisitQuota));
    setRecurringFee(String(preset.suggestedFee));
    setOverageNote(preset.overageNote);
    setTermsAndConditions(preset.termsTemplate);
    setTechnicalSpecs((prev) => ({
      ...prev,
      ...preset.defaultSpecs,
    }));
    if (!title.trim()) {
      const cmpName = companies.find((c) => c.id === companyId)?.name;
      setTitle(cmpName ? `${preset.defaultTitle} — ${cmpName}` : preset.defaultTitle);
    }
  };

  const handleCompanyChange = (newCmpId: string) => {
    setCompanyId(newCmpId);
    setBranchId('');
    const cmp = companies.find((c) => c.id === newCmpId);
    if (cmp) {
      if (cmp.picName) setClientPic(cmp.picName);
      if (cmp.picContact) setClientPhone(cmp.picContact);
    }
    setTechnicalSpecs((prev) => ({
      ...prev,
      managedAssetIds: prev.managedAssetIds.filter((aid) => {
        const asset = entries.find((e) => e.id === aid);
        return !newCmpId || !asset?.companyId || asset.companyId === newCmpId;
      }),
    }));
  };

  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    if (!isManualNum) {
      setContractNumber(formatSktDocumentNumber('MSP', val, existingNumbers, 1));
    }
  };

  const handleAddCatalogLine = () => {
    const sku = activeSkus.find((s) => s.id === selectedSkuId);
    if (!sku) return;
    const nextItems: ManagedServiceCatalogItem[] = [
      ...catalogLineItems,
      {
        id: generateId('msci'),
        catalogItemId: sku.id,
        sku: sku.sku,
        name: sku.name,
        qty: 1,
        unit: sku.unit || 'Paket',
        unitPrice: sku.sellingPrice,
        notes: sku.description || '',
      },
    ];
    setCatalogLineItems(nextItems);
    setSelectedSkuId('');
    const summed = nextItems.reduce((s, it) => s + it.qty * it.unitPrice, 0);
    if (summed > 0) setRecurringFee(String(summed));
  };

  const handleAddCustomLine = () => {
    setCatalogLineItems((prev) => [
      ...prev,
      {
        id: generateId('msci'),
        catalogItemId: null,
        sku: '',
        name: '',
        qty: 1,
        unit: 'Paket',
        unitPrice: 0,
        notes: '',
      },
    ]);
  };

  const updateCatalogLine = (id: string, patch: Partial<ManagedServiceCatalogItem>) => {
    setCatalogLineItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, ...patch } : it))
    );
  };

  const toggleAssetId = (assetId: string) => {
    setTechnicalSpecs((prev) => ({
      ...prev,
      managedAssetIds: prev.managedAssetIds.includes(assetId)
        ? prev.managedAssetIds.filter((id) => id !== assetId)
        : [...prev.managedAssetIds, assetId],
    }));
  };

  const catalogSubtotal = useMemo(
    () =>
      catalogLineItems.reduce(
        (s, it) => s + Math.max(1, it.qty) * Math.max(0, it.unitPrice),
        0
      ),
    [catalogLineItems]
  );

  const numericFee = Math.max(0, Number(recurringFee) || 0);
  const numericTax = Math.max(0, Number(taxPercent) || 0);
  const numericReminderDays = Math.max(1, Number(reminderDaysBeforeExpiry) || 30);
  const feeWithTax = Math.round(numericFee * (1 + numericTax / 100));

  const previewSchedules = useMemo(() => {
    const generatedBilling = generateManagedBillingSchedules({
      startDate,
      endDate,
      billingCycle,
      recurringFee: numericFee,
      taxPercent: numericTax,
    });
    const billing = initialContract
      ? mergeManagedBillingSchedulesForEdit(initialContract.billingSchedules, generatedBilling)
      : generatedBilling;

    const deliveryMode: 'On-Site' | 'Remote' =
      serviceMode === 'Remote Monitoring & Support' ? 'Remote' : 'On-Site';

    const generatedVisits = generateManagedVisitSchedules({
      startDate,
      endDate,
      frequency: maintenanceFrequency,
      visitType,
      deliveryMode,
      assignedTechnician: assignedLead.trim(),
    });
    const visits = initialContract
      ? mergeManagedVisitSchedulesForEdit(initialContract.visitSchedules, generatedVisits)
      : generatedVisits;

    return { billing, visits };
  }, [
    initialContract,
    startDate,
    endDate,
    billingCycle,
    numericFee,
    numericTax,
    maintenanceFrequency,
    visitType,
    serviceMode,
    assignedLead,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Judul kontrak Managed Service wajib diisi.');
      return;
    }
    if (!startDate || !endDate || endDate < startDate) {
      setFormError('Tanggal berakhir kontrak tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    const cleanLines = catalogLineItems
      .filter((it) => it.name.trim() || it.unitPrice > 0)
      .map((it) => ({
        ...it,
        name: it.name.trim() || 'Item Layanan Managed Service',
        qty: Math.max(1, Number(it.qty) || 1),
        unit: it.unit.trim() || 'Paket',
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      }));

    setFormError(null);
    onSave(
      {
        contractNumber: contractNumber.trim() || defaultNum,
        companyId: companyId || null,
        branchId: branchId || null,
        clientPic: clientPic.trim(),
        clientPhone: clientPhone.trim(),
        serviceCategory,
        serviceMode,
        title: title.trim(),
        status,
        startDate,
        endDate,
        reminderDaysBeforeExpiry: numericReminderDays,
        renewedFromContractId: renewFromContract?.id ?? initialContract?.renewedFromContractId ?? null,
        billingCycle,
        recurringFee: numericFee,
        taxPercent: numericTax,
        maintenanceFrequency,
        slaResponseHours: Math.max(1, Number(slaResponseHours) || 2),
        slaResolutionHours: Math.max(1, Number(slaResolutionHours) || 8),
        supportWindow: supportWindow.trim() || 'Senin–Sabtu (08:30–17:30 WIB)',
        monthlyTicketQuota: Math.max(0, Number(monthlyTicketQuota) || 0),
        monthlyVisitQuota: Math.max(0, Number(monthlyVisitQuota) || 0),
        overageNote: overageNote.trim(),
        assignedLead: assignedLead.trim(),
        catalogLineItems: cleanLines,
        technicalSpecs: {
          domainOrUrl: technicalSpecs.domainOrUrl.trim(),
          serverOrHostingInfo: technicalSpecs.serverOrHostingInfo.trim(),
          emailAccountQuota: technicalSpecs.emailAccountQuota.trim(),
          storageQuota: technicalSpecs.storageQuota.trim(),
          sslOrDomainExpiry: technicalSpecs.sslOrDomainExpiry.trim(),
          applicationModules: technicalSpecs.applicationModules.trim(),
          backupSchedule: technicalSpecs.backupSchedule.trim(),
          managedAssetIds: technicalSpecs.managedAssetIds,
        },
        billingSchedules: previewSchedules.billing,
        visitSchedules: previewSchedules.visits,
        termsAndConditions: termsAndConditions.trim(),
        notes: notes.trim(),
      },
      initialContract?.id
    );
  };

  const showEmailFields = serviceCategory === 'Email Server Bisnis';
  const showWebFields =
    serviceCategory === 'Website & Enterprise Web' ||
    serviceCategory === 'Email Server Bisnis' ||
    serviceCategory === 'Custom Sistem & ERP';
  const showSystemModules = serviceCategory === 'Custom Sistem & ERP';

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-6 p-5 sm:p-6 lg:p-8">
        {/* Top Bar */}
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
                {initialContract
                  ? `Edit Kontrak: ${initialContract.contractNumber}`
                  : isRenewal
                    ? `Perpanjang Kontrak: ${renewFromContract?.contractNumber}`
                    : 'Buat Kontrak Managed Service Baru'}
              </h1>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Atur layanan terkontrak (IT Maintenance, Email Server, Website, Sistem, Cloud, Jaringan), jadwal tagihan berulang, dan jadwal pemeliharaan.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex h-10 items-center rounded-xl border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
            >
              <Check className="h-4 w-4" />
              {initialContract ? 'Simpan Perubahan' : 'Terbitkan Kontrak'}
            </button>
          </div>
        </div>

        {formError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {formError}
          </div>
        )}

        {/* Quick SKT Service Presets */}
        {!initialContract && (
          <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              <Sparkles className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              Template Layanan Cepat PT. SKT Global Indonesia
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {MANAGED_SERVICE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    serviceCategory === preset.category
                      ? 'border-brand-500 bg-brand-50/50 dark:border-brand-500 dark:bg-brand-950/20'
                      : 'border-zinc-200 bg-zinc-50/50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950/40'
                  }`}
                >
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {preset.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {preset.defaultTitle}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Main 2-Col Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 7 Cols */}
          <div className="space-y-6 lg:col-span-7">
            <section className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200 bg-white p-6 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="sm:col-span-2">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Identitas Kontrak &amp; Perusahaan Klien
                </h2>
              </div>

              <div>
                <label className={labelCls}>Nomor Kontrak (MSP)</label>
                <input
                  type="text"
                  value={contractNumber}
                  onChange={(e) => {
                    setIsManualNum(true);
                    setContractNumber(e.target.value);
                  }}
                  className={`${inputCls} font-mono`}
                  required
                />
              </div>

              <div>
                <label className={labelCls}>Status Kontrak</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ManagedServiceContractStatus)}
                  className={inputCls}
                >
                  {MANAGED_SERVICE_CONTRACT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className={labelCls}>Judul Kontrak / Paket Layanan *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Managed Email Server Bisnis (65 Mailbox)"
                  className={inputCls}
                  required
                />
              </div>

              <div>
                <label className={labelCls}>Kategori Layanan SKT</label>
                <select
                  value={serviceCategory}
                  onChange={(e) =>
                    setServiceCategory(e.target.value as ManagedServiceCategory)
                  }
                  className={inputCls}
                >
                  {MANAGED_SERVICE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>Mode Penanganan</label>
                <select
                  value={serviceMode}
                  onChange={(e) => setServiceMode(e.target.value as ManagedServiceMode)}
                  className={inputCls}
                >
                  {MANAGED_SERVICE_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>Perusahaan Klien</label>
                <select
                  value={companyId}
                  onChange={(e) => handleCompanyChange(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Pilih Perusahaan Klien</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code ? `[${c.code}] ` : ''}
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>Cabang / Lokasi (Opsional)</label>
                <select
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Semua / Kantor Pusat</option>
                  {companyBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>PIC Klien</label>
                <input
                  type="text"
                  value={clientPic}
                  onChange={(e) => setClientPic(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>No. Kontak PIC Klien</label>
                <input
                  type="text"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Tanggal Mulai Kontrak</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className={`${inputCls} font-mono`}
                  required
                />
              </div>

              <div>
                <label className={labelCls}>Tanggal Berakhir Kontrak</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={`${inputCls} font-mono`}
                  required
                />
              </div>

              <div>
                <label className={labelCls}>PIC Teknisi / Tim SKT</label>
                <input
                  type="text"
                  value={assignedLead}
                  onChange={(e) => setAssignedLead(e.target.value)}
                  placeholder="Contoh: Tim Infra & Network SKT"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Pengingat Berakhir (Hari Sebelum Tempo)</label>
                <input
                  type="number"
                  min={1}
                  value={reminderDaysBeforeExpiry}
                  onChange={(e) => setReminderDaysBeforeExpiry(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
            </section>

            {/* Adaptive Technical Specs */}
            <section className="grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200 bg-white p-6 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="sm:col-span-2">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Spesifikasi Teknis Layanan ({serviceCategory})
                </h2>
              </div>

              {showWebFields && (
                <div className="sm:col-span-2">
                  <label className={labelCls}>Domain / URL Aplikasi / Web</label>
                  <input
                    type="text"
                    value={technicalSpecs.domainOrUrl}
                    onChange={(e) =>
                      setTechnicalSpecs((p) => ({ ...p, domainOrUrl: e.target.value }))
                    }
                    placeholder="Contoh: mail.perusahaan.co.id atau https://perusahaan.co.id"
                    className={`${inputCls} font-mono`}
                  />
                </div>
              )}

              {showEmailFields && (
                <>
                  <div>
                    <label className={labelCls}>Kuota Akun Mailbox</label>
                    <input
                      type="text"
                      value={technicalSpecs.emailAccountQuota}
                      onChange={(e) =>
                        setTechnicalSpecs((p) => ({ ...p, emailAccountQuota: e.target.value }))
                      }
                      placeholder="Contoh: 50 Akun Mailbox"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Kapasitas Storage Email</label>
                    <input
                      type="text"
                      value={technicalSpecs.storageQuota}
                      onChange={(e) =>
                        setTechnicalSpecs((p) => ({ ...p, storageQuota: e.target.value }))
                      }
                      placeholder="Contoh: 500 GB Total Storage"
                      className={inputCls}
                    />
                  </div>
                </>
              )}

              {!showEmailFields && (
                <div>
                  <label className={labelCls}>Kapasitas Storage / Cloud (Opsional)</label>
                  <input
                    type="text"
                    value={technicalSpecs.storageQuota}
                    onChange={(e) =>
                      setTechnicalSpecs((p) => ({ ...p, storageQuota: e.target.value }))
                    }
                    placeholder="Contoh: 100 GB NVMe SSD"
                    className={inputCls}
                  />
                </div>
              )}

              {showWebFields && (
                <div>
                  <label className={labelCls}>Jatuh Tempo Domain / SSL</label>
                  <input
                    type="date"
                    value={technicalSpecs.sslOrDomainExpiry}
                    onChange={(e) =>
                      setTechnicalSpecs((p) => ({ ...p, sslOrDomainExpiry: e.target.value }))
                    }
                    className={`${inputCls} font-mono`}
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label className={labelCls}>Spesifikasi Server / Cakupan Perangkat &amp; Jaringan</label>
                <input
                  type="text"
                  value={technicalSpecs.serverOrHostingInfo}
                  onChange={(e) =>
                    setTechnicalSpecs((p) => ({ ...p, serverOrHostingInfo: e.target.value }))
                  }
                  placeholder="Contoh: Cloud VPS 8 vCPU 32GB RAM / 25 Workstation + 2 Mikrotik"
                  className={inputCls}
                />
              </div>

              {(showSystemModules || serviceCategory === 'Website & Enterprise Web') && (
                <div className="sm:col-span-2">
                  <label className={labelCls}>Modul Sistem / Aplikasi Terkelola</label>
                  <input
                    type="text"
                    value={technicalSpecs.applicationModules}
                    onChange={(e) =>
                      setTechnicalSpecs((p) => ({ ...p, applicationModules: e.target.value }))
                    }
                    placeholder="Contoh: Inventory, Sales & Billing, API Integrasi ERP"
                    className={inputCls}
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label className={labelCls}>Jadwal &amp; Kebijakan Backup</label>
                <input
                  type="text"
                  value={technicalSpecs.backupSchedule}
                  onChange={(e) =>
                    setTechnicalSpecs((p) => ({ ...p, backupSchedule: e.target.value }))
                  }
                  placeholder="Contoh: Daily Incremental & Weekly Offsite Snapshot (Retensi 30 hari)"
                  className={inputCls}
                />
              </div>
            </section>

            {/* SKU Catalog Items */}
            <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Komponen Paket dari Master Katalog SKU (Opsional)
                </h2>
                <button
                  type="button"
                  onClick={handleAddCustomLine}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Baris Manual
                </button>
              </div>

              <div className="flex gap-2">
                <select
                  value={selectedSkuId}
                  onChange={(e) => setSelectedSkuId(e.target.value)}
                  className="h-9 flex-1 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                >
                  <option value="">Pilih layanan dari Master Katalog SKU...</option>
                  {activeSkus.map((sku) => (
                    <option key={sku.id} value={sku.id}>
                      [{sku.sku}] {sku.name} — {formatCurrencyIdr(sku.sellingPrice)}/{sku.unit}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddCatalogLine}
                  className="h-9 rounded-xl bg-zinc-900 px-3 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
                >
                  Tambahkan
                </button>
              </div>

              {catalogLineItems.length > 0 && (
                <div className="space-y-2">
                  {catalogLineItems.map((it) => (
                    <div
                      key={it.id}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-zinc-200 p-3 sm:grid-cols-12 dark:border-zinc-800"
                    >
                      <input
                        type="text"
                        value={it.name}
                        onChange={(e) =>
                          updateCatalogLine(it.id, { name: e.target.value })
                        }
                        placeholder="Nama komponen layanan"
                        className="h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs sm:col-span-5 dark:border-zinc-700 dark:bg-zinc-950/60"
                      />
                      <input
                        type="number"
                        min={1}
                        value={it.qty}
                        onChange={(e) =>
                          updateCatalogLine(it.id, {
                            qty: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="h-9 rounded-lg border border-zinc-200 bg-white px-2 text-xs font-mono sm:col-span-2 dark:border-zinc-700 dark:bg-zinc-950/60"
                      />
                      <input
                        type="text"
                        value={it.unit}
                        onChange={(e) => updateCatalogLine(it.id, { unit: e.target.value })}
                        className="h-9 rounded-lg border border-zinc-200 bg-white px-2 text-xs sm:col-span-2 dark:border-zinc-700 dark:bg-zinc-950/60"
                      />
                      <div className="flex items-center gap-1 sm:col-span-3">
                        <input
                          type="number"
                          min={0}
                          value={it.unitPrice}
                          onChange={(e) =>
                            updateCatalogLine(it.id, {
                              unitPrice: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="h-9 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-2 text-xs font-mono dark:border-zinc-700 dark:bg-zinc-950/60"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setCatalogLineItems((p) => p.filter((x) => x.id !== it.id))
                          }
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span className="text-slate-600 dark:text-slate-400">
                      Total Komponen SKU:{' '}
                      <strong className="font-mono text-zinc-900 dark:text-zinc-100">
                        {formatCurrencyIdr(catalogSubtotal)}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setRecurringFee(String(catalogSubtotal))}
                      className="font-semibold text-brand-700 hover:underline dark:text-brand-400"
                    >
                      Terapkan ke Biaya Recurring →
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Right 5 Cols */}
          <div className="space-y-6 lg:col-span-5">
            {/* Billing & SLA */}
            <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Penagihan Berulang &amp; SLA Layanan
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className={labelCls}>Siklus Penagihan</label>
                  <select
                    value={billingCycle}
                    onChange={(e) =>
                      setBillingCycle(e.target.value as ManagedServiceBillingCycle)
                    }
                    className={inputCls}
                  >
                    {MANAGED_SERVICE_BILLING_CYCLES.map((bc) => (
                      <option key={bc} value={bc}>
                        {bc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelCls}>Biaya Recurring DPP (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={recurringFee}
                    onChange={(e) => setRecurringFee(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>

                <div>
                  <label className={labelCls}>PPN (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={taxPercent}
                    onChange={(e) => setTaxPercent(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-400">
                    Nilai Tagihan per Termin (incl. PPN)
                  </span>
                  <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                    {formatCurrencyIdr(feeWithTax)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <div>
                  <label className={labelCls}>Frekuensi Pemeliharaan</label>
                  <select
                    value={maintenanceFrequency}
                    onChange={(e) =>
                      setMaintenanceFrequency(
                        e.target.value as ManagedServiceMaintenanceFrequency
                      )
                    }
                    className={inputCls}
                  >
                    {MANAGED_SERVICE_FREQUENCIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelCls}>Jenis Kunjungan / Audit</label>
                  <select
                    value={visitType}
                    onChange={(e) => setVisitType(e.target.value as ManagedServiceVisitType)}
                    className={inputCls}
                  >
                    {MANAGED_SERVICE_VISIT_TYPES.map((vt) => (
                      <option key={vt} value={vt}>
                        {vt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelCls}>SLA Respon (Jam)</label>
                  <input
                    type="number"
                    min={1}
                    value={slaResponseHours}
                    onChange={(e) => setSlaResponseHours(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>

                <div>
                  <label className={labelCls}>SLA Solusi (Jam)</label>
                  <input
                    type="number"
                    min={1}
                    value={slaResolutionHours}
                    onChange={(e) => setSlaResolutionHours(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>

                <div>
                  <label className={labelCls}>Kuota Tiket / Bulan</label>
                  <input
                    type="number"
                    min={0}
                    value={monthlyTicketQuota}
                    onChange={(e) => setMonthlyTicketQuota(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>

                <div>
                  <label className={labelCls}>Kuota Kunjungan / Bulan</label>
                  <input
                    type="number"
                    min={0}
                    value={monthlyVisitQuota}
                    onChange={(e) => setMonthlyVisitQuota(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>

                <div className="col-span-2">
                  <label className={labelCls}>Jam Dukungan (Support Window)</label>
                  <input
                    type="text"
                    value={supportWindow}
                    onChange={(e) => setSupportWindow(e.target.value)}
                    placeholder="Contoh: Senin–Sabtu (08:30–17:30 WIB) + Darurat 24x7"
                    className={inputCls}
                  />
                </div>

                <div className="col-span-2">
                  <label className={labelCls}>Ketentuan Overage Kuota (Opsional)</label>
                  <input
                    type="text"
                    value={overageNote}
                    onChange={(e) => setOverageNote(e.target.value)}
                    placeholder="Contoh: Kunjungan tambahan Rp 750.000/visit"
                    className={inputCls}
                  />
                </div>
              </div>
            </section>

            {/* Managed Vault Assets Picker */}
            <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Aset Terkelola ({technicalSpecs.managedAssetIds.length} dipilih)
                </h2>
              </div>
              <input
                type="text"
                value={assetSearch}
                onChange={(e) => setAssetSearch(e.target.value)}
                placeholder="Cari aset klien..."
                className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {companyAssets.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500">
                    Tidak ada aset terdaftar untuk perusahaan terpilih.
                  </p>
                ) : (
                  companyAssets.map((a) => {
                    const checked = technicalSpecs.managedAssetIds.includes(a.id);
                    return (
                      <label
                        key={a.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2 text-xs transition-colors ${
                          checked
                            ? 'border-brand-400 bg-brand-50/60 dark:border-brand-700 dark:bg-brand-950/30'
                            : 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAssetId(a.id)}
                          className="mt-0.5 h-3.5 w-3.5 rounded border-zinc-300 text-brand-600"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                            {a.name}
                          </div>
                          <div className="truncate text-[11px] text-slate-500">
                            {a.subType}
                            {a.host ? ` · ${a.host}` : ''}
                          </div>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </section>

            {/* Schedule Preview */}
            <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Pratinjau Jadwal Otomatis
              </h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                  <div className="text-slate-500 dark:text-slate-400">Periode Tagihan</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                    {previewSchedules.billing.length} termin
                  </div>
                </div>
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                  <div className="text-slate-500 dark:text-slate-400">Jadwal Pemeliharaan</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                    {previewSchedules.visits.length} agenda
                  </div>
                </div>
              </div>

              <div>
                <label className={labelCls}>Syarat &amp; Ketentuan Kontrak</label>
                <textarea
                  rows={3}
                  value={termsAndConditions}
                  onChange={(e) => setTermsAndConditions(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className={labelCls}>Catatan Internal (Opsional)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={inputCls}
                />
              </div>
            </section>
          </div>
        </div>
      </form>
    </div>
  );
}
