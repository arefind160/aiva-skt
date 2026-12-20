import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  Laptop,
  QrCode,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { AuthImage } from './AuthAssetMedia';
import {
  ClientBranch,
  ClientContact,
  CompanyEntity,
  DEVICE_HANDOVER_STATUSES,
  DEVICE_HANDOVER_TYPES,
  DeviceHandover,
  DeviceHandoverChecklist,
  DeviceHandoverStatus,
  DeviceHandoverType,
  DigitalSignatureStamp,
  HANDOVER_DEVICE_CATEGORIES,
  HandoverDeviceCategory,
  HelpdeskTicket,
  MaintenanceRecord,
  REPORT_PHOTO_STAGES,
  ReportPhotoStage,
  ServiceProject,
  ServiceReportPhoto,
  VaultEntry,
} from '../types/vault';
import { generateHandoverQrDataUrl } from '../utils/deviceHandoverPdf';
import { compressImageFileToDataUrl } from '../utils/serviceReportPdf';
import { generateId } from '../utils/storage';
import { formatSktDocumentNumber } from '../utils/sktLetterhead';
import { SignatureCaptureField } from './SignaturePadModal';

const inputCls =
  'h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder-zinc-500';
const labelCls = 'mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400';

interface AddDeviceHandoverPageProps {
  initialHandover: DeviceHandover | null;
  existingCount: number;
  existingNumbers?: string[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  contacts: ClientContact[];
  entries: VaultEntry[];
  tickets: HelpdeskTicket[];
  maintenanceRecords: MaintenanceRecord[];
  serviceProjects: ServiceProject[];
  defaultCompanyId: string | null;
  savedUserSignatureDataUrl?: string;
  onSave: (
    data: Omit<DeviceHandover, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
    opts?: { registerNewAsset?: boolean; syncAssetStatus?: boolean }
  ) => void;
  onCancel: () => void;
}

function inferDeviceCategory(subType: string): HandoverDeviceCategory {
  const s = subType.toLowerCase();
  if (s.includes('laptop')) return 'Laptop';
  if (s.includes('workstation') || s.includes('pc')) return 'Komputer / PC';
  if (s.includes('server')) return 'Server / NAS';
  if (s.includes('printer') || s.includes('scanner')) return 'Printer / Scanner';
  if (s.includes('router') || s.includes('switch') || s.includes('firewall')) {
    return 'Perangkat Jaringan';
  }
  return 'Lainnya';
}

export function AddDeviceHandoverPage({
  initialHandover,
  existingCount,
  existingNumbers = [],
  companies,
  branches,
  contacts,
  entries,
  tickets,
  maintenanceRecords,
  serviceProjects,
  defaultCompanyId,
  savedUserSignatureDataUrl = '',
  onSave,
  onCancel,
}: AddDeviceHandoverPageProps) {
  const today = new Date().toISOString().slice(0, 10);
  const nowTime = new Date().toTimeString().slice(0, 5);
  const defaultNum = formatSktDocumentNumber('BAST', today, existingNumbers, 1);
  const initialCompId = initialHandover?.companyId ?? defaultCompanyId ?? companies[0]?.id ?? '';

  const buildIdentityCode = (compId: string, tagOrNum: string) => {
    const compCode = companies.find((c) => c.id === compId)?.code?.trim() || 'UNIT';
    const cleanSuffix = (tagOrNum || String(existingCount + 1))
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(-6)
      .toUpperCase();
    return `ID-${compCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()}-${cleanSuffix}`;
  };

  const [handoverNumber, setHandoverNumber] = useState(
    initialHandover?.handoverNumber || defaultNum
  );
  const [isManualHandoverNum, setIsManualHandoverNum] = useState(Boolean(initialHandover));
  const [identityCode, setIdentityCode] = useState(
    initialHandover?.identityCode || buildIdentityCode(initialCompId, defaultNum)
  );
  const [handoverType, setHandoverType] = useState<DeviceHandoverType>(
    initialHandover?.handoverType ?? 'Pengambilan Unit Servis'
  );
  const [status, setStatus] = useState<DeviceHandoverStatus>(
    initialHandover?.status ?? 'Dibawa Teknisi (Workshop)'
  );
  const [companyId, setCompanyId] = useState<string>(initialCompId);
  const [branchId, setBranchId] = useState<string>(initialHandover?.branchId ?? '');
  const [assetEntryId, setAssetEntryId] = useState<string>(initialHandover?.assetEntryId ?? '');
  const [linkedTicketId, setLinkedTicketId] = useState<string>(
    initialHandover?.linkedTicketId ?? ''
  );
  const [linkedMaintenanceId, setLinkedMaintenanceId] = useState<string>(
    initialHandover?.linkedMaintenanceId ?? ''
  );
  const [linkedProjectId, setLinkedProjectId] = useState<string>(
    initialHandover?.linkedProjectId ?? ''
  );

  // Unit Identity
  const [deviceCategory, setDeviceCategory] = useState<HandoverDeviceCategory>(
    initialHandover?.deviceCategory ?? 'Laptop'
  );
  const [deviceName, setDeviceName] = useState(initialHandover?.deviceName ?? '');
  const [brandModel, setBrandModel] = useState(initialHandover?.brandModel ?? '');
  const [assetTag, setAssetTag] = useState(initialHandover?.assetTag ?? '');
  const [serialNumber, setSerialNumber] = useState(initialHandover?.serialNumber ?? '');
  const [hostnameOrMac, setHostnameOrMac] = useState(initialHandover?.hostnameOrMac ?? '');
  const [specsSummary, setSpecsSummary] = useState(initialHandover?.specsSummary ?? '');
  const [unitHolderName, setUnitHolderName] = useState(initialHandover?.unitHolderName ?? '');
  const [unitHolderDepartment, setUnitHolderDepartment] = useState(
    initialHandover?.unitHolderDepartment ?? ''
  );
  const [tempAccessPinOrPassword, setTempAccessPinOrPassword] = useState(
    initialHandover?.tempAccessPinOrPassword ?? ''
  );
  const [showPin, setShowPin] = useState(false);

  // Checklist & Condition
  const [checklist, setChecklist] = useState<DeviceHandoverChecklist>(
    initialHandover?.checklist ?? {
      chargerAdapter: true,
      powerCable: false,
      bagOrSleeve: false,
      mouseOrDongle: false,
      batteryAttached: true,
      externalStorage: false,
      otherAccessories: '',
    }
  );
  const [physicalConditionIn, setPhysicalConditionIn] = useState(
    initialHandover?.physicalConditionIn ?? ''
  );
  const [issueOrPurpose, setIssueOrPurpose] = useState(initialHandover?.issueOrPurpose ?? '');

  // Custody Parties & Schedule
  const [handoverDate, setHandoverDate] = useState(initialHandover?.handoverDate || today);
  const [handoverTime, setHandoverTime] = useState(initialHandover?.handoverTime || nowTime);
  const [expectedReturnDate, setExpectedReturnDate] = useState(
    initialHandover?.expectedReturnDate ?? ''
  );
  const [clientHandedBy, setClientHandedBy] = useState(initialHandover?.clientHandedBy ?? '');
  const [clientHandedPhone, setClientHandedPhone] = useState(
    initialHandover?.clientHandedPhone ?? ''
  );
  const [technicianName, setTechnicianName] = useState(initialHandover?.technicianName ?? '');

  // Return Fields
  const [returnedDate, setReturnedDate] = useState(initialHandover?.returnedDate ?? '');
  const [returnedTime, setReturnedTime] = useState(initialHandover?.returnedTime ?? '');
  const [returnedByTechnician, setReturnedByTechnician] = useState(
    initialHandover?.returnedByTechnician ?? ''
  );
  const [receivedBackByClient, setReceivedBackByClient] = useState(
    initialHandover?.receivedBackByClient ?? ''
  );
  const [returnConditionNotes, setReturnConditionNotes] = useState(
    initialHandover?.returnConditionNotes ?? ''
  );
  const [returnChecklistVerified, setReturnChecklistVerified] = useState(
    initialHandover?.returnChecklistVerified ?? false
  );

  // Digital Signatures
  const [pickupClientSignature, setPickupClientSignature] =
    useState<DigitalSignatureStamp | null>(initialHandover?.pickupClientSignature ?? null);
  const [pickupTechSignature, setPickupTechSignature] =
    useState<DigitalSignatureStamp | null>(initialHandover?.pickupTechSignature ?? null);
  const [returnTechSignature, setReturnTechSignature] =
    useState<DigitalSignatureStamp | null>(initialHandover?.returnTechSignature ?? null);
  const [returnClientSignature, setReturnClientSignature] =
    useState<DigitalSignatureStamp | null>(initialHandover?.returnClientSignature ?? null);

  // Photos & Options
  const [photos, setPhotos] = useState<ServiceReportPhoto[]>(initialHandover?.photos ?? []);
  const [defaultPhotoStage, setDefaultPhotoStage] = useState<ReportPhotoStage>('Sebelum');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [notes, setNotes] = useState(initialHandover?.notes ?? '');
  const [registerNewAsset, setRegisterNewAsset] = useState(false);
  const [syncAssetStatus, setSyncAssetStatus] = useState(true);
  const [qrPreviewUrl, setQrPreviewUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const companyBranches = useMemo(
    () => (companyId ? branches.filter((b) => b.companyId === companyId) : branches),
    [branches, companyId]
  );

  const companyContacts = useMemo(
    () => (companyId ? contacts.filter((c) => c.companyId === companyId) : contacts),
    [contacts, companyId]
  );

  const companyAssets = useMemo(
    () =>
      entries.filter((e) => {
        if (companyId && e.companyId !== companyId) return false;
        return e.category === 'asset';
      }),
    [entries, companyId]
  );

  const companyTickets = useMemo(
    () => (companyId ? tickets.filter((t) => t.companyId === companyId) : tickets),
    [tickets, companyId]
  );

  const companyMaintenance = useMemo(
    () =>
      companyId
        ? maintenanceRecords.filter((m) => m.companyId === companyId)
        : maintenanceRecords,
    [maintenanceRecords, companyId]
  );

  const companyProjects = useMemo(
    () =>
      companyId ? serviceProjects.filter((p) => p.companyId === companyId) : serviceProjects,
    [serviceProjects, companyId]
  );

  const selectedCompanyName = useMemo(
    () => companies.find((c) => c.id === companyId)?.name ?? 'Klien Umum',
    [companies, companyId]
  );

  // Live QR Preview
  useEffect(() => {
    let active = true;
    const previewDraft: DeviceHandover = {
      id: initialHandover?.id ?? 'preview',
      handoverNumber,
      identityCode,
      handoverType,
      status,
      companyId: companyId || null,
      branchId: branchId || null,
      assetEntryId: assetEntryId || null,
      linkedTicketId: linkedTicketId || null,
      linkedMaintenanceId: linkedMaintenanceId || null,
      linkedProjectId: linkedProjectId || null,
      deviceCategory,
      deviceName: deviceName || 'Unit Perangkat IT',
      brandModel,
      assetTag,
      serialNumber,
      hostnameOrMac,
      specsSummary,
      unitHolderName,
      unitHolderDepartment,
      tempAccessPinOrPassword: '',
      checklist,
      physicalConditionIn,
      issueOrPurpose,
      handoverDate,
      handoverTime,
      expectedReturnDate,
      clientHandedBy,
      clientHandedPhone,
      technicianName,
      returnedDate,
      returnedTime,
      returnedByTechnician,
      receivedBackByClient,
      returnConditionNotes,
      returnChecklistVerified,
      photos: [],
      notes,
      createdAt: '',
      updatedAt: '',
    };

    void generateHandoverQrDataUrl(previewDraft, selectedCompanyName, 160).then((url) => {
      if (active) setQrPreviewUrl(url);
    });
    return () => {
      active = false;
    };
  }, [
    initialHandover?.id,
    handoverNumber,
    identityCode,
    handoverType,
    status,
    companyId,
    branchId,
    assetEntryId,
    linkedTicketId,
    linkedMaintenanceId,
    linkedProjectId,
    deviceCategory,
    deviceName,
    brandModel,
    assetTag,
    serialNumber,
    hostnameOrMac,
    specsSummary,
    unitHolderName,
    unitHolderDepartment,
    checklist,
    physicalConditionIn,
    issueOrPurpose,
    handoverDate,
    handoverTime,
    expectedReturnDate,
    clientHandedBy,
    clientHandedPhone,
    technicianName,
    returnedDate,
    returnedTime,
    returnedByTechnician,
    receivedBackByClient,
    returnConditionNotes,
    returnChecklistVerified,
    notes,
    selectedCompanyName,
  ]);

  const handleSelectVaultAsset = (selectedId: string) => {
    setAssetEntryId(selectedId);
    if (!selectedId) return;
    const asset = entries.find((e) => e.id === selectedId);
    if (!asset) return;

    setDeviceCategory(inferDeviceCategory(asset.subType));
    setDeviceName(asset.name);
    setBrandModel([asset.manufacturer, asset.model].filter(Boolean).join(' '));
    setAssetTag(asset.assetTag || '');
    setSerialNumber(asset.serialNumber || '');
    setHostnameOrMac(asset.macAddress || asset.host || '');
    setSpecsSummary([asset.cpu, asset.ram, asset.storage].filter(Boolean).join(' / '));
    if (asset.assignedTo) {
      setUnitHolderName(asset.assignedTo);
      if (!clientHandedBy) setClientHandedBy(asset.assignedTo);
    }
    if (!initialHandover && (asset.assetTag || asset.serialNumber)) {
      setIdentityCode(
        buildIdentityCode(companyId || asset.companyId || '', asset.assetTag || asset.serialNumber)
      );
    }
    setRegisterNewAsset(false);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setPhotoError(null);
    setUploadingPhotos(true);
    try {
      const processed: ServiceReportPhoto[] = [];
      for (const file of files.slice(0, 6)) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await compressImageFileToDataUrl(file, 1024, 0.72);
        processed.push({
          id: generateId('photo'),
          dataUrl,
          stage: defaultPhotoStage,
          caption: file.name.replace(/\.[^.]+$/, ''),
          uploadedAt: new Date().toISOString(),
        });
      }
      if (processed.length === 0) {
        setPhotoError('Pilih berkas gambar (.jpg, .png, .webp) yang valid.');
      } else {
        setPhotos((prev) => [...prev, ...processed]);
      }
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Gagal memproses foto unit.');
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  };

  const toggleCheck = (key: keyof Omit<DeviceHandoverChecklist, 'otherAccessories'>) => {
    setChecklist((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deviceName.trim()) {
      setFormError('Nama unit / perangkat wajib diisi (contoh: Laptop Dell Latitude 5430).');
      return;
    }
    if (!technicianName.trim()) {
      setFormError('Nama teknisi yang membawa/menyerahkan unit wajib diisi.');
      return;
    }
    if (!clientHandedBy.trim()) {
      setFormError('Nama pihak klien yang menyerahkan/menerima unit wajib diisi.');
      return;
    }

    const effectiveReturnedDate =
      status === 'Dikembalikan ke Klien' && !returnedDate ? today : returnedDate;

    onSave(
      {
        handoverNumber: handoverNumber.trim() || defaultNum,
        identityCode: identityCode.trim() || handoverNumber.trim() || defaultNum,
        handoverType,
        status,
        companyId: companyId || null,
        branchId: branchId || null,
        assetEntryId: assetEntryId || null,
        linkedTicketId: linkedTicketId || null,
        linkedMaintenanceId: linkedMaintenanceId || null,
        linkedProjectId: linkedProjectId || null,
        deviceCategory,
        deviceName: deviceName.trim(),
        brandModel: brandModel.trim(),
        assetTag: assetTag.trim(),
        serialNumber: serialNumber.trim(),
        hostnameOrMac: hostnameOrMac.trim(),
        specsSummary: specsSummary.trim(),
        unitHolderName: unitHolderName.trim(),
        unitHolderDepartment: unitHolderDepartment.trim(),
        tempAccessPinOrPassword: tempAccessPinOrPassword.trim(),
        checklist: {
          ...checklist,
          otherAccessories: checklist.otherAccessories.trim(),
        },
        physicalConditionIn: physicalConditionIn.trim(),
        issueOrPurpose: issueOrPurpose.trim(),
        handoverDate,
        handoverTime: handoverTime.trim(),
        expectedReturnDate,
        clientHandedBy: clientHandedBy.trim(),
        clientHandedPhone: clientHandedPhone.trim(),
        technicianName: technicianName.trim(),
        returnedDate: effectiveReturnedDate,
        returnedTime:
          status === 'Dikembalikan ke Klien' && !returnedTime ? nowTime : returnedTime.trim(),
        returnedByTechnician:
          status === 'Dikembalikan ke Klien' && !returnedByTechnician.trim()
            ? technicianName.trim()
            : returnedByTechnician.trim(),
        receivedBackByClient: receivedBackByClient.trim(),
        returnConditionNotes: returnConditionNotes.trim(),
        returnChecklistVerified,
        pickupClientSignature,
        pickupTechSignature,
        returnTechSignature,
        returnClientSignature,
        photos,
        notes: notes.trim(),
      },
      initialHandover?.id,
      {
        registerNewAsset: !initialHandover && !assetEntryId && registerNewAsset,
        syncAssetStatus,
      }
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 p-5 sm:p-6 lg:p-8 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-zinc-900 dark:text-slate-400 dark:hover:text-zinc-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Daftar Serah Terima Unit
            </button>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              {initialHandover
                ? `Edit Serah Terima Unit · ${initialHandover.handoverNumber}`
                : 'Catat Serah Terima & Identitas Unit Klien'}
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Catat identitas laptop atau komputer klien secara spesifik beserta kode QR identitas, kelengkapan bawaan, dan bukti kondisi saat dibawa maupun dikembalikan.
            </p>
          </div>
        </div>

        {formError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {formError}
          </div>
        )}

        {/* Section 1: Transaction & Client */}
        <section className="rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="border-b border-zinc-100 pb-3 text-sm font-semibold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
            1. Informasi Transaksi, Perusahaan Klien &amp; Referensi Pekerjaan
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Nomor Serah Terima (BAST)
                </label>
                {!initialHandover && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsManualHandoverNum(false);
                      setHandoverNumber(
                        formatSktDocumentNumber('BAST', handoverDate || today, existingNumbers, 1)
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
                value={handoverNumber}
                onChange={(e) => {
                  setIsManualHandoverNum(true);
                  setHandoverNumber(e.target.value);
                }}
                placeholder="BAST-26120001-SKT"
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className={labelCls}>Jenis Serah Terima</label>
              <select
                value={handoverType}
                onChange={(e) => setHandoverType(e.target.value as DeviceHandoverType)}
                className={inputCls}
              >
                {DEVICE_HANDOVER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Status Custody Unit</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as DeviceHandoverStatus)}
                className={inputCls}
              >
                {DEVICE_HANDOVER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Perusahaan Klien</label>
              <select
                value={companyId}
                onChange={(e) => {
                  const nextComp = e.target.value;
                  setCompanyId(nextComp);
                  setBranchId('');
                  setAssetEntryId('');
                  if (!initialHandover) {
                    setIdentityCode(buildIdentityCode(nextComp, assetTag || handoverNumber));
                  }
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
              <label className={labelCls}>Cabang / Lokasi Pengambilan</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className={inputCls}
              >
                <option value="">Kantor Utama / Umum</option>
                {companyBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} {b.city ? `(${b.city})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Kode Identitas Stiker / QR Unit</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={identityCode}
                  onChange={(e) => setIdentityCode(e.target.value)}
                  placeholder="ID-KLIEN-UNIT"
                  className={`${inputCls} font-mono`}
                />
                <button
                  type="button"
                  onClick={() =>
                    setIdentityCode(buildIdentityCode(companyId, assetTag || serialNumber || handoverNumber))
                  }
                  title="Buat ulang kode identitas"
                  className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 px-3 text-slate-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Optional Links */}
          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-3 dark:border-zinc-800">
            <div>
              <label className={labelCls}>Tautan Tiket Helpdesk (Opsional)</label>
              <select
                value={linkedTicketId}
                onChange={(e) => setLinkedTicketId(e.target.value)}
                className={inputCls}
              >
                <option value="">Tidak ditautkan</option>
                {companyTickets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.ticketNumber} · {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Tautan Maintenance (Opsional)</label>
              <select
                value={linkedMaintenanceId}
                onChange={(e) => setLinkedMaintenanceId(e.target.value)}
                className={inputCls}
              >
                <option value="">Tidak ditautkan</option>
                {companyMaintenance.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({m.scheduledDate})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Tautan Service Project (Opsional)</label>
              <select
                value={linkedProjectId}
                onChange={(e) => setLinkedProjectId(e.target.value)}
                className={inputCls}
              >
                <option value="">Tidak ditautkan</option>
                {companyProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.projectCode} · {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Section 2: Specific Unit Identity & QR Preview */}
        <section className="rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 border-b border-zinc-100 pb-3 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              <Laptop className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              2. Identitas Spesifik Unit Laptop / Komputer
            </h2>

            <div className="sm:w-80">
              <select
                value={assetEntryId}
                onChange={(e) => handleSelectVaultAsset(e.target.value)}
                aria-label="Pilih dari Aset Hardware Klien"
                className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              >
                <option value="">Input manual / pilih aset hardware Vault...</option>
                {companyAssets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                    {a.assetTag ? ` [${a.assetTag}]` : ''}
                    {a.serialNumber ? ` · S/N ${a.serialNumber}` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-9">
              <div>
                <label className={labelCls}>Kategori Perangkat</label>
                <select
                  value={deviceCategory}
                  onChange={(e) => setDeviceCategory(e.target.value as HandoverDeviceCategory)}
                  className={inputCls}
                >
                  {HANDOVER_DEVICE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>Nama Unit / Perangkat *</label>
                <input
                  type="text"
                  required
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  placeholder="Contoh: Laptop ThinkPad T14 / PC Kasir 01"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Merk &amp; Tipe / Model</label>
                <input
                  type="text"
                  value={brandModel}
                  onChange={(e) => setBrandModel(e.target.value)}
                  placeholder="Contoh: Lenovo ThinkPad T14 Gen 3 / Dell Optiplex 7010"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Asset Tag / Nomor Inventaris Stiker</label>
                <input
                  type="text"
                  value={assetTag}
                  onChange={(e) => setAssetTag(e.target.value)}
                  placeholder="Contoh: AST-LP-0042"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label className={labelCls}>Serial Number (S/N)</label>
                <input
                  type="text"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder="Contoh: PF3X82KL"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label className={labelCls}>Hostname / MAC Address (Opsional)</label>
                <input
                  type="text"
                  value={hostnameOrMac}
                  onChange={(e) => setHostnameOrMac(e.target.value)}
                  placeholder="Contoh: PC-FIN-03 / 48:2A:E3:91:08:7F"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelCls}>Spesifikasi Ringkas (CPU / RAM / Storage)</label>
                <input
                  type="text"
                  value={specsSummary}
                  onChange={(e) => setSpecsSummary(e.target.value)}
                  placeholder="Contoh: Intel Core i5-1245U / RAM 16GB DDR4 / SSD NVMe 512GB"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Pengguna / Pemegang Unit di Klien</label>
                <input
                  type="text"
                  value={unitHolderName}
                  onChange={(e) => setUnitHolderName(e.target.value)}
                  placeholder="Contoh: Ibu Nuraini"
                  className={inputCls}
                />
              </div>

              <div>
                <label className={labelCls}>Divisi / Departemen Pemegang</label>
                <input
                  type="text"
                  value={unitHolderDepartment}
                  onChange={(e) => setUnitHolderDepartment(e.target.value)}
                  placeholder="Contoh: Accounting / HRD"
                  className={inputCls}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelCls}>
                  PIN / Password Akses Sementara untuk Servis (Opsional · Tidak Dicetak di PDF)
                </label>
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    value={tempAccessPinOrPassword}
                    onChange={(e) => setTempAccessPinOrPassword(e.target.value)}
                    placeholder="Kosongkan jika tidak perlu akses login OS saat dibawa"
                    className={`${inputCls} pr-10 font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    aria-label="Tampilkan atau sembunyikan PIN"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Live QR Identity Badge Card */}
            <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-center lg:col-span-3 dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                <QrCode className="h-4 w-4 text-brand-700 dark:text-brand-400" />
                Pratinjau Stiker QR
              </div>
              <div className="mt-3 flex h-36 w-36 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-white p-2 dark:border-zinc-700">
                {qrPreviewUrl ? (
                  <img
                    src={qrPreviewUrl}
                    alt={`QR Identitas ${identityCode}`}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-slate-400">Memuat QR...</span>
                )}
              </div>
              <div className="mt-2.5 font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {identityCode || handoverNumber}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                Tempel label QR ini pada unit agar tidak tertukar di workshop.
              </div>
            </div>
          </div>

          {/* Sync options */}
          <div className="mt-4 flex flex-col gap-2 border-t border-zinc-100 pt-4 text-xs text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">
            {!initialHandover && !assetEntryId && (
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={registerNewAsset}
                  onChange={(e) => setRegisterNewAsset(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 text-brand-500 focus:ring-brand-500"
                />
                Daftarkan unit ini secara otomatis sebagai Aset Hardware baru milik klien di Vault
              </label>
            )}
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={syncAssetStatus}
                onChange={(e) => setSyncAssetStatus(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 text-brand-500 focus:ring-brand-500"
              />
              Sinkronkan status aset di Vault otomatis (menjadi &ldquo;Maintenance&rdquo; saat dibawa, dan &ldquo;Aktif&rdquo; saat dikembalikan)
            </label>
          </div>
        </section>

        {/* Section 3: Checklist, Condition & Photos */}
        <section className="rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="border-b border-zinc-100 pb-3 text-sm font-semibold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
            3. Kelengkapan Bawaan, Kondisi Fisik &amp; Foto Kondisi Unit
          </h2>

          <div className="mt-4">
            <label className={labelCls}>Checklist Kelengkapan yang Ikut Dibawa / Diserahkan</label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { key: 'chargerAdapter' as const, label: 'Adaptor / Charger Unit' },
                { key: 'powerCable' as const, label: 'Kabel Power / AC Cord' },
                { key: 'bagOrSleeve' as const, label: 'Tas / Sleeve Pelindung' },
                { key: 'mouseOrDongle' as const, label: 'Mouse / Dongle USB' },
                { key: 'batteryAttached' as const, label: 'Baterai Terpasang' },
                { key: 'externalStorage' as const, label: 'SSD / HDD Eksternal' },
              ].map((item) => {
                const checked = checklist[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleCheck(item.key)}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs transition-colors ${
                      checked
                        ? 'border-brand-500 bg-brand-50/70 font-semibold text-zinc-900 dark:border-brand-500/70 dark:bg-brand-500/10 dark:text-zinc-100'
                        : 'border-zinc-200 bg-zinc-50/50 text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950/50 dark:text-zinc-300'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                        checked
                          ? 'border-brand-500 bg-brand-500 text-zinc-950'
                          : 'border-zinc-300 dark:border-zinc-600'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelCls}>Rincian Aksesoris Tambahan / Seri Charger</label>
              <input
                type="text"
                value={checklist.otherAccessories}
                onChange={(e) =>
                  setChecklist((prev) => ({ ...prev, otherAccessories: e.target.value }))
                }
                placeholder="Contoh: Charger USB-C 65W Original + Tas Hitam + Dongle HDMI"
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Kondisi Fisik Saat Serah Terima</label>
              <textarea
                rows={3}
                value={physicalConditionIn}
                onChange={(e) => setPhysicalConditionIn(e.target.value)}
                placeholder="Catat kondisi layar, engsel, casing, lecet sebelumnya, atau status segel garansi..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className={labelCls}>Keluhan Awal / Tujuan Unit Dibawa</label>
              <textarea
                rows={3}
                value={issueOrPurpose}
                onChange={(e) => setIssueOrPurpose(e.target.value)}
                placeholder="Contoh: Upgrade SSD 512GB, backup data akuntansi, dan install ulang OS Windows 11..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
          </div>

          {/* Photo Documentation */}
          <div className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <Camera className="h-4 w-4 text-brand-700 dark:text-brand-400" />
                Foto Kondisi Fisik Unit &amp; Kelengkapan ({photos.length})
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={defaultPhotoStage}
                  onChange={(e) => setDefaultPhotoStage(e.target.value as ReportPhotoStage)}
                  aria-label="Tahap foto"
                  className="h-9 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                >
                  {REPORT_PHOTO_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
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
                  disabled={uploadingPhotos}
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {uploadingPhotos ? 'Mengompres...' : 'Unggah Foto Unit'}
                </button>
              </div>
            </div>

            {photoError && (
              <p className="mt-2 text-xs text-red-600 dark:text-red-400">{photoError}</p>
            )}

            {photos.length > 0 && (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950/60"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                      <AuthImage
                        src={photo.dataUrl}
                        alt={photo.caption || photo.stage}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="space-y-1.5 p-2.5">
                      <div className="flex items-center justify-between gap-2">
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
                          className="h-7 rounded-lg border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                        >
                          {REPORT_PHOTO_STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            setPhotos((prev) => prev.filter((p) => p.id !== photo.id))
                          }
                          aria-label="Hapus foto"
                          className="rounded-lg p-1 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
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
                        placeholder="Keterangan foto..."
                        className="h-8 w-full rounded-lg border border-zinc-200 bg-white px-2 text-xs text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Section 4: Parties, Schedule & Return Details */}
        <section className="rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="border-b border-zinc-100 pb-3 text-sm font-semibold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
            4. Pihak Serah Terima, Jadwal &amp; Pengembalian Unit
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={labelCls}>Tanggal Serah Terima Awal *</label>
              <input
                type="date"
                required
                value={handoverDate}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  setHandoverDate(nextDate);
                  if (!isManualHandoverNum && !initialHandover && nextDate) {
                    setHandoverNumber(
                      formatSktDocumentNumber('BAST', nextDate, existingNumbers, 1)
                    );
                  }
                }}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className={labelCls}>Jam Serah Terima</label>
              <input
                type="time"
                value={handoverTime}
                onChange={(e) => setHandoverTime(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className={labelCls}>Target Tanggal Pengembalian</label>
              <input
                type="date"
                value={expectedReturnDate}
                onChange={(e) => setExpectedReturnDate(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div>
              <label className={labelCls}>Diserahkan / Diterima Oleh (Pihak Klien) *</label>
              <input
                type="text"
                required
                list="handover-client-contacts"
                value={clientHandedBy}
                onChange={(e) => {
                  const val = e.target.value;
                  setClientHandedBy(val);
                  const matched = companyContacts.find((c) => c.name === val);
                  if (matched && !clientHandedPhone) setClientHandedPhone(matched.phone);
                }}
                placeholder="Nama PIC atau User yang menyerahkan"
                className={inputCls}
              />
              <datalist id="handover-client-contacts">
                {companyContacts.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className={labelCls}>Kontak / No. HP Pihak Klien</label>
              <input
                type="text"
                value={clientHandedPhone}
                onChange={(e) => setClientHandedPhone(e.target.value)}
                placeholder="Contoh: 0812-xxxx-xxxx"
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Teknisi IT Pelaksana (Yang Membawa) *</label>
              <input
                type="text"
                required
                value={technicianName}
                onChange={(e) => setTechnicianName(e.target.value)}
                placeholder="Nama teknisi yang bertanggung jawab"
                className={inputCls}
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SignatureCaptureField
              label="Tanda Tangan Pihak Klien (Serah Terima Awal)"
              signerNameHint={clientHandedBy || unitHolderName || 'PIC Klien'}
              signerRoleHint="PIC / Pengguna Unit Klien"
              docNumber={handoverNumber || defaultNum}
              value={pickupClientSignature}
              onChange={setPickupClientSignature}
            />
            <SignatureCaptureField
              label="Tanda Tangan Teknisi IT (Penerima Unit)"
              signerNameHint={technicianName || 'Teknisi SKT'}
              signerRoleHint="Teknisi IT PT. SKT Global Indonesia"
              docNumber={handoverNumber || defaultNum}
              value={pickupTechSignature}
              profileSignatureDataUrl={savedUserSignatureDataUrl}
              onChange={setPickupTechSignature}
            />
          </div>

          {(status === 'Dikembalikan ke Klien' || Boolean(returnedDate)) && (
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
              <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                Informasi Pengembalian Unit ke Klien
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className={labelCls}>Tanggal Kembali</label>
                  <input
                    type="date"
                    value={returnedDate}
                    onChange={(e) => setReturnedDate(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Jam Kembali</label>
                  <input
                    type="time"
                    value={returnedTime}
                    onChange={(e) => setReturnedTime(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Teknisi Pengembali</label>
                  <input
                    type="text"
                    value={returnedByTechnician}
                    onChange={(e) => setReturnedByTechnician(e.target.value)}
                    placeholder={technicianName || 'Nama teknisi'}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Diterima Kembali Oleh (Klien)</label>
                  <input
                    type="text"
                    value={receivedBackByClient}
                    onChange={(e) => setReceivedBackByClient(e.target.value)}
                    placeholder="Nama penerima unit di klien"
                    className={inputCls}
                  />
                </div>
              </div>
              <div className="mt-3 space-y-2.5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-emerald-900 dark:text-emerald-200">
                  <input
                    type="checkbox"
                    checked={returnChecklistVerified}
                    onChange={(e) => setReturnChecklistVerified(e.target.checked)}
                    className="h-4 w-4 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                  />
                  Semua kelengkapan bawaan (charger/tas/kabel/dll) telah diverifikasi kembali lengkap
                </label>
                <input
                  type="text"
                  value={returnConditionNotes}
                  onChange={(e) => setReturnConditionNotes(e.target.value)}
                  placeholder="Catatan kondisi unit saat diserahkan kembali ke klien..."
                  className={inputCls}
                />
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SignatureCaptureField
                  label="Tanda Tangan Teknisi (Pengembalian Unit)"
                  signerNameHint={returnedByTechnician || technicianName || 'Teknisi SKT'}
                  signerRoleHint="Teknisi IT PT. SKT Global Indonesia"
                  docNumber={handoverNumber || defaultNum}
                  value={returnTechSignature}
                  profileSignatureDataUrl={savedUserSignatureDataUrl}
                  onChange={setReturnTechSignature}
                />
                <SignatureCaptureField
                  label="Tanda Tangan Klien (Penerima Kembali)"
                  signerNameHint={receivedBackByClient || clientHandedBy || 'PIC Klien'}
                  signerRoleHint="PIC / Penerima Unit Klien"
                  docNumber={handoverNumber || defaultNum}
                  value={returnClientSignature}
                  onChange={setReturnClientSignature}
                />
              </div>
            </div>
          )}

          <div className="mt-4">
            <label className={labelCls}>Catatan Tambahan (Opsional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Unit disimpan di rak servis A1; sudah ditempeli stiker kode identitas."
              className={inputCls}
            />
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Batal
          </button>
          <button
            type="submit"
            className="h-10 rounded-xl bg-brand-500 px-5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-brand-600"
          >
            {initialHandover ? 'Simpan Perubahan Unit' : 'Simpan Serah Terima Unit'}
          </button>
        </div>
      </form>
    </div>
  );
}
