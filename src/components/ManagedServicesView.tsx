import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileDown,
  FileText,
  Globe,
  HardDrive,
  Headset,
  Mail,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  ClientBranch,
  ClientInvoice,
  CompanyEntity,
  HelpdeskTicket,
  MANAGED_SERVICE_CATEGORIES,
  MANAGED_SERVICE_CONTRACT_STATUSES,
  MaintenanceRecord,
  ManagedServiceBillingPeriod,
  ManagedServiceCategory,
  ManagedServiceContract,
  ManagedServiceContractStatus,
  ManagedServiceVisitSchedule,
  ServiceReport,
  VaultEntry,
} from '../types/vault';
import { useI18n } from '../utils/i18n';
import { formatCurrencyIdr } from '../utils/storage';
import { exportManagedServicePdf } from '../utils/managedServicePdf';
import { InlineClientFilter } from './InlineClientFilter';
import {
  ContractDigitalAssetsPanel,
  ContractProvisioningChecklistPanel,
  ContractVendorMarginCard,
  GlobalDigitalAssetsRegistryView,
} from './DigitalServiceRegistryPanels';

const STATUS_BADGE_STYLES: Record<ManagedServiceContractStatus, string> = {
  Draft:
    'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-300',
  Aktif:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  'Akan Berakhir':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
  Berakhir:
    'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300',
  Diperpanjang:
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300',
};

const BILLING_STATUS_STYLES: Record<ManagedServiceBillingPeriod['status'], string> = {
  'Menunggu Penagihan':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
  'Invoice Terbit':
    'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300',
  Lunas:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
};

const VISIT_STATUS_STYLES: Record<ManagedServiceVisitSchedule['status'], string> = {
  Terjadwal:
    'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-300',
  Selesai:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  'Dijadwalkan Ulang':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
};

function getMonthlyEquivalentFee(contract: ManagedServiceContract): number {
  const fee = Math.max(0, contract.recurringFee || 0);
  switch (contract.billingCycle) {
    case 'Bulanan':
      return fee;
    case 'Triwulan':
      return Math.round(fee / 3);
    case 'Semester':
      return Math.round(fee / 6);
    case 'Tahunan':
      return Math.round(fee / 12);
    case 'Termin Project + Retainer':
      return fee;
  }
}

function getDaysRemaining(endDate: string): number | null {
  if (!endDate) return null;
  const end = new Date(`${endDate}T23:59:59`);
  if (Number.isNaN(end.getTime())) return null;
  return Math.ceil((end.getTime() - Date.now()) / 86400000);
}

function getCategoryIcon(cat: ManagedServiceCategory) {
  switch (cat) {
    case 'Email Server Bisnis':
      return Mail;
    case 'Website & Enterprise Web':
      return Globe;
    case 'Custom Sistem & ERP':
      return ClipboardCheck;
    case 'Cloud & Infrastruktur Server':
      return Server;
    case 'Jaringan & Keamanan Siber':
      return ShieldAlert;
    default:
      return Wrench;
  }
}

