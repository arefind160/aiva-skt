import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  HardDrive,
  ImagePlus,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { AuthImage } from './AuthAssetMedia';
import {
  ClientBranch,
  ClientContact,
  CompanyEntity,
  DigitalSignatureStamp,
  MaintenanceRecord,
  PartReplacementLog,
  ProductCatalogCategory,
  ProductCatalogItem,
  REPORT_PHOTO_STAGES,
  ReportPhotoStage,
  SERVICE_DEVICE_STATUSES,
  SERVICE_REPORT_SOURCE_TYPES,
  SERVICE_REPORT_STATUSES,
  ServiceProject,
  ServiceReport,
  ServiceReportActivityItem,
  ServiceReportDeviceItem,
  ServiceReportPartItem,
  ServiceReportPhoto,
  ServiceReportServiceItem,
  ServiceReportSourceType,
  ServiceReportStatus,
  SparePartItem,
  VaultEntry,
} from '../types/vault';
import { compressImageFileToDataUrl } from '../utils/serviceReportPdf';
import { addMonthsToIsoDate, formatCurrencyIdr, generateId, getLocalDateIso } from '../utils/storage';
import { formatSktDocumentNumber } from '../utils/sktLetterhead';
import { SignatureCaptureField } from './SignaturePadModal';

const inputCls =
  'h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder-zinc-500';
const labelCls = 'mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400';

export type ServiceReportPrefillDraft = Partial<
  Omit<ServiceReport, 'id' | 'createdAt' | 'updatedAt'>
>;

