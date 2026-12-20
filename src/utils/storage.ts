import {
  ClientBranch,
  CompanyEntity,
  CompanySignatureConfig,
  DeviceHandover,
  EntryCategory,
  FinanceTransaction,
  HrShiftSettings,
  KpiQuestConfig,
  ManagedServiceBillingCycle,
  ManagedServiceBillingPeriod,
  ManagedServiceContract,
  ManagedServiceContractStatus,
  ManagedServiceMaintenanceFrequency,
  ManagedServiceVisitSchedule,
  ManagedServiceVisitType,
  PartInboundLog,
  PartReplacementLog,
  ProductCatalogCategory,
  ProductCatalogItem,
  SKU_PREFIX_BY_CATEGORY,
  ServiceReport,
  SparePartItem,
  SupplierEntity,
  ThirdPartyPartner,
  ThirdPartyWorkOrder,
  UserSignatureProfile,
  VaultData,
  VaultEntry,
  VaultFolder,
  VaultScope,
} from '../types/vault';

const STORAGE_KEY = 'vaultaset_rdm_data_v1';
const THEME_KEY = 'vaultaset_rdm_theme_v1';

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function getLocalDateIso(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalMonthIso(date: Date = new Date()): string {
  return getLocalDateIso(date).slice(0, 7);
}

export function addMonthsToIsoDate(dateStr: string, months: number): string {
  if (!dateStr || !Number.isFinite(months) || months <= 0) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  d.setMonth(d.getMonth() + Math.round(months));
  return getLocalDateIso(d);
}

export function formatCurrencyIdr(amount: number): string {
  if (!Number.isFinite(amount) || amount === 0) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function resolveManagedContractStatus(
  contract: Pick<ManagedServiceContract, 'status' | 'endDate' | 'reminderDaysBeforeExpiry'>
): ManagedServiceContractStatus {
  if (contract.status === 'Draft' || contract.status === 'Diperpanjang') {
    return contract.status;
  }
  if (!contract.endDate) return contract.status || 'Aktif';
  const todayIso = getLocalDateIso();
  if (contract.endDate < todayIso) return 'Berakhir';
  const todayMs = new Date(`${todayIso}T00:00:00`).getTime();
  const endMs = new Date(`${contract.endDate}T00:00:00`).getTime();
  const diffDays = Math.ceil((endMs - todayMs) / (1000 * 60 * 60 * 24));
  const reminderDays = Math.max(1, Number(contract.reminderDaysBeforeExpiry || 30));
  if (diffDays <= reminderDays) return 'Akan Berakhir';
  return 'Aktif';
}

function getBillingCycleStepMonths(cycle: ManagedServiceBillingCycle): number {
  switch (cycle) {
    case 'Bulanan':
      return 1;
    case 'Triwulan':
    case 'Termin Project + Retainer':
      return 3;
    case 'Semester':
      return 6;
    case 'Tahunan':
      return 12;
  }
}

function getMaintenanceFrequencyStepMonths(freq: ManagedServiceMaintenanceFrequency): number {
  switch (freq) {
    case 'Bulanan':
      return 1;
    case 'Triwulan':
      return 3;
    case 'Semester':
      return 6;
    case 'Tahunan':
      return 12;
    case 'Remote / On-Demand':
      return 0;
  }
}

function formatMonthPeriodLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
}

export function generateManagedBillingSchedules(params: {
  startDate: string;
  endDate: string;
  billingCycle: ManagedServiceBillingCycle;
  recurringFee: number;
  taxPercent: number;
}): ManagedServiceBillingPeriod[] {
  const { startDate, endDate, billingCycle, recurringFee, taxPercent } = params;
  if (!startDate || !endDate || endDate < startDate) return [];
  const stepMonths = getBillingCycleStepMonths(billingCycle);
  const perPeriodAmount = Math.round(
    Math.max(0, recurringFee) * (1 + Math.max(0, taxPercent) / 100)
  );
  const periods: ManagedServiceBillingPeriod[] = [];
  let cursor = startDate;
  let idx = 1;

  while (cursor <= endDate && idx <= 60) {
    const nextCursor = addMonthsToIsoDate(cursor, stepMonths);
    const dueCandidate = new Date(`${cursor}T00:00:00`);
    dueCandidate.setDate(dueCandidate.getDate() + 14);
    const dueDate = getLocalDateIso(dueCandidate);
    const periodEndDt = nextCursor
      ? new Date(`${nextCursor}T00:00:00`)
      : new Date(`${endDate}T00:00:00`);
    periodEndDt.setDate(periodEndDt.getDate() - 1);
    const periodEndStr = getLocalDateIso(periodEndDt);
    const cappedEnd = periodEndStr > endDate ? endDate : periodEndStr;

    const label =
      billingCycle === 'Bulanan'
        ? `Termin ${idx} · ${formatMonthPeriodLabel(cursor)}`
        : `Termin ${idx} · ${formatMonthPeriodLabel(cursor)} – ${formatMonthPeriodLabel(cappedEnd)}`;

    periods.push({
      id: generateId('mbp'),
      periodIndex: idx,
      periodLabel: label,
      billingDate: cursor,
      dueDate,
      amount: perPeriodAmount,
      status: 'Menunggu Penagihan',
      invoiceId: null,
      invoiceNumber: '',
    });

    if (!nextCursor || nextCursor <= cursor) break;
    cursor = nextCursor;
    idx += 1;
  }

  return periods;
}

export function generateManagedVisitSchedules(params: {
  startDate: string;
  endDate: string;
  frequency: ManagedServiceMaintenanceFrequency;
  visitType: ManagedServiceVisitType;
  deliveryMode: 'On-Site' | 'Remote';
  assignedTechnician: string;
}): ManagedServiceVisitSchedule[] {
  const { startDate, endDate, frequency, visitType, deliveryMode, assignedTechnician } = params;
  const stepMonths = getMaintenanceFrequencyStepMonths(frequency);
  if (!startDate || !endDate || endDate < startDate || stepMonths <= 0) return [];

  const visits: ManagedServiceVisitSchedule[] = [];
  let cursor = startDate;
  let idx = 1;

  while (cursor <= endDate && idx <= 60) {
    visits.push({
      id: generateId('mvs'),
      visitNumber: `MNT-${String(idx).padStart(2, '0')}`,
      scheduledDate: cursor,
      visitType,
      deliveryMode,
      assignedTechnician,
      status: 'Terjadwal',
      linkedMaintenanceId: null,
      linkedReportId: null,
      notes: '',
    });
    const nextCursor = addMonthsToIsoDate(cursor, stepMonths);
    if (!nextCursor || nextCursor <= cursor) break;
    cursor = nextCursor;
    idx += 1;
  }

  return visits;
}

export function mergeManagedBillingSchedulesForEdit(
  existing: ManagedServiceBillingPeriod[],
  regenerated: ManagedServiceBillingPeriod[]
): ManagedServiceBillingPeriod[] {
  const lockedExisting = existing.filter(
    (p) => p.status !== 'Menunggu Penagihan' || Boolean(p.invoiceId)
  );
  const merged = [...lockedExisting];
  for (const cand of regenerated) {
    const dup = lockedExisting.some(
      (ex) => ex.periodIndex === cand.periodIndex || ex.billingDate === cand.billingDate
    );
    if (!dup) merged.push(cand);
  }
  return merged.sort((a, b) => a.billingDate.localeCompare(b.billingDate));
}

export function mergeManagedVisitSchedulesForEdit(
  existing: ManagedServiceVisitSchedule[],
  regenerated: ManagedServiceVisitSchedule[]
): ManagedServiceVisitSchedule[] {
  const lockedExisting = existing.filter(
    (v) => v.status !== 'Terjadwal' || Boolean(v.linkedMaintenanceId) || Boolean(v.linkedReportId)
  );
  const merged = [...lockedExisting];
  for (const cand of regenerated) {
    const dup = lockedExisting.some((ex) => ex.scheduledDate === cand.scheduledDate);
    if (!dup) merged.push(cand);
  }
  return merged.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
}

export function generateNextCatalogSku(
  catalog: ProductCatalogItem[],
  category: ProductCatalogCategory
): string {
  const prefix = SKU_PREFIX_BY_CATEGORY[category];
  let maxSeq = 0;
  for (const item of catalog) {
    if (item.category !== category && !item.sku.toUpperCase().startsWith(prefix)) continue;
    const upper = item.sku.trim().toUpperCase();
    if (!upper.startsWith(prefix)) continue;
    const tail = upper.slice(prefix.length).replace(/[^0-9]/g, '');
    const num = Number.parseInt(tail, 10);
    if (Number.isFinite(num) && num > maxSeq) {
      maxSeq = num;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

/**
 * Generates collision-safe sequential numbers like `TRF-2026-001`, `KAS-INV-1`, etc.
 * Always scans existing numbers for the given prefix and returns maxSeq + 1.
 */
export function generateNextSequenceNumber(
  prefix: string,
  existingNumbers: string[],
  padLength = 0
): string {
  const upperPrefix = prefix.toUpperCase();
  const existingSet = new Set(
    existingNumbers.map((n) => (n || '').trim().toUpperCase()).filter(Boolean)
  );
  let maxSeq = 0;
  for (const num of existingNumbers) {
    const trimmed = (num || '').trim();
    if (!trimmed.toUpperCase().startsWith(upperPrefix)) continue;
    const tail = trimmed.slice(prefix.length).match(/^(\d+)/);
    if (tail) {
      const val = Number.parseInt(tail[1], 10);
      if (Number.isFinite(val) && val > maxSeq) maxSeq = val;
    }
  }
  let nextSeq = maxSeq + 1;
  const fmt = (seq: number) =>
    padLength > 0 ? `${prefix}${String(seq).padStart(padLength, '0')}` : `${prefix}${seq}`;
  let candidate = fmt(nextSeq);
  while (existingSet.has(candidate.toUpperCase())) {
    nextSeq += 1;
    candidate = fmt(nextSeq);
  }
  return candidate;
}

export function getDefaultCategoryDefaults(category: EntryCategory): {
  subType: string;
  port: string;
  protocol: string;
} {
  switch (category) {
    case 'session':
      return { subType: 'RDP (Remote Desktop)', port: '3389', protocol: 'RDP' };
    case 'asset':
      return { subType: 'Server Fisik', port: '', protocol: 'ICMP / LAN' };
    case 'credential':
      return { subType: 'Akun Administrator', port: '', protocol: 'Vault' };
    case 'network':
      return { subType: 'VPN Tunnel', port: '51820', protocol: 'VPN' };
    case 'license':
      return { subType: 'Langganan SaaS', port: '443', protocol: 'HTTPS' };
  }
}

export function createEmptyEntry(
  folderId: string | null = null,
  scopeId: string | null = null,
  scope = '',
  category: EntryCategory = 'session',
  companyId: string | null = null
): Omit<VaultEntry, 'id' | 'createdAt' | 'updatedAt'> {
  const defaults = getDefaultCategoryDefaults(category);
  return {
    companyId,
    folderId,
    name: '',
    category,
    subType: defaults.subType,
    status: 'Aktif',
    favorite: false,
    scopeId,
    scope,
    linkedCredentialId: null,
    linkedAssetId: null,
    relatedEntryIds: [],
    host: '',
    port: defaults.port,
    protocol: defaults.protocol,
    domain: '',
    macAddress: '',
    gateway: '',
    username: '',
    password: '',
    privateKeyOrToken: '',
    mfaNote: '',
    assetTag: '',
    serialNumber: '',
    manufacturer: '',
    model: '',
    osVersion: '',
    cpu: '',
    ram: '',
    storage: '',
    location: '',
    rackUnit: '',
    assignedTo: '',
    purchaseDate: '',
    warrantyExpiry: '',
    licenseKey: '',
    seatCount: '',
    tags: [],
    notes: '',
    customFields: [],
  };
}

export function getDefaultHrShiftSettings(): HrShiftSettings {
  return {
    workStartTime: '08:30',
    workEndTime: '17:30',
    lateToleranceMinutes: 15,
    overtimeHourlyRate: 35000,
    holidays: [],
  };
}

export function getDefaultKpiQuestConfig(): KpiQuestConfig {
  return {
    rupiahPerPoint: 10000,
    minRedeemPoints: 10,
    isEnabled: true,
    soundEnabled: true,
    rules: [
      {
        key: 'create_quotation',
        title: 'Buat Penawaran (Quotation)',
        description: 'Otomatis mendapat poin setiap kali menerbitkan dokumen Quotation baru untuk klien.',
        points: 5,
        isActive: true,
        eligibleRoles: ['staff_admin', 'technician'],
      },
      {
        key: 'create_invoice',
        title: 'Terbitkan Invoice Klien',
        description: 'Otomatis mendapat poin setiap kali membuat/menerbitkan Invoice penagihan klien baru.',
        points: 5,
        isActive: true,
        eligibleRoles: ['staff_admin', 'technician'],
      },
      {
        key: 'resolve_ticket',
        title: 'Tuntaskan Tiket Helpdesk',
        description: 'Otomatis mendapat poin saat tiket helpdesk diselesaikan (status Selesai / Ditutup).',
        points: 5,
        isActive: true,
        eligibleRoles: ['staff_admin', 'technician'],
      },
    ],
  };
}

export function getDefaultCompanySignatureConfig(now: string = new Date().toISOString()): CompanySignatureConfig {
  return {
    directorName: 'Direktur PT. SKT Global Indonesia',
    directorTitle: 'Direktur Utama / Pimpinan Teknis',
    directorSignatureDataUrl: '',
    companyStampDataUrl: '',
    useCustomStamp: false,
    renderMode: 'both',
    defaultSigners: {
      INV: 'Divisi Finance · PT. SKT Global Indonesia',
      QTN: 'Sales & Commercial · PT. SKT Global Indonesia',
      PR: 'Purchasing & Finance SKT',
      BAST: 'Tim Operasional & Teknisi SKT',
      BAIT: 'Tim Teknis & Pemeliharaan SKT',
      MSP: 'Direktur PT. SKT Global Indonesia',
      SPK: 'Operasional & Procurement SKT',
      SLIP: 'HRD & Finance PT. SKT Global Indonesia',
    },
    updatedAt: now,
  };
}

export function generateNextSpkNumber(existingSpks: ThirdPartyWorkOrder[]): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return generateNextSequenceNumber(
    `SPK-${yy}${mm}`,
    existingSpks.map((s) => s.spkNumber.replace(/-SKT$/i, '')),
    4
  ) + '-SKT';
}

export function createEmptyVaultData(): VaultData {
  const now = new Date().toISOString();
  return {
    version: 18,
    companies: [],
    clientBranches: [],
    clientContacts: [],
    suppliers: [],
    scopes: [],
    folders: [],
    entries: [],
    spareParts: [],
    partInboundLogs: [],
    partReplacementLogs: [],
    stockOpnames: [],
    maintenanceRecords: [],
    serviceProjects: [],
    serviceReports: [],
    deviceHandovers: [],
    vendorContracts: [],
    managedServiceContracts: [],
    thirdPartyPartners: [],
    thirdPartyWorkOrders: [],
    userSignatures: [],
    companySignatureConfig: getDefaultCompanySignatureConfig(now),
    helpdeskTickets: [],
    knowledgeArticles: [],
    financeTransactions: [],
    financeAccounts: [],
    financeTransfers: [],
    supplierPayables: [],
    invoicePaymentConfirmations: [],
    productCatalog: [],
    clientInvoices: [],
    clientQuotations: [],
    purchaseRequests: [],
    employeeProfiles: [],
    attendanceRecords: [],
    leaveRequests: [],
    hrShiftSettings: getDefaultHrShiftSettings(),
    attendanceCorrections: [],
    overtimeRequests: [],
    employeeContracts: [],
    payrollSlips: [],
    hrAnnouncements: [],
    kpiQuestConfig: getDefaultKpiQuestConfig(),
    kpiPointTransactions: [],
    kpiCashbackClaims: [],
    chartOfAccounts: [],
    journalEntries: [],
    taxFilings: [],
    accountingPeriods: [],
    bankStatementLines: [],
    fixedAssets: [],
    recurringJournals: [],
    accountBudgets: [],
    currencyRates: [],
    updatedAt: now,
  };
}

export function normalizeVaultData(raw: Partial<VaultData>): VaultData {
  const now = new Date().toISOString();

  const folders = Array.isArray(raw.folders) ? raw.folders : [];
  const rawEntries = Array.isArray(raw.entries) ? raw.entries : [];

  const companies: CompanyEntity[] = Array.isArray(raw.companies) ? raw.companies : [];
  const suppliers: SupplierEntity[] = Array.isArray(raw.suppliers) ? raw.suppliers : [];

  const scopeMapById = new Map<string, VaultScope>();
  const scopeMapByName = new Map<string, VaultScope>();

  if (Array.isArray(raw.scopes)) {
    for (const s of raw.scopes) {
      if (s && s.id && s.name) {
        scopeMapById.set(s.id, s);
        scopeMapByName.set(s.name.trim().toLowerCase(), s);
      }
    }
  }

  const normalizedEntries: VaultEntry[] = rawEntries.map((item) => {
    const scopeName = (item.scope ?? '').trim();
    let scopeId = item.scopeId ?? null;

    if (scopeId && scopeMapById.has(scopeId)) {
      // valid scopeId
    } else if (scopeName) {
      const existing = scopeMapByName.get(scopeName.toLowerCase());
      if (existing) {
        scopeId = existing.id;
      } else {
        const createdScope: VaultScope = {
          id: generateId('scp'),
          companyId: item.companyId ?? null,
          name: scopeName,
          description: '',
          owner: '',
          createdAt: now,
        };
        scopeMapById.set(createdScope.id, createdScope);
        scopeMapByName.set(scopeName.toLowerCase(), createdScope);
        scopeId = createdScope.id;
      }
    } else {
      scopeId = null;
    }

    const resolvedScopeName = scopeId ? scopeMapById.get(scopeId)?.name ?? scopeName : '';

    return {
      ...createEmptyEntry(),
      ...item,
      id: item.id ?? generateId('ent'),
      companyId: item.companyId ?? null,
      name: item.name ?? 'Entri Tanpa Nama',
      scopeId,
      scope: resolvedScopeName,
      linkedCredentialId: item.linkedCredentialId ?? null,
      linkedAssetId: item.linkedAssetId ?? null,
      relatedEntryIds: Array.isArray(item.relatedEntryIds) ? item.relatedEntryIds : [],
      tags: Array.isArray(item.tags) ? item.tags : [],
      customFields: Array.isArray(item.customFields) ? item.customFields : [],
      createdAt: item.createdAt ?? now,
      updatedAt: item.updatedAt ?? now,
    };
  });

  const rawSpareParts = Array.isArray(raw.spareParts) ? raw.spareParts : [];

  const normalizedSpareParts: SparePartItem[] = rawSpareParts.map((part) => ({
    id: part.id ?? generateId('prt'),
    partCode: part.partCode ?? '',
    name: part.name ?? 'Komponen',
    category: part.category ?? 'Lainnya',
    brandModel: part.brandModel ?? '',
    unit: part.unit ?? 'Pcs',
    stockQty: Number(part.stockQty ?? 0),
    minStock: Number(part.minStock ?? 0),
    location: part.location ?? '',
    unitPrice: Number(part.unitPrice ?? 0),
    supplierName: part.supplierName ?? '',
    supplierContact: part.supplierContact ?? '',
    supplierInvoice: part.supplierInvoice ?? '',
    purchaseDate: part.purchaseDate ?? '',
    supplierWarrantyMonths: Number(part.supplierWarrantyMonths ?? 0),
    supplierWarrantyExpiry: part.supplierWarrantyExpiry ?? '',
    notes: part.notes ?? '',
    createdAt: part.createdAt ?? now,
    updatedAt: part.updatedAt ?? now,
  }));

  const partCostMap = new Map(normalizedSpareParts.map((p) => [p.id, p.unitPrice]));
  const rawReplacementLogs = Array.isArray(raw.partReplacementLogs)
    ? raw.partReplacementLogs
    : [];
  const normalizedReplacementLogs: PartReplacementLog[] = rawReplacementLogs.map((log) => {
    const fallbackCost = partCostMap.get(log.partId) ?? 0;
    const costPrice =
      typeof log.costPrice === 'number' && Number.isFinite(log.costPrice)
        ? log.costPrice
        : fallbackCost;
    const sellingPrice =
      typeof log.sellingPrice === 'number' && Number.isFinite(log.sellingPrice)
        ? log.sellingPrice
        : 0;

    return {
      ...log,
      reportId: log.reportId ?? null,
      invoiceId: log.invoiceId ?? null,
      invoiceNumber: log.invoiceNumber ?? '',
      costPrice,
      sellingPrice,
    };
  });

  const rawClientBranches: ClientBranch[] = Array.isArray(raw.clientBranches)
    ? raw.clientBranches
    : [];
  const validBranchIds = new Set(rawClientBranches.map((b) => b.id));
  const repairLegacyBranchId = (branchId: string | null | undefined): string | null => {
    if (!branchId) return null;
    if (validBranchIds.has(branchId)) return branchId;
    return branchId;
  };

  const rawServiceReports = Array.isArray(raw.serviceReports) ? raw.serviceReports : [];

  const normalizedServiceReports: ServiceReport[] = rawServiceReports.map((rpt) => ({
    id: rpt.id ?? generateId('rpt'),
    reportNumber: rpt.reportNumber ?? 'BA-IT',
    title: rpt.title ?? 'Laporan Layanan IT',
    sourceType: rpt.sourceType ?? 'Layanan Reguler / On-Site',
    linkedProjectId: rpt.linkedProjectId ?? null,
    linkedMaintenanceId: rpt.linkedMaintenanceId ?? null,
    companyId: rpt.companyId ?? null,
    branchId: repairLegacyBranchId(rpt.branchId),
    clientPic: rpt.clientPic ?? '',
    technician: rpt.technician ?? '',
    status: rpt.status ?? 'Draft',
    workStartDate: rpt.workStartDate ?? '',
    workEndDate: rpt.workEndDate ?? '',
    serviceWarrantyMonths: Number(rpt.serviceWarrantyMonths ?? 0),
    serviceWarrantyExpiry: rpt.serviceWarrantyExpiry ?? '',
    warrantyTerms: rpt.warrantyTerms ?? '',
    assetEntryIds: Array.isArray(rpt.assetEntryIds) ? rpt.assetEntryIds : [],
    manualAssetLabels: Array.isArray(rpt.manualAssetLabels) ? rpt.manualAssetLabels : [],
    deviceItems: Array.isArray(rpt.deviceItems)
      ? rpt.deviceItems.map((d) => ({
          id: d.id ?? generateId('ba_dev'),
          assetEntryId: d.assetEntryId ?? null,
          deviceName: d.deviceName ?? '',
          userName: d.userName ?? '',
          deviceType: d.deviceType ?? '',
          specsSummary: d.specsSummary ?? '',
          serviceStatus: d.serviceStatus ?? 'Selesai',
          activityDescription: d.activityDescription ?? '',
        }))
      : [],
    workSummary: rpt.workSummary ?? '',
    activities: Array.isArray(rpt.activities)
      ? rpt.activities.map((a) => ({
          ...a,
          assetEntryId: a.assetEntryId ?? null,
          assetLabel: a.assetLabel ?? '',
        }))
      : [],
    serviceCatalogItems: Array.isArray(rpt.serviceCatalogItems)
      ? rpt.serviceCatalogItems.map((sc) => ({
          id: sc.id ?? generateId('ba_svc'),
          catalogItemId: sc.catalogItemId ?? null,
          sku: sc.sku ?? '',
          serviceName: sc.serviceName ?? '',
          category: sc.category ?? 'Jasa Service',
          qty: Number(sc.qty ?? 1),
          unit: sc.unit ?? 'Paket',
          unitPrice: Number(sc.unitPrice ?? 0),
          notes: sc.notes ?? '',
        }))
      : [],
    usedParts: Array.isArray(rpt.usedParts)
      ? rpt.usedParts.map((p) => ({
          ...p,
          assetEntryId: p.assetEntryId ?? null,
          assetLabel: p.assetLabel ?? '',
          replacementLogId: p.replacementLogId ?? null,
        }))
      : [],
    photos: Array.isArray(rpt.photos)
      ? rpt.photos.map((ph) => ({
          ...ph,
          assetEntryId: ph.assetEntryId ?? null,
          assetLabel: ph.assetLabel ?? '',
        }))
      : [],
    notes: rpt.notes ?? '',
    createdAt: rpt.createdAt ?? now,
    updatedAt: rpt.updatedAt ?? now,
  }));

  const rawFinanceTransactions = Array.isArray(raw.financeTransactions)
    ? raw.financeTransactions
    : [];

  const normalizedFinanceTransactions: FinanceTransaction[] = rawFinanceTransactions.map((ft) => {
    const items = Array.isArray(ft.items) ? ft.items : [];
    const computedTotal = items.reduce(
      (sum, it) => sum + Number(it.qty || 0) * Number(it.unitAmount || 0),
      0
    );
    const totalAmount =
      typeof ft.totalAmount === 'number' && Number.isFinite(ft.totalAmount)
        ? ft.totalAmount
        : computedTotal;
    return {
      id: ft.id ?? generateId('fin'),
      recordNumber: ft.recordNumber ?? 'FIN-2026',
      transactionDate: ft.transactionDate ?? now.slice(0, 10),
      type: ft.type ?? 'BOP Kunjungan',
      category: ft.category ?? 'Lainnya',
      title: ft.title ?? 'Transaksi Operasional',
      companyId: ft.companyId ?? null,
      branchId: repairLegacyBranchId(ft.branchId),
      linkedProjectId: ft.linkedProjectId ?? null,
      linkedMaintenanceId: ft.linkedMaintenanceId ?? null,
      linkedReportId: ft.linkedReportId ?? null,
      picOrTechnician: ft.picOrTechnician ?? '',
      isBillableToClient: Boolean(ft.isBillableToClient),
      paymentStatus: ft.paymentStatus ?? 'Diajukan',
      paymentMethod: ft.paymentMethod ?? 'Kas Kecil / Tunai',
      bankAccountId: ft.bankAccountId ?? null,
      items,
      totalAmount,
      notes: ft.notes ?? '',
      createdAt: ft.createdAt ?? now,
      updatedAt: ft.updatedAt ?? now,
    };
  });

  const rawDeviceHandovers = Array.isArray(raw.deviceHandovers) ? raw.deviceHandovers : [];

  const normalizedDeviceHandovers: DeviceHandover[] = rawDeviceHandovers.map((h) => ({
    id: h.id ?? generateId('hnd'),
    handoverNumber: h.handoverNumber ?? 'STU-2026',
    identityCode: h.identityCode ?? h.handoverNumber ?? 'ID-UNIT',
    handoverType: h.handoverType ?? 'Pengambilan Unit Servis',
    status: h.status ?? 'Dibawa Teknisi (Workshop)',
    companyId: h.companyId ?? null,
    branchId: repairLegacyBranchId(h.branchId),
    assetEntryId: h.assetEntryId ?? null,
    linkedTicketId: h.linkedTicketId ?? null,
    linkedMaintenanceId: h.linkedMaintenanceId ?? null,
    linkedProjectId: h.linkedProjectId ?? null,
    deviceCategory: h.deviceCategory ?? 'Laptop',
    deviceName: h.deviceName ?? 'Unit Perangkat IT',
    brandModel: h.brandModel ?? '',
    assetTag: h.assetTag ?? '',
    serialNumber: h.serialNumber ?? '',
    hostnameOrMac: h.hostnameOrMac ?? '',
    specsSummary: h.specsSummary ?? '',
    unitHolderName: h.unitHolderName ?? '',
    unitHolderDepartment: h.unitHolderDepartment ?? '',
    tempAccessPinOrPassword: h.tempAccessPinOrPassword ?? '',
    checklist: {
      chargerAdapter: Boolean(h.checklist?.chargerAdapter),
      powerCable: Boolean(h.checklist?.powerCable),
      bagOrSleeve: Boolean(h.checklist?.bagOrSleeve),
      mouseOrDongle: Boolean(h.checklist?.mouseOrDongle),
      batteryAttached: Boolean(h.checklist?.batteryAttached),
      externalStorage: Boolean(h.checklist?.externalStorage),
      otherAccessories: h.checklist?.otherAccessories ?? '',
    },
    physicalConditionIn: h.physicalConditionIn ?? '',
    issueOrPurpose: h.issueOrPurpose ?? '',
    handoverDate: h.handoverDate ?? now.slice(0, 10),
    handoverTime: h.handoverTime ?? '',
    expectedReturnDate: h.expectedReturnDate ?? '',
    clientHandedBy: h.clientHandedBy ?? '',
    clientHandedPhone: h.clientHandedPhone ?? '',
    technicianName: h.technicianName ?? '',
    returnedDate: h.returnedDate ?? '',
    returnedTime: h.returnedTime ?? '',
    returnedByTechnician: h.returnedByTechnician ?? '',
    receivedBackByClient: h.receivedBackByClient ?? '',
    returnConditionNotes: h.returnConditionNotes ?? '',
    returnChecklistVerified: Boolean(h.returnChecklistVerified),
    photos: Array.isArray(h.photos) ? h.photos : [],
    notes: h.notes ?? '',
    createdAt: h.createdAt ?? now,
    updatedAt: h.updatedAt ?? now,
  }));

  const rawProductCatalog = Array.isArray(raw.productCatalog) ? raw.productCatalog : [];

  const sparePartByIdMap = new Map(normalizedSpareParts.map((sp) => [sp.id, sp]));
  const normalizedProductCatalog: ProductCatalogItem[] = rawProductCatalog.map(
    (item: Partial<ProductCatalogItem>) => {
      const linkedPart = item.linkedSparePartId
        ? sparePartByIdMap.get(item.linkedSparePartId)
        : undefined;
      const trackStock =
        typeof item.trackStock === 'boolean'
          ? item.trackStock
          : Boolean(linkedPart) || item.category === 'Penjualan Hardware Tanpa Pasang';
      return {
        id: item.id ?? generateId('cat'),
        sku: item.sku ?? '',
        name: item.name ?? 'Produk / Layanan',
        category: item.category ?? 'Jasa Service',
        unit: item.unit ?? 'Paket',
        costPrice: Number(item.costPrice ?? 0),
        sellingPrice: Number(item.sellingPrice ?? 0),
        defaultTaxPercent: Number(item.defaultTaxPercent ?? 11),
        warrantyMonths: Number(item.warrantyMonths ?? 0),
        trackStock,
        partCategory: item.partCategory ?? linkedPart?.category ?? 'Lainnya',
        brandModel: item.brandModel ?? linkedPart?.brandModel ?? '',
        minStock:
          typeof item.minStock === 'number'
            ? item.minStock
            : (linkedPart?.minStock ?? 2),
        location: item.location ?? linkedPart?.location ?? '',
        linkedSparePartId: item.linkedSparePartId ?? null,
        description: item.description ?? '',
        isActive: item.isActive !== false,
        createdAt: item.createdAt ?? now,
        updatedAt: item.updatedAt ?? now,
      };
    }
  );

  const catalogByPartId = new Map<string, ProductCatalogItem>();
  for (const cat of normalizedProductCatalog) {
    if (cat.linkedSparePartId && !catalogByPartId.has(cat.linkedSparePartId)) {
      catalogByPartId.set(cat.linkedSparePartId, cat);
    }
  }

  const rawPartInboundLogs = Array.isArray(raw.partInboundLogs) ? raw.partInboundLogs : [];

  const normalizedPartInboundLogs: PartInboundLog[] = rawPartInboundLogs.map((log) => {
    const matchedCat = catalogByPartId.get(log.partId);
    return {
      ...log,
      catalogItemId: log.catalogItemId ?? matchedCat?.id ?? null,
      sku: log.sku || matchedCat?.sku || log.partCode || '',
    };
  });

  const enrichedReplacementLogs: PartReplacementLog[] = normalizedReplacementLogs.map((log) => {
    const matchedCat = catalogByPartId.get(log.partId);
    return {
      ...log,
      catalogItemId: log.catalogItemId ?? matchedCat?.id ?? null,
      sku: log.sku || matchedCat?.sku || log.partCode || '',
    };
  });

  const rawManagedContracts = Array.isArray(raw.managedServiceContracts)
    ? raw.managedServiceContracts
    : [];

  const normalizedManagedContracts: ManagedServiceContract[] = rawManagedContracts.map((mc) => ({
    id: mc.id ?? generateId('msc'),
    contractNumber: mc.contractNumber ?? 'MSP-2026',
    title: mc.title ?? 'Kontrak Managed Service',
    serviceCategory: mc.serviceCategory ?? 'IT Maintenance & Support',
    serviceMode: mc.serviceMode ?? 'On-Site & Remote',
    companyId: mc.companyId ?? null,
    branchId: repairLegacyBranchId(mc.branchId),
    clientPic: mc.clientPic ?? '',
    clientPhone: mc.clientPhone ?? '',
    assignedLead: mc.assignedLead ?? '',
    startDate: mc.startDate ?? now.slice(0, 10),
    endDate: mc.endDate ?? '',
    status: resolveManagedContractStatus({
      status: mc.status ?? 'Aktif',
      endDate: mc.endDate ?? '',
      reminderDaysBeforeExpiry: Number(mc.reminderDaysBeforeExpiry ?? 30),
    }),
    reminderDaysBeforeExpiry: Number(mc.reminderDaysBeforeExpiry ?? 30),
    renewedFromContractId: mc.renewedFromContractId ?? null,
    technicalSpecs: {
      domainOrUrl: mc.technicalSpecs?.domainOrUrl ?? '',
      serverOrHostingInfo: mc.technicalSpecs?.serverOrHostingInfo ?? '',
      emailAccountQuota: mc.technicalSpecs?.emailAccountQuota ?? '',
      storageQuota: mc.technicalSpecs?.storageQuota ?? '',
      sslOrDomainExpiry: mc.technicalSpecs?.sslOrDomainExpiry ?? '',
      applicationModules: mc.technicalSpecs?.applicationModules ?? '',
      backupSchedule: mc.technicalSpecs?.backupSchedule ?? '',
      managedAssetIds: Array.isArray(mc.technicalSpecs?.managedAssetIds)
        ? mc.technicalSpecs.managedAssetIds
        : [],
    },
    slaResponseHours: Number(mc.slaResponseHours ?? 2),
    slaResolutionHours: Number(mc.slaResolutionHours ?? 8),
    supportWindow: mc.supportWindow ?? 'Senin–Sabtu (08:30–17:30 WIB)',
    monthlyTicketQuota: Number(mc.monthlyTicketQuota ?? 10),
    monthlyVisitQuota: Number(mc.monthlyVisitQuota ?? 1),
    overageNote: mc.overageNote ?? '',
    billingCycle: mc.billingCycle ?? 'Bulanan',
    maintenanceFrequency: mc.maintenanceFrequency ?? 'Bulanan',
    recurringFee: Number(mc.recurringFee ?? 0),
    taxPercent: Number(mc.taxPercent ?? 11),
    catalogLineItems: Array.isArray(mc.catalogLineItems) ? mc.catalogLineItems : [],
    billingSchedules: Array.isArray(mc.billingSchedules) ? mc.billingSchedules : [],
    visitSchedules: Array.isArray(mc.visitSchedules) ? mc.visitSchedules : [],
    termsAndConditions: mc.termsAndConditions ?? '',
    notes: mc.notes ?? '',
    sktSignature: mc.sktSignature ?? null,
    clientSignature: mc.clientSignature ?? null,
    createdAt: mc.createdAt ?? now,
    updatedAt: mc.updatedAt ?? now,
  }));

  const rawThirdPartyPartners = Array.isArray(raw.thirdPartyPartners)
    ? raw.thirdPartyPartners
    : [];

  const normalizedThirdPartyPartners: ThirdPartyPartner[] = rawThirdPartyPartners.map((tp) => ({
    id: tp.id ?? generateId('tpp'),
    partnerCode: tp.partnerCode ?? 'MTR-001',
    name: tp.name ?? 'Mitra Pihak Ketiga',
    category: tp.category ?? 'Instalasi Kabel & Jaringan',
    picName: tp.picName ?? '',
    phone: tp.phone ?? '',
    email: tp.email ?? '',
    city: tp.city ?? '',
    address: tp.address ?? '',
    npwp: tp.npwp ?? '',
    bankAccountInfo: tp.bankAccountInfo ?? '',
    defaultWarrantyMonths: Number(tp.defaultWarrantyMonths ?? 3),
    defaultSlaHours: Number(tp.defaultSlaHours ?? 24),
    rating: Number(tp.rating ?? 5),
    isActive: tp.isActive !== false,
    notes: tp.notes ?? '',
    createdAt: tp.createdAt ?? now,
    updatedAt: tp.updatedAt ?? now,
  }));

  const rawThirdPartyWorkOrders = Array.isArray(raw.thirdPartyWorkOrders)
    ? raw.thirdPartyWorkOrders
    : [];

  const normalizedThirdPartyWorkOrders: ThirdPartyWorkOrder[] = rawThirdPartyWorkOrders.map((wo) => ({
    id: wo.id ?? generateId('tpwo'),
    spkNumber: wo.spkNumber ?? 'SPK-26120001-SKT',
    title: wo.title ?? 'Pekerjaan Pihak Ketiga',
    category: wo.category ?? 'Instalasi Kabel & Jaringan',
    partnerId: wo.partnerId ?? null,
    partnerName: wo.partnerName ?? '',
    partnerPic: wo.partnerPic ?? '',
    partnerPhone: wo.partnerPhone ?? '',
    companyId: wo.companyId ?? null,
    branchId: repairLegacyBranchId(wo.branchId),
    linkedProjectId: wo.linkedProjectId ?? null,
    linkedTicketId: wo.linkedTicketId ?? null,
    linkedMaintenanceId: wo.linkedMaintenanceId ?? null,
    linkedHandoverId: wo.linkedHandoverId ?? null,
    linkedManagedContractId: wo.linkedManagedContractId ?? null,
    sktSupervisor: wo.sktSupervisor ?? '',
    issueDate: wo.issueDate ?? now.slice(0, 10),
    targetCompletionDate: wo.targetCompletionDate ?? '',
    actualCompletionDate: wo.actualCompletionDate ?? '',
    status: wo.status ?? 'Draft',
    progressPercent: Number(wo.progressPercent ?? 0),
    scopeOfWork: wo.scopeOfWork ?? '',
    deliverables: wo.deliverables ?? '',
    costItems: Array.isArray(wo.costItems) ? wo.costItems : [],
    subtotalCost: Number(wo.subtotalCost ?? 0),
    taxPercent: Number(wo.taxPercent ?? 0),
    taxAmount: Number(wo.taxAmount ?? 0),
    pphNote: wo.pphNote ?? '',
    totalCost: Number(wo.totalCost ?? 0),
    warrantyMonths: Number(wo.warrantyMonths ?? 0),
    warrantyExpiry: wo.warrantyExpiry ?? '',
    linkedPayableId: wo.linkedPayableId ?? null,
    linkedPayableNumber: wo.linkedPayableNumber ?? '',
    completionNotes: wo.completionNotes ?? '',
    notes: wo.notes ?? '',
    sktSignature: wo.sktSignature ?? null,
    partnerSignature: wo.partnerSignature ?? null,
    createdAt: wo.createdAt ?? now,
    updatedAt: wo.updatedAt ?? now,
  }));

  const defaultSigConfig = getDefaultCompanySignatureConfig(now);
  const rawSigCfg =
    raw.companySignatureConfig && typeof raw.companySignatureConfig === 'object'
      ? raw.companySignatureConfig
      : defaultSigConfig;
  const normalizedCompanySignatureConfig: CompanySignatureConfig = {
    directorName: rawSigCfg.directorName || defaultSigConfig.directorName,
    directorTitle: rawSigCfg.directorTitle || defaultSigConfig.directorTitle,
    directorSignatureDataUrl: rawSigCfg.directorSignatureDataUrl || '',
    companyStampDataUrl: rawSigCfg.companyStampDataUrl || '',
    useCustomStamp: Boolean(rawSigCfg.useCustomStamp),
    renderMode:
      rawSigCfg.renderMode === 'png_stamp' ||
      rawSigCfg.renderMode === 'qr_only' ||
      rawSigCfg.renderMode === 'both'
        ? rawSigCfg.renderMode
        : 'both',
    defaultSigners: {
      INV: rawSigCfg.defaultSigners?.INV || defaultSigConfig.defaultSigners.INV,
      QTN: rawSigCfg.defaultSigners?.QTN || defaultSigConfig.defaultSigners.QTN,
      PR: rawSigCfg.defaultSigners?.PR || defaultSigConfig.defaultSigners.PR,
      BAST: rawSigCfg.defaultSigners?.BAST || defaultSigConfig.defaultSigners.BAST,
      BAIT: rawSigCfg.defaultSigners?.BAIT || defaultSigConfig.defaultSigners.BAIT,
      MSP: rawSigCfg.defaultSigners?.MSP || defaultSigConfig.defaultSigners.MSP,
      SPK: rawSigCfg.defaultSigners?.SPK || defaultSigConfig.defaultSigners.SPK,
      SLIP: rawSigCfg.defaultSigners?.SLIP || defaultSigConfig.defaultSigners.SLIP,
    },
    updatedAt: rawSigCfg.updatedAt ?? now,
  };

  const normalizedUserSignatures: UserSignatureProfile[] = Array.isArray(raw.userSignatures)
    ? raw.userSignatures.filter((us) => us && typeof us.userId === 'string')
    : [];

  return {
    version: 18,
    companies,
    clientBranches: rawClientBranches,
    clientContacts: Array.isArray(raw.clientContacts) ? raw.clientContacts : [],
    suppliers,
    scopes: Array.from(scopeMapById.values()),
    folders,
    entries: normalizedEntries,
    spareParts: normalizedSpareParts,
    partInboundLogs: normalizedPartInboundLogs,
    partReplacementLogs: enrichedReplacementLogs,
    stockOpnames: Array.isArray(raw.stockOpnames) ? raw.stockOpnames : [],
    maintenanceRecords: Array.isArray(raw.maintenanceRecords) ? raw.maintenanceRecords : [],
    serviceProjects: Array.isArray(raw.serviceProjects) ? raw.serviceProjects : [],
    serviceReports: normalizedServiceReports,
    deviceHandovers: normalizedDeviceHandovers,
    financeTransactions: normalizedFinanceTransactions,
    financeAccounts: Array.isArray(raw.financeAccounts) ? raw.financeAccounts : [],
    financeTransfers: Array.isArray(raw.financeTransfers) ? raw.financeTransfers : [],
    supplierPayables: Array.isArray(raw.supplierPayables) ? raw.supplierPayables : [],
    invoicePaymentConfirmations: Array.isArray(raw.invoicePaymentConfirmations)
      ? raw.invoicePaymentConfirmations
      : [],
    clientInvoices: Array.isArray(raw.clientInvoices) ? raw.clientInvoices : [],
    clientQuotations: Array.isArray(raw.clientQuotations) ? raw.clientQuotations : [],
    purchaseRequests: (Array.isArray(raw.purchaseRequests) ? raw.purchaseRequests : []).map(
      (pr) => ({
        ...pr,
        receiptAttachments: Array.isArray(pr.receiptAttachments) ? pr.receiptAttachments : [],
      })
    ),
    chartOfAccounts: Array.isArray(raw.chartOfAccounts) ? raw.chartOfAccounts : [],
    journalEntries: Array.isArray(raw.journalEntries) ? raw.journalEntries : [],
    taxFilings: Array.isArray(raw.taxFilings) ? raw.taxFilings : [],
    accountingPeriods: Array.isArray(raw.accountingPeriods) ? raw.accountingPeriods : [],
    accountingMapping: raw.accountingMapping && typeof raw.accountingMapping === 'object'
      ? raw.accountingMapping
      : undefined,
    bankStatementLines: Array.isArray(raw.bankStatementLines) ? raw.bankStatementLines : [],
    fixedAssets: Array.isArray(raw.fixedAssets) ? raw.fixedAssets : [],
    recurringJournals: Array.isArray(raw.recurringJournals) ? raw.recurringJournals : [],
    accountBudgets: Array.isArray(raw.accountBudgets) ? raw.accountBudgets : [],
    currencyRates: Array.isArray(raw.currencyRates) ? raw.currencyRates : [],
    productCatalog: normalizedProductCatalog,
    employeeProfiles: (Array.isArray(raw.employeeProfiles) ? raw.employeeProfiles : []).map((emp) => {
      const legacyBank = String(emp.bankInfo || '').trim();
      const firstSpace = legacyBank.indexOf(' ');
      const inferredBankName =
        emp.bankName?.trim() ||
        (firstSpace > 0 ? legacyBank.slice(0, firstSpace).trim() : '');
      const inferredAccountNum =
        emp.bankAccountNumber?.trim() ||
        (firstSpace > 0
          ? legacyBank.slice(firstSpace + 1).replace(/\s*\(a\.n\..*\)$/i, '').trim()
          : '');
      const inferredAccountName = emp.bankAccountName?.trim() || emp.fullName || '';
      const composedBankInfo =
        inferredBankName || inferredAccountNum
          ? `${inferredBankName}${inferredAccountNum ? ` ${inferredAccountNum}` : ''}${
              inferredAccountName ? ` (a.n. ${inferredAccountName})` : ''
            }`.trim()
          : legacyBank;

      return {
        ...emp,
        positionLevel: emp.positionLevel ?? 'Staff',
        supervisor: emp.supervisor ?? '',
        ktpNumber: emp.ktpNumber ?? '',
        education: emp.education ?? '',
        maritalStatus: emp.maritalStatus ?? '',
        gender: emp.gender ?? '',
        birthPlace: emp.birthPlace ?? '',
        birthDate: emp.birthDate ?? '',
        npwp: emp.npwp ?? '',
        bankName: inferredBankName,
        bankAccountNumber: inferredAccountNum,
        bankAccountName: inferredAccountName,
        bankInfo: composedBankInfo,
      };
    }),
    attendanceRecords: (Array.isArray(raw.attendanceRecords) ? raw.attendanceRecords : []).map((r) => ({
      ...r,
      isLate: r.isLate ?? r.status === 'Terlambat',
    })),
    leaveRequests: Array.isArray(raw.leaveRequests) ? raw.leaveRequests : [],
    hrShiftSettings:
      raw.hrShiftSettings && typeof raw.hrShiftSettings === 'object'
        ? {
            workStartTime: raw.hrShiftSettings.workStartTime || '08:30',
            workEndTime: raw.hrShiftSettings.workEndTime || '17:30',
            lateToleranceMinutes: Number(raw.hrShiftSettings.lateToleranceMinutes ?? 15),
            overtimeHourlyRate: Number(raw.hrShiftSettings.overtimeHourlyRate ?? 35000),
            holidays: Array.isArray(raw.hrShiftSettings.holidays)
              ? raw.hrShiftSettings.holidays
              : [],
          }
        : getDefaultHrShiftSettings(),
    attendanceCorrections: Array.isArray(raw.attendanceCorrections)
      ? raw.attendanceCorrections
      : [],
    overtimeRequests: Array.isArray(raw.overtimeRequests) ? raw.overtimeRequests : [],
    employeeContracts: Array.isArray(raw.employeeContracts) ? raw.employeeContracts : [],
    payrollSlips: Array.isArray(raw.payrollSlips) ? raw.payrollSlips : [],
    hrAnnouncements: Array.isArray(raw.hrAnnouncements) ? raw.hrAnnouncements : [],
    kpiQuestConfig:
      raw.kpiQuestConfig && typeof raw.kpiQuestConfig === 'object'
        ? {
            rupiahPerPoint: Number(raw.kpiQuestConfig.rupiahPerPoint ?? 10000),
            minRedeemPoints: Number(raw.kpiQuestConfig.minRedeemPoints ?? 10),
            isEnabled: raw.kpiQuestConfig.isEnabled !== false,
            soundEnabled: raw.kpiQuestConfig.soundEnabled !== false,
            rules:
              Array.isArray(raw.kpiQuestConfig.rules) && raw.kpiQuestConfig.rules.length > 0
                ? raw.kpiQuestConfig.rules
                : getDefaultKpiQuestConfig().rules,
          }
        : getDefaultKpiQuestConfig(),
    kpiPointTransactions: Array.isArray(raw.kpiPointTransactions) ? raw.kpiPointTransactions : [],
    kpiCashbackClaims: Array.isArray(raw.kpiCashbackClaims) ? raw.kpiCashbackClaims : [],
    vendorContracts: Array.isArray(raw.vendorContracts) ? raw.vendorContracts : [],
    managedServiceContracts: normalizedManagedContracts,
    thirdPartyPartners: normalizedThirdPartyPartners,
    thirdPartyWorkOrders: normalizedThirdPartyWorkOrders,
    userSignatures: normalizedUserSignatures,
    companySignatureConfig: normalizedCompanySignatureConfig,
    helpdeskTickets: Array.isArray(raw.helpdeskTickets) ? raw.helpdeskTickets : [],
    knowledgeArticles: Array.isArray(raw.knowledgeArticles) ? raw.knowledgeArticles : [],
    updatedAt: raw.updatedAt ?? now,
  };
}

// Full vault data lives strictly in JS memory & server/Firestore persistence (never duplicated to localStorage)
let inMemoryVaultCache: VaultData | null = null;

export function clearInMemoryVaultCache(): void {
  inMemoryVaultCache = null;
}

export function loadActiveCompanySignatureConfig(): CompanySignatureConfig {
  try {
    const cfg = inMemoryVaultCache?.companySignatureConfig;
    const def = getDefaultCompanySignatureConfig();
    if (!cfg || typeof cfg !== 'object') return def;
    return {
      ...def,
      ...cfg,
      defaultSigners: {
        ...def.defaultSigners,
        ...(cfg.defaultSigners ?? {}),
      },
    };
  } catch {
    return getDefaultCompanySignatureConfig();
  }
}

export function loadVaultData(): VaultData {
  // Wipe legacy plaintext localStorage copy if present
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  if (!inMemoryVaultCache) {
    inMemoryVaultCache = createEmptyVaultData();
  }
  return inMemoryVaultCache;
}

export function saveVaultData(data: VaultData): VaultData {
  const updated: VaultData = {
    ...data,
    version: 18,
    updatedAt: new Date().toISOString(),
  };
  inMemoryVaultCache = updated;
  return updated;
}

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

export function buildConnectionString(entry: VaultEntry): string {
  const host = entry.host.trim();
  if (!host) return '';
  const port = entry.port.trim();
  const proto = entry.protocol.toUpperCase();
  if (proto.includes('SSH')) {
    const userPart = entry.username ? `${entry.username}@` : '';
    const portPart = port && port !== '22' ? ` -p ${port}` : '';
    return `ssh ${userPart}${host}${portPart}`;
  }
  if (proto.includes('RDP')) {
    const portPart = port && port !== '3389' ? `:${port}` : '';
    return `mstsc /v:${host}${portPart}`;
  }
  if (proto.includes('HTTP')) {
    if (host.startsWith('http://') || host.startsWith('https://')) {
      return host;
    }
    const scheme = proto.includes('HTTPS') || port === '443' ? 'https' : 'http';
    const portPart = port && port !== '80' && port !== '443' ? `:${port}` : '';
    return `${scheme}://${host}${portPart}`;
  }
  return port ? `${host}:${port}` : host;
}

export function exportVaultAsJson(data: VaultData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const datePart = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `vaultaset-glpi-backup-${datePart}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsvValue(value: string): string {
  const sanitized = value ?? '';
  if (sanitized.includes(',') || sanitized.includes('"') || sanitized.includes('\n')) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function exportEntriesAsCsv(
  entries: VaultEntry[],
  folders: VaultFolder[],
  companies: CompanyEntity[] = []
): void {
  const folderMap = new Map(folders.map((f) => [f.id, f.name]));
  const companyMap = new Map(companies.map((c) => [c.id, c.name]));
  const headers = [
    'ID',
    'Perusahaan',
    'Nama Entri',
    'Ruang Lingkup',
    'Kategori',
    'Tipe',
    'Status',
    'Folder',
    'Tag',
    'Host / IP',
    'Port',
    'Protokol',
    'Username',
    'Domain',
    'Asset Tag',
    'Serial Number',
    'Pabrikan',
    'Model',
    'OS / Firmware',
    'CPU',
    'RAM',
    'Storage',
    'Lokasi',
    'Rack / Unit',
    'Penanggung Jawab',
    'Tanggal Beli',
    'Garansi / Berakhir',
    'Lisensi',
    'Seat',
    'Catatan',
    'Diperbarui',
  ];

  const rows = entries.map((e) => [
    e.id,
    e.companyId ? companyMap.get(e.companyId) ?? '' : 'Umum',
    e.name,
    e.scope,
    e.category,
    e.subType,
    e.status,
    e.folderId ? folderMap.get(e.folderId) ?? '' : 'Root',
    e.tags.join('; '),
    e.host,
    e.port,
    e.protocol,
    e.username,
    e.domain,
    e.assetTag,
    e.serialNumber,
    e.manufacturer,
    e.model,
    e.osVersion,
    e.cpu,
    e.ram,
    e.storage,
    e.location,
    e.rackUnit,
    e.assignedTo,
    e.purchaseDate,
    e.warrantyExpiry,
    e.licenseKey,
    e.seatCount,
    e.notes,
    e.updatedAt,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCsvValue).join(','), ...rows.map((r) => r.map(escapeCsvValue).join(','))].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const datePart = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `vaultaset-inventaris-${datePart}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
