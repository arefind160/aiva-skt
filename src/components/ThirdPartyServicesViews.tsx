import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ExternalLink,
  FileDown,
  Handshake,
  Pencil,
  PenTool,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import {
  ClientBranch,
  CompanyEntity,
  DeviceHandover,
  DigitalSignatureStamp,
  HelpdeskTicket,
  MaintenanceRecord,
  ManagedServiceContract,
  ServiceProject,
  THIRD_PARTY_CATEGORIES,
  THIRD_PARTY_WO_STATUSES,
  ThirdPartyCategory,
  ThirdPartyPartner,
  ThirdPartyWorkOrder,
  ThirdPartyWorkOrderCostItem,
  ThirdPartyWorkOrderStatus,
} from '../types/vault';
import { formatSktDocumentNumber } from '../utils/sktLetterhead';
import { addMonthsToIsoDate, formatCurrencyIdr, generateId, getLocalDateIso } from '../utils/storage';
import { exportThirdPartySpkPdf } from '../utils/thirdPartyPdf';
import { SignatureCaptureField, SignaturePadModal } from './SignaturePadModal';
import { InlineClientFilter } from './InlineClientFilter';

const inputCls =
  'h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 dark:placeholder-zinc-500';
const labelCls = 'mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400';

const WO_STATUS_COLOR: Record<ThirdPartyWorkOrderStatus, string> = {
  Draft: 'text-zinc-600 dark:text-zinc-400',
  'Diterbitkan ke Mitra': 'text-sky-700 dark:text-sky-400',
  'Dalam Pengerjaan': 'text-amber-700 dark:text-amber-400',
  'UAT / Verifikasi SKT': 'text-brand-700 dark:text-brand-400',
  Selesai: 'text-emerald-700 dark:text-emerald-400',
  Dibatalkan: 'text-red-600 dark:text-red-400',
};

const WO_STATUS_BADGE: Record<ThirdPartyWorkOrderStatus, string> = {
  Draft: 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-300',
  'Diterbitkan ke Mitra':
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300',
  'Dalam Pengerjaan':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
  'UAT / Verifikasi SKT':
    'border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-900/60 dark:bg-brand-950/40 dark:text-brand-300',
  Selesai:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  Dibatalkan:
    'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300',
};

