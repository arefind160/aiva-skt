import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CalendarClock,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Folder,
  FolderKanban,
  Headset,
  KeyRound,
  Laptop,
  Moon,
  Plus,
  Search,
  Server,
  ShieldCheck,
  Star,
  Sun,
  Terminal,
  Users,
} from 'lucide-react';
import type { UserRole } from '../types/auth';
import {
  AssetStatus,
  AttendanceCorrectionRequest,
  AttendanceRecord,
  ClientInvoice,
  ClientQuotation,
  CompanyEntity,
  DeviceHandover,
  EntryCategory,
  FinanceAccount,
  FinanceTransaction,
  FinanceTransfer,
  HelpdeskTicket,
  InvoicePaymentConfirmation,
  LeaveRequest,
  MaintenanceRecord,
  ManagedServiceContract,
  OvertimeRequest,
  PurchaseRequest,
  STATUS_OPTIONS,
  ServiceProject,
  ServiceReport,
  SparePartItem,
  SupplierPayable,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  VaultEntry,
  VaultFolder,
  VendorContract,
} from '../types/vault';
import { computeAccountLedgers } from '../utils/financeHelpers';
import { useI18n } from '../utils/i18n';
import { canAccessPage } from '../utils/rbac';
import { buildConnectionString, formatCurrencyIdr, getLocalDateIso } from '../utils/storage';
import { EntryTypeIcon } from './EntryTypeIcon';
import { AppPage } from './SystemSidebar';
import { InlineClientFilter } from './InlineClientFilter';

interface InventorySummaryViewProps {
  currentUserRole?: UserRole;
  entries: VaultEntry[];
  folders: VaultFolder[];
  companies?: CompanyEntity[];
  activeCompanyId?: string;
  onChangeActiveCompany?: (companyId: string) => void;
  spareParts?: SparePartItem[];
  maintenanceRecords?: MaintenanceRecord[];
  serviceProjects?: ServiceProject[];
  serviceReports?: ServiceReport[];
  deviceHandovers?: DeviceHandover[];
  vendorContracts?: VendorContract[];
  managedContracts?: ManagedServiceContract[];
  helpdeskTickets?: HelpdeskTicket[];
  clientInvoices?: ClientInvoice[];
  clientQuotations?: ClientQuotation[];
  paymentConfirmations?: InvoicePaymentConfirmation[];
  purchaseRequests?: PurchaseRequest[];
  financeTransactions?: FinanceTransaction[];
  financeAccounts?: FinanceAccount[];
  financeTransfers?: FinanceTransfer[];
  supplierPayables?: SupplierPayable[];
  attendanceRecords?: AttendanceRecord[];
  leaveRequests?: LeaveRequest[];
  attendanceCorrections?: AttendanceCorrectionRequest[];
  overtimeRequests?: OvertimeRequest[];
  vaultUpdatedAt: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSelectEntryAndOpen: (entry: VaultEntry) => void;
  onOpenCategoryInVault: (category: EntryCategory) => void;
  onOpenFolderInVault: (folderId: string) => void;
  onOpenVaultDirectory: () => void;
  onAddNew: () => void;
  onNavigatePage?: (page: AppPage) => void;
}

const CATEGORY_COLORS: Record<EntryCategory, string> = {
  session: '#E3B81C',
  asset: '#0284C7',
  credential: '#0D9488',
  network: '#EA580C',
  license: '#64748B',
};

const STATUS_BAR_COLORS: Record<AssetStatus, string> = {
  Aktif: 'bg-emerald-600 dark:bg-emerald-500',
  Maintenance: 'bg-amber-500 dark:bg-amber-400',
  Cadangan: 'bg-sky-600 dark:bg-sky-500',
  Nonaktif: 'bg-zinc-400 dark:bg-zinc-600',
};

function getDaysRemaining(dateStr: string): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr).getTime();
  if (Number.isNaN(target)) return null;
  const todayStr = getLocalDateIso();
  const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
  return Math.round((target - todayMs) / 86400000);
}

function getLastSixMonthKeys(locale: 'id-ID' | 'en-US'): { key: string; label: string }[] {
  const now = new Date();
  const result: { key: string; label: string }[] = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    result.push({
      key: `${yyyy}-${mm}`,
      label: d.toLocaleDateString(locale, { month: 'short' }),
    });
  }
  return result;
}

function formatCompactIdr(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}M`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}rb`;
  return `${sign}${abs}`;
}

type ActionQueueGroup = 'all' | 'ops' | 'finance' | 'hr';
type ScheduleFilter = 'all' | 'warranty' | 'contract' | 'ops';

interface ActionQueueItem {
  id: string;
  group: Exclude<ActionQueueGroup, 'all'>;
  severity: 'critical' | 'warning' | 'info';
  code: string;
  title: string;
  meta: string;
  severityLabel: string;
  targetPage: AppPage;
}

interface ScheduleItem {
  id: string;
  kind: Exclude<ScheduleFilter, 'all'>;
  title: string;
  code: string;
  pic: string;
  date: string;
  days: number;
  kindLabel: string;
  entry?: VaultEntry;
  targetPage?: AppPage;
}

