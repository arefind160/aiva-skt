import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Boxes,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Coins,
  FileText,
  FolderKanban,
  Headset,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sun,
  TrendingUp,
  Trophy,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AuthUser } from '../types/auth';
import {
  ATTENDANCE_WORK_MODES,
  AttendanceRecord,
  AttendanceWorkMode,
  CompanyEntity,
  HrHolidayItem,
  LeaveRequest,
} from '../types/vault';
import { LanguageSwitcher, useI18n } from '../utils/i18n';
import { canAccessPage } from '../utils/rbac';
import {
  PORTAL_CLUSTERS,
  PORTAL_DEFINITIONS,
  PortalId,
  PortalMeta,
  resolvePortalTargetPage,
} from '../utils/portalConfig';
import { AppPage } from './SystemSidebar';

export interface PortalHubAlertItem {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  subtitle: string;
  targetPage: AppPage;
}

export interface PortalHubMetrics {
  openTickets: number;
  urgentTickets: number;
  activeProjects: number;
  activeMaint: number;
  draftReports: number;
  overdueHandovers: number;
  totalClients: number;
  totalAssets: number;
  lowStockItems: number;
  unpaidInvoices: number;
  overdueInvoices: number;
  pendingPayConfirmations: number;
  pendingPrCount: number;
  pendingHrApprovals: number;
  todayAttendanceActive: number;
  todayAttendanceTotal: number;
  expiringContractsCount: number;
  pendingKpiClaims: number;
}

// Portal definitions are sourced from ../utils/portalConfig

interface FuturePortalDefinition {
  id: string;
  titleId: string;
  titleEn: string;
  descriptionId: string;
  descriptionEn: string;
  icon: LucideIcon;
  phaseLabelId: string;
  phaseLabelEn: string;
  plannedModulesId: string[];
  plannedModulesEn: string[];
  integrationSummaryId: string;
  integrationSummaryEn: string;
  visibleForRoles: AuthUser['role'][];
}

interface SaasPortalHubViewProps {
  currentUser: AuthUser;
  companies: CompanyEntity[];
  activeShift: AttendanceRecord | null;
  bypassCheckInAsSupervisor: boolean;
  todayCompletedRecords: AttendanceRecord[];
  staleOpenShifts: AttendanceRecord[];
  todayHoliday: HrHolidayItem | null;
  approvedLeaveToday: LeaveRequest | null;
  alerts: PortalHubAlertItem[];
  stats: {
    activeProjects: number;
    openTickets: number;
    totalClients: number;
    totalAssets: number;
  };
  metrics?: PortalHubMetrics;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSubmitCheckIn: (payload: {
    workMode: AttendanceWorkMode;
    clientCompanyId: string | null;
    locationNote: string;
    checkInNotes: string;
  }) => void;
  onBypassAsSupervisor?: () => void;
  onRequestCheckOut: () => void;
  onEnterPage: (page: AppPage) => void;
  onEnterPortal?: (portalId: PortalId, page: AppPage) => void;
  onLogout: () => void;
  pendingBlockedPortalTitle?: string | null;
  onClearBlockedNotice?: () => void;
}

function formatFullDate(date: Date, locale: 'id-ID' | 'en-US'): string {
  return date.toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatShiftDuration(checkInIso: string, now: Date, isEn: boolean): string {
  const start = new Date(checkInIso).getTime();
  if (Number.isNaN(start)) return isEn ? '0 min' : '0 mnt';
  const totalMins = Math.max(0, Math.floor((now.getTime() - start) / 60000));
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs <= 0) return isEn ? `${mins} min` : `${mins} mnt`;
  return isEn ? `${hrs}h ${mins}m` : `${hrs} jam ${mins} mnt`;
}

// Active portals are defined once in ../utils/portalConfig (PORTAL_DEFINITIONS)

const FUTURE_CORPORATE_PORTALS: FuturePortalDefinition[] = [
  {
    id: 'crm_pipeline',
    titleId: 'CRM & Sales Pipeline',
    titleEn: 'CRM & Sales Pipeline',
    descriptionId:
      'Prospek leads, aktivitas follow-up sales, deal funnel, dan konversi ke Quotation.',
    descriptionEn:
      'Lead tracking, sales follow-up activities, deal funnel, and Quotation conversion.',
    icon: TrendingUp,
    phaseLabelId: 'Tahap Pengembangan Berikutnya',
    phaseLabelEn: 'Next Development Phase',
    plannedModulesId: [
      'Pipeline Prospek & Peluang Penjualan (Kanban Deals)',
      'Log Aktivitas Call, Meeting & Follow-Up Tim Sales',
      'Konversi Otomatis Prospek menjadi Quotation & Perusahaan Klien',
      'Analitik Target Sales & Rasio Closing Bulanan',
    ],
    plannedModulesEn: [
      'Sales Lead & Deal Opportunity Pipeline (Kanban Deals)',
      'Sales Team Call, Meeting & Follow-Up Activity Logs',
      'One-Click Lead Conversion to Quotation & Client Company',
      'Sales Target Analytics & Monthly Closing Ratio',
    ],
    integrationSummaryId:
      'Terhubung langsung dengan modul Perusahaan Klien dan Surat Penawaran (Quotation) yang sudah aktif di AIVA SKT.',
    integrationSummaryEn:
      'Integrates directly with the active Client Companies and Quotations modules inside AIVA SKT.',
    visibleForRoles: ['admin', 'staff_admin', 'technician', 'hr'],
  },
  {
    id: 'ecommerce_b2b',
    titleId: 'E-Commerce & B2B Storefront',
    titleEn: 'E-Commerce & B2B Storefront',
    descriptionId:
      'Etalase katalog produk & jasa online untuk pemesanan mandiri klien corporate.',
    descriptionEn:
      'Online product & service storefront for corporate client self-ordering.',
    icon: ShoppingBag,
    phaseLabelId: 'Tahap Pengembangan Berikutnya',
    phaseLabelEn: 'Next Development Phase',
    plannedModulesId: [
      'Etalase Katalog Produk & Paket Layanan Berbasis SKU',
      'Portal Pemesanan Mandiri Klien B2B & Kontrak Harga Khusus',
      'Checkout ke Pengajuan Quotation atau Invoice Otomatis',
      'Pelacakan Pengiriman & Status Pemenuhan Order',
    ],
    plannedModulesEn: [
      'SKU-Based Product Catalog & Service Package Storefront',
      'B2B Client Self-Ordering Portal & Contract Pricing Tiers',
      'Direct Checkout to Quotation Request or Automated Invoice',
      'Delivery Tracking & Order Fulfillment Status',
    ],
    integrationSummaryId:
      'Menggunakan data Master Katalog SKU, stok gudang Inventory, dan akun Portal Klien sebagai fondasi.',
    integrationSummaryEn:
      'Built on top of the Master SKU Catalog, Warehouse Inventory stock, and Client Portal accounts.',
    visibleForRoles: ['admin', 'staff_admin', 'finance', 'technician'],
  },
  {
    id: 'procurement_erp',
    titleId: 'Procurement & Supply Chain ERP',
    titleEn: 'Procurement & Supply Chain ERP',
    descriptionId:
      'Pengadaan vendor corporate, perbandingan penawaran supplier, dan multi-gudang.',
    descriptionEn:
      'Enterprise vendor procurement, quote comparison, and multi-warehouse control.',
    icon: Truck,
    phaseLabelId: 'Tahap Pengembangan Berikutnya',
    phaseLabelEn: 'Next Development Phase',
    plannedModulesId: [
      'Request for Quotation (RFQ) & Perbandingan Harga Supplier',
      'Purchase Order (PO) Multi-Gudang & Penerimaan Parsial',
      'Evaluasi Performa Vendor & SLA Pengiriman',
      'Otomatisasi Reorder Stok Berbasis Minimum Threshold',
    ],
    plannedModulesEn: [
      'Request for Quotation (RFQ) & Supplier Price Comparison',
      'Multi-Warehouse Purchase Orders (PO) & Partial Receiving',
      'Vendor Performance Evaluation & Delivery SLA Tracking',
      'Threshold-Based Automated Stock Reordering',
    ],
    integrationSummaryId:
      'Mengembangkan alur Purchase Request (PR), Direktori Supplier, dan Barang Masuk yang sudah berjalan.',
    integrationSummaryEn:
      'Extends the active Purchase Request (PR), Supplier Directory, and Inbound Stock workflows.',
    visibleForRoles: ['admin', 'staff_admin', 'finance', 'technician'],
  },
];