interface ThirdPartyServicesViewProps {
  workOrders: ThirdPartyWorkOrder[];
  partners: ThirdPartyPartner[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  serviceProjects: ServiceProject[];
  tickets: HelpdeskTicket[];
  maintenanceRecords: MaintenanceRecord[];
  deviceHandovers: DeviceHandover[];
  managedContracts: ManagedServiceContract[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  canManage: boolean;
  canConvertPayable: boolean;
  currentUserName: string;
  savedUserSignatureDataUrl?: string;
  onAddWorkOrder: () => void;
  onEditWorkOrder: (wo: ThirdPartyWorkOrder) => void;
  onDeleteWorkOrder: (woId: string) => void;
  onUpdateWorkOrderStatus: (woId: string, status: ThirdPartyWorkOrderStatus, progressPercent?: number) => void;
  onUpdateWorkOrderProgress: (woId: string, progressPercent: number) => void;
  onSignWorkOrder: (
    woId: string,
    slot: 'sktSignature' | 'partnerSignature',
    stamp: DigitalSignatureStamp
  ) => void;
  onConvertToPayable: (wo: ThirdPartyWorkOrder) => void;
  onSavePartner: (
    data: Omit<ThirdPartyPartner, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onDeletePartner: (partnerId: string) => void;
}

export function ThirdPartyServicesView({
  workOrders,
  partners,
  companies,
  branches,
  serviceProjects,
  tickets,
  maintenanceRecords,
  deviceHandovers,
  managedContracts,
  activeCompanyId,
  onChangeActiveCompany,
  canManage,
  canConvertPayable,
  currentUserName,
  savedUserSignatureDataUrl,
  onAddWorkOrder,
  onEditWorkOrder,
  onDeleteWorkOrder,
  onUpdateWorkOrderStatus,
  onUpdateWorkOrderProgress,
  onSignWorkOrder,
  onConvertToPayable,
  onSavePartner,
  onDeletePartner,
}: ThirdPartyServicesViewProps) {
  const [activeTab, setActiveTab] = useState<'wo' | 'partners'>('wo');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ThirdPartyWorkOrderStatus | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<ThirdPartyCategory | 'all'>('all');
  const [selectedWoId, setSelectedWoId] = useState<string | null>(() => workOrders[0]?.id ?? null);
  const [confirmDeleteWoId, setConfirmDeleteWoId] = useState<string | null>(null);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);

  // Signature modal state
  const [signModal, setSignModal] = useState<{
    wo: ThirdPartyWorkOrder;
    slot: 'sktSignature' | 'partnerSignature';
  } | null>(null);

  // Partner CRUD modal state
  const [partnerModalOpen, setPartnerModalOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<ThirdPartyPartner | null>(null);
  const [pCode, setPCode] = useState('');
  const [pName, setPName] = useState('');
  const [pCat, setPCat] = useState<ThirdPartyCategory>('Instalasi Kabel & Jaringan');
  const [pPic, setPPic] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pCity, setPCity] = useState('Jakarta');
  const [pAddress, setPAddress] = useState('');
  const [pNpwp, setPNpwp] = useState('');
  const [pBank, setPBank] = useState('');
  const [pWarranty, setPWarranty] = useState(3);
  const [pSla, setPSla] = useState(24);
  const [pRating, setPRating] = useState(5);
  const [pActive, setPActive] = useState(true);
  const [pNotes, setPNotes] = useState('');
  const [confirmDeletePartnerId, setConfirmDeletePartnerId] = useState<string | null>(null);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);
  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const partnerMap = useMemo(() => new Map(partners.map((p) => [p.id, p])), [partners]);
  const projectMap = useMemo(() => new Map(serviceProjects.map((p) => [p.id, p])), [serviceProjects]);
  const ticketMap = useMemo(() => new Map(tickets.map((t) => [t.id, t])), [tickets]);
  const maintMap = useMemo(() => new Map(maintenanceRecords.map((m) => [m.id, m])), [maintenanceRecords]);
  const handoverMap = useMemo(() => new Map(deviceHandovers.map((h) => [h.id, h])), [deviceHandovers]);
  const mspMap = useMemo(() => new Map(managedContracts.map((m) => [m.id, m])), [managedContracts]);

  const todayIso = getLocalDateIso();

  const filteredWos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workOrders.filter((wo) => {
      if (activeCompanyId !== 'all' && wo.companyId !== activeCompanyId) return false;
      if (statusFilter !== 'all' && wo.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && wo.category !== categoryFilter) return false;
      if (q) {
        const compName = wo.companyId ? companyMap.get(wo.companyId)?.name ?? '' : '';
        const hay = [
          wo.spkNumber,
          wo.title,
          wo.partnerName,
          wo.partnerPic,
          wo.sktSupervisor,
          wo.scopeOfWork,
          compName,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [workOrders, activeCompanyId, statusFilter, categoryFilter, search, companyMap]);

  const filteredPartners = useMemo(() => {
    const q = search.trim().toLowerCase();
    return partners.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (q) {
        const hay = [p.partnerCode, p.name, p.picName, p.city, p.category, p.phone, p.email]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [partners, categoryFilter, search]);

  const selectedWo = useMemo(
    () => filteredWos.find((w) => w.id === selectedWoId) ?? filteredWos[0] ?? null,
    [filteredWos, selectedWoId]
  );

  const metrics = useMemo(() => {
    const scoped =
      activeCompanyId === 'all'
        ? workOrders
        : workOrders.filter((w) => w.companyId === activeCompanyId);
    const inProgress = scoped.filter(
      (w) =>
        w.status === 'Diterbitkan ke Mitra' ||
        w.status === 'Dalam Pengerjaan' ||
        w.status === 'UAT / Verifikasi SKT'
    );
    const activeSpend = scoped
      .filter((w) => w.status !== 'Dibatalkan')
      .reduce((s, w) => s + (w.totalCost || 0), 0);
    const readyForAp = scoped.filter(
      (w) =>
        !w.linkedPayableId &&
        (w.status === 'UAT / Verifikasi SKT' || w.status === 'Selesai')
    ).length;
    return {
      totalSpk: scoped.length,
      inProgressCount: inProgress.length,
      activeSpend,
      readyForAp,
    };
  }, [workOrders, activeCompanyId]);

  const handleExportPdf = async (wo: ThirdPartyWorkOrder) => {
    if (exportingPdfId) return;
    setExportingPdfId(wo.id);
    try {
      const partner = wo.partnerId ? partnerMap.get(wo.partnerId) ?? null : null;
      const company = wo.companyId ? companyMap.get(wo.companyId) ?? null : null;
      const branch = wo.branchId ? branchMap.get(wo.branchId) ?? null : null;
      const linkedProject = wo.linkedProjectId ? projectMap.get(wo.linkedProjectId) ?? null : null;
      const linkedTicket = wo.linkedTicketId ? ticketMap.get(wo.linkedTicketId) ?? null : null;
      const linkedReferenceLabel =
        [
          linkedProject ? `Project ${linkedProject.projectCode} (${linkedProject.title})` : '',
          linkedTicket ? `Tiket ${linkedTicket.ticketNumber}` : '',
        ]
          .filter(Boolean)
          .join(' · ') || undefined;
      await exportThirdPartySpkPdf(wo, {
        partner,
        company,
        branch,
        linkedReferenceLabel,
      });
    } finally {
      setExportingPdfId(null);
    }
  };

  const openPartnerModal = (partner?: ThirdPartyPartner) => {
    if (partner) {
      setEditingPartner(partner);
      setPCode(partner.partnerCode);
      setPName(partner.name);
      setPCat(partner.category);
      setPPic(partner.picName);
      setPPhone(partner.phone);
      setPEmail(partner.email);
      setPCity(partner.city);
      setPAddress(partner.address);
      setPNpwp(partner.npwp);
      setPBank(partner.bankAccountInfo);
      setPWarranty(partner.defaultWarrantyMonths);
      setPSla(partner.defaultSlaHours);
      setPRating(partner.rating);
      setPActive(partner.isActive);
      setPNotes(partner.notes);
    } else {
      setEditingPartner(null);
      const nextIdx = String(partners.length + 1).padStart(3, '0');
      setPCode(`MTR-${nextIdx}`);
      setPName('');
      setPCat('Instalasi Kabel & Jaringan');
      setPPic('');
      setPPhone('');
      setPEmail('');
      setPCity('Jakarta');
      setPAddress('');
      setPNpwp('');
      setPBank('');
      setPWarranty(3);
      setPSla(24);
      setPRating(5);
      setPActive(true);
      setPNotes('');
    }
    setPartnerModalOpen(true);
  };

  const handleSavePartnerSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    onSavePartner(
      {
        partnerCode: pCode.trim() || `MTR-${String(partners.length + 1).padStart(3, '0')}`,
        name: pName.trim(),
        category: pCat,
        picName: pPic.trim(),
        phone: pPhone.trim(),
        email: pEmail.trim(),
        city: pCity.trim(),
        address: pAddress.trim(),
        npwp: pNpwp.trim(),
        bankAccountInfo: pBank.trim(),
        defaultWarrantyMonths: Math.max(0, Number(pWarranty) || 0),
        defaultSlaHours: Math.max(1, Number(pSla) || 24),
        rating: Math.min(5, Math.max(1, Number(pRating) || 5)),
        isActive: pActive,
        notes: pNotes.trim(),
      },
      editingPartner?.id
    );
    setPartnerModalOpen(false);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1440px] space-y-5 p-5 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Operasional IT &amp; Layanan · Subkontraktor, Mitra Jasa &amp; SPK Resmi
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Layanan ke Pihak Ketiga (Mitra Jasa &amp; SPK)
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Kelola penugasan teknis ke mitra/subkontraktor pihak ketiga (penarikan kabel LAN/FO, reparasi khusus, subkon web/sistem, UPS/AC server), terbitkan SPK PDF bertanda tangan digital, dan konversi tagihan ke Hutang Supplier (AP).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setActiveTab('wo')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'wo'
                    ? 'bg-zinc-950 text-white dark:bg-brand-500 dark:text-zinc-950'
                    : 'text-slate-600 hover:text-zinc-900 dark:text-slate-400'
                }`}
              >
                Daftar SPK / Work Order ({workOrders.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('partners')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'partners'
                    ? 'bg-zinc-950 text-white dark:bg-brand-500 dark:text-zinc-950'
                    : 'text-slate-600 hover:text-zinc-900 dark:text-slate-400'
                }`}
              >
                Direktori Mitra ({partners.length})
              </button>
            </div>

            {canManage &&
              (activeTab === 'wo' ? (
                <button
                  type="button"
                  onClick={onAddWorkOrder}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  Terbitkan SPK Pihak Ketiga
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openPartnerModal()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap"
                >
                  <UserPlus className="h-4 w-4" />
                  Tambah Mitra Jasa
                </button>
              ))}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total SPK Pihak Ketiga</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {metrics.totalSpk}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Sedang Berjalan / UAT</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
              {metrics.inProgressCount}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total Nilai Jasa Subkon</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(metrics.activeSpend)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Siap Konversi ke Hutang AP</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {metrics.readyForAp}
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  activeTab === 'wo'
                    ? 'Cari nomor SPK, judul pekerjaan, nama mitra, PIC, atau supervisor SKT...'
                    : 'Cari kode mitra, nama perusahaan/teknisi, kota, atau spesialisasi...'
                }
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>

            {activeTab === 'wo' && (
              <InlineClientFilter
                companies={companies}
                value={activeCompanyId}
                onChange={onChangeActiveCompany}
              />
            )}

            {activeTab === 'wo' && (
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as ThirdPartyWorkOrderStatus | 'all')
                }
                aria-label="Filter status SPK"
                className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
              >
                <option value="all">Semua Status SPK</option>
                {THIRD_PARTY_WO_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            )}

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as ThirdPartyCategory | 'all')}
              aria-label="Filter kategori layanan"
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">Semua Bidang Layanan</option>
              {THIRD_PARTY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* TAB 1: WORK ORDERS / SPK */}
        {activeTab === 'wo' ? (
          filteredWos.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
              <Handshake className="mx-auto h-7 w-7 text-slate-500" />
              <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Belum ada SPK / Work Order Layanan Pihak Ketiga
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Terbitkan Surat Perintah Kerja (SPK) resmi kepada mitra pihak ketiga dan tautkan langsung ke Project, Tiket, atau Hutang Supplier.
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={onAddWorkOrder}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                >
                  <Plus className="h-4 w-4" />
                  Terbitkan SPK Pihak Ketiga
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left Master List (5 cols) */}
              <div className="space-y-3 lg:col-span-5">
                {filteredWos.map((wo) => {
                  const active = selectedWo?.id === wo.id;
                  const compName = wo.companyId
                    ? companyMap.get(wo.companyId)?.name ?? 'Klien'
                    : 'Internal SKT';
                  const overdue =
                    Boolean(wo.targetCompletionDate) &&
                    wo.targetCompletionDate < todayIso &&
                    wo.status !== 'Selesai' &&
                    wo.status !== 'Dibatalkan';

                  return (
                    <button
                      key={wo.id}
                      type="button"
                      onClick={() => setSelectedWoId(wo.id)}
                      className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                        active
                          ? 'border-brand-500 bg-white ring-1 ring-brand-500/30 dark:border-brand-500 dark:bg-zinc-900'
                          : 'border-zinc-200/90 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                          {wo.spkNumber}
                        </span>
                        <span className={`font-semibold ${WO_STATUS_COLOR[wo.status]}`}>
                          {wo.status}
                        </span>
                      </div>

                      <h2 className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {wo.title}
                      </h2>

                      <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        Mitra: <strong className="text-zinc-800 dark:text-zinc-200">{wo.partnerName}</strong> ·{' '}
                        {compName}
                      </div>

                      <div className="mt-3">
                        <div className="mb-1 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                          <span>Progres Pekerjaan</span>
                          <span className="font-mono font-semibold tabular-nums">
                            {wo.progressPercent}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-brand-500 transition-all"
                            style={{ width: `${Math.min(100, Math.max(0, wo.progressPercent))}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2.5 text-xs text-slate-600 dark:border-zinc-800 dark:text-slate-400">
                        <span
                          className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                            overdue ? 'font-semibold text-red-600 dark:text-red-400' : ''
                          }`}
                        >
                          <Calendar className="h-3.5 w-3.5" />
                          Target: {wo.targetCompletionDate || '—'}
                          {overdue ? ' (Lewat)' : ''}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {formatCurrencyIdr(wo.totalCost)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Detail Inspector (7 cols) */}
              {selectedWo && (
                <div className="space-y-5 rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
                  {/* Inspector Header */}
                  <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                            {selectedWo.spkNumber}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${WO_STATUS_BADGE[selectedWo.status]}`}
                          >
                            {selectedWo.status}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {selectedWo.category}
                          </span>
                        </div>
                        <h2 className="mt-1.5 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                          {selectedWo.title}
                        </h2>
                        <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          Mitra Pelaksana: <strong className="text-zinc-800 dark:text-zinc-200">{selectedWo.partnerName}</strong>
                          {selectedWo.partnerPic ? ` (PIC: ${selectedWo.partnerPic})` : ''}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {canManage && (
                          <select
                            value={selectedWo.status}
                            onChange={(e) =>
                              onUpdateWorkOrderStatus(
                                selectedWo.id,
                                e.target.value as ThirdPartyWorkOrderStatus
                              )
                            }
                            aria-label="Ubah status SPK"
                            className="h-9 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                          >
                            {THIRD_PARTY_WO_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        )}

                        {canManage && (
                          <button
                            type="button"
                            onClick={() => onEditWorkOrder(selectedWo)}
                            title="Edit SPK"
                            className="rounded-lg border border-zinc-200 p-2 text-slate-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}

                        {canManage &&
                          (confirmDeleteWoId === selectedWo.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteWorkOrder(selectedWo.id);
                                setConfirmDeleteWoId(null);
                              }}
                              className="h-9 rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white"
                            >
                              Hapus
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteWoId(selectedWo.id)}
                              title="Hapus SPK"
                              className="rounded-lg border border-zinc-200 p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:border-zinc-700 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          ))}
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleExportPdf(selectedWo)}
                        disabled={exportingPdfId === selectedWo.id}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 disabled:opacity-60 whitespace-nowrap"
                      >
                        <FileDown className="h-4 w-4" />
                        {exportingPdfId === selectedWo.id ? 'Membuat SPK PDF...' : 'Ekspor SPK Resmi PDF'}
                      </button>

                      {selectedWo.linkedPayableId ? (
                        <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          AP Terdaftar: {selectedWo.linkedPayableNumber || 'Linked AP'}
                        </span>
                      ) : (
                        canConvertPayable &&
                        selectedWo.status !== 'Dibatalkan' && (
                          <button
                            type="button"
                            onClick={() => onConvertToPayable(selectedWo)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-800 transition-colors hover:border-brand-500 hover:bg-brand-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
                          >
                            <Receipt className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" />
                            Konversi ke Hutang Supplier (AP)
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Progress Interactive Slider */}
                  <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                        Progres Pekerjaan Lapangan / Subkon
                      </span>
                      <span className="font-mono font-bold tabular-nums text-brand-700 dark:text-brand-400">
                        {selectedWo.progressPercent}%
                      </span>
                    </div>
                    {canManage ? (
                      <div className="mt-2 flex items-center gap-3">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={selectedWo.progressPercent}
                          onChange={(e) =>
                            onUpdateWorkOrderProgress(selectedWo.id, Number(e.target.value))
                          }
                          aria-label="Geser progres pekerjaan"
                          className="h-2 flex-1 cursor-pointer accent-brand-500"
                        />
                        {[0, 50, 100].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => onUpdateWorkOrderProgress(selectedWo.id, pct)}
                            className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-700 hover:border-brand-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-brand-500"
                          style={{ width: `${selectedWo.progressPercent}%` }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Key Metadata */}
                  <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-3">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Klien / End-User</div>
                      <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                        {selectedWo.companyId
                          ? companyMap.get(selectedWo.companyId)?.name ?? 'Umum'
                          : 'Internal PT. SKT'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Supervisor SKT</div>
                      <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                        {selectedWo.sktSupervisor || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Kontak PIC Mitra</div>
                      <div className="mt-0.5 font-mono text-zinc-900 dark:text-zinc-100">
                        {selectedWo.partnerPhone || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Tgl Terbit SPK</div>
                      <div className="mt-0.5 font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                        {selectedWo.issueDate || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Target / Selesai</div>
                      <div className="mt-0.5 font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                        {selectedWo.targetCompletionDate || '—'}
                        {selectedWo.actualCompletionDate ? ` (Selesai ${selectedWo.actualCompletionDate})` : ''}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Garansi Mitra</div>
                      <div className="mt-0.5 inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {selectedWo.warrantyMonths > 0
                          ? `${selectedWo.warrantyMonths} Bln (${selectedWo.warrantyExpiry || '—'})`
                          : 'Tanpa Garansi'}
                      </div>
                    </div>
                  </div>

                  {/* Linked Internal Module References */}
                  {(selectedWo.linkedProjectId ||
                    selectedWo.linkedTicketId ||
                    selectedWo.linkedMaintenanceId ||
                    selectedWo.linkedHandoverId ||
                    selectedWo.linkedManagedContractId) && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
                      <span className="text-slate-500 dark:text-slate-400">Tautan Modul:</span>
                      {selectedWo.linkedProjectId && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                          <ExternalLink className="h-3 w-3 text-brand-600" />
                          Project {projectMap.get(selectedWo.linkedProjectId)?.projectCode || selectedWo.linkedProjectId}
                        </span>
                      )}
                      {selectedWo.linkedTicketId && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                          Tiket {ticketMap.get(selectedWo.linkedTicketId)?.ticketNumber || selectedWo.linkedTicketId}
                        </span>
                      )}
                      {selectedWo.linkedMaintenanceId && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                          <Wrench className="h-3 w-3 text-amber-600" />
                          {maintMap.get(selectedWo.linkedMaintenanceId)?.title || 'Maintenance'}
                        </span>
                      )}
                      {selectedWo.linkedHandoverId && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                          BAST {handoverMap.get(selectedWo.linkedHandoverId)?.handoverNumber || selectedWo.linkedHandoverId}
                        </span>
                      )}
                      {selectedWo.linkedManagedContractId && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                          MSP {mspMap.get(selectedWo.linkedManagedContractId)?.contractNumber || selectedWo.linkedManagedContractId}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Scope & Deliverables */}
                  <div className="grid grid-cols-1 gap-3 border-t border-zinc-100 pt-4 sm:grid-cols-2 dark:border-zinc-800">
                    <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        Ruang Lingkup Pekerjaan (Scope of Work)
                      </div>
                      <p className="mt-1.5 whitespace-pre-line leading-relaxed text-zinc-700 dark:text-zinc-300">
                        {selectedWo.scopeOfWork || '—'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        Target Deliverables &amp; Output
                      </div>
                      <p className="mt-1.5 whitespace-pre-line leading-relaxed text-zinc-700 dark:text-zinc-300">
                        {selectedWo.deliverables || '—'}
                      </p>
                    </div>
                  </div>

                  {/* Cost Items Table */}
                  <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Rincian Biaya Jasa Subkon ({selectedWo.costItems.length} item)
                      </h3>
                      {selectedWo.pphNote && (
                        <span className="text-[11px] text-slate-500">{selectedWo.pphNote}</span>
                      )}
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                          <tr>
                            <th className="py-2 pl-3 pr-3">Uraian Pekerjaan</th>
                            <th className="py-2 pr-3 text-right">Qty</th>
                            <th className="py-2 pr-3 text-right">Harga Satuan</th>
                            <th className="py-2 pr-3 text-right">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                          {selectedWo.costItems.map((it) => (
                            <tr key={it.id}>
                              <td className="py-2 pl-3 pr-3 font-medium text-zinc-900 dark:text-zinc-100">
                                {it.description}
                              </td>
                              <td className="py-2 pr-3 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                                {it.qty} {it.unit}
                              </td>
                              <td className="py-2 pr-3 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                                {formatCurrencyIdr(it.unitCost)}
                              </td>
                              <td className="py-2 pr-3 text-right font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                                {formatCurrencyIdr(it.qty * it.unitCost)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="border-t border-zinc-200 bg-zinc-50/70 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                          <tr>
                            <td colSpan={3} className="py-1.5 pl-3 pr-3 text-right text-slate-600 dark:text-slate-400">
                              Subtotal Jasa (DPP)
                            </td>
                            <td className="py-1.5 pr-3 text-right font-mono font-medium tabular-nums">
                              {formatCurrencyIdr(selectedWo.subtotalCost)}
                            </td>
                          </tr>
                          {selectedWo.taxAmount > 0 && (
                            <tr>
                              <td colSpan={3} className="py-1 pl-3 pr-3 text-right text-slate-600 dark:text-slate-400">
                                PPN ({selectedWo.taxPercent}%)
                              </td>
                              <td className="py-1 pr-3 text-right font-mono tabular-nums">
                                {formatCurrencyIdr(selectedWo.taxAmount)}
                              </td>
                            </tr>
                          )}
                          <tr>
                            <td colSpan={3} className="py-2 pl-3 pr-3 text-right font-semibold text-zinc-900 dark:text-zinc-100">
                              Total Nilai SPK
                            </td>
                            <td className="py-2 pr-3 text-right font-mono text-sm font-bold tabular-nums text-brand-700 dark:text-brand-400">
                              {formatCurrencyIdr(selectedWo.totalCost)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                  {/* Hybrid Digital Signatures Section */}
                  <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                    <div className="mb-2.5 flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Tanda Tangan Digital SPK &amp; Verifikasi
                      </h3>
                      <span className="text-[11px] text-slate-500">
                        Otomatis dicetak pada dokumen SPK PDF + QR
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {(
                        [
                          {
                            slot: 'sktSignature' as const,
                            label: 'Pemberi Tugas (PT. SKT Global Indonesia)',
                            stamp: selectedWo.sktSignature,
                          },
                          {
                            slot: 'partnerSignature' as const,
                            label: 'Penerima Tugas (Mitra Pihak Ketiga)',
                            stamp: selectedWo.partnerSignature,
                          },
                        ] as const
                      ).map((item) => (
                        <div
                          key={item.slot}
                          className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                              {item.label}
                            </span>
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => setSignModal({ wo: selectedWo, slot: item.slot })}
                                className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-brand-700 hover:border-brand-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-brand-400"
                              >
                                <PenTool className="h-3 w-3" />
                                {item.stamp ? 'Ubah TTD' : 'Tanda Tangani'}
                              </button>
                            )}
                          </div>

                          {item.stamp ? (
                            <div className="mt-2 flex items-center gap-2.5 rounded-lg border border-zinc-200 bg-white p-2 dark:border-zinc-700 dark:bg-zinc-900">
                              <img
                                src={item.stamp.signatureDataUrl}
                                alt={item.stamp.signerName}
                                className="h-10 w-20 shrink-0 object-contain"
                              />
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                                  {item.stamp.signerName}
                                </div>
                                <div className="truncate text-[10px] text-slate-500">
                                  {item.stamp.signerRole} · {item.stamp.verificationCode}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="mt-2 rounded-lg border border-dashed border-zinc-300 px-3 py-3 text-center text-[11px] text-slate-500 dark:border-zinc-700">
                              Belum ada tanda tangan digital terpasang
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        ) : (
          /* TAB 2: DIREKTORI MITRA PIHAK KETIGA */
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredPartners.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-zinc-200 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
                <Building2 className="mx-auto h-7 w-7 text-slate-400" />
                <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Belum ada mitra jasa pihak ketiga yang cocok
                </p>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => openPartnerModal()}
                    className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                  >
                    <UserPlus className="h-4 w-4" />
                    Tambah Mitra Pihak Ketiga
                  </button>
                )}
              </div>
            ) : (
              filteredPartners.map((p) => {
                const spkCount = workOrders.filter((w) => w.partnerId === p.id).length;
                return (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                              {p.partnerCode}
                            </span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                p.isActive
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                  : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800'
                              }`}
                            >
                              {p.isActive ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </div>
                          <h3 className="mt-1 text-base font-semibold text-zinc-900 dark:text-zinc-50">
                            {p.name}
                          </h3>
                          <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                            {p.category} · {p.city || 'Indonesia'}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 text-amber-500">
                          <Star className="h-3.5 w-3.5 fill-amber-400" />
                          <span className="font-mono text-xs font-semibold">{p.rating}</span>
                        </div>
                      </div>

                      <div className="mt-3 space-y-1 border-t border-zinc-100 pt-3 text-xs text-slate-600 dark:border-zinc-800 dark:text-slate-400">
                        <div>
                          PIC: <strong className="text-zinc-900 dark:text-zinc-100">{p.picName || '—'}</strong>
                        </div>
                        <div className="font-mono">
                          Telp: {p.phone || '—'} {p.email ? `· ${p.email}` : ''}
                        </div>
                        <div>
                          SLA Respon: {p.defaultSlaHours} jam · Garansi Default: {p.defaultWarrantyMonths} bln
                        </div>
                        {p.bankAccountInfo && (
                          <div className="truncate text-[11px] text-zinc-500">
                            Rekening: {p.bankAccountInfo}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
                      <span className="font-mono tabular-nums text-slate-500">
                        {spkCount} SPK tercatat
                      </span>
                      {canManage && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPartnerModal(p)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                          {confirmDeletePartnerId === p.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeletePartner(p.id);
                                setConfirmDeletePartnerId(null);
                              }}
                              className="h-8 rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white"
                            >
                              Hapus
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePartnerId(p.id)}
                              className="rounded-lg border border-zinc-200 p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:border-zinc-700 dark:hover:bg-red-950/40"
                              title="Hapus mitra"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Signature Pad Modal for SPK */}
      {signModal && (
        <SignaturePadModal
          open={Boolean(signModal)}
          title={
            signModal.slot === 'sktSignature'
              ? `Tanda Tangan Pemberi Tugas (${signModal.wo.spkNumber})`
              : `Tanda Tangan Mitra Pihak Ketiga (${signModal.wo.spkNumber})`
          }
          subtitle={
            signModal.slot === 'sktSignature'
              ? 'Otorisasi SPK oleh Supervisor / Penanggung Jawab PT. SKT Global Indonesia.'
              : `Tanda tangan penerimaan SPK oleh ${signModal.wo.partnerName}.`
          }
          defaultSignerName={
            signModal.slot === 'sktSignature'
              ? signModal.wo.sktSignature?.signerName || signModal.wo.sktSupervisor || currentUserName
              : signModal.wo.partnerSignature?.signerName || signModal.wo.partnerPic || signModal.wo.partnerName
          }
          defaultSignerRole={
            signModal.slot === 'sktSignature' ? 'Supervisor Operasional SKT' : 'PIC Mitra Pihak Ketiga'
          }
          docNumber={signModal.wo.spkNumber}
          existingSignature={
            signModal.slot === 'sktSignature'
              ? signModal.wo.sktSignature
              : signModal.wo.partnerSignature
          }
          profileSignatureDataUrl={
            signModal.slot === 'sktSignature' ? savedUserSignatureDataUrl : undefined
          }
          onClose={() => setSignModal(null)}
          onConfirm={(stamp) => {
            onSignWorkOrder(signModal.wo.id, signModal.slot, stamp);
            setSignModal(null);
          }}
        />
      )}

      {/* Partner Add/Edit Modal */}
      {partnerModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/70 p-4 backdrop-blur-xs"
          onClick={() => setPartnerModalOpen(false)}
        >
          <form
            onSubmit={handleSavePartnerSubmit}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                {editingPartner ? `Edit Mitra: ${editingPartner.name}` : 'Tambah Mitra Jasa Pihak Ketiga'}
              </h3>
              <button
                type="button"
                onClick={() => setPartnerModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Kode Mitra *</label>
                <input
                  type="text"
                  required
                  value={pCode}
                  onChange={(e) => setPCode(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Bidang Keahlian *</label>
                <select
                  value={pCat}
                  onChange={(e) => setPCat(e.target.value as ThirdPartyCategory)}
                  className={inputCls}
                >
                  {THIRD_PARTY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Nama Mitra / Perusahaan Jasa *</label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Contoh: CV FiberNet Infrastruktur Mandiri"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Nama PIC Mitra</label>
                <input
                  type="text"
                  value={pPic}
                  onChange={(e) => setPPic(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>No. Telepon / WhatsApp</label>
                <input
                  type="text"
                  value={pPhone}
                  onChange={(e) => setPPhone(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Email Mitra</label>
                <input
                  type="email"
                  value={pEmail}
                  onChange={(e) => setPEmail(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Kota / Wilayah</label>
                <input
                  type="text"
                  value={pCity}
                  onChange={(e) => setPCity(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Alamat Lengkap</label>
                <input
                  type="text"
                  value={pAddress}
                  onChange={(e) => setPAddress(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>NPWP (Untuk PPh 23)</label>
                <input
                  type="text"
                  value={pNpwp}
                  onChange={(e) => setPNpwp(e.target.value)}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Info Rekening Transfer</label>
                <input
                  type="text"
                  value={pBank}
                  onChange={(e) => setPBank(e.target.value)}
                  placeholder="Bank · No. Rek · Atas Nama"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Default Garansi (Bulan)</label>
                <input
                  type="number"
                  min={0}
                  value={pWarranty}
                  onChange={(e) => setPWarranty(Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Target SLA Respon (Jam)</label>
                <input
                  type="number"
                  min={1}
                  value={pSla}
                  onChange={(e) => setPSla(Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className={labelCls}>Rating Performa (1–5)</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={pRating}
                  onChange={(e) => setPRating(Number(e.target.value))}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  <input
                    type="checkbox"
                    checked={pActive}
                    onChange={(e) => setPActive(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 text-brand-500"
                  />
                  Mitra Aktif untuk Penugasan SPK
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Catatan Kualifikasi Mitra</label>
                <textarea
                  rows={2}
                  value={pNotes}
                  onChange={(e) => setPNotes(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-zinc-200 bg-zinc-50 px-5 py-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
              <button
                type="button"
                onClick={() => setPartnerModalOpen(false)}
                className="h-9 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                Simpan Data Mitra
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * DEDICATED ADD / EDIT PAGE: SPK LAYANAN PIHAK KETIGA
 * ========================================================================== */
interface AddThirdPartyWorkOrderPageProps {
  initialWorkOrder: ThirdPartyWorkOrder | null;
  existingSpkNumbers: string[];
  partners: ThirdPartyPartner[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  serviceProjects: ServiceProject[];
  tickets: HelpdeskTicket[];
  maintenanceRecords: MaintenanceRecord[];
  deviceHandovers: DeviceHandover[];
  managedContracts: ManagedServiceContract[];
  defaultCompanyId: string | null;
  currentUserName: string;
  savedUserSignatureDataUrl?: string;
  onSave: (
    data: Omit<ThirdPartyWorkOrder, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onCancel: () => void;
}

export function AddThirdPartyWorkOrderPage({
  initialWorkOrder,
  existingSpkNumbers,
  partners,
  companies,
  branches,
  serviceProjects,
  tickets,
  maintenanceRecords,
  deviceHandovers,
  managedContracts,
  defaultCompanyId,
  currentUserName,
  savedUserSignatureDataUrl,
  onSave,
  onCancel,
}: AddThirdPartyWorkOrderPageProps) {
  const today = getLocalDateIso();
  const defaultSpk = formatSktDocumentNumber('SPK', today, existingSpkNumbers, 1);

  const [spkNumber, setSpkNumber] = useState(initialWorkOrder?.spkNumber || defaultSpk);
  const [isManualSpk, setIsManualSpk] = useState(Boolean(initialWorkOrder));
  const [title, setTitle] = useState(initialWorkOrder?.title || '');
  const [category, setCategory] = useState<ThirdPartyCategory>(
    initialWorkOrder?.category ?? partners[0]?.category ?? 'Instalasi Kabel & Jaringan'
  );
  const [partnerId, setPartnerId] = useState(initialWorkOrder?.partnerId ?? partners[0]?.id ?? '');
  const [partnerName, setPartnerName] = useState(
    initialWorkOrder?.partnerName ?? partners[0]?.name ?? ''
  );
  const [partnerPic, setPartnerPic] = useState(
    initialWorkOrder?.partnerPic ?? partners[0]?.picName ?? ''
  );
  const [partnerPhone, setPartnerPhone] = useState(
    initialWorkOrder?.partnerPhone ?? partners[0]?.phone ?? ''
  );

  const [companyId, setCompanyId] = useState(initialWorkOrder?.companyId ?? defaultCompanyId ?? '');
  const [branchId, setBranchId] = useState(initialWorkOrder?.branchId ?? '');
  const [linkedProjectId, setLinkedProjectId] = useState(initialWorkOrder?.linkedProjectId ?? '');
  const [linkedTicketId, setLinkedTicketId] = useState(initialWorkOrder?.linkedTicketId ?? '');
  const [linkedMaintenanceId, setLinkedMaintenanceId] = useState(
    initialWorkOrder?.linkedMaintenanceId ?? ''
  );
  const [linkedHandoverId, setLinkedHandoverId] = useState(
    initialWorkOrder?.linkedHandoverId ?? ''
  );
  const [linkedManagedContractId, setLinkedManagedContractId] = useState(
    initialWorkOrder?.linkedManagedContractId ?? ''
  );

  const [sktSupervisor, setSktSupervisor] = useState(
    initialWorkOrder?.sktSupervisor ?? currentUserName
  );
  const [issueDate, setIssueDate] = useState(initialWorkOrder?.issueDate || today);
  const [targetCompletionDate, setTargetCompletionDate] = useState(
    initialWorkOrder?.targetCompletionDate || ''
  );
  const [actualCompletionDate, setActualCompletionDate] = useState(
    initialWorkOrder?.actualCompletionDate || ''
  );
  const [status, setStatus] = useState<ThirdPartyWorkOrderStatus>(
    initialWorkOrder?.status ?? 'Diterbitkan ke Mitra'
  );
  const [progressPercent, setProgressPercent] = useState<number>(
    initialWorkOrder?.progressPercent ?? 10
  );

  const [scopeOfWork, setScopeOfWork] = useState(initialWorkOrder?.scopeOfWork ?? '');
  const [deliverables, setDeliverables] = useState(initialWorkOrder?.deliverables ?? '');

  const [costItems, setCostItems] = useState<ThirdPartyWorkOrderCostItem[]>(
    initialWorkOrder?.costItems?.length
      ? initialWorkOrder.costItems
      : [
          {
            id: generateId('spk_item'),
            description: 'Jasa Pekerjaan Subkontraktor / Mitra Teknis',
            qty: 1,
            unit: 'Paket',
            unitCost: 0,
          },
        ]
  );
  const [taxPercent, setTaxPercent] = useState<number>(initialWorkOrder?.taxPercent ?? 0);
  const [pphNote, setPphNote] = useState(
    initialWorkOrder?.pphNote ?? 'Potongan PPh 23 Jasa 2% (jika ber-NPWP) sesuai ketentuan pajak.'
  );

  const [warrantyMonths, setWarrantyMonths] = useState<number>(
    initialWorkOrder?.warrantyMonths ?? partners[0]?.defaultWarrantyMonths ?? 3
  );
  const [warrantyExpiry, setWarrantyExpiry] = useState(
    initialWorkOrder?.warrantyExpiry ||
      addMonthsToIsoDate(initialWorkOrder?.targetCompletionDate || today, 3)
  );
  const [completionNotes, setCompletionNotes] = useState(initialWorkOrder?.completionNotes ?? '');
  const [notes, setNotes] = useState(initialWorkOrder?.notes ?? '');

  const [sktSignature, setSktSignature] = useState<DigitalSignatureStamp | null>(
    initialWorkOrder?.sktSignature ?? null
  );
  const [partnerSignature, setPartnerSignature] = useState<DigitalSignatureStamp | null>(
    initialWorkOrder?.partnerSignature ?? null
  );
  const [formError, setFormError] = useState<string | null>(null);

  const companyBranches = useMemo(
    () => (companyId ? branches.filter((b) => b.companyId === companyId) : branches),
    [branches, companyId]
  );

  const subtotalCost = useMemo(
    () =>
      costItems.reduce(
        (sum, it) => sum + Math.max(0, Number(it.qty) || 0) * Math.max(0, Number(it.unitCost) || 0),
        0
      ),
    [costItems]
  );
  const taxAmount = Math.round((subtotalCost * Math.max(0, taxPercent)) / 100);
  const totalCost = subtotalCost + taxAmount;

  const handleSelectPartner = (id: string) => {
    setPartnerId(id);
    const p = partners.find((item) => item.id === id);
    if (!p) return;
    setPartnerName(p.name);
    setPartnerPic(p.picName);
    setPartnerPhone(p.phone);
    setCategory(p.category);
    setWarrantyMonths(p.defaultWarrantyMonths);
    const baseDate = actualCompletionDate || targetCompletionDate || issueDate || today;
    setWarrantyExpiry(addMonthsToIsoDate(baseDate, p.defaultWarrantyMonths));
  };

  const handleWarrantyChange = (months: number, baseDateInput?: string) => {
    const cleanMonths = Math.max(0, months);
    setWarrantyMonths(cleanMonths);
    const baseDate = baseDateInput || actualCompletionDate || targetCompletionDate || issueDate || today;
    setWarrantyExpiry(cleanMonths > 0 ? addMonthsToIsoDate(baseDate, cleanMonths) : '');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Judul pekerjaan SPK wajib diisi.');
      return;
    }
    if (!partnerName.trim()) {
      setFormError('Nama mitra pihak ketiga wajib diisi.');
      return;
    }

    const cleanedItems = costItems
      .map((it) => ({
        ...it,
        description: it.description.trim(),
        qty: Math.max(0.01, Number(it.qty) || 1),
        unit: it.unit.trim() || 'Paket',
        unitCost: Math.max(0, Number(it.unitCost) || 0),
      }))
      .filter((it) => it.description);

    if (cleanedItems.length === 0) {
      setFormError('Minimal 1 rincian biaya pekerjaan harus diisi.');
      return;
    }

    setFormError(null);
    onSave(
      {
        spkNumber: spkNumber.trim() || defaultSpk,
        title: title.trim(),
        category,
        partnerId: partnerId || null,
        partnerName: partnerName.trim(),
        partnerPic: partnerPic.trim(),
        partnerPhone: partnerPhone.trim(),
        companyId: companyId || null,
        branchId: branchId || null,
        linkedProjectId: linkedProjectId || null,
        linkedTicketId: linkedTicketId || null,
        linkedMaintenanceId: linkedMaintenanceId || null,
        linkedHandoverId: linkedHandoverId || null,
        linkedManagedContractId: linkedManagedContractId || null,
        sktSupervisor: sktSupervisor.trim(),
        issueDate: issueDate || today,
        targetCompletionDate,
        actualCompletionDate:
          status === 'Selesai' && !actualCompletionDate ? today : actualCompletionDate,
        status,
        progressPercent: status === 'Selesai' ? 100 : Math.min(100, Math.max(0, progressPercent)),
        scopeOfWork: scopeOfWork.trim(),
        deliverables: deliverables.trim(),
        costItems: cleanedItems,
        subtotalCost,
        taxPercent: Math.max(0, taxPercent),
        taxAmount,
        pphNote: pphNote.trim(),
        totalCost,
        warrantyMonths,
        warrantyExpiry,
        linkedPayableId: initialWorkOrder?.linkedPayableId ?? null,
        linkedPayableNumber: initialWorkOrder?.linkedPayableNumber ?? '',
        completionNotes: completionNotes.trim(),
        notes: notes.trim(),
        sktSignature,
        partnerSignature,
      },
      initialWorkOrder?.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 p-5 sm:p-6 lg:p-8 dark:bg-zinc-950">
      <form onSubmit={handleSubmit} className="mx-auto max-w-5xl space-y-6">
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
                {initialWorkOrder
                  ? `Edit SPK: ${initialWorkOrder.spkNumber}`
                  : 'Terbitkan SPK / Work Order Layanan Pihak Ketiga'}
              </h1>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Surat Perintah Kerja (SPK) resmi penugasan jasa subkontraktor / mitra eksternal lengkap dengan biaya, garansi, tautan project/tiket, dan tanda tangan digital.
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
              {initialWorkOrder ? 'Simpan Perubahan SPK' : 'Simpan & Terbitkan SPK'}
            </button>
          </div>
        </div>

        {formError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {formError}
          </div>
        )}

        {/* Section 1: Identitas SPK & Mitra */}
        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            1. Nomor SPK, Bidang Layanan &amp; Mitra Pihak Ketiga
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Nomor SPK *
                </label>
                {!initialWorkOrder && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsManualSpk(false);
                      setSpkNumber(formatSktDocumentNumber('SPK', issueDate || today, existingSpkNumbers, 1));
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
                value={spkNumber}
                onChange={(e) => {
                  setIsManualSpk(true);
                  setSpkNumber(e.target.value);
                }}
                className={`${inputCls} font-mono`}
              />
            </div>

            <div className="sm:col-span-5">
              <label className={labelCls}>Judul Pekerjaan Subkon / Jasa Pihak Ketiga *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Penarikan 12 Titik Kabel UTP Cat6 + Terminasi Patch Panel"
                className={inputCls}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={labelCls}>Status SPK</label>
              <select
                value={status}
                onChange={(e) => {
                  const nextStatus = e.target.value as ThirdPartyWorkOrderStatus;
                  setStatus(nextStatus);
                  if (nextStatus === 'Selesai') {
                    setProgressPercent(100);
                    if (!actualCompletionDate) setActualCompletionDate(today);
                  }
                }}
                className={inputCls}
              >
                {THIRD_PARTY_WO_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className={labelCls}>Progres (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={progressPercent}
                onChange={(e) => setProgressPercent(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className={labelCls}>Pilih Mitra Terdaftar</label>
              <select
                value={partnerId}
                onChange={(e) => handleSelectPartner(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Input Mitra Manual --</option>
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.partnerCode}] {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Nama Mitra Pelaksana *</label>
              <input
                type="text"
                required
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>PIC Mitra</label>
              <input
                type="text"
                value={partnerPic}
                onChange={(e) => setPartnerPic(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Telepon / WA Mitra</label>
              <input
                type="text"
                value={partnerPhone}
                onChange={(e) => setPartnerPhone(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className={labelCls}>Kategori Bidang Jasa</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ThirdPartyCategory)}
                className={inputCls}
              >
                {THIRD_PARTY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Supervisor / PIC SKT</label>
              <input
                type="text"
                value={sktSupervisor}
                onChange={(e) => setSktSupervisor(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Tanggal Terbit SPK</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => {
                  const next = e.target.value;
                  setIssueDate(next);
                  if (!isManualSpk && !initialWorkOrder && next) {
                    setSpkNumber(formatSktDocumentNumber('SPK', next, existingSpkNumbers, 1));
                  }
                }}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Target Selesai</label>
              <input
                type="date"
                value={targetCompletionDate}
                onChange={(e) => setTargetCompletionDate(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>
        </section>

        {/* Section 2: Tautan Klien & Modul Operasional */}
        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            2. Lokasi Klien &amp; Tautan Modul Internal (Untuk Pelacakan HPP Project)
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls}>Perusahaan Klien (Opsional)</label>
              <select
                value={companyId}
                onChange={(e) => {
                  setCompanyId(e.target.value);
                  setBranchId('');
                }}
                className={inputCls}
              >
                <option value="">Internal PT. SKT Global Indonesia</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.code}] {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Cabang / Site Penugasan</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Kantor Pusat / Umum --</option>
                {companyBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} {b.city ? `(${b.city})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Tautkan Service Project Base</label>
              <select
                value={linkedProjectId}
                onChange={(e) => setLinkedProjectId(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Tidak ditautkan ke project --</option>
                {serviceProjects
                  .filter((p) => !companyId || p.companyId === companyId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.projectCode}] {p.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className={labelCls}>Tautkan Tiket Helpdesk</label>
              <select
                value={linkedTicketId}
                onChange={(e) => setLinkedTicketId(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Tidak ada --</option>
                {tickets
                  .filter((t) => !companyId || t.companyId === companyId)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      [{t.ticketNumber}] {t.title}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Tautkan Maintenance</label>
              <select
                value={linkedMaintenanceId}
                onChange={(e) => setLinkedMaintenanceId(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Tidak ada --</option>
                {maintenanceRecords
                  .filter((m) => !companyId || m.companyId === companyId)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title} ({m.scheduledDate})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Tautkan Serah Terima (BAST)</label>
              <select
                value={linkedHandoverId}
                onChange={(e) => setLinkedHandoverId(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Tidak ada --</option>
                {deviceHandovers
                  .filter((h) => !companyId || h.companyId === companyId)
                  .map((h) => (
                    <option key={h.id} value={h.id}>
                      [{h.handoverNumber}] {h.deviceName}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Tautkan Kontrak Managed Service</label>
              <select
                value={linkedManagedContractId}
                onChange={(e) => setLinkedManagedContractId(e.target.value)}
                className={inputCls}
              >
                <option value="">-- Tidak ada --</option>
                {managedContracts
                  .filter((m) => !companyId || m.companyId === companyId)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      [{m.contractNumber}] {m.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        </section>

        {/* Section 3: Scope, Deliverables & Biaya */}
        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            3. Ruang Lingkup Pekerjaan, Deliverables &amp; Rincian Biaya Subkon
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Ruang Lingkup Pekerjaan (Scope of Work)</label>
              <textarea
                rows={4}
                value={scopeOfWork}
                onChange={(e) => setScopeOfWork(e.target.value)}
                placeholder="Jelaskan spesifikasi teknis, titik instalasi, atau lingkup modul yang dikerjakan mitra..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className={labelCls}>Target Deliverables / Hasil Serah Terima</label>
              <textarea
                rows={4}
                value={deliverables}
                onChange={(e) => setDeliverables(e.target.value)}
                placeholder="Contoh: Hasil test Fluke LAN, labeling kabel rapi, source code & dokumentasi deployment..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="space-y-2.5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Rincian Item Biaya Jasa Mitra
              </span>
              <button
                type="button"
                onClick={() =>
                  setCostItems((prev) => [
                    ...prev,
                    { id: generateId('spk_it'), description: '', qty: 1, unit: 'Paket', unitCost: 0 },
                  ])
                }
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 hover:border-brand-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Item Biaya
              </button>
            </div>

            {costItems.map((it) => (
              <div
                key={it.id}
                className="grid grid-cols-1 gap-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 sm:grid-cols-12 dark:border-zinc-800 dark:bg-zinc-950/50"
              >
                <div className="sm:col-span-5">
                  <input
                    type="text"
                    value={it.description}
                    onChange={(e) =>
                      setCostItems((prev) =>
                        prev.map((x) => (x.id === it.id ? { ...x, description: e.target.value } : x))
                      )
                    }
                    placeholder="Uraian jasa / sub-pekerjaan..."
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="number"
                    min={0.1}
                    step="any"
                    value={it.qty}
                    onChange={(e) =>
                      setCostItems((prev) =>
                        prev.map((x) => (x.id === it.id ? { ...x, qty: Number(e.target.value) || 0 } : x))
                      )
                    }
                    placeholder="Qty"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    value={it.unit}
                    onChange={(e) =>
                      setCostItems((prev) =>
                        prev.map((x) => (x.id === it.id ? { ...x, unit: e.target.value } : x))
                      )
                    }
                    placeholder="Satuan"
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="number"
                    min={0}
                    value={it.unitCost}
                    onChange={(e) =>
                      setCostItems((prev) =>
                        prev.map((x) =>
                          x.id === it.id ? { ...x, unitCost: Math.max(0, Number(e.target.value) || 0) } : x
                        )
                      )
                    }
                    placeholder="Harga"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="flex items-center justify-end sm:col-span-1">
                  <button
                    type="button"
                    disabled={costItems.length <= 1}
                    onClick={() => setCostItems((prev) => prev.filter((x) => x.id !== it.id))}
                    className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-950/30"
                    title="Hapus baris"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}

            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3">
              <div>
                <label className={labelCls}>PPN (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={taxPercent}
                  onChange={(e) => setTaxPercent(Math.max(0, Number(e.target.value) || 0))}
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Catatan Pajak / PPh 23</label>
                <input
                  type="text"
                  value={pphNote}
                  onChange={(e) => setPphNote(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-6 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
              <div>
                Subtotal: <strong className="font-mono">{formatCurrencyIdr(subtotalCost)}</strong>
              </div>
              <div>
                PPN ({taxPercent}%): <strong className="font-mono">{formatCurrencyIdr(taxAmount)}</strong>
              </div>
              <div className="text-sm font-bold text-brand-700 dark:text-brand-400">
                Total SPK: <span className="font-mono">{formatCurrencyIdr(totalCost)}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Garansi & Tanda Tangan Digital */}
        <section className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            4. Garansi Pekerjaan Mitra &amp; Tanda Tangan Digital SPK
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls}>Garansi Pekerjaan Mitra (Bulan)</label>
              <input
                type="number"
                min={0}
                value={warrantyMonths}
                onChange={(e) => handleWarrantyChange(Number(e.target.value) || 0)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Garansi Berlaku s/d</label>
              <input
                type="date"
                value={warrantyExpiry}
                onChange={(e) => setWarrantyExpiry(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Tanggal Selesai Aktual</label>
              <input
                type="date"
                value={actualCompletionDate}
                onChange={(e) => setActualCompletionDate(e.target.value)}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Catatan Verifikasi / UAT SKT</label>
              <input
                type="text"
                value={completionNotes}
                onChange={(e) => setCompletionNotes(e.target.value)}
                placeholder="Hasil uji serah terima oleh teknisi / supervisor SKT..."
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Catatan Tambahan SPK</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Syarat khusus, termin pembayaran mitra, atau aturan akses lokasi..."
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-zinc-100 pt-4 sm:grid-cols-2 dark:border-zinc-800">
            <SignatureCaptureField
              label="Tanda Tangan Pemberi Tugas (PT. SKT)"
              signerNameHint={sktSupervisor || currentUserName}
              signerRoleHint="Supervisor Operasional SKT"
              docNumber={spkNumber}
              value={sktSignature}
              profileSignatureDataUrl={savedUserSignatureDataUrl}
              onChange={setSktSignature}
            />
            <SignatureCaptureField
              label="Tanda Tangan Penerima Tugas (Mitra Pihak Ketiga)"
              signerNameHint={partnerPic || partnerName}
              signerRoleHint="PIC Mitra Jasa"
              docNumber={spkNumber}
              value={partnerSignature}
              onChange={setPartnerSignature}
            />
          </div>
        </section>
      </form>
    </div>
  );
}