export function InventorySummaryView({
  currentUserRole = 'admin',
  entries,
  folders,
  companies = [],
  activeCompanyId = 'all',
  onChangeActiveCompany,
  spareParts = [],
  maintenanceRecords = [],
  serviceProjects = [],
  serviceReports = [],
  deviceHandovers = [],
  vendorContracts = [],
  managedContracts = [],
  helpdeskTickets = [],
  clientInvoices = [],
  clientQuotations = [],
  paymentConfirmations = [],
  purchaseRequests = [],
  financeTransactions = [],
  financeAccounts = [],
  financeTransfers = [],
  supplierPayables = [],
  attendanceRecords = [],
  leaveRequests = [],
  attendanceCorrections = [],
  overtimeRequests = [],
  vaultUpdatedAt,
  theme,
  onToggleTheme,
  onSelectEntryAndOpen,
  onOpenCategoryInVault,
  onOpenFolderInVault,
  onOpenVaultDirectory,
  onAddNew,
  onNavigatePage,
}: InventorySummaryViewProps) {
  const { isEn, locale, t, getCategoryLabel, getStatusLabel } = useI18n();
  const [quickQuery, setQuickQuery] = useState('');
  const [hoveredCat, setHoveredCat] = useState<EntryCategory | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [actionGroup, setActionGroup] = useState<ActionQueueGroup>('all');
  const [scheduleFilter, setScheduleFilter] = useState<ScheduleFilter>('all');
  const [hoveredMonthKey, setHoveredMonthKey] = useState<string | null>(null);
  const [hoveredFinMonthKey, setHoveredFinMonthKey] = useState<string | null>(null);

  const todayStr = getLocalDateIso();
  const canSeeFinance = canAccessPage(currentUserRole, 'fin_overview') || canAccessPage(currentUserRole, 'fin_invoices');
  const canSeeHr = currentUserRole === 'admin' || currentUserRole === 'hr';
  const canSeeVaultCreds = canAccessPage(currentUserRole, 'data_all');

  const activeCompany = useMemo(
    () => (activeCompanyId === 'all' ? null : companies.find((c) => c.id === activeCompanyId) ?? null),
    [companies, activeCompanyId]
  );

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);
  const folderMap = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);

  // Core KPI Calculations
  const openTickets = useMemo(
    () => helpdeskTickets.filter((tk) => tk.status !== 'Selesai' && tk.status !== 'Ditutup'),
    [helpdeskTickets]
  );
  const urgentTickets = useMemo(
    () => openTickets.filter((tk) => tk.priority === 'Kritis' || tk.priority === 'Tinggi'),
    [openTickets]
  );
  const overdueSlaTickets = useMemo(
    () => openTickets.filter((tk) => Boolean(tk.slaDueDate) && tk.slaDueDate < todayStr),
    [openTickets, todayStr]
  );

  const activeProjects = useMemo(
    () => serviceProjects.filter((p) => p.status !== 'Selesai' && p.status !== 'Ditunda'),
    [serviceProjects]
  );
  const avgProjectPct = useMemo(() => {
    const withTasks = activeProjects.filter((p) => p.tasks.length > 0);
    if (withTasks.length === 0) return 0;
    const sum = withTasks.reduce((acc, p) => {
      const done = p.tasks.filter((tk) => tk.done).length;
      return acc + (done / p.tasks.length) * 100;
    }, 0);
    return Math.round(sum / withTasks.length);
  }, [activeProjects]);

  const activeMaintRecords = useMemo(
    () => maintenanceRecords.filter((m) => m.status === 'Terjadwal' || m.status === 'Proses'),
    [maintenanceRecords]
  );

  const activeHandovers = useMemo(
    () => deviceHandovers.filter((h) => h.status !== 'Dikembalikan ke Klien'),
    [deviceHandovers]
  );
  const overdueHandovers = useMemo(
    () =>
      activeHandovers.filter(
        (h) => Boolean(h.expectedReturnDate) && h.expectedReturnDate < todayStr
      ),
    [activeHandovers, todayStr]
  );

  const lowStockParts = useMemo(
    () => spareParts.filter((p) => p.stockQty <= p.minStock),
    [spareParts]
  );

  const activeAssetCount = entries.filter((e) => e.status === 'Aktif').length;
  const activePct = entries.length > 0 ? Math.round((activeAssetCount / entries.length) * 100) : 0;

  // Finance Metrics
  const financeMetrics = useMemo(() => {
    const unpaidInvoices = clientInvoices.filter(
      (i) => i.status !== 'Draft' && i.status !== 'Dibatalkan' && i.status !== 'Lunas'
    );
    const totalUnpaidAr = unpaidInvoices.reduce(
      (sum, i) => sum + Math.max(0, i.totalAmount - i.paidAmount),
      0
    );
    const overdueInvoices = unpaidInvoices.filter(
      (i) => i.status === 'Jatuh Tempo' || (Boolean(i.dueDate) && i.dueDate < todayStr)
    );
    const pendingConf = paymentConfirmations.filter((c) => c.status === 'Menunggu Verifikasi');
    const pendingPr = purchaseRequests.filter(
      (pr) => pr.status === 'Menunggu Approval Admin' || pr.status === 'Menunggu Approval Finance'
    );
    const ledgers = computeAccountLedgers(
      financeAccounts,
      financeTransactions,
      financeTransfers,
      supplierPayables,
      companies
    );
    const totalCash = ledgers.reduce((sum, l) => sum + l.currentBalance, 0);
    const activeQuotes = clientQuotations.filter((q) => q.status === 'Dikirim ke Klien').length;
    return {
      unpaidCount: unpaidInvoices.length,
      totalUnpaidAr,
      overdueCount: overdueInvoices.length,
      pendingConfCount: pendingConf.length,
      pendingPrCount: pendingPr.length,
      totalCash,
      activeQuotes,
    };
  }, [
    clientInvoices,
    paymentConfirmations,
    purchaseRequests,
    financeAccounts,
    financeTransactions,
    financeTransfers,
    supplierPayables,
    companies,
    clientQuotations,
    todayStr,
  ]);

  // HR Metrics
  const hrMetrics = useMemo(() => {
    const todayRows = attendanceRecords.filter((r) => r.date === todayStr);
    const activeNow = todayRows.filter((r) => !r.checkOutAt).length;
    const wfoCount = todayRows.filter((r) => r.workMode === 'WFO (Kantor)').length;
    const wfhCount = todayRows.filter((r) => r.workMode === 'WFH / Remote').length;
    const onSiteCount = todayRows.filter((r) => r.workMode === 'On-Site Klien').length;
    const lateCount = todayRows.filter((r) => Boolean(r.isLate || r.status === 'Terlambat')).length;
    const staleOpen = attendanceRecords.filter((r) => !r.checkOutAt && r.date < todayStr).length;
    const pendingLeave = leaveRequests.filter((l) => l.status === 'Diajukan').length;
    const pendingCorr = attendanceCorrections.filter((c) => c.status === 'Diajukan').length;
    const pendingOt = overtimeRequests.filter((o) => o.status === 'Diajukan').length;
    return {
      todayTotal: todayRows.length,
      activeNow,
      wfoCount,
      wfhCount,
      onSiteCount,
      lateCount,
      staleOpen,
      pendingLeave,
      pendingCorr,
      pendingOt,
      totalApprovals: pendingLeave + pendingCorr + pendingOt,
    };
  }, [attendanceRecords, leaveRequests, attendanceCorrections, overtimeRequests, todayStr]);

  // 6-Month Operational Trend Chart Data
  const monthKeys = useMemo(() => getLastSixMonthKeys(locale), [locale]);
  const opsTrend = useMemo(() => {
    return monthKeys.map(({ key, label }) => {
      const createdTickets = helpdeskTickets.filter((tk) => (tk.createdAt || '').slice(0, 7) === key).length;
      const resolvedTickets = helpdeskTickets.filter(
        (tk) =>
          (tk.status === 'Selesai' || tk.status === 'Ditutup') &&
          (tk.resolvedAt || tk.updatedAt || '').slice(0, 7) === key
      ).length;
      const completedMaint = maintenanceRecords.filter(
        (m) => m.status === 'Selesai' && (m.completedDate || m.scheduledDate || '').slice(0, 7) === key
      ).length;
      const reports = serviceReports.filter(
        (r) => (r.workEndDate || r.workStartDate || '').slice(0, 7) === key
      ).length;
      return {
        key,
        label,
        createdTickets,
        resolvedTickets,
        workDone: completedMaint + reports,
      };
    });
  }, [monthKeys, helpdeskTickets, maintenanceRecords, serviceReports]);

  const hasOpsTrendData = useMemo(
    () => opsTrend.some((m) => m.createdTickets > 0 || m.resolvedTickets > 0 || m.workDone > 0),
    [opsTrend]
  );
  const maxOpsBar = useMemo(
    () =>
      Math.max(
        4,
        ...opsTrend.flatMap((m) => [m.createdTickets, m.resolvedTickets, m.workDone])
      ),
    [opsTrend]
  );

  // 6-Month Cash Flow Chart Data (Admin/Finance)
  const cashFlowTrend = useMemo(() => {
    return monthKeys.map(({ key, label }) => {
      const inTx = financeTransactions
        .filter(
          (tx) =>
            (tx.transactionDate || '').slice(0, 7) === key &&
            tx.type === 'Pemasukan / Tagihan Klien'
        )
        .reduce((s, tx) => s + tx.totalAmount, 0);
      const outTx = financeTransactions
        .filter(
          (tx) =>
            (tx.transactionDate || '').slice(0, 7) === key &&
            tx.type !== 'Pemasukan / Tagihan Klien'
        )
        .reduce((s, tx) => s + tx.totalAmount, 0);
      return { key, label, cashIn: inTx, cashOut: outTx };
    });
  }, [monthKeys, financeTransactions]);

  const hasCashFlowData = useMemo(
    () => cashFlowTrend.some((m) => m.cashIn > 0 || m.cashOut > 0),
    [cashFlowTrend]
  );
  const maxCashBar = useMemo(
    () => Math.max(1_000_000, ...cashFlowTrend.flatMap((m) => [m.cashIn, m.cashOut])),
    [cashFlowTrend]
  );
  const totalCashIn6m = cashFlowTrend.reduce((s, m) => s + m.cashIn, 0);
  const totalCashOut6m = cashFlowTrend.reduce((s, m) => s + m.cashOut, 0);

  // Unified Action Queue
  const actionQueue = useMemo(() => {
    const items: ActionQueueItem[] = [];

    if (canAccessPage(currentUserRole, 'hd_tickets')) {
      for (const tk of urgentTickets.slice(0, 5)) {
        const isOverdue = Boolean(tk.slaDueDate) && tk.slaDueDate < todayStr;
        items.push({
          id: `tk-${tk.id}`,
          group: 'ops',
          severity: tk.priority === 'Kritis' || isOverdue ? 'critical' : 'warning',
          code: tk.ticketNumber,
          title: tk.title,
          meta: `${tk.companyId ? companyMap.get(tk.companyId) ?? 'Klien' : 'Internal'} · ${tk.priority}${tk.slaDueDate ? ` · SLA ${tk.slaDueDate}` : ''}`,
          severityLabel: isOverdue ? t('SLA Lewat', 'SLA Overdue') : getStatusLabel(tk.status),
          targetPage: 'hd_tickets',
        });
      }
    }

    if (canAccessPage(currentUserRole, 'device_handovers')) {
      for (const h of overdueHandovers.slice(0, 3)) {
        items.push({
          id: `ho-${h.id}`,
          group: 'ops',
          severity: 'critical',
          code: h.handoverNumber,
          title: `${h.deviceName} (${h.brandModel || h.deviceCategory})`,
          meta: `${t('Est. kembali', 'Est. return')} ${h.expectedReturnDate} · ${h.technicianName || '-'}`,
          severityLabel: t('Lewat Tempo', 'Overdue'),
          targetPage: 'device_handovers',
        });
      }
    }

    if (canAccessPage(currentUserRole, 'service_reports')) {
      const pendingReports = serviceReports.filter(
        (r) => r.status === 'Draft' || (r.status === 'Final / Siap Kirim' && !r.clientSignature)
      );
      for (const rep of pendingReports.slice(0, 3)) {
        items.push({
          id: `sr-${rep.id}`,
          group: 'ops',
          severity: 'info',
          code: rep.reportNumber,
          title: rep.title,
          meta: `${rep.companyId ? companyMap.get(rep.companyId) ?? 'Klien' : 'Internal'} · ${rep.technician || '-'}`,
          severityLabel:
            rep.status === 'Draft'
              ? t('Draft BAIT', 'Draft Report')
              : t('Menunggu TTD', 'Awaiting Sign'),
          targetPage: 'service_reports',
        });
      }
    }

    if (canAccessPage(currentUserRole, 'inv_stock')) {
      for (const sp of lowStockParts.slice(0, 3)) {
        items.push({
          id: `sp-${sp.id}`,
          group: 'ops',
          severity: sp.stockQty === 0 ? 'critical' : 'warning',
          code: sp.partCode,
          title: sp.name,
          meta: `${t('Stok', 'Stock')}: ${sp.stockQty} / min ${sp.minStock} ${sp.unit}`,
          severityLabel: sp.stockQty === 0 ? t('Stok Habis', 'Out of Stock') : t('Stok Menipis', 'Low Stock'),
          targetPage: 'inv_stock',
        });
      }
    }

    if (canAccessPage(currentUserRole, 'fin_invoices')) {
      const overdueInvs = clientInvoices.filter(
        (i) =>
          i.status !== 'Draft' &&
          i.status !== 'Dibatalkan' &&
          i.status !== 'Lunas' &&
          (i.status === 'Jatuh Tempo' || (Boolean(i.dueDate) && i.dueDate < todayStr))
      );
      for (const inv of overdueInvs.slice(0, 4)) {
        items.push({
          id: `inv-${inv.id}`,
          group: 'finance',
          severity: 'critical',
          code: inv.invoiceNumber,
          title: inv.title,
          meta: `${formatCurrencyIdr(Math.max(0, inv.totalAmount - inv.paidAmount))} · ${t('Jatuh tempo', 'Due')} ${inv.dueDate}`,
          severityLabel: t('Jatuh Tempo', 'Overdue'),
          targetPage: 'fin_invoices',
        });
      }
      for (const conf of paymentConfirmations.filter((c) => c.status === 'Menunggu Verifikasi').slice(0, 3)) {
        items.push({
          id: `conf-${conf.id}`,
          group: 'finance',
          severity: 'warning',
          code: conf.invoiceNumber,
          title: t('Konfirmasi Pembayaran Klien', 'Client Payment Confirmation'),
          meta: `${formatCurrencyIdr(conf.amount)} · ${conf.submittedByName || '-'}`,
          severityLabel: t('Cek Bayar', 'Verify'),
          targetPage: 'fin_invoices',
        });
      }
    }

    if (canAccessPage(currentUserRole, 'com_purchase_requests')) {
      for (const pr of purchaseRequests
        .filter((p) => p.status === 'Menunggu Approval Admin' || p.status === 'Menunggu Approval Finance')
        .slice(0, 4)) {
        items.push({
          id: `pr-${pr.id}`,
          group: 'finance',
          severity: pr.urgency === 'Kritis' ? 'critical' : 'warning',
          code: pr.prNumber,
          title: pr.purpose || pr.departmentOrScope,
          meta: `${pr.requesterName} · ${formatCurrencyIdr(pr.totalEstimate)}`,
          severityLabel:
            pr.status === 'Menunggu Approval Admin'
              ? t('Approval Admin', 'Admin Approval')
              : t('Approval Finance', 'Finance Approval'),
          targetPage: 'com_purchase_requests',
        });
      }
    }

    if (canSeeHr) {
      for (const lr of leaveRequests.filter((l) => l.status === 'Diajukan').slice(0, 3)) {
        items.push({
          id: `lv-${lr.id}`,
          group: 'hr',
          severity: 'warning',
          code: lr.requestNumber,
          title: `${lr.employeeName} · ${lr.leaveType}`,
          meta: `${lr.startDate} s/d ${lr.endDate} (${lr.totalDays} ${t('hari', 'd')})`,
          severityLabel: t('Approval Cuti', 'Leave Approval'),
          targetPage: 'hris_leave',
        });
      }
      for (const ot of overtimeRequests.filter((o) => o.status === 'Diajukan').slice(0, 2)) {
        items.push({
          id: `ot-${ot.id}`,
          group: 'hr',
          severity: 'info',
          code: ot.requestNumber,
          title: `${ot.employeeName} · ${t('Lembur', 'Overtime')}`,
          meta: `${ot.date} · ${ot.durationHours} ${t('jam', 'hr')}`,
          severityLabel: t('Approval Lembur', 'OT Approval'),
          targetPage: 'hris_leave',
        });
      }
      for (const corr of attendanceCorrections.filter((c) => c.status === 'Diajukan').slice(0, 2)) {
        items.push({
          id: `ac-${corr.id}`,
          group: 'hr',
          severity: 'info',
          code: corr.requestNumber,
          title: `${corr.employeeName} · ${t('Koreksi Absen', 'Attendance Fix')}`,
          meta: `${corr.date} · ${corr.requestedCheckIn}–${corr.requestedCheckOut}`,
          severityLabel: t('Cek Koreksi', 'Review'),
          targetPage: 'hris_leave',
        });
      }
      if (hrMetrics.staleOpen > 0) {
        items.push({
          id: 'hr-stale',
          group: 'hr',
          severity: 'warning',
          code: 'ABSEN',
          title: t(
            `${hrMetrics.staleOpen} shift hari lalu belum Check-Out`,
            `${hrMetrics.staleOpen} previous-day shift(s) still open`
          ),
          meta: t('Periksa dan tutup shift secara administratif', 'Review and close shift administratively'),
          severityLabel: t('Lupa Check-Out', 'Missed Out'),
          targetPage: 'hris_attendance',
        });
      }
    }

    const severityRank = { critical: 0, warning: 1, info: 2 };
    return items.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
  }, [
    currentUserRole,
    urgentTickets,
    overdueHandovers,
    serviceReports,
    lowStockParts,
    clientInvoices,
    paymentConfirmations,
    purchaseRequests,
    canSeeHr,
    leaveRequests,
    overtimeRequests,
    attendanceCorrections,
    hrMetrics.staleOpen,
    todayStr,
    companyMap,
    t,
    getStatusLabel,
  ]);

  const filteredActionQueue = useMemo(
    () => (actionGroup === 'all' ? actionQueue : actionQueue.filter((i) => i.group === actionGroup)),
    [actionQueue, actionGroup]
  );

  // Unified Upcoming Schedule (Warranties, Contracts, Maintenance, Projects)
  const scheduleItems = useMemo(() => {
    const list: ScheduleItem[] = [];

    for (const e of entries) {
      const days = getDaysRemaining(e.warrantyExpiry);
      if (days !== null && days <= 180) {
        list.push({
          id: `war-${e.id}`,
          kind: 'warranty',
          title: e.name,
          code: e.assetTag || e.subType,
          pic: e.assignedTo || folderMap.get(e.folderId ?? '') || '—',
          date: e.warrantyExpiry,
          days,
          kindLabel: t('Garansi / Lisensi', 'Warranty / License'),
          entry: e,
        });
      }
    }

    for (const mc of managedContracts) {
      if (mc.status === 'Berakhir' || mc.status === 'Diperpanjang') continue;
      const days = getDaysRemaining(mc.endDate);
      if (days !== null && days <= 180) {
        list.push({
          id: `msp-${mc.id}`,
          kind: 'contract',
          title: mc.title,
          code: mc.contractNumber,
          pic: mc.assignedLead || mc.clientPic || '—',
          date: mc.endDate,
          days,
          kindLabel: 'Managed Service',
          targetPage: 'managed_services',
        });
      }
    }

    for (const vc of vendorContracts) {
      if (vc.status === 'Berakhir') continue;
      const days = getDaysRemaining(vc.endDate);
      if (days !== null && days <= 180) {
        list.push({
          id: `vc-${vc.id}`,
          kind: 'contract',
          title: vc.serviceTitle,
          code: vc.contractCode,
          pic: vc.vendorName || '—',
          date: vc.endDate,
          days,
          kindLabel: t('Kontrak Vendor', 'Vendor Contract'),
          targetPage: 'hd_contracts',
        });
      }
    }

    for (const m of activeMaintRecords) {
      const days = getDaysRemaining(m.scheduledDate);
      if (days !== null && days <= 90) {
        list.push({
          id: `mnt-${m.id}`,
          kind: 'ops',
          title: m.title,
          code: m.maintenanceType,
          pic: m.technician || '—',
          date: m.scheduledDate,
          days,
          kindLabel: 'Maintenance',
          targetPage: 'maintenance',
        });
      }
    }

    for (const p of activeProjects) {
      const days = getDaysRemaining(p.dueDate);
      if (days !== null && days <= 90) {
        list.push({
          id: `prj-${p.id}`,
          kind: 'ops',
          title: p.title,
          code: p.projectCode,
          pic: p.leadTechnician || '—',
          date: p.dueDate,
          days,
          kindLabel: t('Deadline Proyek', 'Project Due'),
          targetPage: 'projects',
        });
      }
    }

    return list.sort((a, b) => a.days - b.days);
  }, [entries, managedContracts, vendorContracts, activeMaintRecords, activeProjects, folderMap, t]);

  const filteredSchedule = useMemo(
    () => (scheduleFilter === 'all' ? scheduleItems : scheduleItems.filter((s) => s.kind === scheduleFilter)),
    [scheduleItems, scheduleFilter]
  );

  // Pinned entries & quick search
  const pinnedEntries = useMemo(() => {
    const favs = entries.filter((e) => e.favorite);
    return favs.length > 0 ? favs.slice(0, 6) : entries.slice(0, 4);
  }, [entries]);

  const quickResults = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    return entries
      .filter((e) =>
        [e.name, e.host, e.assetTag, e.serialNumber, e.username, e.assignedTo, e.subType]
          .join(' ')
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 5);
  }, [entries, quickQuery]);

  // SVG Donut Geometry
  const categoryStats = useMemo(() => {
    const total = entries.length;
    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    let cumulative = 0;

    return (['session', 'asset', 'credential', 'network', 'license'] as EntryCategory[]).map((cat) => {
      const count = entries.filter((e) => e.category === cat).length;
      const pct = total > 0 ? count / total : 0;
      const dashLength = pct * circumference;
      const dashOffset = -cumulative * circumference;
      cumulative += pct;
      return {
        cat,
        label: getCategoryLabel(cat),
        count,
        pct: Math.round(pct * 100),
        color: CATEGORY_COLORS[cat],
        dashLength,
        dashOffset,
        circumference,
      };
    });
  }, [entries, getCategoryLabel]);

  const lastUpdatedText = useMemo(() => {
    const d = new Date(vaultUpdatedAt);
    if (Number.isNaN(d.getTime())) return t('Tersimpan lokal', 'Saved locally');
    return d.toLocaleString(locale, {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [vaultUpdatedAt, locale, t]);

  const handleCopy = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    });
  };

  const dashboardHeading = useMemo(() => {
    if (currentUserRole === 'technician') {
      return t('Pusat Operasional Teknisi', 'Technician Operations Hub');
    }
    if (currentUserRole === 'hr') {
      return t('Dashboard HR & Operasional', 'HR & Operations Dashboard');
    }
    if (currentUserRole === 'staff_admin') {
      return t('Dashboard Administrasi & Layanan', 'Admin & Service Dashboard');
    }
    return t('Dashboard Eksekutif & Operasional', 'Executive & Operations Dashboard');
  }, [currentUserRole, t]);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        {/* Command Header */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>
                {activeCompany
                  ? `${t('Entitas Aktif:', 'Active Entity:')} ${activeCompany.name}`
                  : t('Semua Entitas Perusahaan', 'All Client Entities')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {companies.length} {t('Klien', 'Clients')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {entries.length} {t('Aset & Entri', 'Assets & Entries')}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t('Diperbarui', 'Updated')} {lastUpdatedText}
              </span>
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50">
              {dashboardHeading}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <InlineClientFilter
              companies={companies}
              value={activeCompanyId}
              onChange={onChangeActiveCompany}
            />
            {canSeeVaultCreds && (
              <div className="relative min-w-[230px] flex-1 sm:w-68 sm:flex-none">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder={t(
                    'Cari cepat IP, server, asset tag...',
                    'Quick search IP, server, tag...'
                  )}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white pr-3 pl-9 text-xs text-zinc-900 placeholder-zinc-400 transition-colors focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500"
                />

                {quickQuery.trim() && (
                  <div className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                    {quickResults.length === 0 ? (
                      <div className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {t('Tidak ada entri cocok dengan', 'No matches for')} &ldquo;{quickQuery}&rdquo;
                      </div>
                    ) : (
                      <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                        {quickResults.map((res) => (
                          <button
                            key={res.id}
                            type="button"
                            onClick={() => {
                              setQuickQuery('');
                              onSelectEntryAndOpen(res);
                            }}
                            className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <EntryTypeIcon
                                category={res.category}
                                subType={res.subType}
                                className="h-4 w-4 shrink-0 text-brand-700 dark:text-brand-400"
                              />
                              <div className="min-w-0">
                                <div className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                                  {res.name}
                                </div>
                                <div className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                  {res.host || res.assetTag || res.subType}
                                </div>
                              </div>
                            </div>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={t('Ubah tema tampilan', 'Toggle display theme')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              <span className="hidden sm:inline">
                {theme === 'light' ? t('Gelap', 'Dark') : t('Terang', 'Light')}
              </span>
            </button>

            {canSeeVaultCreds && (
              <button
                type="button"
                onClick={onOpenVaultDirectory}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {t('Direktori Aset', 'Asset Directory')}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Layer 1: Smart Role-Adaptive KPI Grid (6 balanced cards on xl) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* Card 1: Projects & Maintenance */}
          <button
            type="button"
            onClick={() => onNavigatePage?.('projects')}
            className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 text-left transition-colors hover:border-brand-500/80 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-500/60"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {t('Proyek & Maintenance Aktif', 'Active Projects & Maintenance')}
              </span>
              <FolderKanban className="h-4 w-4 text-brand-700 dark:text-brand-400" />
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                {activeProjects.length + activeMaintRecords.length}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {t(
                  `${activeProjects.length} proyek · ${activeMaintRecords.length} maint`,
                  `${activeProjects.length} proj · ${activeMaintRecords.length} maint`
                )}
              </span>
            </div>
            <div className="mt-3 space-y-1.5 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
              <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>{t('Rata-rata progres tugas', 'Avg task progress')}</span>
                <span className="font-mono font-semibold tabular-nums text-zinc-800 dark:text-zinc-200">
                  {avgProjectPct}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-brand-500"
                  style={{ width: `${avgProjectPct}%` }}
                />
              </div>
            </div>
          </button>

          {/* Card 2: Helpdesk & SLA */}
          <button
            type="button"
            onClick={() => onNavigatePage?.('hd_tickets')}
            className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 text-left transition-colors hover:border-brand-500/80 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-500/60"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {t('Tiket Helpdesk & SLA', 'Helpdesk Tickets & SLA')}
              </span>
              <Headset className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span
                className={`font-mono text-3xl font-bold tabular-nums ${
                  overdueSlaTickets.length > 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-zinc-900 dark:text-zinc-50'
                }`}
              >
                {openTickets.length}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {t(`dari ${helpdeskTickets.length} total`, `of ${helpdeskTickets.length} total`)}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-zinc-100 pt-2.5 text-[11px] dark:border-zinc-800">
              <span
                className={
                  urgentTickets.length > 0
                    ? 'font-semibold text-amber-700 dark:text-amber-400'
                    : 'text-slate-500 dark:text-slate-400'
                }
              >
                {urgentTickets.length} {t('prioritas tinggi/kritis', 'high/critical')}
              </span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span
                className={
                  overdueSlaTickets.length > 0
                    ? 'font-semibold text-red-600 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }
              >
                {overdueSlaTickets.length > 0
                  ? `${overdueSlaTickets.length} ${t('lewat SLA', 'SLA overdue')}`
                  : t('SLA aman', 'SLA on track')}
              </span>
            </div>
          </button>

          {/* Card 3: Finance Summary (Admin/Finance) OR Workshop Handover */}
          {canSeeFinance ? (
            <button
              type="button"
              onClick={() => onNavigatePage?.('fin_invoices')}
              className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 text-left transition-colors hover:border-brand-500/80 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-500/60"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('Piutang Belum Lunas & Kas', 'Unpaid Receivables & Cash')}
                </span>
                <Coins className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-bold tabular-nums text-zinc-900 sm:text-[26px] dark:text-zinc-50">
                  {formatCurrencyIdr(financeMetrics.totalUnpaidAr)}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-zinc-100 pt-2.5 text-[11px] dark:border-zinc-800">
                <span className="tabular-nums text-slate-600 dark:text-slate-300">
                  {t('Kas:', 'Cash:')} {formatCompactIdr(financeMetrics.totalCash)}
                </span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span
                  className={
                    financeMetrics.overdueCount > 0
                      ? 'font-semibold text-red-600 dark:text-red-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {financeMetrics.overdueCount} {t('jatuh tempo', 'overdue')}
                </span>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigatePage?.('device_handovers')}
              className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 text-left transition-colors hover:border-brand-500/80 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-500/60"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('Unit di Workshop', 'Units in Workshop')}
                </span>
                <Laptop className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              </div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                  {activeHandovers.length}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {t('unit aktif dibawa', 'active units held')}
                </span>
              </div>
              <div className="mt-3 border-t border-zinc-100 pt-2.5 text-[11px] dark:border-zinc-800">
                <span
                  className={
                    overdueHandovers.length > 0
                      ? 'font-semibold text-red-600 dark:text-red-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }
                >
                  {overdueHandovers.length > 0
                    ? `${overdueHandovers.length} ${t('melewati estimasi kembali', 'past return date')}`
                    : t('Semua sesuai jadwal kembali', 'All within return schedule')}
                </span>
              </div>
            </button>
          )}

          {/* Card 4: Asset Readiness & Stock */}
          <button
            type="button"
            onClick={() => onNavigatePage?.('inv_stock')}
            className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 text-left transition-colors hover:border-brand-500/80 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-500/60"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {t('Kesiapan Aset & Stok Gudang', 'Asset Readiness & Stock')}
              </span>
              <Boxes className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {activePct}%
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {activeAssetCount}/{entries.length} {t('aset aktif', 'assets active')}
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-100 pt-2.5 text-[11px] dark:border-zinc-800">
              <span className="tabular-nums text-slate-500 dark:text-slate-400">
                {spareParts.length} SKU {t('spare part', 'spare parts')}
              </span>
              <span
                className={
                  lowStockParts.length > 0
                    ? 'font-semibold text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }
              >
                {lowStockParts.length > 0
                  ? `${lowStockParts.length} ${t('menipis', 'low stock')}`
                  : t('Stok aman', 'Healthy stock')}
              </span>
            </div>
          </button>

          {/* Card 5: Workshop (for finance/admin) OR Commercial PR */}
          {canSeeFinance ? (
            <button
              type="button"
              onClick={() => onNavigatePage?.('device_handovers')}
              className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 text-left transition-colors hover:border-brand-500/80 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-500/60"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('Workshop & Pengadaan PR', 'Workshop & Procurement')}
                </span>
                <Laptop className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                  {activeHandovers.length}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {t('unit di workshop', 'units held')}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-zinc-100 pt-2.5 text-[11px] dark:border-zinc-800">
                <span
                  className={
                    overdueHandovers.length > 0
                      ? 'font-semibold text-red-600 dark:text-red-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {overdueHandovers.length} {t('lewat jadwal', 'overdue')}
                </span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span
                  className={
                    financeMetrics.pendingPrCount > 0
                      ? 'font-semibold text-amber-700 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {financeMetrics.pendingPrCount} PR {t('pending', 'pending')}
                </span>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigatePage?.('service_reports')}
              className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 text-left transition-colors hover:border-brand-500/80 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-500/60"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('Berita Acara & Kontrak', 'Service Reports & Contracts')}
                </span>
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                  {serviceReports.length}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {t('dokumen BAIT', 'BAIT reports')}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-zinc-100 pt-2.5 text-[11px] dark:border-zinc-800">
                <span className="text-slate-500 dark:text-slate-400">
                  {serviceReports.filter((r) => r.status === 'Draft').length} draft
                </span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-slate-500 dark:text-slate-400">
                  {managedContracts.filter((m) => m.status === 'Aktif' || m.status === 'Akan Berakhir').length} MSP {t('aktif', 'active')}
                </span>
              </div>
            </button>
          )}

          {/* Card 6: HR Team Attendance (Admin/HR) OR Upcoming Schedule */}
          {canSeeHr ? (
            <button
              type="button"
              onClick={() => onNavigatePage?.('hris_attendance')}
              className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 text-left transition-colors hover:border-brand-500/80 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-500/60"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('Kehadiran Tim Hari Ini', 'Team Attendance Today')}
                </span>
                <Users className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              </div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                  {hrMetrics.activeNow}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {t(`aktif / ${hrMetrics.todayTotal} hadir`, `active / ${hrMetrics.todayTotal} logged`)}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-zinc-100 pt-2.5 text-[11px] text-slate-500 dark:border-zinc-800 dark:text-slate-400">
                <span>WFO {hrMetrics.wfoCount}</span>
                <span aria-hidden="true">·</span>
                <span>WFH {hrMetrics.wfhCount}</span>
                <span aria-hidden="true">·</span>
                <span>On-Site {hrMetrics.onSiteCount}</span>
                {hrMetrics.totalApprovals > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-700 dark:text-amber-400">
                      {hrMetrics.totalApprovals} approval
                    </span>
                  </>
                )}
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigatePage?.('managed_services')}
              className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 text-left transition-colors hover:border-brand-500/80 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-500/60"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('Jadwal & Garansi Mendekat', 'Upcoming Schedule & Warranties')}
                </span>
                <CalendarClock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                  {scheduleItems.length}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {t('agenda dalam 180 hari', 'items within 180 days')}
                </span>
              </div>
              <div className="mt-3 border-t border-zinc-100 pt-2.5 text-[11px] dark:border-zinc-800">
                <span
                  className={
                    scheduleItems.some((s) => s.days < 0)
                      ? 'font-semibold text-red-600 dark:text-red-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {scheduleItems.filter((s) => s.days < 0).length} {t('terlewat', 'overdue')} ·{' '}
                  {scheduleItems.filter((s) => s.days >= 0 && s.days <= 30).length} {t('≤30 hari', '≤30 days')}
                </span>
              </div>
            </button>
          )}
        </div>

        {/* Layer 2: 2-Column Trends & Analytics */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 7 Cols: 6-Month Operational Activity Bar Chart */}
          <section className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {t('Tren Operasional & Layanan (6 Bulan)', 'Operational & Service Trend (6 Months)')}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {t(
                    'Perbandingan tiket masuk, tiket selesai, serta maintenance & BAIT.',
                    'Monthly incoming tickets, resolved tickets, and completed maintenance/reports.'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-sky-500" />
                  {t('Tiket Masuk', 'Created')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                  {t('Selesai', 'Resolved')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-brand-500" />
                  {t('Maint / BAIT', 'Maint / Reports')}
                </span>
              </div>
            </div>

            {!hasOpsTrendData ? (
              <div className="mt-6 flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 text-center dark:border-zinc-800">
                <FolderKanban className="h-6 w-6 text-slate-400" />
                <p className="mt-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Belum ada riwayat transaksi operasional', 'No operational trend data yet')}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {t(
                    'Grafik terisi otomatis saat tiket, maintenance, atau Berita Acara dibuat.',
                    'Chart populates automatically as tickets, maintenance, or reports are logged.'
                  )}
                </p>
              </div>
            ) : (
              <div className="mt-6">
                <svg viewBox="0 0 600 200" className="h-52 w-full overflow-visible">
                  {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                    const y = 165 - step * 140;
                    const val = Math.round(maxOpsBar * step);
                    return (
                      <g key={step}>
                        <line
                          x1="34"
                          x2="590"
                          y1={y}
                          y2={y}
                          stroke="currentColor"
                          strokeWidth="1"
                          className="text-zinc-100 dark:text-zinc-800"
                        />
                        <text
                          x="26"
                          y={y + 4}
                          textAnchor="end"
                          fontSize="10"
                          className="fill-slate-400 font-mono"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {opsTrend.map((m, idx) => {
                    const groupX = 48 + idx * 90;
                    const barW = 18;
                    const h1 = (m.createdTickets / maxOpsBar) * 140;
                    const h2 = (m.resolvedTickets / maxOpsBar) * 140;
                    const h3 = (m.workDone / maxOpsBar) * 140;
                    const active = hoveredMonthKey === m.key;
                    return (
                      <g
                        key={m.key}
                        onMouseEnter={() => setHoveredMonthKey(m.key)}
                        onMouseLeave={() => setHoveredMonthKey(null)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={groupX - 6}
                          y={16}
                          width={74}
                          height={155}
                          rx="8"
                          fill="currentColor"
                          className={
                            active
                              ? 'text-zinc-100/80 dark:text-zinc-800/60'
                              : 'text-transparent'
                          }
                        />
                        <rect
                          x={groupX}
                          y={165 - h1}
                          width={barW}
                          height={Math.max(0, h1)}
                          rx="4"
                          fill="#0EA5E9"
                        />
                        <rect
                          x={groupX + barW + 4}
                          y={165 - h2}
                          width={barW}
                          height={Math.max(0, h2)}
                          rx="4"
                          fill="#10B981"
                        />
                        <rect
                          x={groupX + (barW + 4) * 2}
                          y={165 - h3}
                          width={barW}
                          height={Math.max(0, h3)}
                          rx="4"
                          fill="#E3B81C"
                        />
                        <text
                          x={groupX + 31}
                          y={186}
                          textAnchor="middle"
                          fontSize="11"
                          className={
                            active
                              ? 'fill-zinc-900 font-semibold dark:fill-white'
                              : 'fill-slate-500 dark:fill-slate-400'
                          }
                        >
                          {m.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {hoveredMonthKey && (
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {(() => {
                      const activeM = opsTrend.find((m) => m.key === hoveredMonthKey);
                      if (!activeM) return null;
                      return (
                        <>
                          <span className="font-semibold text-zinc-900 dark:text-white">
                            {activeM.label}:
                          </span>
                          <span className="font-mono tabular-nums">
                            {t('Masuk', 'Created')} {activeM.createdTickets}
                          </span>
                          <span className="font-mono tabular-nums">
                            {t('Selesai', 'Resolved')} {activeM.resolvedTickets}
                          </span>
                          <span className="font-mono tabular-nums">
                            Maint/BAIT {activeM.workDone}
                          </span>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Right 5 Cols: Cash Flow (Admin/Finance) OR Ticket Status Distribution */}
          {canSeeFinance ? (
            <section className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    {t('Arus Kas 6 Bulan', '6-Month Cash Flow')}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {t('Pemasukan vs pengeluaran BOP & operasional.', 'Recorded inflows vs operational outflows.')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigatePage?.('fin_overview')}
                  className="text-xs font-medium text-brand-700 hover:underline whitespace-nowrap shrink-0 dark:text-brand-400"
                >
                  {t('Detail Finance →', 'Finance →')}
                </button>
              </div>

              {!hasCashFlowData ? (
                <div className="mt-6 flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 text-center dark:border-zinc-800">
                  <Coins className="h-6 w-6 text-slate-400" />
                  <p className="mt-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    {t('Belum ada transaksi kas tercatat', 'No cash flow entries recorded yet')}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {t('Tambahkan BOP atau pemasukan di modul Finance.', 'Log expenses or income in Finance.')}
                  </p>
                </div>
              ) : (
                <div className="mt-5">
                  <svg viewBox="0 0 380 168" className="h-44 w-full overflow-visible">
                    {[0, 0.5, 1].map((step) => {
                      const y = 136 - step * 116;
                      return (
                        <g key={step}>
                          <line
                            x1="46"
                            x2="372"
                            y1={y}
                            y2={y}
                            stroke="currentColor"
                            strokeWidth="1"
                            className="text-zinc-100 dark:text-zinc-800"
                          />
                          <text
                            x="40"
                            y={y + 4}
                            textAnchor="end"
                            fontSize="9"
                            className="fill-slate-400 font-mono"
                          >
                            {formatCompactIdr(maxCashBar * step)}
                          </text>
                        </g>
                      );
                    })}

                    {cashFlowTrend.map((m, idx) => {
                      const gx = 56 + idx * 52;
                      const hIn = (m.cashIn / maxCashBar) * 116;
                      const hOut = (m.cashOut / maxCashBar) * 116;
                      const active = hoveredFinMonthKey === m.key;
                      return (
                        <g
                          key={m.key}
                          onMouseEnter={() => setHoveredFinMonthKey(m.key)}
                          onMouseLeave={() => setHoveredFinMonthKey(null)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={gx - 4}
                            y={14}
                            width={42}
                            height={128}
                            rx="6"
                            fill="currentColor"
                            className={
                              active
                                ? 'text-zinc-100/80 dark:text-zinc-800/60'
                                : 'text-transparent'
                            }
                          />
                          <rect
                            x={gx}
                            y={136 - hIn}
                            width={15}
                            height={Math.max(0, hIn)}
                            rx="3"
                            fill="#10B981"
                          />
                          <rect
                            x={gx + 19}
                            y={136 - hOut}
                            width={15}
                            height={Math.max(0, hOut)}
                            rx="3"
                            fill="#D97706"
                          />
                          <text
                            x={gx + 17}
                            y={156}
                            textAnchor="middle"
                            fontSize="10"
                            className={
                              active
                                ? 'fill-zinc-900 font-semibold dark:fill-white'
                                : 'fill-slate-500 dark:fill-slate-400'
                            }
                          >
                            {m.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-zinc-100 pt-3.5 text-xs dark:border-zinc-800">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('Masuk', 'Inflow')}
                  </div>
                  <div className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatCompactIdr(totalCashIn6m)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('Keluar', 'Outflow')}
                  </div>
                  <div className="font-mono font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                    {formatCompactIdr(totalCashOut6m)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('Selisih', 'Net')}
                  </div>
                  <div
                    className={`font-mono font-semibold tabular-nums ${
                      totalCashIn6m - totalCashOut6m >= 0
                        ? 'text-zinc-900 dark:text-white'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {formatCompactIdr(totalCashIn6m - totalCashOut6m)}
                  </div>
                </div>
              </div>
            </section>
          ) : (
            <section className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                      {t('Distribusi Status & Prioritas Tiket', 'Ticket Status & Priority')}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      {t('Sebaran beban layanan helpdesk saat ini.', 'Current helpdesk workload breakdown.')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigatePage?.('hd_tickets')}
                    className="text-xs font-medium text-brand-700 hover:underline whitespace-nowrap shrink-0 dark:text-brand-400"
                  >
                    {t('Lihat Tiket →', 'Tickets →')}
                  </button>
                </div>

                <div className="mt-5 space-y-3">
                  {TICKET_STATUSES.map((st) => {
                    const cnt = helpdeskTickets.filter((tk) => tk.status === st).length;
                    const pct = helpdeskTickets.length > 0 ? Math.round((cnt / helpdeskTickets.length) * 100) : 0;
                    const colorCls =
                      st === 'Baru'
                        ? 'bg-sky-500'
                        : st === 'Diproses'
                          ? 'bg-brand-500'
                          : st === 'Menunggu Vendor'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500';
                    return (
                      <div key={st} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-700 dark:text-zinc-300">{getStatusLabel(st)}</span>
                          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {cnt} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                          <div className={`h-full rounded-full ${colorCls}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-4 gap-2 border-t border-zinc-100 pt-3.5 text-center text-xs dark:border-zinc-800">
                {TICKET_PRIORITIES.map((pr) => {
                  const cnt = openTickets.filter((tk) => tk.priority === pr).length;
                  return (
                    <div key={pr}>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{pr}</div>
                      <div
                        className={`font-mono text-base font-bold tabular-nums ${
                          pr === 'Kritis' && cnt > 0
                            ? 'text-red-600 dark:text-red-400'
                            : pr === 'Tinggi' && cnt > 0
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-zinc-900 dark:text-white'
                        }`}
                      >
                        {cnt}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Layer 3: Antrean Aksi Mendesak (Unified Action Queue) */}
        <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {t('Antrean Aksi Mendesak', 'Priority Action Queue')}{' '}
                <span className="font-mono text-sm font-medium text-slate-500 tabular-nums dark:text-slate-400">
                  ({filteredActionQueue.length})
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {t(
                  'Item lintas divisi yang membutuhkan tindak lanjut, verifikasi, atau persetujuan segera.',
                  'Cross-division items needing immediate follow-up, verification, or approval.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-950/80">
              {(
                [
                  { id: 'all', label: t('Semua', 'All') },
                  { id: 'ops', label: t('Operasional', 'Ops') },
                  ...(canSeeFinance ? [{ id: 'finance', label: t('Keuangan', 'Finance') }] : []),
                  ...(canSeeHr ? [{ id: 'hr', label: 'HRIS' }] : []),
                ] as { id: ActionQueueGroup; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActionGroup(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    actionGroup === tab.id
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredActionQueue.length === 0 ? (
            <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 py-8 text-center dark:border-zinc-800">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
              <p className="mt-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {t('Semua antrean terkendali', 'All clear — nothing urgent right now')}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {t(
                  'Tidak ada tiket kritis, stok habis, invoice lewat tempo, atau persetujuan tertunda.',
                  'No critical tickets, out-of-stock SKUs, overdue invoices, or pending approvals.'
                )}
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-zinc-100 dark:divide-zinc-800">
              {filteredActionQueue.slice(0, 8).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigatePage?.(item.targetPage)}
                  className="flex w-full flex-col gap-2 py-3 text-left transition-colors hover:bg-zinc-50 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-zinc-800/40"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <AlertTriangle
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        item.severity === 'critical'
                          ? 'text-red-600 dark:text-red-400'
                          : item.severity === 'warning'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-sky-600 dark:text-sky-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                        <span className="font-mono text-xs font-semibold text-brand-700 dark:text-brand-400">
                          {item.code}
                        </span>
                        <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                          {item.title}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.meta}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 pl-7 sm:pl-0">
                    <span
                      className={`text-xs font-semibold ${
                        item.severity === 'critical'
                          ? 'text-red-600 dark:text-red-400'
                          : item.severity === 'warning'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-sky-700 dark:text-sky-400'
                      }`}
                    >
                      {item.severityLabel}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Layer 4: Quick Access Remote + Asset Composition Donut */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 7 Cols: Akses Cepat & Server Prioritas */}
          <section className="flex flex-col rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {t('Akses Cepat & Server Prioritas', 'Quick Access & Priority Servers')}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {t(
                    'Salin IP, sandi, atau perintah koneksi secara langsung.',
                    'Copy IPs, passwords, or CLI commands directly.'
                  )}
                </p>
              </div>
              {canSeeVaultCreds && (
                <button
                  type="button"
                  onClick={onAddNew}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('Entri Baru', 'New Entry')}
                </button>
              )}
            </div>

            {pinnedEntries.length === 0 ? (
              <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 py-10 text-center dark:border-zinc-800">
                <Terminal className="h-6 w-6 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Belum ada entri tersimpan', 'No entries saved yet')}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {t(
                    'Mulai tambahkan server, router, workstation, atau lisensi Anda.',
                    'Start adding servers, routers, workstations, or software licenses.'
                  )}
                </p>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {pinnedEntries.map((item) => {
                  const cmd = buildConnectionString(item);
                  const folderName = item.folderId ? folderMap.get(item.folderId) : 'Root';

                  return (
                    <div
                      key={item.id}
                      onClick={() => onSelectEntryAndOpen(item)}
                      className="group flex cursor-pointer flex-col justify-between rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-3.5 transition-colors hover:border-brand-400 hover:bg-white dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:border-brand-600/70 dark:hover:bg-zinc-900"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <EntryTypeIcon
                              category={item.category}
                              subType={item.subType}
                              className="h-4 w-4 shrink-0 text-brand-700 dark:text-brand-400"
                            />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                {item.name}
                              </div>
                              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {item.protocol || item.subType} · {folderName}
                              </div>
                            </div>
                          </div>
                          {item.favorite && (
                            <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-mono text-zinc-700 dark:text-zinc-200">
                            {item.host
                              ? item.port
                                ? `${item.host}:${item.port}`
                                : item.host
                              : item.assetTag || '—'}
                          </span>
                          <span className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {getStatusLabel(item.status)}
                          </span>
                        </div>
                      </div>

                      <div
                        className="mt-3 flex items-center gap-1.5 border-t border-zinc-200/70 pt-2.5 dark:border-zinc-800"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {item.host && (
                          <button
                            type="button"
                            onClick={() => handleCopy(`fav_host_${item.id}`, item.host)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                          >
                            {copiedKey === `fav_host_${item.id}` ? (
                              <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            IP
                          </button>
                        )}
                        {item.password && (
                          <button
                            type="button"
                            onClick={() => handleCopy(`fav_pwd_${item.id}`, item.password)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                          >
                            {copiedKey === `fav_pwd_${item.id}` ? (
                              <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <KeyRound className="h-3 w-3" />
                            )}
                            {t('Sandi', 'Pass')}
                          </button>
                        )}
                        {cmd && (
                          <button
                            type="button"
                            onClick={() => handleCopy(`fav_cmd_${item.id}`, cmd)}
                            className="ml-auto inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-brand-700 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-950/50"
                          >
                            {copiedKey === `fav_cmd_${item.id}`
                              ? t('Tersalin', 'Copied')
                              : t('Salin CLI', 'Copy CLI')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right 5 Cols: Asset Composition Donut + Status Bar */}
          <section className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {t('Komposisi Tipe Aset', 'Asset Category Composition')}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {t('Klik kategori untuk memfilter direktori vault.', 'Click a category to filter the directory.')}
              </p>

              <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
                <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                  <svg viewBox="0 0 132 132" className="h-36 w-36 -rotate-90">
                    <circle
                      cx="66"
                      cy="66"
                      r="52"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="14"
                      className="text-zinc-100 dark:text-zinc-800"
                    />
                    {categoryStats.map((seg) =>
                      seg.count > 0 ? (
                        <circle
                          key={seg.cat}
                          cx="66"
                          cy="66"
                          r="52"
                          fill="none"
                          stroke={seg.color}
                          strokeWidth={hoveredCat === seg.cat ? '17' : '14'}
                          strokeDasharray={`${seg.dashLength} ${seg.circumference}`}
                          strokeDashoffset={seg.dashOffset}
                          className="cursor-pointer transition-all duration-150"
                          onMouseEnter={() => setHoveredCat(seg.cat)}
                          onMouseLeave={() => setHoveredCat(null)}
                          onClick={() => onOpenCategoryInVault(seg.cat)}
                        />
                      ) : null
                    )}
                  </svg>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-mono text-2xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                      {hoveredCat
                        ? categoryStats.find((s) => s.cat === hoveredCat)?.count ?? 0
                        : entries.length}
                    </span>
                    <span className="max-w-[78px] truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {hoveredCat ? getCategoryLabel(hoveredCat) : t('Total Entri', 'Total')}
                    </span>
                  </div>
                </div>

                <div className="w-full flex-1 space-y-1.5">
                  {categoryStats.map((seg) => (
                    <button
                      key={seg.cat}
                      type="button"
                      onMouseEnter={() => setHoveredCat(seg.cat)}
                      onMouseLeave={() => setHoveredCat(null)}
                      onClick={() => onOpenCategoryInVault(seg.cat)}
                      className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-xs transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/70"
                    >
                      <span className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-xs"
                          style={{ backgroundColor: seg.color }}
                        />
                        <span className="truncate">{seg.label}</span>
                      </span>
                      <span className="flex items-center gap-2 font-mono tabular-nums">
                        <span className="text-slate-500 dark:text-slate-400">{seg.pct}%</span>
                        <span className="w-5 text-right font-semibold text-zinc-900 dark:text-zinc-100">
                          {seg.count}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Status Operasional Aset', 'Operational Asset Status')}
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {entries.length} {t('unit', 'units')}
                </span>
              </div>

              <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                {STATUS_OPTIONS.map((st) => {
                  const count = entries.filter((e) => e.status === st).length;
                  const widthPct = entries.length > 0 ? (count / entries.length) * 100 : 0;
                  if (widthPct === 0) return null;
                  return (
                    <div
                      key={st}
                      title={`${getStatusLabel(st)}: ${count}`}
                      className={STATUS_BAR_COLORS[st]}
                      style={{ width: `${widthPct}%` }}
                    />
                  );
                })}
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] sm:grid-cols-4">
                {STATUS_OPTIONS.map((st) => {
                  const count = entries.filter((e) => e.status === st).length;
                  return (
                    <div key={st} className="flex items-center justify-between gap-1 text-slate-600 dark:text-slate-400">
                      <span className="flex items-center gap-1 truncate">
                        <span className={`h-2 w-2 shrink-0 rounded-xs ${STATUS_BAR_COLORS[st]}`} />
                        <span className="truncate">{getStatusLabel(st)}</span>
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Bottom Row: Folder Coverage + Combined Upcoming Schedule */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {t('Cakupan Folder Vault', 'Vault Folder Coverage')}
              </h2>
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {folders.length}
              </span>
            </div>

            {folders.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                {t('Belum ada folder dibuat di vault.', 'No folders created yet.')}
              </p>
            ) : (
              <div className="mt-4 divide-y divide-zinc-100 dark:divide-zinc-800">
                {folders.slice(0, 6).map((folder) => {
                  const count = entries.filter((e) => e.folderId === folder.id).length;
                  const activeInFolder = entries.filter(
                    (e) => e.folderId === folder.id && e.status === 'Aktif'
                  ).length;

                  return (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => onOpenFolderInVault(folder.id)}
                      className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Folder className="h-4 w-4 shrink-0 text-brand-700 dark:text-brand-400" />
                        <div className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {folder.name}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {activeInFolder}/{count}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-8 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {t('Jadwal Terdekat & Perpanjangan', 'Upcoming Schedule & Renewals')}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {t(
                    'Garansi, lisensi, kontrak Managed Service/vendor, maintenance, dan deadline proyek.',
                    'Warranties, licenses, Managed Service/vendor contracts, maintenance, and project deadlines.'
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-950/80">
                {(
                  [
                    { id: 'all', label: t('Semua', 'All') },
                    { id: 'ops', label: t('Maint/Proyek', 'Maint/Proj') },
                    { id: 'contract', label: t('Kontrak', 'Contracts') },
                    { id: 'warranty', label: t('Garansi', 'Warranty') },
                  ] as { id: ScheduleFilter; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setScheduleFilter(tab.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      scheduleFilter === tab.id
                        ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredSchedule.length === 0 ? (
              <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 py-9 text-center dark:border-zinc-800">
                <Server className="h-5 w-5 text-slate-400" />
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {t(
                    'Tidak ada jadwal atau perpanjangan mendesak untuk filter ini.',
                    'No upcoming schedules or renewals match this filter.'
                  )}
                </p>
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-zinc-200 text-xs font-medium text-slate-500 dark:border-zinc-800 dark:text-slate-400">
                    <tr>
                      <th className="py-2 pr-4">{t('Item / Agenda', 'Item / Schedule')}</th>
                      <th className="py-2 pr-4">{t('Jenis', 'Type')}</th>
                      <th className="py-2 pr-4">{t('PIC', 'PIC')}</th>
                      <th className="py-2 pr-4">{t('Tanggal', 'Date')}</th>
                      <th className="py-2 text-right">{t('Sisa', 'Due')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {filteredSchedule.slice(0, 8).map((row) => {
                      const isOverdue = row.days < 0;
                      const isUrgent = row.days >= 0 && row.days <= 30;
                      return (
                        <tr
                          key={row.id}
                          onClick={() => {
                            if (row.entry) onSelectEntryAndOpen(row.entry);
                            else if (row.targetPage) onNavigatePage?.(row.targetPage);
                          }}
                          className="cursor-pointer transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                        >
                          <td className="py-2.5 pr-4">
                            <div className="font-medium text-zinc-900 dark:text-zinc-100">
                              {row.title}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                              {row.code}
                            </div>
                          </td>
                          <td className="py-2.5 pr-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {row.kindLabel}
                          </td>
                          <td className="py-2.5 pr-4 text-xs text-slate-600 dark:text-slate-400">
                            {row.pic}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                            {row.date}
                          </td>
                          <td
                            className={`py-2.5 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                              isOverdue
                                ? 'text-red-600 dark:text-red-400'
                                : isUrgent
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {isOverdue
                              ? t(`Lewat ${Math.abs(row.days)} hr`, `${Math.abs(row.days)}d late`)
                              : row.days === 0
                                ? t('Hari ini', 'Today')
                                : `${row.days} ${t('hr', 'd')}`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