export function SaasPortalHubView({
  currentUser,
  companies,
  activeShift,
  bypassCheckInAsSupervisor,
  todayCompletedRecords,
  staleOpenShifts,
  todayHoliday,
  approvedLeaveToday,
  alerts,
  stats,
  metrics,
  theme,
  onToggleTheme,
  onSubmitCheckIn,
  onBypassAsSupervisor,
  onRequestCheckOut,
  onEnterPage,
  onEnterPortal,
  onLogout,
  pendingBlockedPortalTitle,
  onClearBlockedNotice,
}: SaasPortalHubViewProps) {
  const { isEn, locale, t, getRoleLabel } = useI18n();
  const [now, setNow] = useState(() => new Date());
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [roadmapExpanded, setRoadmapExpanded] = useState(false);

  // Inline Check-In state
  const [workMode, setWorkMode] = useState<AttendanceWorkMode>('WFO (Kantor)');
  const [clientCompanyId, setClientCompanyId] = useState('');
  const [locationNote, setLocationNote] = useState('Kantor Operasional PT. SKT Global Indonesia');
  const [checkInNotes, setCheckInNotes] = useState('');
  const [confirmExtraShift, setConfirmExtraShift] = useState(false);
  const [formError, setFormError] = useState('');

  // Prompt when user clicks a protected portal before checking in
  const [checkInReminderTarget, setCheckInReminderTarget] = useState<{
    title: string;
    targetPage: AppPage;
  } | null>(null);

  // Coming soon modal
  const [selectedRoadmapPortal, setSelectedRoadmapPortal] =
    useState<FuturePortalDefinition | null>(null);

  const attendancePanelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const m: PortalHubMetrics = useMemo(
    () =>
      metrics ?? {
        openTickets: stats.openTickets,
        urgentTickets: 0,
        activeProjects: stats.activeProjects,
        activeMaint: 0,
        draftReports: 0,
        overdueHandovers: 0,
        totalClients: stats.totalClients,
        totalAssets: stats.totalAssets,
        lowStockItems: 0,
        unpaidInvoices: 0,
        overdueInvoices: 0,
        pendingPayConfirmations: 0,
        pendingPrCount: 0,
        pendingHrApprovals: 0,
        todayAttendanceActive: 0,
        todayAttendanceTotal: 0,
        expiringContractsCount: 0,
        pendingKpiClaims: 0,
      },
    [metrics, stats]
  );

  const isAttendanceSatisfied =
    Boolean(activeShift) || (currentUser.role === 'admin' && bypassCheckInAsSupervisor);

  const getPortalLiveBadge = (
    portalId: string
  ): { text: string; tone: 'critical' | 'warning' | 'neutral' } | null => {
    switch (portalId) {
      case 'helpdesk':
        if (m.urgentTickets > 0) {
          return {
            text: isEn
              ? `${m.openTickets} open · ${m.urgentTickets} urgent`
              : `${m.openTickets} terbuka · ${m.urgentTickets} kritis`,
            tone: 'critical',
          };
        }
        if (m.openTickets > 0) {
          return {
            text: isEn ? `${m.openTickets} open` : `${m.openTickets} terbuka`,
            tone: 'warning',
          };
        }
        return null;
      case 'operations': {
        const urgentOps = m.overdueHandovers + m.draftReports;
        if (m.overdueHandovers > 0) {
          return {
            text: isEn
              ? `${m.activeProjects} proj · ${m.overdueHandovers} overdue`
              : `${m.activeProjects} proyek · ${m.overdueHandovers} lewat`,
            tone: 'critical',
          };
        }
        if (m.activeProjects > 0 || m.activeMaint > 0 || urgentOps > 0) {
          return {
            text: isEn
              ? `${m.activeProjects} proj · ${m.activeMaint} maint`
              : `${m.activeProjects} proyek · ${m.activeMaint} maint`,
            tone: 'neutral',
          };
        }
        return null;
      }
      case 'finance':
        if (m.overdueInvoices > 0) {
          return {
            text: isEn
              ? `${m.overdueInvoices} overdue inv`
              : `${m.overdueInvoices} jatuh tempo`,
            tone: 'critical',
          };
        }
        if (m.pendingPayConfirmations > 0) {
          return {
            text: isEn
              ? `${m.pendingPayConfirmations} verify payment`
              : `${m.pendingPayConfirmations} verifikasi bayar`,
            tone: 'warning',
          };
        }
        if (m.unpaidInvoices > 0) {
          return {
            text: isEn ? `${m.unpaidInvoices} unpaid` : `${m.unpaidInvoices} belum lunas`,
            tone: 'neutral',
          };
        }
        return null;
      case 'commercial':
        if (m.pendingPrCount > 0) {
          return {
            text: isEn ? `${m.pendingPrCount} PR pending` : `${m.pendingPrCount} PR menunggu`,
            tone: 'warning',
          };
        }
        return null;
      case 'inventory':
        if (m.lowStockItems > 0) {
          return {
            text: isEn ? `${m.lowStockItems} low stock` : `${m.lowStockItems} stok menipis`,
            tone: 'warning',
          };
        }
        return null;
      case 'hris':
        if (m.pendingHrApprovals > 0) {
          return {
            text: isEn ? `${m.pendingHrApprovals} pending` : `${m.pendingHrApprovals} menunggu`,
            tone: 'warning',
          };
        }
        if (m.todayAttendanceTotal > 0 && (currentUser.role === 'admin' || currentUser.role === 'hr')) {
          return {
            text: isEn
              ? `${m.todayAttendanceActive}/${m.todayAttendanceTotal} on duty`
              : `${m.todayAttendanceActive}/${m.todayAttendanceTotal} aktif`,
            tone: 'neutral',
          };
        }
        return null;
      case 'clients':
        if (m.totalClients > 0) {
          return {
            text: isEn ? `${m.totalClients} clients` : `${m.totalClients} klien`,
            tone: 'neutral',
          };
        }
        return null;
      case 'assets':
        if (m.totalAssets > 0) {
          return {
            text: isEn ? `${m.totalAssets} records` : `${m.totalAssets} entri`,
            tone: 'neutral',
          };
        }
        return null;
      case 'kpi':
        if (m.pendingKpiClaims > 0) {
          return {
            text: isEn ? `${m.pendingKpiClaims} claims` : `${m.pendingKpiClaims} klaim`,
            tone: 'warning',
          };
        }
        return null;
      default:
        return null;
    }
  };

  // Build role-tailored "Perlu Tindakan Hari Ini" KPI cards
  const actionCards = useMemo(() => {
    const cards: {
      id: string;
      label: string;
      value: string | number;
      subtext: string;
      tone: 'critical' | 'warning' | 'ok' | 'neutral';
      icon: LucideIcon;
      targetPage: AppPage;
      requiresCheckIn: boolean;
    }[] = [];

    if (canAccessPage(currentUser.role, 'hd_tickets')) {
      cards.push({
        id: 'act-tickets',
        label: t('Tiket Helpdesk Aktif', 'Open Helpdesk Tickets'),
        value: m.openTickets,
        subtext:
          m.urgentTickets > 0
            ? t(`${m.urgentTickets} prioritas tinggi / kritis`, `${m.urgentTickets} high / critical priority`)
            : m.openTickets > 0
              ? t('Tidak ada tiket kritis', 'No critical tickets')
              : t('Semua tiket tertangani', 'All tickets resolved'),
        tone: m.urgentTickets > 0 ? 'critical' : m.openTickets > 0 ? 'warning' : 'ok',
        icon: Headset,
        targetPage: 'hd_tickets',
        requiresCheckIn: true,
      });
    }

    if (canAccessPage(currentUser.role, 'projects')) {
      cards.push({
        id: 'act-projects',
        label: t('Proyek & Maintenance', 'Projects & Maintenance'),
        value: m.activeProjects + m.activeMaint,
        subtext: t(
          `${m.activeProjects} proyek · ${m.activeMaint} maintenance`,
          `${m.activeProjects} projects · ${m.activeMaint} maint`
        ),
        tone: m.draftReports > 0 ? 'warning' : 'neutral',
        icon: FolderKanban,
        targetPage: 'projects',
        requiresCheckIn: true,
      });
    }

    if (canAccessPage(currentUser.role, 'fin_invoices')) {
      cards.push({
        id: 'act-invoices',
        label: t('Invoice & Verifikasi Bayar', 'Invoices & Payments'),
        value: m.overdueInvoices > 0 ? m.overdueInvoices : m.unpaidInvoices,
        subtext:
          m.overdueInvoices > 0
            ? t(
                `Jatuh tempo · ${m.pendingPayConfirmations} cek bayar`,
                `Overdue · ${m.pendingPayConfirmations} to verify`
              )
            : m.pendingPayConfirmations > 0
              ? t(
                  `${m.pendingPayConfirmations} konfirmasi menunggu cek`,
                  `${m.pendingPayConfirmations} payment(s) to verify`
                )
              : t(`${m.unpaidInvoices} belum lunas`, `${m.unpaidInvoices} unpaid`),
        tone:
          m.overdueInvoices > 0
            ? 'critical'
            : m.pendingPayConfirmations > 0
              ? 'warning'
              : 'ok',
        icon: Coins,
        targetPage: 'fin_invoices',
        requiresCheckIn: true,
      });
    } else if (canAccessPage(currentUser.role, 'com_purchase_requests')) {
      cards.push({
        id: 'act-pr',
        label: t('Purchase Request Pending', 'Pending Purchase Requests'),
        value: m.pendingPrCount,
        subtext:
          m.pendingPrCount > 0
            ? t('Menunggu approval Admin / Finance', 'Awaiting Admin / Finance approval')
            : t('Tidak ada PR menunggu', 'No pending PRs'),
        tone: m.pendingPrCount > 0 ? 'warning' : 'ok',
        icon: ShoppingCart,
        targetPage: 'com_purchase_requests',
        requiresCheckIn: true,
      });
    }

    if (canAccessPage(currentUser.role, 'inv_stock') || canAccessPage(currentUser.role, 'device_handovers')) {
      const hasAlert = m.lowStockItems > 0 || m.overdueHandovers > 0;
      cards.push({
        id: 'act-stock-workshop',
        label: t('Stok & Unit Workshop', 'Stock & Workshop Units'),
        value: m.lowStockItems + m.overdueHandovers,
        subtext: t(
          `${m.lowStockItems} stok menipis · ${m.overdueHandovers} unit lewat tempo`,
          `${m.lowStockItems} low stock · ${m.overdueHandovers} overdue units`
        ),
        tone: m.overdueHandovers > 0 ? 'critical' : hasAlert ? 'warning' : 'ok',
        icon: Boxes,
        targetPage: m.overdueHandovers > 0 && canAccessPage(currentUser.role, 'device_handovers')
          ? 'device_handovers'
          : 'inv_stock',
        requiresCheckIn: true,
      });
    }

    if (canAccessPage(currentUser.role, 'hris_leave') && (currentUser.role === 'hr' || currentUser.role === 'admin')) {
      cards.push({
        id: 'act-hr',
        label: t('Persetujuan HR & Kehadiran', 'HR Approvals & Attendance'),
        value: m.pendingHrApprovals,
        subtext:
          m.todayAttendanceTotal > 0
            ? t(
                `${m.todayAttendanceActive} shift aktif hari ini`,
                `${m.todayAttendanceActive} active shift(s) today`
              )
            : t('Pengajuan cuti, izin & lembur', 'Leave, permission & overtime'),
        tone: m.pendingHrApprovals > 0 ? 'warning' : 'neutral',
        icon: CalendarClock,
        targetPage: 'hris_leave',
        requiresCheckIn: false,
      });
    }

    if (cards.length < 4 && canAccessPage(currentUser.role, 'managed_services') && m.expiringContractsCount >= 0) {
      cards.push({
        id: 'act-contracts',
        label: t('Kontrak & Garansi ≤30 Hari', 'Contracts & Warranties ≤30d'),
        value: m.expiringContractsCount,
        subtext:
          m.expiringContractsCount > 0
            ? t('Segera jadwalkan perpanjangan', 'Schedule renewal soon')
            : t('Belum ada yang jatuh tempo', 'None expiring soon'),
        tone: m.expiringContractsCount > 0 ? 'warning' : 'ok',
        icon: ShieldCheck,
        targetPage: 'managed_services',
        requiresCheckIn: true,
      });
    }

    return cards.slice(0, 4);
  }, [currentUser.role, m, t]);

  const visibleActivePortals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PORTAL_DEFINITIONS.map((portal) => ({
      portal,
      title: isEn ? portal.titleEn : portal.titleId,
      description: isEn ? portal.descriptionEn : portal.descriptionId,
      metaNote: isEn ? portal.metaNoteEn : portal.metaNoteId,
      targetPage: resolvePortalTargetPage(portal, currentUser),
      badge: getPortalLiveBadge(portal.id),
    })).filter(
      (
        item
      ): item is {
        portal: PortalMeta;
        title: string;
        description: string;
        metaNote: string;
        targetPage: AppPage;
        badge: { text: string; tone: 'critical' | 'warning' | 'neutral' } | null;
      } => {
        if (!item.targetPage) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.metaNote.toLowerCase().includes(q) ||
          item.portal.titleId.toLowerCase().includes(q) ||
          item.portal.titleEn.toLowerCase().includes(q)
        );
      }
    );
  }, [currentUser, searchQuery, isEn, m]);

  const clusteredActivePortals = useMemo(
    () =>
      PORTAL_CLUSTERS.map((cluster) => ({
        cluster,
        items: visibleActivePortals.filter((item) => item.portal.cluster === cluster.id),
      })).filter((group) => group.items.length > 0),
    [visibleActivePortals]
  );

  const visibleFuturePortals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return FUTURE_CORPORATE_PORTALS.filter((item) => {
      if (!item.visibleForRoles.includes(currentUser.role)) return false;
      if (!q) return true;
      return (
        item.titleId.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.descriptionId.toLowerCase().includes(q) ||
        item.descriptionEn.toLowerCase().includes(q)
      );
    });
  }, [currentUser.role, searchQuery]);

  const handleWorkModeChange = (mode: AttendanceWorkMode) => {
    setWorkMode(mode);
    setFormError('');
    if (mode === 'WFO (Kantor)') {
      setClientCompanyId('');
      setLocationNote('Kantor Operasional PT. SKT Global Indonesia');
    } else if (mode === 'WFH / Remote') {
      setClientCompanyId('');
      setLocationNote('Remote / Work From Home');
    } else {
      const firstCmp = companies[0];
      if (firstCmp && !clientCompanyId) {
        setClientCompanyId(firstCmp.id);
        setLocationNote(`On-Site: ${firstCmp.name}`);
      } else {
        setLocationNote(t('On-Site Lokasi Klien', 'Client On-Site Location'));
      }
    }
  };

  const handleCheckInSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (workMode === 'On-Site Klien' && companies.length > 0 && !clientCompanyId) {
      setFormError(
        t(
          'Pilih perusahaan klien tujuan kunjungan untuk mode On-Site Klien.',
          'Select the destination client company for Client On-Site mode.'
        )
      );
      return;
    }
    if (locationNote.trim().length < 3) {
      setFormError(
        t(
          'Isi lokasi kerja / pos tugas minimal 3 karakter.',
          'Please enter a work location / assignment post (min. 3 characters).'
        )
      );
      return;
    }
    if (todayCompletedRecords.length > 0 && !confirmExtraShift) {
      setFormError(
        t(
          'Centang konfirmasi terlebih dahulu untuk memulai shift lanjutan hari ini.',
          'Please check the confirmation box first to start an extra shift today.'
        )
      );
      return;
    }

    onSubmitCheckIn({
      workMode,
      clientCompanyId: workMode === 'On-Site Klien' && clientCompanyId ? clientCompanyId : null,
      locationNote: locationNote.trim() || workMode,
      checkInNotes: checkInNotes.trim(),
    });
    setCheckInNotes('');
    setConfirmExtraShift(false);
    setCheckInReminderTarget(null);
    onClearBlockedNotice?.();
  };

  const handleTryOpenPortal = (
    title: string,
    targetPage: AppPage,
    requiresCheckIn: boolean,
    portalId?: PortalId
  ) => {
    if (!canAccessPage(currentUser.role, targetPage)) return;
    if (requiresCheckIn && !isAttendanceSatisfied) {
      setCheckInReminderTarget({ title, targetPage });
      attendancePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    onClearBlockedNotice?.();
    if (portalId && onEnterPortal) {
      onEnterPortal(portalId, targetPage);
    } else {
      onEnterPage(targetPage);
    }
  };

  const activeReminderTitle = checkInReminderTarget?.title ?? pendingBlockedPortalTitle ?? null;

  const canSubmitCheckIn =
    locationNote.trim().length >= 3 &&
    !(workMode === 'On-Site Klien' && companies.length > 0 && !clientCompanyId) &&
    !(todayCompletedRecords.length > 0 && !confirmExtraShift);

  const shiftTimeStr = activeShift
    ? new Date(activeShift.checkInAt).toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
    : null;

  const toneValueClass = (tone: 'critical' | 'warning' | 'ok' | 'neutral') => {
    if (tone === 'critical') return 'text-red-600 dark:text-red-400';
    if (tone === 'warning') return 'text-amber-600 dark:text-amber-400';
    if (tone === 'ok') return 'text-emerald-700 dark:text-emerald-400';
    return 'text-zinc-950 dark:text-white';
  };

  const showRoadmap = roadmapExpanded || Boolean(searchQuery.trim());

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Top Bar: Clean 3-Zone Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/95">
        <div className="flex h-16 w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black p-1 ring-1 ring-zinc-900/10 dark:ring-zinc-700">
              <img
                src="/assets/aistudio/image_3bcb1cb6.png"
                alt="Logo AIVA SKT"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            </span>
            <span className="font-display text-base font-bold tracking-tight text-zinc-950 dark:text-white">
              AIVA <span className="text-brand-600 dark:text-brand-400">SKT</span>
            </span>
          </div>

          <div className="hidden max-w-xl flex-1 md:block">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(
                  'Cari portal sistem atau modul corporate...',
                  'Search system portals or corporate modules...'
                )}
                aria-label={t('Cari portal sistem', 'Search system portals')}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-10 pr-4 text-xs text-zinc-900 placeholder-slate-400 transition-colors focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:bg-zinc-900"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label={t('Pusat Notifikasi', 'Notification Center')}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-brand-500/70 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Bell className="h-4 w-4" />
                {alerts.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                    {alerts.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setNotifOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                    <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {t(`Pusat Notifikasi (${alerts.length})`, `Notifications (${alerts.length})`)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800"
                        aria-label={t('Tutup notifikasi', 'Close notifications')}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="max-h-80 divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800">
                      {alerts.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          {t(
                            'Semua operasional dan tugas HRIS dalam kondisi terkendali.',
                            'All operations and HRIS tasks are in good order.'
                          )}
                        </div>
                      ) : (
                        alerts.map((alert) => (
                          <button
                            key={alert.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              const needsCheckIn = !alert.targetPage.startsWith('hris_');
                              handleTryOpenPortal(alert.title, alert.targetPage, needsCheckIn);
                            }}
                            className="flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                          >
                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-xs font-semibold ${
                                  alert.severity === 'critical'
                                    ? 'text-red-700 dark:text-red-400'
                                    : alert.severity === 'warning'
                                      ? 'text-amber-700 dark:text-amber-400'
                                      : 'text-zinc-900 dark:text-zinc-100'
                                }`}
                              >
                                {alert.title}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                                {alert.subtitle}
                              </p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <LanguageSwitcher variant="surface" compact />

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === 'light'
                  ? t('Aktifkan mode gelap', 'Switch to dark mode')
                  : t('Aktifkan mode terang', 'Switch to light mode')
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-brand-500/70 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            <div className="hidden items-center gap-2.5 border-l border-zinc-200 pl-3 sm:flex dark:border-zinc-800">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800 dark:bg-brand-500/20 dark:text-brand-300">
                {currentUser.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="max-w-[150px] leading-tight">
                <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {currentUser.name}
                </div>
                <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {getRoleLabel(currentUser.role)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-red-50 hover:text-red-600 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:bg-red-950/40 dark:hover:text-red-400"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t('Keluar', 'Sign Out')}
            </button>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-4 py-5 sm:px-6 lg:px-8">
        {/* Mobile Search Bar */}
        <div className="md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(
                'Cari portal sistem atau modul corporate...',
                'Search system portals or corporate modules...'
              )}
              aria-label={t('Cari portal sistem', 'Search system portals')}
              className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-4 text-xs text-zinc-900 placeholder-slate-400 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>
        </div>

        {/* Compact Obsidian & Gold Greeting Bar + Live Clock */}
        <section className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 px-5 py-4 text-white sm:px-7 sm:py-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 88% 50%, rgba(232, 194, 27, 0.16), transparent 55%)',
            }}
          />
          <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400">
                <span>{formatFullDate(now, locale)}</span>
                <span aria-hidden="true">·</span>
                <span>{getRoleLabel(currentUser.role)}</span>
              </div>
              <h1 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                {t('Selamat Datang,', 'Welcome back,')}{' '}
                <span className="text-brand-400">{currentUser.name}</span>
              </h1>
              <p className="text-xs text-zinc-300">
                {t(
                  'Kelola absensi harian, operasional layanan IT, keuangan, dan seluruh divisi dalam satu pusat kendali.',
                  'Manage daily attendance, IT operations, finance, and every division from one control hub.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 shrink-0">
              <div className="text-left md:text-right">
                <div className="font-mono text-2xl font-bold tabular-nums text-brand-400">
                  {now.toLocaleTimeString(locale, {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: false,
                  })}{' '}
                  <span className="text-xs font-medium text-zinc-400">WIB</span>
                </div>
                <div className="text-[11px] text-zinc-400">
                  {activeShift
                    ? isEn
                      ? `Clocked in ${shiftTimeStr} WIB · ${formatShiftDuration(activeShift.checkInAt, now, true)}`
                      : `Masuk ${shiftTimeStr} WIB · ${formatShiftDuration(activeShift.checkInAt, now, false)}`
                    : bypassCheckInAsSupervisor && currentUser.role === 'admin'
                      ? t('Mode Supervisor Aktif', 'Supervisor Mode Active')
                      : t('Belum Check-In hari ini', 'Not clocked in today')}
                </div>
              </div>

              {canAccessPage(currentUser.role, 'summary') && (
                <button
                  type="button"
                  onClick={() =>
                    handleTryOpenPortal(
                      t('Dashboard & Operasional IT', 'Operations & IT Dashboard'),
                      'summary',
                      true
                    )
                  }
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  {t('Buka Dashboard Utama', 'Open Main Dashboard')}
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Section 1: Perlu Tindakan Hari Ini (Role-Adaptive Urgent KPI Strip) */}
        {actionCards.length > 0 && (
          <section aria-labelledby="today-action-heading" className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="today-action-heading"
                className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                {t('Perlu Tindakan Hari Ini', 'Action Required Today')}
              </h2>
              {alerts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setNotifOpen(true)}
                  className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
                >
                  {t(`Lihat ${alerts.length} notifikasi`, `View ${alerts.length} alerts`)}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {actionCards.map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() =>
                      handleTryOpenPortal(card.label, card.targetPage, card.requiresCheckIn)
                    }
                    className="group flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-4 text-left transition-colors hover:border-brand-500/80 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-500/70"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        {card.label}
                      </span>
                      <Icon className="h-4 w-4 shrink-0 text-slate-400 transition-colors group-hover:text-brand-600 dark:group-hover:text-brand-400" />
                    </div>
                    <div
                      className={`mt-2 font-mono text-2xl font-bold tabular-nums ${toneValueClass(
                        card.tone
                      )}`}
                    >
                      {card.value}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="truncate">{card.subtext}</span>
                      <ArrowRight className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Section 2: Absensi Harian Karyawan (Compact Inline) + Quick HR Shortcuts */}
        <section
          ref={attendancePanelRef}
          aria-labelledby="attendance-portal-heading"
          className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex flex-col gap-3 border-b border-zinc-100 pb-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
            <div className="flex items-center gap-2.5">
              <Clock className="h-4 w-4 shrink-0 text-brand-700 dark:text-brand-400" />
              <div>
                <h2
                  id="attendance-portal-heading"
                  className="text-sm font-bold text-zinc-950 dark:text-white"
                >
                  {activeShift
                    ? t('Shift Kerja Sedang Berjalan', 'Active Work Shift')
                    : bypassCheckInAsSupervisor && currentUser.role === 'admin'
                      ? t('Mode Supervisor Aktif (Tanpa Check-In)', 'Supervisor Mode (No Check-In)')
                      : t('Absensi Kehadiran Harian', 'Daily Work Attendance')}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeShift
                    ? `${activeShift.workMode} · ${activeShift.locationNote}${activeShift.checkInNotes ? ` · ${activeShift.checkInNotes}` : ''}`
                    : t(
                        'Portal HRIS & pengajuan izin/cuti tetap dapat diakses langsung tanpa Check-In.',
                        'HRIS & leave/permission requests remain accessible directly without Check-In.'
                      )}
                </p>
              </div>
            </div>

            {/* Quick Self-Service Shortcuts */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {canAccessPage(currentUser.role, 'hris_leave') && (
                <button
                  type="button"
                  onClick={() => onEnterPage('hris_leave')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <CalendarClock className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" />
                  {t('Izin & Cuti', 'Leave')}
                </button>
              )}
              {canAccessPage(currentUser.role, 'hris_payroll') && (
                <button
                  type="button"
                  onClick={() => onEnterPage('hris_payroll')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <FileText className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                  {t('Slip Gaji', 'Payslips')}
                </button>
              )}
              {canAccessPage(currentUser.role, 'kpi_quest') && (
                <button
                  type="button"
                  onClick={() =>
                    handleTryOpenPortal(t('Arena Misi KPI', 'KPI Quest Arena'), 'kpi_quest', true)
                  }
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <Trophy className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  {t('Misi KPI', 'KPI Quests')}
                </button>
              )}
              {activeShift && (
                <button
                  type="button"
                  onClick={onRequestCheckOut}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {t('Check-Out Shift', 'Clock Out')}
                </button>
              )}
            </div>
          </div>

          {activeReminderTitle && !isAttendanceSatisfied && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  {isEn ? (
                    <>
                      <span className="font-semibold">
                        Check-In is required to open &ldquo;{activeReminderTitle}&rdquo;.
                      </span>{' '}
                      Complete Check-In below first, or use HRIS / Leave directly.
                    </>
                  ) : (
                    <>
                      <span className="font-semibold">
                        Absensi Check-In diperlukan untuk membuka &ldquo;{activeReminderTitle}&rdquo;.
                      </span>{' '}
                      Lakukan Check-In di bawah terlebih dahulu, atau gunakan menu Izin &amp; Cuti.
                    </>
                  )}
                </div>
              </div>
              {checkInReminderTarget && (
                <button
                  type="button"
                  onClick={() => setCheckInReminderTarget(null)}
                  className="text-xs font-medium text-amber-800 underline hover:text-amber-950 dark:text-amber-300"
                >
                  {t('Tutup', 'Dismiss')}
                </button>
              )}
            </div>
          )}

          {(staleOpenShifts.length > 0 || todayHoliday || approvedLeaveToday) && (
            <div className="mt-3 space-y-2">
              {staleOpenShifts.length > 0 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <div>
                    <span className="font-semibold">
                      {t('Shift Belum Ditutup:', 'Unclosed Shift(s):')}
                    </span>{' '}
                    <span className="font-mono font-semibold">
                      {staleOpenShifts.map((s) => s.date).join(', ')}
                    </span>
                    .{' '}
                    {t(
                      'Ajukan koreksi absensi melalui Portal HRIS.',
                      'Submit an attendance correction via the HRIS Portal.'
                    )}
                  </div>
                </div>
              )}
              {todayHoliday && (
                <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-xs text-sky-900 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                  <div>
                    {isEn ? (
                      <>
                        Today is a <strong>Public Holiday ({todayHoliday.name})</strong>. Only
                        Check-In if scheduled for standby or overtime.
                      </>
                    ) : (
                      <>
                        Hari ini adalah <strong>Hari Libur ({todayHoliday.name})</strong>. Lakukan
                        Check-In hanya jika dijadwalkan piket atau lembur.
                      </>
                    )}
                  </div>
                </div>
              )}
              {approvedLeaveToday && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <div>
                    {isEn ? (
                      <>
                        Approved <strong>{approvedLeaveToday.leaveType}</strong> from{' '}
                        <span className="font-mono">
                          {approvedLeaveToday.startDate} to {approvedLeaveToday.endDate}
                        </span>
                        .
                      </>
                    ) : (
                      <>
                        Pengajuan <strong>{approvedLeaveToday.leaveType}</strong> disetujui untuk{' '}
                        <span className="font-mono">
                          {approvedLeaveToday.startDate} s/d {approvedLeaveToday.endDate}
                        </span>
                        .
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeShift ? (
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                {t(`Hadir (${activeShift.status})`, `Present (${activeShift.status})`)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {activeShift.locationNote}
              </span>
              <span className="font-mono tabular-nums text-zinc-700 dark:text-zinc-200">
                {t('Durasi:', 'Duration:')} {formatShiftDuration(activeShift.checkInAt, now, isEn)}
              </span>
            </div>
          ) : (
            <form onSubmit={handleCheckInSubmit} className="mt-3.5 space-y-3">
              {todayCompletedRecords.length > 0 && (
                <div className="space-y-1.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-200">
                  <div>
                    {t(
                      `Anda sudah Check-Out hari ini (${todayCompletedRecords.length} shift). Centang di bawah jika perlu shift lanjutan.`,
                      `You already clocked out today (${todayCompletedRecords.length} shift). Check below to start an extra shift.`
                    )}
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 font-medium text-sky-950 dark:text-sky-100">
                    <input
                      type="checkbox"
                      checked={confirmExtraShift}
                      onChange={(e) => {
                        setConfirmExtraShift(e.target.checked);
                        setFormError('');
                      }}
                      className="h-4 w-4 rounded border-sky-400 text-brand-600 focus:ring-brand-500"
                    />
                    {t('Mulai shift tambahan hari ini', 'Start an extra shift today')}
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                <div className="lg:col-span-3">
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-950/80">
                    {ATTENDANCE_WORK_MODES.map((mode) => {
                      const active = workMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => handleWorkModeChange(mode)}
                          className={`flex h-8 items-center justify-center rounded-lg px-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-zinc-950 text-white dark:bg-brand-500 dark:text-zinc-950'
                              : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                          }`}
                        >
                          {mode === 'WFO (Kantor)'
                            ? 'WFO'
                            : mode === 'WFH / Remote'
                              ? 'WFH'
                              : 'On-Site'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {workMode === 'On-Site Klien' ? (
                  <>
                    <div className="lg:col-span-3">
                      <select
                        required={companies.length > 0}
                        value={clientCompanyId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setClientCompanyId(id);
                          setFormError('');
                          const cmp = companies.find((c) => c.id === id);
                          if (cmp) setLocationNote(`On-Site: ${cmp.name}`);
                        }}
                        className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      >
                        <option value="">
                          {companies.length > 0
                            ? t('-- Pilih Klien Tujuan --', '-- Select Client --')
                            : t('-- Belum ada klien --', '-- No clients yet --')}
                        </option>
                        {companies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code ? `[${c.code}] ` : ''}
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="lg:col-span-3">
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={locationNote}
                        onChange={(e) => {
                          setLocationNote(e.target.value);
                          setFormError('');
                        }}
                        placeholder={t('Lokasi / pos tugas...', 'Site / duty post...')}
                        className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="lg:col-span-3">
                      <input
                        type="text"
                        required
                        minLength={3}
                        value={locationNote}
                        onChange={(e) => {
                          setLocationNote(e.target.value);
                          setFormError('');
                        }}
                        placeholder={t('Lokasi kerja *', 'Work location *')}
                        className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                    </div>
                    <div className="lg:col-span-3">
                      <input
                        type="text"
                        value={checkInNotes}
                        onChange={(e) => setCheckInNotes(e.target.value)}
                        placeholder={t('Catatan rencana shift (opsional)...', 'Shift plan note (optional)...')}
                        className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                    </div>
                  </>
                )}

                <div className="flex items-center gap-2 lg:col-span-3">
                  <button
                    type="submit"
                    disabled={!canSubmitCheckIn}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    {t('Check-In Sekarang', 'Clock In')}
                  </button>
                  {currentUser.role === 'admin' && onBypassAsSupervisor && !bypassCheckInAsSupervisor && (
                    <button
                      type="button"
                      onClick={onBypassAsSupervisor}
                      title={t('Masuk tanpa absensi (Mode Supervisor)', 'Skip check-in (Supervisor Mode)')}
                      className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                    >
                      <UserCheck className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" />
                      {t('Bypass', 'Skip')}
                    </button>
                  )}
                </div>
              </div>

              {workMode === 'On-Site Klien' && (
                <input
                  type="text"
                  value={checkInNotes}
                  onChange={(e) => setCheckInNotes(e.target.value)}
                  placeholder={t(
                    'Catatan rencana shift (opsional): visit maintenance, instalasi...',
                    'Shift plan note (optional): maintenance visit, deployment...'
                  )}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              )}

              {formError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
                  {formError}
                </div>
              )}
            </form>
          )}
        </section>

        {/* Section 3: Pilih Sistem (Active Portals with Live Unboxed Counters) */}
        <section aria-labelledby="pilih-sistem-heading" className="space-y-3.5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="pilih-sistem-heading"
                className="font-display text-lg font-bold tracking-tight text-zinc-950 dark:text-white"
              >
                {t('Pilih Sistem', 'Select System')}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {t(
                  'Akses modul perusahaan sesuai hak akses akun Anda beserta ringkasan tugas terkini.',
                  'Open enterprise modules permitted for your role with live pending counts.'
                )}
              </p>
            </div>
            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="self-start text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
              >
                {t('Reset pencarian', 'Clear search')}
              </button>
            )}
          </div>

          {visibleActivePortals.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-slate-400">
              {t(
                `Tidak ada portal aktif yang cocok dengan pencarian "${searchQuery}".`,
                `No active portals match "${searchQuery}".`
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {clusteredActivePortals.map(({ cluster, items }) => (
                <div key={cluster.id} className="space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-zinc-200/80 pb-1.5 dark:border-zinc-800">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      {isEn ? cluster.labelEn : cluster.labelId}
                    </h3>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isEn ? cluster.subtitleEn : cluster.subtitleId}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                    {items.map(({ portal, title, description, metaNote, targetPage, badge }) => {
                      const Icon = portal.icon;
                      const needsCheckInNow = portal.requiresCheckIn && !isAttendanceSatisfied;

                      return (
                        <button
                          key={portal.id}
                          type="button"
                          onClick={() =>
                            handleTryOpenPortal(title, targetPage, portal.requiresCheckIn, portal.id)
                          }
                          className={`group flex flex-col justify-between rounded-2xl border bg-white p-4 text-left transition-colors duration-150 dark:bg-zinc-900 ${
                            needsCheckInNow
                              ? 'border-zinc-200/90 hover:border-amber-400/80 dark:border-zinc-800 dark:hover:border-amber-500/60'
                              : 'border-zinc-200 hover:border-brand-500/80 dark:border-zinc-800 dark:hover:border-brand-500/70'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100/80 text-brand-700 transition-colors group-hover:bg-brand-500 group-hover:text-zinc-950 dark:bg-brand-500/15 dark:text-brand-300 dark:group-hover:bg-brand-500 dark:group-hover:text-zinc-950">
                                <Icon className="h-5 w-5" />
                              </span>
                              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-zinc-900 dark:group-hover:text-brand-400" />
                            </div>

                            <h4 className="mt-3 font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                              {title}
                            </h4>
                            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              {description}
                            </p>
                          </div>

                          <div className="mt-3.5 border-t border-zinc-100 pt-2.5 text-[11px] font-medium dark:border-zinc-800/80">
                            {needsCheckInNow ? (
                              <span className="text-amber-700 dark:text-amber-400">
                                {t('Check-In untuk membuka', 'Check-In required')}
                              </span>
                            ) : badge ? (
                              <span
                                className={`tabular-nums ${
                                  badge.tone === 'critical'
                                    ? 'font-semibold text-red-600 dark:text-red-400'
                                    : badge.tone === 'warning'
                                      ? 'font-semibold text-amber-700 dark:text-amber-400'
                                      : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {badge.text}
                              </span>
                            ) : (
                              <span
                                className={
                                  !portal.requiresCheckIn
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-slate-500 dark:text-slate-400'
                                }
                              >
                                {metaNote}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 4: Compact Collapsible Corporate Roadmap */}
        {visibleFuturePortals.length > 0 && (
          <section
            aria-labelledby="roadmap-sistem-heading"
            className="rounded-2xl border border-dashed border-zinc-300 bg-white/70 p-4 dark:border-zinc-700 dark:bg-zinc-900/50"
          >
            <button
              type="button"
              onClick={() => setRoadmapExpanded((v) => !v)}
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <div>
                <h2
                  id="roadmap-sistem-heading"
                  className="text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                >
                  {t('Pengembangan Sistem Corporate', 'Corporate Systems Roadmap')} ·{' '}
                  <span className="font-normal text-slate-500 dark:text-slate-400">
                    {isEn
                      ? `${visibleFuturePortals.length} upcoming modules (CRM, E-Commerce, Procurement ERP)`
                      : `${visibleFuturePortals.length} modul berikutnya (CRM, E-Commerce, Procurement ERP)`}
                  </span>
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 whitespace-nowrap shrink-0 dark:text-brand-400">
                {showRoadmap ? t('Ringkas', 'Collapse') : t('Lihat Roadmap', 'View Roadmap')}
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${showRoadmap ? 'rotate-180' : ''}`}
                />
              </span>
            </button>

            {showRoadmap && (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {visibleFuturePortals.map((future) => {
                  const Icon = future.icon;
                  return (
                    <button
                      key={future.id}
                      type="button"
                      onClick={() => setSelectedRoadmapPortal(future)}
                      className="group flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 text-left transition-colors hover:border-brand-500/80 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-brand-500/60"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 transition-colors group-hover:bg-brand-100 group-hover:text-brand-800 dark:bg-zinc-800 dark:text-zinc-300 dark:group-hover:bg-brand-500/20 dark:group-hover:text-brand-300">
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="text-[11px] font-medium text-brand-700 dark:text-brand-400">
                            {t('Segera Hadir', 'Coming Soon')}
                          </span>
                        </div>
                        <h3 className="mt-3 text-xs font-bold text-zinc-900 dark:text-zinc-100">
                          {isEn ? future.titleEn : future.titleId}
                        </h3>
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                          {isEn ? future.descriptionEn : future.descriptionId}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-2 text-[11px] font-medium text-slate-500 dark:border-zinc-800 dark:text-slate-400">
                        <span>{t('Rencana Modul', 'Module Plan')}</span>
                        <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Roadmap Preview Modal */}
      {selectedRoadmapPortal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-xs"
          onClick={() => setSelectedRoadmapPortal(null)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 bg-zinc-950 px-6 py-5 text-white dark:border-zinc-800">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-500/20 text-brand-400 ring-1 ring-brand-500/40">
                  <selectedRoadmapPortal.icon className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-xs font-medium text-brand-400">
                    {isEn ? selectedRoadmapPortal.phaseLabelEn : selectedRoadmapPortal.phaseLabelId}
                  </div>
                  <h3 className="font-display text-base font-bold text-white">
                    {isEn ? selectedRoadmapPortal.titleEn : selectedRoadmapPortal.titleId}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRoadmapPortal(null)}
                className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
                aria-label={t('Tutup modal roadmap', 'Close roadmap modal')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {isEn ? selectedRoadmapPortal.descriptionEn : selectedRoadmapPortal.descriptionId}
              </p>

              <div className="space-y-2 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {t('Cakupan Modul yang Direncanakan', 'Planned Module Scope')}
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {(isEn
                    ? selectedRoadmapPortal.plannedModulesEn
                    : selectedRoadmapPortal.plannedModulesId
                  ).map((mod) => (
                    <li key={mod} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-brand-400" />
                      <span>{mod}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-slate-300">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {t('Integrasi Ekosistem:', 'Ecosystem Integration:')}
                </span>{' '}
                {isEn
                  ? selectedRoadmapPortal.integrationSummaryEn
                  : selectedRoadmapPortal.integrationSummaryId}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedRoadmapPortal(null)}
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-zinc-950 px-5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-brand-500 dark:text-zinc-950 dark:hover:bg-brand-600"
                >
                  {t('Mengerti', 'Got It')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