interface ManagedServicesViewProps {
  contracts: ManagedServiceContract[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  entries: VaultEntry[];
  tickets: HelpdeskTicket[];
  maintenanceRecords: MaintenanceRecord[];
  serviceReports: ServiceReport[];
  invoices: ClientInvoice[];
  activeCompanyId?: string;
  onChangeActiveCompany?: (companyId: string) => void;
  canManage: boolean;
  canUpdateOps: boolean;
  canConvertBilling: boolean;
  canSeeMargin?: boolean;
  actorName?: string;
  onPatchContract?: (contractId: string, patch: Partial<ManagedServiceContract>) => void;
  onAddNew: () => void;
  onEdit: (contract: ManagedServiceContract) => void;
  onRenew: (contract: ManagedServiceContract) => void;
  onDelete: (contractId: string) => void;
  onMarkVisitDone: (contractId: string, visitId: string) => void;
  onCreateMaintenanceFromVisit: (
    contract: ManagedServiceContract,
    visit: ManagedServiceVisitSchedule
  ) => void;
  onCreateBaitFromVisit: (
    contract: ManagedServiceContract,
    visit: ManagedServiceVisitSchedule
  ) => void;
  onCreateInvoiceFromBilling: (
    contract: ManagedServiceContract,
    period: ManagedServiceBillingPeriod
  ) => void;
  onCreateTicketForContract: (contract: ManagedServiceContract) => void;
}

export function ManagedServicesView({
  contracts,
  companies,
  branches,
  entries,
  tickets,
  maintenanceRecords,
  serviceReports,
  invoices,
  activeCompanyId = 'all',
  onChangeActiveCompany,
  canManage,
  canUpdateOps,
  canConvertBilling,
  canSeeMargin = false,
  actorName = '',
  onPatchContract,
  onAddNew,
  onEdit,
  onRenew,
  onDelete,
  onMarkVisitDone,
  onCreateMaintenanceFromVisit,
  onCreateBaitFromVisit,
  onCreateInvoiceFromBilling,
  onCreateTicketForContract,
}: ManagedServicesViewProps) {
  const [search, setSearch] = useState('');
  const { t } = useI18n();
  const [viewMode, setViewMode] = useState<'contracts' | 'registry'>('contracts');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(contracts[0]?.id ?? null);
  const [activeTab, setActiveTab] = useState<
    'overview' | 'digital' | 'checklist' | 'visits' | 'billing' | 'tickets'
  >('overview');
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);
  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);
  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const invoiceMap = useMemo(() => new Map(invoices.map((i) => [i.id, i])), [invoices]);
  const maintenanceMap = useMemo(
    () => new Map(maintenanceRecords.map((m) => [m.id, m])),
    [maintenanceRecords]
  );
  const reportMap = useMemo(
    () => new Map(serviceReports.map((r) => [r.id, r])),
    [serviceReports]
  );

  const currentMonthPrefix = new Date().toISOString().slice(0, 7);

  const filteredContracts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contracts.filter((c) => {
      if (categoryFilter !== 'all' && c.serviceCategory !== categoryFilter) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      const cmp = c.companyId ? companyMap.get(c.companyId)?.name ?? '' : '';
      return (
        c.contractNumber.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.serviceCategory.toLowerCase().includes(q) ||
        cmp.toLowerCase().includes(q) ||
        c.technicalSpecs.domainOrUrl.toLowerCase().includes(q) ||
        c.technicalSpecs.serverOrHostingInfo.toLowerCase().includes(q)
      );
    });
  }, [contracts, categoryFilter, statusFilter, search, companyMap]);

  const selectedContract = useMemo(() => {
    if (filteredContracts.length === 0) return null;
    return filteredContracts.find((c) => c.id === selectedId) ?? filteredContracts[0];
  }, [filteredContracts, selectedId]);

  const kpis = useMemo(() => {
    const activeContracts = contracts.filter(
      (c) => c.status === 'Aktif' || c.status === 'Akan Berakhir'
    );
    const activeClientCount = new Set(
      activeContracts.map((c) => c.companyId).filter(Boolean)
    ).size;
    const mrr = activeContracts.reduce((sum, c) => sum + getMonthlyEquivalentFee(c), 0);

    const attentionCount = contracts.filter((c) => {
      if (c.status === 'Akan Berakhir' || c.status === 'Berakhir') return true;
      const sslOrDomDays = getDaysRemaining(c.technicalSpecs.sslOrDomainExpiry);
      if (sslOrDomDays !== null && sslOrDomDays <= 30) return true;
      return (c.digitalAssets || []).some((a) => {
        if (a.status === 'Dibatalkan') return false;
        const d = getDaysRemaining(a.expiryDate);
        return d !== null && d <= 30;
      });
    }).length;

    const pendingVisitsThisMonth = contracts.reduce(
      (sum, c) =>
        sum +
        c.visitSchedules.filter(
          (v) => v.status === 'Terjadwal' && v.scheduledDate.startsWith(currentMonthPrefix)
        ).length,
      0
    );
    const pendingBillings = contracts.reduce(
      (sum, c) =>
        sum + c.billingSchedules.filter((b) => b.status === 'Menunggu Penagihan').length,
      0
    );

    return {
      activeCount: activeContracts.length,
      activeClientCount,
      mrr,
      attentionCount,
      pendingVisitsThisMonth,
      pendingBillings,
    };
  }, [contracts, currentMonthPrefix]);

  const selectedTickets = useMemo(() => {
    if (!selectedContract) return [];
    return tickets.filter((t) => t.managedContractId === selectedContract.id);
  }, [tickets, selectedContract]);

  const selectedMonthTickets = useMemo(
    () =>
      selectedTickets.filter((t) =>
        (t.createdAt || '').slice(0, 7) === currentMonthPrefix
      ),
    [selectedTickets, currentMonthPrefix]
  );

  const selectedMonthVisitsDone = useMemo(() => {
    if (!selectedContract) return 0;
    return selectedContract.visitSchedules.filter(
      (v) =>
        v.status === 'Selesai' && v.scheduledDate.startsWith(currentMonthPrefix)
    ).length;
  }, [selectedContract, currentMonthPrefix]);

  const selectedAssets = useMemo(() => {
    if (!selectedContract) return [];
    return (selectedContract.technicalSpecs.managedAssetIds || [])
      .map((id) => entryMap.get(id))
      .filter((e): e is VaultEntry => Boolean(e));
  }, [selectedContract, entryMap]);

  const handleDownloadPdf = async (contract: ManagedServiceContract) => {
    setExportingPdfId(contract.id);
    try {
      const cmp = contract.companyId ? companyMap.get(contract.companyId) ?? null : null;
      const branch = contract.branchId ? branchMap.get(contract.branchId) ?? null : null;
      const contractAssets = (contract.technicalSpecs.managedAssetIds || [])
        .map((id) => entryMap.get(id))
        .filter((e): e is VaultEntry => Boolean(e));
      const contractTickets = tickets.filter(
        (t) =>
          t.managedContractId === contract.id &&
          (t.createdAt || '').slice(0, 7) === currentMonthPrefix
      );
      const visitsDoneMonth = contract.visitSchedules.filter(
        (v) => v.status === 'Selesai' && v.scheduledDate.startsWith(currentMonthPrefix)
      ).length;

      await exportManagedServicePdf(contract, {
        company: cmp,
        branch,
        assets: contractAssets,
        usedTicketsThisMonth: contractTickets.length,
        usedVisitsThisMonth: visitsDoneMonth,
      });
    } finally {
      setExportingPdfId(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1440px] space-y-5 p-5 sm:p-6 lg:p-8">
        {/* Header & Primary Action */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs font-medium text-brand-700 dark:text-brand-400">
              {t('Operasional IT & Layanan Berkelanjutan', 'IT Operations & Recurring Services')}
            </div>
            <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Kontrak Managed Service & Layanan SKT', 'Managed Service Contracts')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Kelola kontrak IT Maintenance, Email Server Bisnis, Website, Custom Sistem, Cloud & Jaringan lengkap dengan jadwal tagihan otomatis, pemeliharaan rutin, SLA, dan kuota tiket.',
                'Manage IT Maintenance, Business Email, Website, Custom Systems, Cloud & Network contracts with recurring billing schedules, routine visits, SLA, and ticket quotas.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex h-10 items-center rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setViewMode('contracts')}
                className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'contracts'
                    ? 'bg-zinc-900 text-white dark:bg-brand-500/20 dark:text-brand-300'
                    : 'text-slate-600 hover:text-zinc-900 dark:text-slate-400 dark:hover:text-zinc-100'
                }`}
              >
                {t('Daftar Kontrak', 'Contracts')}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('registry')}
                className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'registry'
                    ? 'bg-zinc-900 text-white dark:bg-brand-500/20 dark:text-brand-300'
                    : 'text-slate-600 hover:text-zinc-900 dark:text-slate-400 dark:hover:text-zinc-100'
                }`}
              >
                {t('Registry Domain & SSL', 'Domain & SSL Registry')}
              </button>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={onAddNew}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Buat Kontrak Managed Service
              </button>
            )}
          </div>
        </div>

        {viewMode === 'registry' ? (
          <GlobalDigitalAssetsRegistryView
            contracts={contracts}
            companies={companies}
            canSeeMargin={canSeeMargin}
            onSelectContract={(contractId) => {
              setSelectedId(contractId);
              setActiveTab('digital');
              setViewMode('contracts');
            }}
          />
        ) : (
        <>
        {/* 4 KPI Strip */}
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>Kontrak Aktif</span>
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {kpis.activeCount}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {kpis.activeClientCount} perusahaan klien terlindungi
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>Nilai Recurring / Bulan</span>
              <Receipt className="h-4 w-4 text-brand-700 dark:text-brand-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(kpis.mrr)}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Estimasi MRR pra-pajak berjalan
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>Jatuh Tempo &amp; Domain/SSL</span>
              <AlertTriangle
                className={`h-4 w-4 ${
                  kpis.attentionCount > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {kpis.attentionCount}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Kontrak / SSL / domain &le; 30 hari
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>Jadwal &amp; Tagihan Tertunda</span>
              <CalendarClock className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {kpis.pendingVisitsThisMonth} / {kpis.pendingBillings}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Kunjungan bulan ini / periode siap tagih
            </div>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-900">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(
                'Cari nomor kontrak, judul layanan, klien, domain, atau URL...',
                'Search contract #, service title, client, domain, or URL...'
              )}
              className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-9 pr-3 text-xs text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
            />
          </div>

          <InlineClientFilter
            companies={companies}
            value={activeCompanyId}
            onChange={onChangeActiveCompany}
            className="h-9"
          />

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label={t('Filter kategori layanan', 'Filter service category')}
            className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
          >
            <option value="all">{t(`Semua Kategori (${contracts.length})`, `All Categories (${contracts.length})`)}</option>
            {MANAGED_SERVICE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label={t('Filter status kontrak', 'Filter contract status')}
            className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
          >
            <option value="all">{t('Semua Status', 'All Statuses')}</option>
            {MANAGED_SERVICE_CONTRACT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {/* Master-Detail Grid */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Contract List */}
          <div className="space-y-2.5 lg:col-span-4">
            {filteredContracts.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-slate-400">
                {t(
                  'Belum ada kontrak Managed Service yang sesuai filter.',
                  'No Managed Service contracts match the current filters.'
                )}
              </div>
            ) : (
              filteredContracts.map((c) => {
                const isSelected = selectedContract?.id === c.id;
                const cmp = c.companyId ? companyMap.get(c.companyId) : null;
                const CatIcon = getCategoryIcon(c.serviceCategory);
                const daysLeft = getDaysRemaining(c.endDate);

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                      isSelected
                        ? 'border-brand-500 bg-white ring-1 ring-brand-500/30 dark:border-brand-500 dark:bg-zinc-900'
                        : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400">
                        {c.contractNumber}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE_STYLES[c.status]}`}
                      >
                        {c.status}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-start gap-2">
                      <CatIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {c.title}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-400">
                          {cmp ? cmp.name : 'Tanpa Perusahaan'} · {c.serviceCategory}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-2.5 text-xs dark:border-zinc-800">
                      <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatCurrencyIdr(c.recurringFee)}
                        <span className="font-sans text-[11px] font-normal text-slate-500">
                          {' '}
                          / {c.billingCycle}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                        {daysLeft !== null && daysLeft >= 0
                          ? `Sisa ${daysLeft} hr`
                          : c.endDate}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right: 4-Tab Contract Inspector */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 lg:col-span-8 dark:border-zinc-800 dark:bg-zinc-900">
            {!selectedContract ? (
              <div className="flex h-64 items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                Pilih salah satu kontrak di sebelah kiri untuk melihat rincian layanan, tagihan, dan pemeliharaan.
              </div>
            ) : (
              <div className="space-y-5">
                {/* Contract Header */}
                <div className="flex flex-col gap-4 border-b border-zinc-200 pb-4 sm:flex-row sm:items-start sm:justify-between dark:border-zinc-800">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                        {selectedContract.contractNumber}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE_STYLES[selectedContract.status]}`}
                      >
                        {selectedContract.status}
                      </span>
                      <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                        {selectedContract.serviceCategory}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                      {selectedContract.title}
                    </h2>
                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      Klien:{' '}
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {selectedContract.companyId
                          ? companyMap.get(selectedContract.companyId)?.name ?? '—'
                          : '—'}
                      </span>
                      {selectedContract.branchId && branchMap.get(selectedContract.branchId)
                        ? ` · Cabang ${branchMap.get(selectedContract.branchId)?.name}`
                        : ''}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={exportingPdfId === selectedContract.id}
                      onClick={() => handleDownloadPdf(selectedContract)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <FileDown className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" />
                      {exportingPdfId === selectedContract.id ? 'Membuat PDF...' : 'PDF Ringkasan'}
                    </button>

                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => onRenew(selectedContract)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          <RefreshCw className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          Perpanjang
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(selectedContract)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        {confirmDeleteId === selectedContract.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDelete(selectedContract.id);
                                setConfirmDeleteId(null);
                              }}
                              className="inline-flex h-9 items-center rounded-xl bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700"
                            >
                              Ya, Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex h-9 items-center rounded-xl border border-zinc-200 px-2.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(selectedContract.id)}
                            aria-label="Hapus kontrak"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 text-slate-500 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-zinc-700 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Inspector Tabs */}
                <div className="flex flex-wrap gap-1.5 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                  {[
                    { id: 'overview', label: 'Ringkasan & Cakupan' },
                    {
                      id: 'digital',
                      label: `Domain, Hosting & Email (${selectedContract.digitalAssets?.length ?? 0})`,
                    },
                    {
                      id: 'checklist',
                      label: `Checklist Go-Live (${(selectedContract.provisioningChecklist || []).filter((x) => x.completed).length}/${selectedContract.provisioningChecklist?.length ?? 0})`,
                    },
                    {
                      id: 'visits',
                      label: `Pemeliharaan & Kunjungan (${selectedContract.visitSchedules.length})`,
                    },
                    {
                      id: 'billing',
                      label: `Jadwal Tagihan & Invoice (${selectedContract.billingSchedules.length})`,
                    },
                    {
                      id: 'tickets',
                      label: `Tiket & SLA (${selectedTickets.length})`,
                    },
                  ].map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() =>
                          setActiveTab(
                            tab.id as
                              | 'overview'
                              | 'digital'
                              | 'checklist'
                              | 'visits'
                              | 'billing'
                              | 'tickets'
                          )
                        }
                        className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-zinc-900 text-white dark:bg-brand-500/20 dark:text-brand-300'
                            : 'text-slate-600 hover:bg-zinc-100 dark:text-slate-400 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* TAB 1: RINGKASAN & CAKUPAN */}
                {activeTab === 'overview' && (
                  <div className="space-y-5">
                    {canSeeMargin && (
                      <ContractVendorMarginCard
                        contract={selectedContract}
                        canManage={canManage}
                        onSaveBaseCost={(annualBaseVendorCost) =>
                          onPatchContract?.(selectedContract.id, {
                            vendorCostEstimate: annualBaseVendorCost,
                          })
                        }
                      />
                    )}
                    {/* Metadata Grid */}
                    <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-xs sm:grid-cols-3 dark:border-zinc-800 dark:bg-zinc-950/50">
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Periode Kontrak</div>
                        <div className="mt-0.5 font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {selectedContract.startDate} s/d {selectedContract.endDate}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Nilai Recurring (DPP)</div>
                        <div className="mt-0.5 font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {formatCurrencyIdr(selectedContract.recurringFee)} / {selectedContract.billingCycle}
                          {selectedContract.taxPercent > 0 ? ` (+PPN ${selectedContract.taxPercent}%)` : ''}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Mode &amp; Frekuensi</div>
                        <div className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
                          {selectedContract.serviceMode} · {selectedContract.maintenanceFrequency}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">PIC Klien</div>
                        <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                          {selectedContract.clientPic || '—'}
                          {selectedContract.clientPhone ? ` (${selectedContract.clientPhone})` : ''}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">PIC Teknisi / Tim SKT</div>
                        <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                          {selectedContract.assignedLead || '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Target SLA &amp; Kuota</div>
                        <div className="mt-0.5 font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                          Respon {selectedContract.slaResponseHours}j / Solusi{' '}
                          {selectedContract.slaResolutionHours}j · {selectedContract.monthlyTicketQuota} tiket/bln
                        </div>
                      </div>
                    </div>

                    {/* Technical Specs */}
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Spesifikasi Teknis &amp; Lingkungan Layanan
                      </h3>
                      <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {selectedContract.technicalSpecs.domainOrUrl && (
                          <div className="rounded-xl border border-zinc-200 px-3.5 py-2.5 text-xs dark:border-zinc-800">
                            <div className="text-slate-500 dark:text-slate-400">Domain / URL Layanan</div>
                            <div className="mt-0.5 truncate font-mono font-semibold text-brand-700 dark:text-brand-400">
                              {selectedContract.technicalSpecs.domainOrUrl}
                            </div>
                          </div>
                        )}
                        {selectedContract.technicalSpecs.serverOrHostingInfo && (
                          <div className="rounded-xl border border-zinc-200 px-3.5 py-2.5 text-xs dark:border-zinc-800">
                            <div className="text-slate-500 dark:text-slate-400">Spesifikasi Server / Cakupan</div>
                            <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                              {selectedContract.technicalSpecs.serverOrHostingInfo}
                            </div>
                          </div>
                        )}
                        {(selectedContract.technicalSpecs.emailAccountQuota ||
                          selectedContract.technicalSpecs.storageQuota) && (
                          <div className="rounded-xl border border-zinc-200 px-3.5 py-2.5 text-xs dark:border-zinc-800">
                            <div className="text-slate-500 dark:text-slate-400">Kapasitas Akun &amp; Storage</div>
                            <div className="mt-0.5 font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                              {[
                                selectedContract.technicalSpecs.emailAccountQuota,
                                selectedContract.technicalSpecs.storageQuota,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </div>
                        )}
                        {selectedContract.technicalSpecs.sslOrDomainExpiry && (
                          <div className="rounded-xl border border-zinc-200 px-3.5 py-2.5 text-xs dark:border-zinc-800">
                            <div className="text-slate-500 dark:text-slate-400">Masa Berlaku Domain / SSL</div>
                            <div className="mt-0.5 font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                              {selectedContract.technicalSpecs.sslOrDomainExpiry}
                            </div>
                          </div>
                        )}
                        {selectedContract.technicalSpecs.backupSchedule && (
                          <div className="rounded-xl border border-zinc-200 px-3.5 py-2.5 text-xs dark:border-zinc-800">
                            <div className="text-slate-500 dark:text-slate-400">Kebijakan Backup</div>
                            <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                              {selectedContract.technicalSpecs.backupSchedule}
                            </div>
                          </div>
                        )}
                        {selectedContract.technicalSpecs.applicationModules && (
                          <div className="rounded-xl border border-zinc-200 px-3.5 py-2.5 text-xs sm:col-span-2 dark:border-zinc-800">
                            <div className="text-slate-500 dark:text-slate-400">Modul Sistem / Aplikasi Terkelola</div>
                            <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                              {selectedContract.technicalSpecs.applicationModules}
                            </div>
                          </div>
                        )}
                      </div>
                      {selectedContract.supportWindow && (
                        <p className="mt-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/50 dark:text-zinc-300">
                          Jam Dukungan: {selectedContract.supportWindow}
                        </p>
                      )}
                    </div>

                    {/* Catalog Line Items */}
                    {selectedContract.catalogLineItems.length > 0 && (
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          Rincian Paket &amp; SKU Layanan ({selectedContract.catalogLineItems.length})
                        </h3>
                        <div className="mt-2 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-zinc-50 text-slate-600 dark:bg-zinc-950 dark:text-slate-400">
                              <tr>
                                <th className="px-3 py-2 font-medium">Layanan / SKU</th>
                                <th className="px-3 py-2 font-medium text-right">Qty</th>
                                <th className="px-3 py-2 font-medium text-right">Harga Satuan</th>
                                <th className="px-3 py-2 font-medium text-right">Subtotal</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                              {selectedContract.catalogLineItems.map((it) => (
                                <tr key={it.id}>
                                  <td className="px-3 py-2">
                                    <div className="font-medium text-zinc-900 dark:text-zinc-100">
                                      {it.name}
                                    </div>
                                    {it.sku && (
                                      <div className="font-mono text-[11px] text-slate-500">
                                        {it.sku}
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                                    {it.qty} {it.unit}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                                    {formatCurrencyIdr(it.unitPrice)}
                                  </td>
                                  <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                                    {formatCurrencyIdr(it.qty * it.unitPrice)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Managed Vault Assets */}
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Aset &amp; Infrastruktur Terkelola ({selectedAssets.length})
                      </h3>
                      {selectedAssets.length === 0 ? (
                        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                          Tidak ada aset perangkat Vault yang ditautkan langsung (layanan berbasis sistem/cloud).
                        </p>
                      ) : (
                        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {selectedAssets.map((asset) => (
                            <div
                              key={asset.id}
                              className="flex items-start gap-2.5 rounded-xl border border-zinc-200 px-3 py-2.5 text-xs dark:border-zinc-800"
                            >
                              <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-brand-700 dark:text-brand-400" />
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                                  {asset.name}
                                </div>
                                <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                  {asset.subType}
                                  {asset.host ? ` · ${asset.host}` : ''}
                                  {asset.assetTag ? ` · ${asset.assetTag}` : ''}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Terms */}
                    {selectedContract.termsAndConditions && (
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          Ketentuan Kontrak &amp; SLA
                        </h3>
                        <p className="mt-1.5 whitespace-pre-line rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 text-xs leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/50 dark:text-zinc-300">
                          {selectedContract.termsAndConditions}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB: DOMAIN, HOSTING, SSL & EMAIL */}
                {activeTab === 'digital' && (
                  <ContractDigitalAssetsPanel
                    contract={selectedContract}
                    canEdit={canManage || canUpdateOps}
                    canSeeMargin={canSeeMargin}
                    onUpdateAssets={(nextAssets) =>
                      onPatchContract?.(selectedContract.id, { digitalAssets: nextAssets })
                    }
                  />
                )}

                {/* TAB: CHECKLIST PROVISIONING & GO-LIVE */}
                {activeTab === 'checklist' && (
                  <ContractProvisioningChecklistPanel
                    contract={selectedContract}
                    canUpdateOps={canManage || canUpdateOps}
                    actorName={actorName}
                    onUpdateChecklist={(nextList) =>
                      onPatchContract?.(selectedContract.id, {
                        provisioningChecklist: nextList,
                      })
                    }
                  />
                )}

                {/* TAB 2: PEMELIHARAAN & KUNJUNGAN RUTIN */}
                {activeTab === 'visits' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          Jadwal Kunjungan On-Site &amp; Audit Remote
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Frekuensi {selectedContract.maintenanceFrequency} · Kuota{' '}
                          {selectedContract.monthlyVisitQuota}x/bulan · Terlaksana bulan ini:{' '}
                          <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                            {selectedMonthVisitsDone}
                          </span>
                        </p>
                      </div>
                    </div>

                    {selectedContract.visitSchedules.length === 0 ? (
                      <div className="rounded-xl border border-zinc-200 p-6 text-center text-xs text-slate-500 dark:border-zinc-800 dark:text-slate-400">
                        Belum ada jadwal kunjungan rutin (layanan bersifat Remote / On-Demand).
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-zinc-50 text-slate-600 dark:bg-zinc-950 dark:text-slate-400">
                            <tr>
                              <th className="px-3 py-2.5 font-medium">No. Agenda</th>
                              <th className="px-3 py-2.5 font-medium">Tanggal</th>
                              <th className="px-3 py-2.5 font-medium">Aktivitas &amp; Mode</th>
                              <th className="px-3 py-2.5 font-medium">Status</th>
                              <th className="px-3 py-2.5 font-medium">Dokumen Terkait</th>
                              {canUpdateOps && (
                                <th className="px-3 py-2.5 font-medium text-right">Aksi Cepat</th>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                            {selectedContract.visitSchedules.map((v) => {
                              const linkedMaint = v.linkedMaintenanceId
                                ? maintenanceMap.get(v.linkedMaintenanceId)
                                : undefined;
                              const linkedBait = v.linkedReportId
                                ? reportMap.get(v.linkedReportId)
                                : undefined;
                              return (
                                <tr key={v.id}>
                                  <td className="px-3 py-2.5 font-mono font-medium text-zinc-900 dark:text-zinc-100">
                                    {v.visitNumber}
                                  </td>
                                  <td className="px-3 py-2.5 font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                                    {v.scheduledDate}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <div className="font-medium text-zinc-900 dark:text-zinc-100">
                                      {v.visitType}
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                      Mode {v.deliveryMode}
                                      {v.assignedTechnician ? ` · ${v.assignedTechnician}` : ''}
                                    </div>
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <span
                                      className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${VISIT_STATUS_STYLES[v.status]}`}
                                    >
                                      {v.status}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5 text-[11px]">
                                    <div className="space-y-0.5">
                                      {linkedMaint ? (
                                        <div className="text-sky-700 dark:text-sky-400">
                                          Maint: {linkedMaint.status}
                                        </div>
                                      ) : null}
                                      {linkedBait ? (
                                        <div className="font-mono text-emerald-700 dark:text-emerald-400">
                                          BAIT: {linkedBait.reportNumber}
                                        </div>
                                      ) : null}
                                      {!linkedMaint && !linkedBait && (
                                        <span className="text-slate-400">—</span>
                                      )}
                                    </div>
                                  </td>
                                  {canUpdateOps && (
                                    <td className="px-3 py-2.5 text-right">
                                      <div className="flex flex-wrap justify-end gap-1.5">
                                        {v.status !== 'Selesai' && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onMarkVisitDone(selectedContract.id, v.id)
                                            }
                                            className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                                          >
                                            <CheckCircle2 className="h-3 w-3" />
                                            Selesai
                                          </button>
                                        )}
                                        {!linkedMaint && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onCreateMaintenanceFromVisit(selectedContract, v)
                                            }
                                            className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                                          >
                                            <Wrench className="h-3 w-3" />
                                            Maintenance
                                          </button>
                                        )}
                                        {!linkedBait && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onCreateBaitFromVisit(selectedContract, v)
                                            }
                                            className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                                          >
                                            <FileText className="h-3 w-3" />
                                            Buat BAIT
                                          </button>
                                        )}
                                      </div>
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 3: JADWAL TAGIHAN & INVOICE */}
                {activeTab === 'billing' && (
                  <div className="space-y-3">
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        Jadwal Tagihan Berulang &amp; Konversi ke Invoice
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Skema {selectedContract.billingCycle} · Status periode otomatis sinkron saat invoice diterbitkan atau dilunasi.
                      </p>
                    </div>

                    {selectedContract.billingSchedules.length === 0 ? (
                      <div className="rounded-xl border border-zinc-200 p-6 text-center text-xs text-slate-500 dark:border-zinc-800 dark:text-slate-400">
                        Belum ada jadwal periode tagihan pada kontrak ini.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-zinc-50 text-slate-600 dark:bg-zinc-950 dark:text-slate-400">
                            <tr>
                              <th className="px-3 py-2.5 font-medium">Periode Tagihan</th>
                              <th className="px-3 py-2.5 font-medium">Tgl Tagih / Tempo</th>
                              <th className="px-3 py-2.5 font-medium text-right">Total (incl. PPN)</th>
                              <th className="px-3 py-2.5 font-medium">Status</th>
                              <th className="px-3 py-2.5 font-medium">No. Invoice</th>
                              {canConvertBilling && (
                                <th className="px-3 py-2.5 font-medium text-right">Aksi</th>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                            {selectedContract.billingSchedules.map((period) => {
                              const linkedInv = period.invoiceId
                                ? invoiceMap.get(period.invoiceId)
                                : undefined;
                              const canCreateInv =
                                canConvertBilling &&
                                (!period.invoiceId ||
                                  !linkedInv ||
                                  linkedInv.status === 'Dibatalkan');
                              return (
                                <tr key={period.id}>
                                  <td className="px-3 py-2.5 font-medium text-zinc-900 dark:text-zinc-100">
                                    {period.periodLabel}
                                  </td>
                                  <td className="px-3 py-2.5 font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                                    {period.billingDate} → {period.dueDate}
                                  </td>
                                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                                    {formatCurrencyIdr(period.amount)}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <span
                                      className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${BILLING_STATUS_STYLES[period.status]}`}
                                    >
                                      {period.status}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5 font-mono text-zinc-700 dark:text-zinc-300">
                                    {linkedInv ? (
                                      <div>
                                        <div className="font-semibold text-brand-700 dark:text-brand-400">
                                          {linkedInv.invoiceNumber}
                                        </div>
                                        <div className="font-sans text-[11px] text-slate-500">
                                          {linkedInv.status}
                                        </div>
                                      </div>
                                    ) : period.invoiceNumber ? (
                                      period.invoiceNumber
                                    ) : (
                                      <span className="font-sans text-slate-400">Belum terbit</span>
                                    )}
                                  </td>
                                  {canConvertBilling && (
                                    <td className="px-3 py-2.5 text-right">
                                      {canCreateInv ? (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onCreateInvoiceFromBilling(selectedContract, period)
                                          }
                                          className="inline-flex h-7 items-center gap-1 rounded-lg bg-brand-500 px-2.5 text-[11px] font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
                                        >
                                          <FileCheck2 className="h-3 w-3" />
                                          Buat Invoice
                                        </button>
                                      ) : (
                                        <span className="text-[11px] text-slate-400">
                                          Terkait Invoice
                                        </span>
                                      )}
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 4: TIKET & KUOTA SLA */}
                {activeTab === 'tickets' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
                        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                          <span>Kuota Tiket Support Bulan Ini</span>
                          <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {selectedMonthTickets.length} / {selectedContract.monthlyTicketQuota}
                          </span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                          <div
                            className={`h-full rounded-full ${
                              selectedContract.monthlyTicketQuota > 0 &&
                              selectedMonthTickets.length > selectedContract.monthlyTicketQuota
                                ? 'bg-red-500'
                                : 'bg-brand-500'
                            }`}
                            style={{
                              width: `${
                                selectedContract.monthlyTicketQuota > 0
                                  ? Math.min(
                                      100,
                                      Math.round(
                                        (selectedMonthTickets.length /
                                          selectedContract.monthlyTicketQuota) *
                                          100
                                      )
                                    )
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                        {selectedContract.overageNote && (
                          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                            Overage: {selectedContract.overageNote}
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
                        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                          <span>Kuota Kunjungan / Audit Bulan Ini</span>
                          <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {selectedMonthVisitsDone} / {selectedContract.monthlyVisitQuota}
                          </span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{
                              width: `${
                                selectedContract.monthlyVisitQuota > 0
                                  ? Math.min(
                                      100,
                                      Math.round(
                                        (selectedMonthVisitsDone /
                                          selectedContract.monthlyVisitQuota) *
                                          100
                                      )
                                    )
                                  : 0
                              }%`,
                            }}
                          />
                        </div>
                        <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                          SLA Respon {selectedContract.slaResponseHours} jam · Penyelesaian{' '}
                          {selectedContract.slaResolutionHours} jam
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        Daftar Tiket Terkait Kontrak ({selectedTickets.length})
                      </h3>
                      {canUpdateOps && (
                        <button
                          type="button"
                          onClick={() => onCreateTicketForContract(selectedContract)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-brand-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                        >
                          <Headset className="h-3.5 w-3.5" />
                          Buat Tiket Kontrak
                        </button>
                      )}
                    </div>

                    {selectedTickets.length === 0 ? (
                      <div className="rounded-xl border border-zinc-200 p-6 text-center text-xs text-slate-500 dark:border-zinc-800 dark:text-slate-400">
                        Belum ada tiket helpdesk yang ditautkan ke kontrak ini.
                      </div>
                    ) : (
                      <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                        {selectedTickets.map((t) => (
                          <div
                            key={t.id}
                            className="flex flex-col gap-1 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                                  {t.ticketNumber}
                                </span>
                                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                                  {t.title}
                                </span>
                              </div>
                              <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                                {t.category} · Prioritas {t.priority} · Pemohon {t.requesterName || '—'}
                              </div>
                            </div>
                            <div className="shrink-0 font-semibold text-zinc-700 dark:text-zinc-300">
                              {t.status}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