interface AddServiceReportPageProps {
  initialReport: ServiceReport | null;
  prefillDraft?: ServiceReportPrefillDraft | null;
  existingReportCount: number;
  existingNumbers?: string[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  contacts: ClientContact[];
  entries: VaultEntry[];
  spareParts: SparePartItem[];
  productCatalog?: ProductCatalogItem[];
  serviceProjects: ServiceProject[];
  maintenanceRecords: MaintenanceRecord[];
  replacementLogs: PartReplacementLog[];
  defaultCompanyId: string | null;
  savedUserSignatureDataUrl?: string;
  onSave: (
    data: Omit<ServiceReport, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onCancel: () => void;
}

function createEmptyDeviceItem(): ServiceReportDeviceItem {
  return {
    id: generateId('ba_dev'),
    assetEntryId: null,
    deviceName: '',
    userName: '',
    deviceType: '',
    specsSummary: '',
    serviceStatus: 'Selesai',
    activityDescription: '',
  };
}

function buildDeviceFromVaultEntry(
  entry: VaultEntry,
  activityDescription = ''
): ServiceReportDeviceItem {
  const typeText =
    [entry.subType, entry.manufacturer, entry.model].filter(Boolean).join(' · ') || entry.category;
  const specsText = [entry.cpu, entry.ram, entry.storage, entry.osVersion]
    .filter(Boolean)
    .join(' / ');
  return {
    id: generateId('ba_dev'),
    assetEntryId: entry.id,
    deviceName: entry.name,
    userName: entry.assignedTo || '',
    deviceType: typeText,
    specsSummary: specsText || entry.location || '',
    serviceStatus: entry.status === 'Maintenance' ? 'Dalam Proses' : 'Selesai',
    activityDescription,
  };
}

function buildInitialDeviceItems(
  seed: ServiceReport | ServiceReportPrefillDraft | null,
  entries: VaultEntry[]
): ServiceReportDeviceItem[] {
  if (seed?.deviceItems && seed.deviceItems.length > 0) {
    return seed.deviceItems.map((d) => ({
      ...d,
      id: d.id || generateId('ba_dev'),
      assetEntryId: d.assetEntryId ?? null,
    }));
  }

  if (!seed) {
    return [createEmptyDeviceItem()];
  }

  const acts = seed.activities ?? [];
  const items: ServiceReportDeviceItem[] = [];

  for (const aid of seed.assetEntryIds ?? []) {
    const entry = entries.find((e) => e.id === aid);
    if (!entry) continue;
    const matchedActs = acts.filter((a) => a.assetEntryId === aid);
    const actText = matchedActs
      .map((a) => [a.title, a.detail].filter(Boolean).join(' — '))
      .join('\n');
    items.push(buildDeviceFromVaultEntry(entry, actText));
  }

  for (const lbl of seed.manualAssetLabels ?? []) {
    const matchedActs = acts.filter((a) => !a.assetEntryId && a.assetLabel === lbl);
    const actText = matchedActs
      .map((a) => [a.title, a.detail].filter(Boolean).join(' — '))
      .join('\n');
    items.push({
      id: generateId('ba_dev'),
      assetEntryId: null,
      deviceName: lbl,
      userName: '',
      deviceType: 'Perangkat IT',
      specsSummary: '',
      serviceStatus: 'Selesai',
      activityDescription: actText,
    });
  }

  const unlinkedActs = acts.filter((a) => !a.assetEntryId && !a.assetLabel);
  const generalText = [
    seed.workSummary?.trim() || '',
    ...unlinkedActs.map((a) => [a.title, a.detail].filter(Boolean).join(' — ')),
  ]
    .filter(Boolean)
    .join('\n');

  if (items.length === 0) {
    return [
      {
        ...createEmptyDeviceItem(),
        activityDescription: generalText,
      },
    ];
  }

  if (generalText) {
    const allEmpty = items.every((i) => !i.activityDescription.trim());
    if (allEmpty) {
      items[0] = { ...items[0], activityDescription: generalText };
    } else {
      items[0] = {
        ...items[0],
        activityDescription: [items[0].activityDescription, generalText]
          .filter(Boolean)
          .join('\n'),
      };
    }
  }

  return items;
}

export function AddServiceReportPage({
  initialReport,
  prefillDraft,
  existingNumbers = [],
  companies,
  branches,
  contacts,
  entries,
  spareParts,
  productCatalog = [],
  serviceProjects,
  maintenanceRecords,
  replacementLogs,
  defaultCompanyId,
  savedUserSignatureDataUrl = '',
  onSave,
  onCancel,
}: AddServiceReportPageProps) {
  const seed = initialReport ?? prefillDraft ?? null;
  const today = getLocalDateIso();
  const initialDateForNum = seed?.workEndDate || seed?.workStartDate || today;
  const defaultReportNum = formatSktDocumentNumber('BAIT', initialDateForNum, existingNumbers, 1);

  const [reportNumber, setReportNumber] = useState(seed?.reportNumber || defaultReportNum);
  const [isManualReportNum, setIsManualReportNum] = useState(Boolean(seed?.reportNumber));
  const [title, setTitle] = useState(seed?.title || '');
  const [sourceType, setSourceType] = useState<ServiceReportSourceType>(
    seed?.sourceType || 'Project Base'
  );
  const [linkedProjectId, setLinkedProjectId] = useState<string | null>(
    seed?.linkedProjectId ?? null
  );
  const [linkedMaintenanceId, setLinkedMaintenanceId] = useState<string | null>(
    seed?.linkedMaintenanceId ?? null
  );
  const [status, setStatus] = useState<ServiceReportStatus>(seed?.status || 'Final / Siap Kirim');
  const [companyId, setCompanyId] = useState<string>(
    seed?.companyId ?? defaultCompanyId ?? companies[0]?.id ?? ''
  );
  const [branchId, setBranchId] = useState<string>(seed?.branchId ?? '');
  const [clientPic, setClientPic] = useState(seed?.clientPic ?? '');
  const [technician, setTechnician] = useState(seed?.technician ?? '');

  const [workStartDate, setWorkStartDate] = useState(seed?.workStartDate || today);
  const [workEndDate, setWorkEndDate] = useState(seed?.workEndDate || today);
  const [serviceWarrantyMonths, setServiceWarrantyMonths] = useState<number>(
    seed?.serviceWarrantyMonths ?? 3
  );
  const [serviceWarrantyExpiry, setServiceWarrantyExpiry] = useState<string>(
    seed?.serviceWarrantyExpiry ??
      addMonthsToIsoDate(seed?.workEndDate || seed?.workStartDate || today, 3)
  );
  const [warrantyTerms, setWarrantyTerms] = useState(
    seed?.warrantyTerms ??
      'Garansi jasa pekerjaan & stabilitas konfigurasi sesuai periode di atas. Kerusakan akibat kelalaian penggunaan / bencana tidak termasuk garansi.'
  );

  const [deviceItems, setDeviceItems] = useState<ServiceReportDeviceItem[]>(() =>
    buildInitialDeviceItems(seed, entries)
  );
  const [assetSearch, setAssetSearch] = useState('');
  const [showAllCompanyAssets, setShowAllCompanyAssets] = useState(false);

  const [serviceCatalogItems, setServiceCatalogItems] = useState<ServiceReportServiceItem[]>(
    seed?.serviceCatalogItems ?? []
  );
  const [selectedServiceSkuId, setSelectedServiceSkuId] = useState('');

  const [usedParts, setUsedParts] = useState<ServiceReportPartItem[]>(seed?.usedParts ?? []);
  const [selectedPartId, setSelectedPartId] = useState(spareParts[0]?.id ?? '');
  const [partDeviceKey, setPartDeviceKey] = useState('');
  const [partQty, setPartQty] = useState(1);
  const [partSerial, setPartSerial] = useState('');
  const [syncNewPartToLog, setSyncNewPartToLog] = useState(true);
  const [partAddError, setPartAddError] = useState<string | null>(null);

  const [photos, setPhotos] = useState<ServiceReportPhoto[]>(seed?.photos ?? []);
  const [defaultPhotoStage, setDefaultPhotoStage] = useState<ReportPhotoStage>('Sesudah');
  const [defaultPhotoDeviceKey, setDefaultPhotoDeviceKey] = useState('');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [notes, setNotes] = useState(seed?.notes ?? '');
  const [sktSignature, setSktSignature] = useState<DigitalSignatureStamp | null>(
    seed?.sktSignature ?? null
  );
  const [clientSignature, setClientSignature] = useState<DigitalSignatureStamp | null>(
    seed?.clientSignature ?? null
  );
  const [formError, setFormError] = useState<string | null>(null);

  const companyBranches = useMemo(
    () => (companyId ? branches.filter((b) => b.companyId === companyId) : branches),
    [branches, companyId]
  );

  const companyContacts = useMemo(
    () => (companyId ? contacts.filter((c) => c.companyId === companyId) : contacts),
    [contacts, companyId]
  );

  const serviceSkus = useMemo(
    () =>
      productCatalog.filter(
        (c) => c.isActive && c.category !== 'Penjualan Hardware Tanpa Pasang'
      ),
    [productCatalog]
  );

  const candidateAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return entries.filter((e) => {
      if (!showAllCompanyAssets && companyId && e.companyId !== companyId) return false;
      if (q) {
        const hay = [e.name, e.assetTag, e.serialNumber, e.subType, e.location, e.assignedTo]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, companyId, showAllCompanyAssets, assetSearch]);

  const handleDatesOrWarrantyMonthsChange = (
    nextStart: string,
    nextEnd: string,
    nextMonths: number
  ) => {
    setWorkStartDate(nextStart);
    setWorkEndDate(nextEnd);
    setServiceWarrantyMonths(nextMonths);
    const base = nextEnd || nextStart;
    if (!isManualReportNum && !initialReport && base) {
      setReportNumber(formatSktDocumentNumber('BAIT', base, existingNumbers, 1));
    }
    if (base && nextMonths > 0) {
      setServiceWarrantyExpiry(addMonthsToIsoDate(base, nextMonths));
    } else if (nextMonths <= 0) {
      setServiceWarrantyExpiry('');
    }
  };

  const targetDevices = useMemo(() => {
    const list: { key: string; assetEntryId: string | null; assetLabel: string; subtitle: string }[] = [];
    deviceItems.forEach((dev, idx) => {
      const label = dev.deviceName.trim() || `Perangkat ${idx + 1}`;
      list.push({
        key: dev.assetEntryId ? `entry:${dev.assetEntryId}` : `manual:${label}`,
        assetEntryId: dev.assetEntryId ?? null,
        assetLabel: label,
        subtitle: [dev.userName, dev.deviceType].filter(Boolean).join(' · ') || 'Perangkat Layanan',
      });
    });
    return list;
  }, [deviceItems]);

  const encodeItemDeviceKey = (item: { assetEntryId?: string | null; assetLabel?: string }) => {
    if (item.assetEntryId) return `entry:${item.assetEntryId}`;
    if (item.assetLabel) return `manual:${item.assetLabel}`;
    return '';
  };

  const resolveDeviceKey = (key: string): { assetEntryId: string | null; assetLabel: string } => {
    if (!key || key === '__general__') return { assetEntryId: null, assetLabel: '' };
    if (key.startsWith('entry:')) {
      const entryId = key.slice(6);
      const found =
        entries.find((e) => e.id === entryId) ||
        deviceItems.find((d) => d.assetEntryId === entryId);
      const label = found && 'name' in found ? found.name : found?.deviceName ?? '';
      return { assetEntryId: entryId, assetLabel: label };
    }
    if (key.startsWith('manual:')) {
      return { assetEntryId: null, assetLabel: key.slice(7) };
    }
    return { assetEntryId: null, assetLabel: '' };
  };

  const availableReplacementLogs = useMemo(() => {
    const linkedLogIds = new Set(
      usedParts.map((p) => p.replacementLogId).filter((id): id is string => Boolean(id))
    );
    return replacementLogs.filter((l) => {
      if (linkedLogIds.has(l.id)) return false;
      if (companyId && l.companyId && l.companyId !== companyId) return false;
      return true;
    });
  }, [replacementLogs, usedParts, companyId]);

  const handleToggleVaultAsset = (asset: VaultEntry) => {
    setDeviceItems((prev) => {
      const existsIdx = prev.findIndex((d) => d.assetEntryId === asset.id);
      if (existsIdx >= 0) {
        const filtered = prev.filter((_, idx) => idx !== existsIdx);
        return filtered.length > 0 ? filtered : [createEmptyDeviceItem()];
      }
      const newDevice = buildDeviceFromVaultEntry(asset);
      const firstEmptyIdx = prev.findIndex(
        (d) =>
          !d.assetEntryId &&
          !d.deviceName.trim() &&
          !d.userName.trim() &&
          !d.specsSummary.trim() &&
          !d.activityDescription.trim()
      );
      if (firstEmptyIdx >= 0) {
        return prev.map((d, idx) => (idx === firstEmptyIdx ? newDevice : d));
      }
      return [...prev, newDevice];
    });
  };

  const handleAddBlankDevice = () => {
    setDeviceItems((prev) => [...prev, createEmptyDeviceItem()]);
  };

  const handleUpdateDevice = (id: string, patch: Partial<ServiceReportDeviceItem>) => {
    setDeviceItems((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const handleRemoveDevice = (id: string) => {
    setDeviceItems((prev) => {
      const next = prev.filter((d) => d.id !== id);
      return next.length > 0 ? next : [createEmptyDeviceItem()];
    });
  };

  const applyProjectImport = (projectId: string) => {
    const prj = serviceProjects.find((p) => p.id === projectId);
    if (!prj) return;
    setSourceType('Project Base');
    setLinkedProjectId(prj.id);
    setLinkedMaintenanceId(null);
    setTitle(`Berita Acara ${prj.title}`);
    if (prj.companyId) setCompanyId(prj.companyId);
    setClientPic(prj.clientPic || '');
    setTechnician(prj.leadTechnician || '');
    const start = prj.startDate || today;
    const end = prj.dueDate || today;
    handleDatesOrWarrantyMonthsChange(start, end, serviceWarrantyMonths || 3);

    const taskLines = prj.tasks.map(
      (t, idx) => `${idx + 1}. ${t.title}${t.assignee ? ` (PIC: ${t.assignee})` : ''}`
    );
    const defaultActivity = [prj.scopeOfWork?.trim(), ...taskLines].filter(Boolean).join('\n');

    if (prj.linkedAssetIds.length > 0) {
      const built = prj.linkedAssetIds
        .map((aid, idx) => {
          const entry = entries.find((e) => e.id === aid);
          if (!entry) return null;
          return buildDeviceFromVaultEntry(entry, idx === 0 ? defaultActivity : prj.scopeOfWork || '');
        })
        .filter((item): item is ServiceReportDeviceItem => Boolean(item));
      setDeviceItems(built.length > 0 ? built : [{ ...createEmptyDeviceItem(), activityDescription: defaultActivity }]);
    } else {
      setDeviceItems([{ ...createEmptyDeviceItem(), activityDescription: defaultActivity }]);
    }

    const projectLogs = replacementLogs.filter((l) => l.projectId === prj.id);
    if (projectLogs.length > 0) {
      setUsedParts(
        projectLogs.map((l) => {
          const fallbackAssetId =
            l.assetEntryId ?? (prj.linkedAssetIds.length === 1 ? prj.linkedAssetIds[0] : null);
          const fallbackEntry = fallbackAssetId
            ? entries.find((e) => e.id === fallbackAssetId)
            : undefined;
          return {
            id: generateId('rp_part'),
            partId: l.partId,
            partCode: l.partCode,
            partName: l.partName,
            qty: l.qty,
            serialNumber: l.partSerialNumber,
            partWarrantyMonths: l.partWarrantyMonths,
            partWarrantyExpiry: l.partWarrantyExpiry,
            installWarrantyMonths: l.installWarrantyMonths,
            installWarrantyExpiry: l.installWarrantyExpiry,
            assetEntryId: fallbackAssetId,
            assetLabel: fallbackEntry?.name ?? l.assetLabel ?? '',
            replacementLogId: l.id,
          };
        })
      );
    } else {
      setUsedParts(
        prj.usedParts.map((up) => {
          const sp = spareParts.find((p) => p.id === up.partId);
          const pMonths = sp?.supplierWarrantyMonths ?? 12;
          const fallbackAssetId =
            up.assetEntryId ?? (prj.linkedAssetIds.length === 1 ? prj.linkedAssetIds[0] : null);
          const fallbackEntry = fallbackAssetId
            ? entries.find((e) => e.id === fallbackAssetId)
            : undefined;
          return {
            id: generateId('rp_part'),
            partId: up.partId,
            partCode: sp?.partCode ?? '',
            partName: up.partName,
            qty: up.qty,
            serialNumber: '',
            partWarrantyMonths: pMonths,
            partWarrantyExpiry: addMonthsToIsoDate(end, pMonths),
            installWarrantyMonths: 3,
            installWarrantyExpiry: addMonthsToIsoDate(end, 3),
            assetEntryId: fallbackAssetId,
            assetLabel: up.assetLabel || fallbackEntry?.name || '',
            replacementLogId: null,
          };
        })
      );
    }
  };

  const applyMaintenanceImport = (maintenanceId: string) => {
    const rec = maintenanceRecords.find((m) => m.id === maintenanceId);
    if (!rec) return;
    setSourceType('Maintenance');
    setLinkedMaintenanceId(rec.id);
    setLinkedProjectId(null);
    setTitle(`Laporan ${rec.title}`);
    if (rec.companyId) {
      setCompanyId(rec.companyId);
      const comp = companies.find((c) => c.id === rec.companyId);
      if (comp?.picName && !clientPic) setClientPic(comp.picName);
    }
    setTechnician(rec.technician || '');
    const start = rec.scheduledDate || today;
    const end = rec.completedDate || rec.scheduledDate || today;
    handleDatesOrWarrantyMonthsChange(start, end, serviceWarrantyMonths || 3);

    const linkedMntAsset = rec.assetEntryId
      ? entries.find((e) => e.id === rec.assetEntryId)
      : undefined;
    const actText = [
      rec.diagnosis ? `Diagnosa (${rec.maintenanceType}): ${rec.diagnosis}` : '',
      rec.resolutionNotes ? `Tindakan: ${rec.resolutionNotes}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    if (linkedMntAsset) {
      const dev = buildDeviceFromVaultEntry(linkedMntAsset, actText);
      dev.serviceStatus = rec.status === 'Selesai' ? 'Selesai' : 'Dalam Proses';
      setDeviceItems([dev]);
    } else {
      setDeviceItems([
        {
          ...createEmptyDeviceItem(),
          deviceName: rec.title,
          serviceStatus: rec.status === 'Selesai' ? 'Selesai' : 'Dalam Proses',
          activityDescription: actText,
        },
      ]);
    }

    const mntLogs = replacementLogs.filter((l) => l.maintenanceId === rec.id);
    if (mntLogs.length > 0) {
      setUsedParts(
        mntLogs.map((l) => {
          const fallbackAssetId = l.assetEntryId ?? rec.assetEntryId ?? null;
          const fallbackEntry = fallbackAssetId
            ? entries.find((e) => e.id === fallbackAssetId)
            : undefined;
          return {
            id: generateId('rp_part'),
            partId: l.partId,
            partCode: l.partCode,
            partName: l.partName,
            qty: l.qty,
            serialNumber: l.partSerialNumber,
            partWarrantyMonths: l.partWarrantyMonths,
            partWarrantyExpiry: l.partWarrantyExpiry,
            installWarrantyMonths: l.installWarrantyMonths,
            installWarrantyExpiry: l.installWarrantyExpiry,
            assetEntryId: fallbackAssetId,
            assetLabel: fallbackEntry?.name ?? l.assetLabel ?? '',
            replacementLogId: l.id,
          };
        })
      );
    } else {
      setUsedParts(
        rec.usedParts.map((up) => {
          const sp = spareParts.find((p) => p.id === up.partId);
          const pMonths = sp?.supplierWarrantyMonths ?? 12;
          const fallbackAssetId = up.assetEntryId ?? rec.assetEntryId ?? null;
          const fallbackEntry = fallbackAssetId
            ? entries.find((e) => e.id === fallbackAssetId)
            : undefined;
          return {
            id: generateId('rp_part'),
            partId: up.partId,
            partCode: sp?.partCode ?? '',
            partName: up.partName,
            qty: up.qty,
            serialNumber: '',
            partWarrantyMonths: pMonths,
            partWarrantyExpiry: addMonthsToIsoDate(end, pMonths),
            installWarrantyMonths: 3,
            installWarrantyExpiry: addMonthsToIsoDate(end, 3),
            assetEntryId: fallbackAssetId,
            assetLabel: up.assetLabel || fallbackEntry?.name || '',
            replacementLogId: null,
          };
        })
      );
    }
  };

  const handleAddServiceSku = (catalogId: string) => {
    const found = serviceSkus.find((s) => s.id === catalogId);
    if (!found) return;
    setServiceCatalogItems((prev) => [
      ...prev,
      {
        id: generateId('srvc'),
        catalogItemId: found.id,
        sku: found.sku,
        serviceName: found.name,
        category: found.category as Exclude<
          ProductCatalogCategory,
          'Penjualan Hardware Tanpa Pasang'
        >,
        qty: 1,
        unit: found.unit,
        unitPrice: found.sellingPrice,
        notes: found.description || '',
      },
    ]);
    setSelectedServiceSkuId('');
  };

  const handleAddManualServiceItem = () => {
    setServiceCatalogItems((prev) => [
      ...prev,
      {
        id: generateId('srvc'),
        catalogItemId: null,
        sku: '',
        serviceName: '',
        category: 'Jasa Service',
        qty: 1,
        unit: 'Paket',
        unitPrice: 0,
        notes: '',
      },
    ]);
  };

  const handleAddUsedPart = () => {
    const sp = spareParts.find((p) => p.id === selectedPartId);
    if (!sp) return;
    if (targetDevices.length > 1 && !partDeviceKey) {
      setPartAddError(
        'Laporan ini mencakup lebih dari 1 perangkat. Pilih perangkat tujuan pemasangan spare part (atau pilih Umum / Semua Perangkat) terlebih dahulu.'
      );
      return;
    }
    setPartAddError(null);
    const effectiveKey =
      partDeviceKey || (targetDevices.length === 1 ? targetDevices[0].key : '');
    const resolved = resolveDeviceKey(effectiveKey);
    const baseDate = workEndDate || workStartDate || today;
    const pMonths = sp.supplierWarrantyMonths || 12;
    setUsedParts((prev) => [
      ...prev,
      {
        id: generateId('rp_part'),
        partId: sp.id,
        partCode: sp.partCode,
        partName: sp.name,
        qty: Math.max(1, partQty),
        serialNumber: partSerial.trim(),
        partWarrantyMonths: pMonths,
        partWarrantyExpiry: addMonthsToIsoDate(baseDate, pMonths),
        installWarrantyMonths: 3,
        installWarrantyExpiry: addMonthsToIsoDate(baseDate, 3),
        assetEntryId: resolved.assetEntryId,
        assetLabel: resolved.assetLabel,
        replacementLogId: null,
        syncToReplacementLog: syncNewPartToLog,
      },
    ]);
    setPartQty(1);
    setPartSerial('');
    setPartDeviceKey('');
  };

  const handleImportReplacementLog = (logId: string) => {
    const log = replacementLogs.find((l) => l.id === logId);
    if (!log) return;
    if (log.assetEntryId) {
      const matched = entries.find((e) => e.id === log.assetEntryId);
      if (matched && !deviceItems.some((d) => d.assetEntryId === matched.id)) {
        handleToggleVaultAsset(matched);
      }
    } else if (log.assetLabel && !deviceItems.some((d) => d.deviceName === log.assetLabel)) {
      setDeviceItems((prev) => [
        ...prev,
        {
          ...createEmptyDeviceItem(),
          deviceName: log.assetLabel,
          deviceType: 'Perangkat IT',
        },
      ]);
    }
    const matchedEntry = log.assetEntryId
      ? entries.find((e) => e.id === log.assetEntryId)
      : undefined;
    setUsedParts((prev) => [
      ...prev,
      {
        id: generateId('rp_part'),
        partId: log.partId,
        partCode: log.partCode,
        partName: log.partName,
        qty: log.qty,
        serialNumber: log.partSerialNumber,
        partWarrantyMonths: log.partWarrantyMonths,
        partWarrantyExpiry: log.partWarrantyExpiry,
        installWarrantyMonths: log.installWarrantyMonths,
        installWarrantyExpiry: log.installWarrantyExpiry,
        assetEntryId: log.assetEntryId ?? null,
        assetLabel: matchedEntry?.name ?? log.assetLabel ?? '',
        replacementLogId: log.id,
        syncToReplacementLog: false,
      },
    ]);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setPhotoError(null);
    setUploadingPhotos(true);

    try {
      const effectiveDeviceKey =
        defaultPhotoDeviceKey || (targetDevices.length === 1 ? targetDevices[0].key : '');
      const resolvedDevice = resolveDeviceKey(effectiveDeviceKey);
      const added: ServiceReportPhoto[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await compressImageFileToDataUrl(file, 1024, 0.72);
        added.push({
          id: generateId('pic'),
          dataUrl,
          stage: defaultPhotoStage,
          caption: file.name.replace(/\.[^.]+$/, ''),
          assetEntryId: resolvedDevice.assetEntryId,
          assetLabel: resolvedDevice.assetLabel,
          uploadedAt: new Date().toISOString(),
        });
      }
      if (added.length > 0) {
        setPhotos((prev) => [...prev, ...added]);
      } else {
        setPhotoError('Pilih file gambar yang valid (JPG, PNG, WEBP).');
      }
    } catch {
      setPhotoError('Sebagian foto gagal diproses. Pastikan ukuran/format gambar valid.');
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedDevices: ServiceReportDeviceItem[] = deviceItems
      .map((d) => ({
        ...d,
        deviceName: d.deviceName.trim(),
        userName: d.userName.trim(),
        deviceType: d.deviceType.trim(),
        specsSummary: d.specsSummary.trim(),
        serviceStatus: d.serviceStatus.trim() || 'Selesai',
        activityDescription: d.activityDescription.trim(),
      }))
      .filter(
        (d) =>
          d.deviceName ||
          d.userName ||
          d.deviceType ||
          d.specsSummary ||
          d.activityDescription
      );

    if (cleanedDevices.length === 0) {
      setFormError('Minimal 1 data perangkat & aktivitas pengerjaan wajib diisi.');
      return;
    }

    const derivedTitle =
      title.trim() ||
      `Berita Acara Pekerjaan ${cleanedDevices.map((d) => d.deviceName || d.deviceType).filter(Boolean).join(', ')}`;

    const derivedAssetEntryIds = Array.from(
      new Set(
        cleanedDevices
          .map((d) => d.assetEntryId)
          .filter((id): id is string => Boolean(id))
      )
    );
    const derivedManualLabels = cleanedDevices
      .filter((d) => !d.assetEntryId && d.deviceName)
      .map((d) => d.deviceName);

    const derivedActivities: ServiceReportActivityItem[] = cleanedDevices
      .filter((d) => d.activityDescription)
      .map((d) => ({
        id: generateId('act'),
        title: d.deviceName ? `${d.deviceName} (${d.serviceStatus})` : d.serviceStatus,
        detail: d.activityDescription,
        done: d.serviceStatus === 'Selesai' || d.serviceStatus === 'Normal / Baik',
        assetEntryId: d.assetEntryId ?? null,
        assetLabel: d.deviceName,
      }));

    const derivedWorkSummary = cleanedDevices
      .map((d) =>
        d.activityDescription
          ? `${d.deviceName ? `[${d.deviceName}] ` : ''}${d.activityDescription}`
          : ''
      )
      .filter(Boolean)
      .join('\n');

    setFormError(null);
    onSave(
      {
        reportNumber: reportNumber.trim() || defaultReportNum,
        title: derivedTitle,
        sourceType,
        linkedProjectId,
        linkedMaintenanceId,
        linkedManagedContractId: seed?.linkedManagedContractId ?? null,
        linkedManagedVisitId: seed?.linkedManagedVisitId ?? null,
        companyId: companyId || null,
        branchId: branchId || null,
        clientPic: clientPic.trim(),
        technician: technician.trim(),
        status,
        workStartDate,
        workEndDate,
        serviceWarrantyMonths,
        serviceWarrantyExpiry,
        warrantyTerms: warrantyTerms.trim(),
        assetEntryIds: derivedAssetEntryIds,
        manualAssetLabels: derivedManualLabels,
        deviceItems: cleanedDevices,
        workSummary: derivedWorkSummary,
        activities: derivedActivities,
        serviceCatalogItems,
        usedParts,
        photos,
        notes: notes.trim(),
        sktSignature,
        clientSignature,
      },
      initialReport?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form
        onSubmit={handleSubmit}
        className="mx-auto max-w-5xl space-y-6 p-5 sm:p-6 lg:p-8"
      >
        {/* Top Page Header */}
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
                {initialReport
                  ? `Edit Report: ${initialReport.reportNumber}`
                  : 'Buat Report Layanan / Berita Acara Pekerjaan (BAIT)'}
              </h1>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Dokumentasi resmi hasil kerja per perangkat (identitas unit, spesifikasi singkat, status service, dan aktivitas pengerjaan), spare part, garansi, serta lampiran foto terpisah.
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
              {initialReport ? 'Simpan Perubahan' : 'Simpan Report Layanan'}
            </button>
          </div>
        </div>

        {formError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {formError}
          </div>
        )}

        {/* Quick Prefill / Import from Project or Maintenance */}
        {!initialReport && (serviceProjects.length > 0 || maintenanceRecords.length > 0) && (
          <div className="rounded-2xl border border-brand-200 bg-brand-50/80 p-4 dark:border-brand-900/50 dark:bg-brand-950/30">
            <div className="text-xs font-semibold text-brand-900 dark:text-brand-200">
              Tarik Data Otomatis dari Pekerjaan yang Ada (Opsional)
            </div>
            <p className="mt-0.5 text-xs text-brand-700/80 dark:text-brand-300/80">
              Pilih Project Base atau Maintenance di bawah untuk mengisi klien, perangkat, aktivitas, tanggal, dan spare part secara otomatis.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Impor dari Service Project Base</label>
                <select
                  value={linkedProjectId ?? ''}
                  onChange={(e) => {
                    if (e.target.value) applyProjectImport(e.target.value);
                  }}
                  className={inputCls}
                >
                  <option value="">-- Pilih Project Base --</option>
                  {serviceProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.projectCode}] {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Impor dari Maintenance / Perbaikan</label>
                <select
                  value={linkedMaintenanceId ?? ''}
                  onChange={(e) => {
                    if (e.target.value) applyMaintenanceImport(e.target.value);
                  }}
                  className={inputCls}
                >
                  <option value="">-- Pilih Maintenance --</option>
                  {maintenanceRecords.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title} ({m.scheduledDate || 'Tanpa jadwal'})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Section 1: Metadata & Klien */}
        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            1. Informasi Berita Acara &amp; Klien
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Nomor Berita Acara (BAIT)
                </label>
                {!initialReport && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsManualReportNum(false);
                      setReportNumber(
                        formatSktDocumentNumber(
                          'BAIT',
                          workEndDate || workStartDate || today,
                          existingNumbers,
                          1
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
                value={reportNumber}
                onChange={(e) => {
                  setIsManualReportNum(true);
                  setReportNumber(e.target.value);
                }}
                placeholder="BAIT-26120001-SKT"
                className={`${inputCls} font-mono`}
              />
            </div>

            <div className="sm:col-span-5">
              <label className={labelCls}>
                Judul Internal Referensi (Hanya tampil di daftar aplikasi, tidak di PDF)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Servis & Upgrade PC Finance (opsional jika kosong otomatis terisi)"
                className={inputCls}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={labelCls}>Sumber (Internal)</label>
              <select
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as ServiceReportSourceType)}
                className={inputCls}
              >
                {SERVICE_REPORT_SOURCE_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className={labelCls}>Status Dokumen</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ServiceReportStatus)}
                className={inputCls}
              >
                {SERVICE_REPORT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className={labelCls}>Perusahaan Klien</label>
              <select
                value={companyId}
                onChange={(e) => {
                  const nextComp = e.target.value;
                  setCompanyId(nextComp);
                  setBranchId('');
                  const matched = companies.find((c) => c.id === nextComp);
                  if (matched?.picName) setClientPic(matched.picName);
                }}
                className={inputCls}
              >
                <option value="">Umum / Internal</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code ? `[${c.code}] ` : ''}
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Lokasi / Cabang Klien</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Pilih Cabang (Opsional) --</option>
                {companyBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} {b.city ? `(${b.city})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>PIC Perusahaan Klien</label>
              <input
                type="text"
                list="pic-contact-suggestions"
                value={clientPic}
                onChange={(e) => setClientPic(e.target.value)}
                placeholder="Nama PIC penerima hasil kerja"
                className={inputCls}
              />
              <datalist id="pic-contact-suggestions">
                {companyContacts.map((ct) => (
                  <option key={ct.id} value={`${ct.name}${ct.roleTitle ? ` (${ct.roleTitle})` : ''}`} />
                ))}
              </datalist>
            </div>

            <div>
              <label className={labelCls}>Teknisi Pelaksana</label>
              <input
                type="text"
                value={technician}
                onChange={(e) => setTechnician(e.target.value)}
                placeholder="Nama teknisi / tim IT"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className={labelCls}>Tanggal Mulai Pengerjaan</label>
              <input
                type="date"
                value={workStartDate}
                onChange={(e) =>
                  handleDatesOrWarrantyMonthsChange(
                    e.target.value,
                    workEndDate,
                    serviceWarrantyMonths
                  )
                }
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className={labelCls}>Tanggal Selesai</label>
              <input
                type="date"
                value={workEndDate}
                onChange={(e) =>
                  handleDatesOrWarrantyMonthsChange(
                    workStartDate,
                    e.target.value,
                    serviceWarrantyMonths
                  )
                }
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className={labelCls}>Garansi Pekerjaan (Bulan)</label>
              <input
                type="number"
                min={0}
                max={120}
                value={serviceWarrantyMonths}
                onChange={(e) =>
                  handleDatesOrWarrantyMonthsChange(
                    workStartDate,
                    workEndDate,
                    Math.max(0, Number(e.target.value) || 0)
                  )
                }
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className={labelCls}>Masa Garansi Layanan Berakhir</label>
              <input
                type="date"
                value={serviceWarrantyExpiry}
                onChange={(e) => setServiceWarrantyExpiry(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>
        </section>

        {/* Section 2: Unified Daftar Perangkat & Aktivitas Pengerjaan */}
        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                2. Daftar Perangkat &amp; Aktivitas Pengerjaan ({deviceItems.length} perangkat)
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Isi identitas perangkat (Nama Pengguna, Nama Perangkat, Type, Spesifikasi singkat, Status Service) beserta aktivitas yang dikerjakan langsung di bawahnya. Klik Tambah Perangkat jika ada unit ke-2 dan seterusnya.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddBlankDevice}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Tambah Perangkat
            </button>
          </div>

          {/* Quick Vault Asset Picker */}
          {entries.length > 0 && (
            <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Ambil Cepat dari Basis Data Aset Klien (Opsional)
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={showAllCompanyAssets}
                    onChange={(e) => setShowAllCompanyAssets(e.target.checked)}
                    className="rounded border-zinc-300 accent-brand-500 text-brand-500"
                  />
                  Tampilkan aset semua perusahaan
                </label>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={assetSearch}
                  onChange={(e) => setAssetSearch(e.target.value)}
                  placeholder="Cari nama perangkat, pengguna, tipe, atau lokasi..."
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-white pr-3 pl-9 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="grid max-h-40 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {candidateAssets.length === 0 ? (
                  <div className="col-span-full rounded-lg border border-dashed border-zinc-200 p-3 text-center text-xs text-slate-500 dark:border-zinc-800">
                    Tidak ada aset Vault cocok — Anda tetap bisa mengisi data perangkat manual di bawah.
                  </div>
                ) : (
                  candidateAssets.map((asset) => {
                    const selected = deviceItems.some((d) => d.assetEntryId === asset.id);
                    return (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() => handleToggleVaultAsset(asset)}
                        className={`flex items-start gap-2 rounded-xl border p-2.5 text-left text-xs transition-colors ${
                          selected
                            ? 'border-brand-500 bg-brand-50/80 dark:border-brand-500 dark:bg-brand-950/30'
                            : 'border-zinc-200 bg-white hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800/60'
                        }`}
                      >
                        <HardDrive
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            selected ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                            {asset.name} {selected ? '✓' : ''}
                          </div>
                          <div className="truncate text-[11px] text-slate-600 dark:text-slate-400">
                            {[asset.assignedTo, asset.subType, asset.cpu, asset.ram]
                              .filter(Boolean)
                              .join(' · ') || asset.category}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Device Cards List */}
          <div className="space-y-4">
            {deviceItems.map((dev, idx) => (
              <div
                key={dev.id}
                className="overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50/60 dark:border-zinc-800 dark:bg-zinc-950/40"
              >
                <div className="flex items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-100/80 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 items-center rounded-lg bg-brand-500/20 px-2 text-xs font-bold text-brand-800 dark:text-brand-300">
                      Perangkat #{idx + 1}
                    </span>
                    {dev.assetEntryId && (
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        Terhubung Aset Vault
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveDevice(dev.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    title="Hapus perangkat ini"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                </div>

                <div className="space-y-3 p-4">
                  {/* Identitas Device Row */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-3">
                      <label className={labelCls}>Nama Pengguna</label>
                      <input
                        type="text"
                        value={dev.userName}
                        onChange={(e) => handleUpdateDevice(dev.id, { userName: e.target.value })}
                        placeholder="Misal: Ibu Rina (Finance)"
                        className={inputCls}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className={labelCls}>Nama Perangkat *</label>
                      <input
                        type="text"
                        value={dev.deviceName}
                        onChange={(e) => handleUpdateDevice(dev.id, { deviceName: e.target.value })}
                        placeholder="Misal: PC-FINANCE-01"
                        className={inputCls}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className={labelCls}>Type / Tipe Unit</label>
                      <input
                        type="text"
                        value={dev.deviceType}
                        onChange={(e) => handleUpdateDevice(dev.id, { deviceType: e.target.value })}
                        placeholder="Misal: PC Desktop / Lenovo M70q"
                        className={inputCls}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className={labelCls}>Status Service</label>
                      <select
                        value={
                          SERVICE_DEVICE_STATUSES.includes(
                            dev.serviceStatus as (typeof SERVICE_DEVICE_STATUSES)[number]
                          )
                            ? dev.serviceStatus
                            : '__custom__'
                        }
                        onChange={(e) => {
                          if (e.target.value !== '__custom__') {
                            handleUpdateDevice(dev.id, { serviceStatus: e.target.value });
                          }
                        }}
                        className={inputCls}
                      >
                        {SERVICE_DEVICE_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                        {!SERVICE_DEVICE_STATUSES.includes(
                          dev.serviceStatus as (typeof SERVICE_DEVICE_STATUSES)[number]
                        ) && <option value="__custom__">{dev.serviceStatus}</option>}
                      </select>
                    </div>
                  </div>

                  {/* Spesifikasi Singkat */}
                  <div>
                    <label className={labelCls}>Spesifikasi (Tampil Singkat di PDF)</label>
                    <input
                      type="text"
                      value={dev.specsSummary}
                      onChange={(e) => handleUpdateDevice(dev.id, { specsSummary: e.target.value })}
                      placeholder="Misal: Intel Core i5-10400T / RAM 16GB / SSD NVMe 512GB / Windows 11 Pro"
                      className={inputCls}
                    />
                  </div>

                  {/* Aktivitas yang Dikerjakan untuk Perangkat ini */}
                  <div>
                    <label className={labelCls}>
                      Aktivitas yang Dikerjakan (Perangkat #{idx + 1})
                    </label>
                    <textarea
                      rows={3}
                      value={dev.activityDescription}
                      onChange={(e) =>
                        handleUpdateDevice(dev.id, { activityDescription: e.target.value })
                      }
                      placeholder="Jelaskan langkah pengerjaan, diagnosa, instalasi/upgrade, serta hasil pengujian pada perangkat ini..."
                      className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                    />
                  </div>
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={handleAddBlankDevice}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 py-3 text-xs font-semibold text-zinc-700 transition-colors hover:border-brand-500 hover:bg-brand-50/50 hover:text-brand-800 dark:border-zinc-700 dark:bg-zinc-950/40 dark:text-zinc-300"
            >
              <Plus className="h-4 w-4" />
              Tambah Data Perangkat Berikutnya (Perangkat #{deviceItems.length + 1})
            </button>
          </div>
        </section>

        {/* Section 3: Jasa & Layanan Dikerjakan (Master SKU) */}
        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                3. Jasa &amp; Layanan Dikerjakan (Master SKU) ({serviceCatalogItems.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Opsional — pilih kode SKU dari Jasa Software, Jasa Hardware, atau Jasa Service untuk dokumentasi resmi dan tarik langsung ke Invoice.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddManualServiceItem}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Jasa Manual
            </button>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/40">
            <label className={labelCls}>Tambah Cepat dari Master Katalog Jasa SKU</label>
            <select
              value={selectedServiceSkuId}
              onChange={(e) => {
                setSelectedServiceSkuId(e.target.value);
                if (e.target.value) handleAddServiceSku(e.target.value);
              }}
              className={inputCls}
            >
              <option value="">
                {serviceSkus.length > 0
                  ? `-- Pilih SKU Jasa Software / Hardware / Service (${serviceSkus.length} tersedia) --`
                  : 'Belum ada SKU Jasa aktif di Master Katalog SKU'}
              </option>
              {(['Jasa Software', 'Jasa Hardware', 'Jasa Service'] as const).map((cat) => {
                const itemsInCat = serviceSkus.filter((s) => s.category === cat);
                if (itemsInCat.length === 0) return null;
                return (
                  <optgroup key={cat} label={cat}>
                    {itemsInCat.map((item) => (
                      <option key={item.id} value={item.id}>
                        [{item.sku}] {item.name} · {formatCurrencyIdr(item.sellingPrice)} / {item.unit}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </div>

          {serviceCatalogItems.length > 0 && (
            <div className="space-y-2.5">
              {serviceCatalogItems.map((svc) => (
                <div
                  key={svc.id}
                  className="grid grid-cols-1 gap-2.5 rounded-xl border border-zinc-200 p-3 sm:grid-cols-12 dark:border-zinc-800"
                >
                  <div className="sm:col-span-2">
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Kode SKU
                    </div>
                    <input
                      type="text"
                      value={svc.sku}
                      onChange={(e) =>
                        setServiceCatalogItems((prev) =>
                          prev.map((item) =>
                            item.id === svc.id
                              ? { ...item, sku: e.target.value.toUpperCase() }
                              : item
                          )
                        )
                      }
                      placeholder="SKT-SVC-..."
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-200 bg-white px-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Nama Jasa / Layanan
                    </div>
                    <input
                      type="text"
                      value={svc.serviceName}
                      onChange={(e) =>
                        setServiceCatalogItems((prev) =>
                          prev.map((item) =>
                            item.id === svc.id
                              ? { ...item, serviceName: e.target.value }
                              : item
                          )
                        )
                      }
                      placeholder="Contoh: Jasa Maintenance Server"
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Kategori
                    </div>
                    <select
                      value={svc.category}
                      onChange={(e) =>
                        setServiceCatalogItems((prev) =>
                          prev.map((item) =>
                            item.id === svc.id
                              ? {
                                  ...item,
                                  category: e.target.value as Exclude<
                                    ProductCatalogCategory,
                                    'Penjualan Hardware Tanpa Pasang'
                                  >,
                                }
                              : item
                          )
                        )
                      }
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-200 bg-white px-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      <option value="Jasa Software">Jasa Software</option>
                      <option value="Jasa Hardware">Jasa Hardware</option>
                      <option value="Jasa Service">Jasa Service</option>
                    </select>
                  </div>
                  <div className="sm:col-span-1">
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-400">Qty</div>
                    <input
                      type="number"
                      min={1}
                      value={svc.qty}
                      onChange={(e) =>
                        setServiceCatalogItems((prev) =>
                          prev.map((item) =>
                            item.id === svc.id
                              ? { ...item, qty: Math.max(1, Number(e.target.value) || 1) }
                              : item
                          )
                        )
                      }
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-200 bg-white px-2 font-mono text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-400">Unit</div>
                    <input
                      type="text"
                      value={svc.unit}
                      onChange={(e) =>
                        setServiceCatalogItems((prev) =>
                          prev.map((item) =>
                            item.id === svc.id ? { ...item, unit: e.target.value } : item
                          )
                        )
                      }
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-200 bg-white px-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Tarif Satuan (IDR)
                    </div>
                    <input
                      type="number"
                      min={0}
                      value={svc.unitPrice}
                      onChange={(e) =>
                        setServiceCatalogItems((prev) =>
                          prev.map((item) =>
                            item.id === svc.id
                              ? { ...item, unitPrice: Math.max(0, Number(e.target.value) || 0) }
                              : item
                          )
                        )
                      }
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-200 bg-white px-2 font-mono text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </div>
                  <div className="flex items-end justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() =>
                        setServiceCatalogItems((prev) => prev.filter((item) => item.id !== svc.id))
                      }
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                      title="Hapus jasa SKU"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 4: Spare Parts & Warranty */}
        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                4. Komponen Spare Part Terpakai &amp; Ketentuan Garansi
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Tentukan perangkat tujuan untuk setiap spare part agar catatan riwayat klien dan dokumen Berita Acara akurat.
              </p>
            </div>
          </div>

          {spareParts.length > 0 && (
            <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/40">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className={labelCls}>Pilih Komponen dari Master Stok</label>
                  <select
                    value={selectedPartId}
                    onChange={(e) => setSelectedPartId(e.target.value)}
                    className={inputCls}
                  >
                    {spareParts.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        [{sp.partCode}] {sp.name} (Stok: {sp.stockQty})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className={labelCls}>
                    Pasang ke Perangkat Tujuan {targetDevices.length > 1 ? '*' : ''}
                  </label>
                  <select
                    value={partDeviceKey}
                    onChange={(e) => {
                      setPartDeviceKey(e.target.value);
                      setPartAddError(null);
                    }}
                    className={inputCls}
                  >
                    {targetDevices.length > 1 ? (
                      <>
                        <option value="">-- Pilih Perangkat --</option>
                        {targetDevices.map((td) => (
                          <option key={td.key} value={td.key}>
                            {td.assetLabel}
                          </option>
                        ))}
                        <option value="__general__">Umum / Semua Perangkat</option>
                      </>
                    ) : targetDevices.length === 1 ? (
                      <>
                        <option value="">{targetDevices[0].assetLabel}</option>
                        <option value="__general__">Umum / Non-Spesifik</option>
                      </>
                    ) : (
                      <option value="">Umum / Non-Spesifik</option>
                    )}
                  </select>
                </div>
                <div className="sm:col-span-1">
                  <label className={labelCls}>Qty</label>
                  <input
                    type="number"
                    min={1}
                    value={partQty}
                    onChange={(e) => setPartQty(Math.max(1, Number(e.target.value) || 1))}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>S/N (Internal)</label>
                  <input
                    type="text"
                    value={partSerial}
                    onChange={(e) => setPartSerial(e.target.value)}
                    placeholder="Opsional..."
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="flex items-end sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddUsedPart}
                    className="inline-flex h-10 w-full items-center justify-center gap-1 rounded-xl bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                  >
                    <Plus className="h-4 w-4" />
                    Tambah Part
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/70 pt-2.5 dark:border-zinc-800">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={syncNewPartToLog}
                    onChange={(e) => setSyncNewPartToLog(e.target.checked)}
                    className="rounded border-zinc-300 accent-brand-500 text-brand-500"
                  />
                  Potong stok gudang &amp; catat ke Log Pergantian Part Klien saat menyimpan
                </label>

                {availableReplacementLogs.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) handleImportReplacementLog(e.target.value);
                    }}
                    aria-label="Impor dari log pergantian part klien"
                    className="h-8 max-w-full rounded-lg border border-brand-300 bg-white px-2.5 text-xs font-medium text-brand-800 dark:border-brand-800 dark:bg-zinc-900 dark:text-brand-300"
                  >
                    <option value="">+ Tarik dari Log Pergantian Part Klien ({availableReplacementLogs.length})</option>
                    {availableReplacementLogs.map((log) => (
                      <option key={log.id} value={log.id}>
                        {log.replacementDate} · {log.assetLabel || 'Perangkat'} · {log.partName} ({log.qty}x)
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {partAddError && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                  {partAddError}
                </div>
              )}
            </div>
          )}

          {usedParts.length > 0 && (
            <div className="space-y-2.5">
              {usedParts.map((part) => {
                const partDeviceVal = encodeItemDeviceKey(part);
                const matchingUnlinkedLogs =
                  !part.replacementLogId && part.partId
                    ? availableReplacementLogs.filter(
                        (l) => l.partId === part.partId && (!companyId || l.companyId === companyId)
                      )
                    : [];

                return (
                  <div
                    key={part.id}
                    className="space-y-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"
                  >
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                      <div className="sm:col-span-3">
                        <div className="text-xs font-medium text-slate-600">Nama Komponen</div>
                        <input
                          type="text"
                          value={part.partName}
                          onChange={(e) =>
                            setUsedParts((prev) =>
                              prev.map((p) =>
                                p.id === part.id ? { ...p, partName: e.target.value } : p
                              )
                            )
                          }
                          className="mt-1 h-8 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium dark:border-zinc-700 dark:bg-zinc-900"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <div className="text-xs font-medium text-slate-600">Perangkat Tujuan</div>
                        <select
                          value={partDeviceVal}
                          onChange={(e) => {
                            const resolved = resolveDeviceKey(e.target.value);
                            setUsedParts((prev) =>
                              prev.map((p) =>
                                p.id === part.id
                                  ? {
                                      ...p,
                                      assetEntryId: resolved.assetEntryId,
                                      assetLabel: resolved.assetLabel,
                                    }
                                  : p
                              )
                            );
                          }}
                          className={`mt-1 h-8 w-full rounded-lg border px-2 text-xs font-medium dark:bg-zinc-900 ${
                            targetDevices.length > 1 && !partDeviceVal
                              ? 'border-amber-400 bg-amber-50/70 text-amber-900 dark:border-amber-700 dark:text-amber-300'
                              : 'border-zinc-200 bg-white text-zinc-900 dark:border-zinc-700 dark:text-zinc-100'
                          }`}
                        >
                          <option value="">
                            {targetDevices.length > 1
                              ? '-- Pilih Perangkat Tujuan --'
                              : 'Umum / Non-Spesifik'}
                          </option>
                          {targetDevices.map((td) => (
                            <option key={td.key} value={td.key}>
                              {td.assetLabel}
                            </option>
                          ))}
                          {part.assetLabel &&
                            !targetDevices.some(
                              (td) =>
                                td.assetEntryId === part.assetEntryId &&
                                td.assetLabel === part.assetLabel
                            ) && <option value={partDeviceVal}>{part.assetLabel}</option>}
                        </select>
                      </div>
                      <div className="sm:col-span-1">
                        <div className="text-xs font-medium text-slate-600">Qty</div>
                        <input
                          type="number"
                          min={1}
                          value={part.qty}
                          onChange={(e) =>
                            setUsedParts((prev) =>
                              prev.map((p) =>
                                p.id === part.id
                                  ? { ...p, qty: Math.max(1, Number(e.target.value) || 1) }
                                  : p
                              )
                            )
                          }
                          className="mt-1 h-8 w-full rounded-lg border border-zinc-200 bg-white px-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <div className="text-xs font-medium text-slate-600">S/N (Internal)</div>
                        <input
                          type="text"
                          value={part.serialNumber}
                          onChange={(e) =>
                            setUsedParts((prev) =>
                              prev.map((p) =>
                                p.id === part.id ? { ...p, serialNumber: e.target.value } : p
                              )
                            )
                          }
                          placeholder="S/N..."
                          className="mt-1 h-8 w-full rounded-lg border border-zinc-200 bg-white px-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <div className="text-xs font-medium text-slate-600">Gr. Part</div>
                        <input
                          type="number"
                          min={0}
                          value={part.partWarrantyMonths}
                          onChange={(e) => {
                            const m = Math.max(0, Number(e.target.value) || 0);
                            const base = workEndDate || workStartDate || today;
                            setUsedParts((prev) =>
                              prev.map((p) =>
                                p.id === part.id
                                  ? {
                                      ...p,
                                      partWarrantyMonths: m,
                                      partWarrantyExpiry: m > 0 ? addMonthsToIsoDate(base, m) : '',
                                    }
                                  : p
                              )
                            );
                          }}
                          className="mt-1 h-8 w-full rounded-lg border border-zinc-200 bg-white px-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <div className="text-xs font-medium text-slate-600">Gr. Pasang</div>
                        <input
                          type="number"
                          min={0}
                          value={part.installWarrantyMonths}
                          onChange={(e) => {
                            const m = Math.max(0, Number(e.target.value) || 0);
                            const base = workEndDate || workStartDate || today;
                            setUsedParts((prev) =>
                              prev.map((p) =>
                                p.id === part.id
                                  ? {
                                      ...p,
                                      installWarrantyMonths: m,
                                      installWarrantyExpiry: m > 0 ? addMonthsToIsoDate(base, m) : '',
                                    }
                                  : p
                              )
                            );
                          }}
                          className="mt-1 h-8 w-full rounded-lg border border-zinc-200 bg-white px-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                        />
                      </div>
                      <div className="flex items-end justify-end sm:col-span-1">
                        <button
                          type="button"
                          onClick={() =>
                            setUsedParts((prev) => prev.filter((p) => p.id !== part.id))
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                          title="Hapus spare part"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {(part.replacementLogId ||
                      part.syncToReplacementLog ||
                      matchingUnlinkedLogs.length > 0) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2 text-xs dark:border-zinc-800">
                        {part.replacementLogId ? (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            Terhubung dengan Log Pergantian Part Klien — perangkat tujuan pada riwayat part akan ikut tersinkron saat disimpan.
                          </span>
                        ) : part.syncToReplacementLog ? (
                          <span className="text-brand-700 dark:text-brand-400">
                            Stok gudang akan dikurangi &amp; Log Pergantian Part Klien dibuat otomatis saat disimpan.
                          </span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-amber-700 dark:text-amber-400">
                              Ditemukan Log Part Klien yang cocok:
                            </span>
                            <select
                              value=""
                              onChange={(e) => {
                                if (!e.target.value) return;
                                const logId = e.target.value;
                                setUsedParts((prev) =>
                                  prev.map((p) =>
                                    p.id === part.id
                                      ? { ...p, replacementLogId: logId, syncToReplacementLog: false }
                                      : p
                                  )
                                );
                              }}
                              className="h-7 rounded-lg border border-amber-300 bg-amber-50/70 px-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                            >
                              <option value="">-- Tautkan agar Log Klien ikut dikoreksi --</option>
                              {matchingUnlinkedLogs.map((l) => (
                                <option key={l.id} value={l.id}>
                                  {l.replacementDate} · Tercatat ke: {l.assetLabel || 'Umum'} ({l.qty}x)
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Ketentuan Garansi pada Dokumen PDF</label>
              <textarea
                rows={2}
                value={warrantyTerms}
                onChange={(e) => setWarrantyTerms(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className={labelCls}>Catatan Tambahan / Rekomendasi IT</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Saran tindak lanjut atau catatan khusus serah terima..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
          </div>
        </section>

        {/* Section 5: Foto Dokumentasi Uploader */}
        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                <Camera className="h-4 w-4 text-brand-700 dark:text-brand-400" />
                5. Upload Foto Dokumentasi Pekerjaan ({photos.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Unggah foto bukti pengerjaan beserta tahap dan tag aset hardware terkait. Di PDF BAIT, dokumentasi akan dicetak di bawah blok tanda tangan.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={defaultPhotoStage}
                onChange={(e) => setDefaultPhotoStage(e.target.value as ReportPhotoStage)}
                aria-label="Tahap foto bawaan"
                className="h-10 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                {REPORT_PHOTO_STAGES.map((st) => (
                  <option key={st} value={st}>
                    Tahap: {st}
                  </option>
                ))}
              </select>

              <select
                value={defaultPhotoDeviceKey}
                onChange={(e) => setDefaultPhotoDeviceKey(e.target.value)}
                aria-label="Tag aset hardware bawaan"
                className="h-10 max-w-[230px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <option value="">
                  {targetDevices.length === 1
                    ? `Aset: ${targetDevices[0].assetLabel} (Otomatis)`
                    : 'Tag Aset: Umum / Semua Perangkat'}
                </option>
                {targetDevices.length > 0 && (
                  <optgroup label="Perangkat di BAIT ini">
                    {targetDevices.map((td) => (
                      <option key={td.key} value={td.key}>
                        {td.assetLabel}
                      </option>
                    ))}
                  </optgroup>
                )}
                {candidateAssets.some(
                  (a) => !targetDevices.some((td) => td.assetEntryId === a.id)
                ) && (
                  <optgroup label="Aset Hardware Vault Lainnya">
                    {candidateAssets
                      .filter((a) => !targetDevices.some((td) => td.assetEntryId === a.id))
                      .map((a) => (
                        <option key={`entry:${a.id}`} value={`entry:${a.id}`}>
                          {a.name}
                          {a.subType ? ` · ${a.subType}` : ''}
                        </option>
                      ))}
                  </optgroup>
                )}
              </select>

              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={uploadingPhotos}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 disabled:opacity-60 whitespace-nowrap"
              >
                <ImagePlus className="h-4 w-4" />
                {uploadingPhotos ? 'Memproses Foto...' : 'Pilih & Upload Foto'}
              </button>
            </div>
          </div>

          {photoError && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
              {photoError}
            </div>
          )}

          {photos.length === 0 ? (
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/70 px-6 py-10 text-center transition-colors hover:border-brand-500 hover:bg-brand-50/50 dark:border-zinc-700 dark:bg-zinc-950/40"
            >
              <ImagePlus className="h-7 w-7 text-slate-500" />
              <span className="mt-2 text-xs font-medium text-zinc-700 dark:text-zinc-200">
                Klik untuk memilih satu atau beberapa foto dokumentasi
              </span>
              <span className="mt-0.5 text-xs text-slate-500">
                Mendukung JPG, PNG, WEBP — otomatis dioptimalkan untuk dokumen PDF A4
              </span>
            </button>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950/50"
                >
                  <div className="relative aspect-[16/10] w-full bg-zinc-100 dark:bg-zinc-900">
                    <AuthImage
                      src={photo.dataUrl}
                      alt={photo.caption || photo.stage}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((p) => p.id !== photo.id))}
                      aria-label="Hapus foto"
                      className="absolute top-2 right-2 rounded-lg bg-zinc-950/75 p-1.5 text-white hover:bg-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-2 p-3">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <select
                        value={photo.stage}
                        onChange={(e) =>
                          setPhotos((prev) =>
                            prev.map((p) =>
                              p.id === photo.id
                                ? { ...p, stage: e.target.value as ReportPhotoStage }
                                : p
                            )
                          )
                        }
                        aria-label="Tahap foto"
                        className="h-8 w-full rounded-lg border border-zinc-200 bg-white px-2 text-xs font-medium text-brand-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-brand-400"
                      >
                        {REPORT_PHOTO_STAGES.map((st) => (
                          <option key={st} value={st}>
                            Tahap: {st}
                          </option>
                        ))}
                      </select>

                      <select
                        value={encodeItemDeviceKey(photo)}
                        onChange={(e) => {
                          const resolved = resolveDeviceKey(e.target.value);
                          setPhotos((prev) =>
                            prev.map((p) =>
                              p.id === photo.id
                                ? {
                                    ...p,
                                    assetEntryId: resolved.assetEntryId,
                                    assetLabel: resolved.assetLabel,
                                  }
                                : p
                            )
                          );
                        }}
                        aria-label="Tag aset hardware foto"
                        className="h-8 w-full rounded-lg border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                      >
                        <option value="">Umum / Tanpa Tag Aset</option>
                        {targetDevices.length > 0 && (
                          <optgroup label="Perangkat di BAIT ini">
                            {targetDevices.map((td) => (
                              <option key={td.key} value={td.key}>
                                {td.assetLabel}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {candidateAssets.some(
                          (a) => !targetDevices.some((td) => td.assetEntryId === a.id)
                        ) && (
                          <optgroup label="Aset Hardware Vault Lainnya">
                            {candidateAssets
                              .filter((a) => !targetDevices.some((td) => td.assetEntryId === a.id))
                              .map((a) => (
                                <option key={`entry:${a.id}`} value={`entry:${a.id}`}>
                                  {a.name}
                                </option>
                              ))}
                          </optgroup>
                        )}
                        {(photo.assetEntryId || photo.assetLabel) &&
                          !targetDevices.some(
                            (td) => td.key === encodeItemDeviceKey(photo)
                          ) &&
                          !candidateAssets.some((a) => a.id === photo.assetEntryId) && (
                            <option value={encodeItemDeviceKey(photo)}>
                              {photo.assetLabel || photo.assetEntryId}
                            </option>
                          )}
                      </select>
                    </div>
                    <input
                      type="text"
                      value={photo.caption}
                      onChange={(e) =>
                        setPhotos((prev) =>
                          prev.map((p) =>
                            p.id === photo.id ? { ...p, caption: e.target.value } : p
                          )
                        )
                      }
                      placeholder="Keterangan foto untuk PDF..."
                      className="h-8 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 6: Digital Signatures */}
        <section className="rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4 border-b border-zinc-100 pb-3 dark:border-zinc-800">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              6. Verifikasi &amp; Tanda Tangan Digital Berita Acara
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Opsional: bubuhkan tanda tangan teknisi / pihak klien atau biarkan klien menandatangani langsung melalui Portal Klien.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SignatureCaptureField
              label="Tanda Tangan Pelaksana (PT. SKT Global Indonesia)"
              signerNameHint={technician || 'Teknisi SKT'}
              signerRoleHint="Teknisi IT / Engineer Pelaksana"
              docNumber={reportNumber || defaultReportNum}
              value={sktSignature}
              profileSignatureDataUrl={savedUserSignatureDataUrl}
              onChange={setSktSignature}
            />
            <SignatureCaptureField
              label="Tanda Tangan PIC / Penerima Klien"
              signerNameHint={clientPic || 'PIC Klien'}
              signerRoleHint="PIC / Perwakilan Perusahaan Klien"
              docNumber={reportNumber || defaultReportNum}
              value={clientSignature}
              onChange={setClientSignature}
            />
          </div>
        </section>
      </form>
    </div>
  );
}
