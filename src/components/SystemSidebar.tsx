import type { ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  BookOpen,
  Boxes,
  Briefcase,
  Building2,
  CalendarClock,
  CalendarOff,
  Calculator,
  ClipboardCheck,
  Clock,
  ClockAlert,
  Cloud,
  Coins,
  Columns3,
  Database,
  DatabaseBackup,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  FolderTree,
  Handshake,
  HardDrive,
  Headset,
  IdCard,
  KeyRound,
  Landmark,
  Laptop,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  MapPin,
  Megaphone,
  Monitor,
  Network,
  PackageCheck,
  PenTool,
  QrCode,
  Receipt,
  ReceiptText,
  RefreshCw,
  Scale,
  Settings2,
  ShieldCheck,
  ShoppingCart,
  Tag,
  TrendingUp,
  Trophy,
  Truck,
  UserCheck,
  UserCircle2,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { AuthUser } from '../types/auth';
import { AttendanceRecord, EntryCategory } from '../types/vault';
import { useI18n } from '../utils/i18n';
import {
  PORTAL_BY_ID,
  PortalId,
  resolvePortalForPage,
} from '../utils/portalConfig';
import {
  canAccessPage,
  canManagePayroll,
  getDefaultPageForRole,
  getFinanceAccessLevel,
  isAnyClientRole,
} from '../utils/rbac';

export function isHrisPage(page: AppPage): boolean {
  return page.startsWith('hris_');
}

export function isAccountingPage(page: AppPage): boolean {
  return page === 'fin_accounting' || page.startsWith('fin_acc_');
}

export function isFullFinancePage(page: AppPage): boolean {
  return (
    page === 'fin_overview' ||
    page === 'fin_accounts' ||
    page === 'fin_invoices' ||
    page === 'fin_payables' ||
    page === 'fin_aging_ar' ||
    page === 'fin_ledger' ||
    page === 'fin_reports' ||
    isAccountingPage(page)
  );
}

export function isSharedFinanceOperationalPage(page: AppPage): boolean {
  return (
    page === 'fin_bop' ||
    page === 'com_quotations' ||
    page === 'com_purchase_requests'
  );
}

export type AppPage =
  | 'portal_hub'
  | 'summary'
  | 'inv_stock'
  | 'inv_inbound'
  | 'inv_outbound'
  | 'inv_reorder'
  | 'inv_opname'
  | 'inv_warranty'
  | 'inv_suppliers'
  | 'hd_tickets'
  | 'hd_board'
  | 'hd_sla'
  | 'hd_contracts'
  | 'hd_kb'
  | 'hd_reports'
  | 'cmp_directory'
  | 'cmp_branches'
  | 'cmp_contacts'
  | 'cmp_assets'
  | 'cmp_services'
  | 'data_all'
  | 'data_session'
  | 'data_asset'
  | 'data_credential'
  | 'data_network'
  | 'data_license'
  | 'maintenance'
  | 'managed_services'
  | 'third_party_services'
  | 'projects'
  | 'service_reports'
  | 'device_handovers'
  | 'com_catalog'
  | 'com_quotations'
  | 'com_purchase_requests'
  | 'fin_overview'
  | 'fin_accounts'
  | 'fin_invoices'
  | 'fin_payables'
  | 'fin_aging_ar'
  | 'fin_bop'
  | 'fin_ledger'
  | 'fin_reports'
  | 'fin_accounting'
  | 'fin_acc_tax'
  | 'fin_acc_journals'
  | 'fin_acc_ledger'
  | 'fin_acc_reports'
  | 'fin_acc_reconciliation'
  | 'fin_acc_fixed_assets'
  | 'fin_acc_closing'
  | 'fin_acc_mapping'
  | 'fin_acc_coa'
  | 'fin_acc_recurring'
  | 'fin_acc_budget'
  | 'fin_acc_cost_center'
  | 'fin_acc_currency'
  | 'kpi_quest'
  | 'hris_profile'
  | 'hris_identity'
  | 'hris_attendance'
  | 'hris_employees'
  | 'hris_leave'
  | 'hris_shifts'
  | 'hris_overtime'
  | 'hris_payroll'
  | 'hris_contracts'
  | 'hris_announcements'
  | 'add_session'
  | 'add_asset'
  | 'add_credential'
  | 'add_network'
  | 'add_license'
  | 'add_company'
  | 'add_branch'
  | 'add_contact'
  | 'add_sparepart'
  | 'add_part_in'
  | 'add_part_out'
  | 'add_opname'
  | 'add_supplier'
  | 'add_maintenance'
  | 'add_managed_service'
  | 'add_third_party_wo'
  | 'add_project'
  | 'add_service_report'
  | 'add_handover'
  | 'add_quotation'
  | 'add_purchase_request'
  | 'add_invoice'
  | 'add_finance'
  | 'add_contract'
  | 'add_ticket'
  | 'add_kb'
  | 'scopes'
  | 'folders'
  | 'tags'
  | 'backup'
  | 'cloud_files'
  | 'sys_users'
  | 'sys_signatures'
  | 'sys_audit'
  | 'doc_verify'
  | 'client_portal'
  | 'client_assets'
  | 'client_repairs'
  | 'client_tickets'
  | 'client_quotations'
  | 'client_invoices'
  | 'client_services'
  | 'client_managed_services'
  | 'client_profile';

interface NavMenuItem {
  id: AppPage;
  label: string;
  icon: typeof LayoutDashboard;
  count?: number;
}

interface NavGroup {
  key: string;
  heading?: string;
  items: NavMenuItem[];
}

interface SystemSidebarProps {
  currentUser: AuthUser;
  activeShift: AttendanceRecord | null;
  onRequestCheckOut?: () => void;
  onLogout: () => void;
  activePage: AppPage;
  activePortal?: PortalId;
  workspaceContext?: 'operations' | 'finance';
  onNavigate: (page: AppPage) => void;
  onOpenPortalHub?: () => void;
  counts: {
    total: number;
    byCategory: Record<EntryCategory, number>;
    companies: number;
    cmpBranches: number;
    cmpContacts: number;
    invStock: number;
    invInbound: number;
    invOutbound: number;
    invLowStock: number;
    invOpname: number;
    invWarrantyAlerts: number;
    invSuppliers: number;
    hdTotal: number;
    hdOpen: number;
    hdSlaAlerts: number;
    hdContracts: number;
    hdKb: number;
    maintenance: number;
    managedServices: number;
    thirdPartyWorkOrders: number;
    projects: number;
    serviceReports: number;
    deviceHandovers: number;
    comCatalog: number;
    comQuotations: number;
    comPurchaseRequests: number;
    finInvoices: number;
    finAccounts: number;
    finPendingPayables: number;
    finPendingConfirmations: number;
    finBop: number;
    finLedger: number;
    hrisEmployees: number;
    hrisPendingLeaves: number;
    hrisPendingApprovals: number;
    kpiQuestBadge: number;
    scopes: number;
    folders: number;
    tags: number;
    clientAssets: number;
    clientRepairs: number;
    clientTicketsOpen: number;
    clientServices: number;
    clientManagedServices: number;
    clientPendingQuotations: number;
    clientUnpaidInvoices: number;
  };
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function SystemSidebar({
  currentUser,
  activePage,
  activePortal,
  onNavigate,
  onOpenPortalHub,
  counts,
  mobileOpen,
  onCloseMobile,
}: SystemSidebarProps) {
  const { isEn, t } = useI18n();

  const isClient = isAnyClientRole(currentUser.role);
  const isClientFinance = currentUser.role === 'client_finance';
  const financeLevel = getFinanceAccessLevel(currentUser.role);

  const resolvedPortal: PortalId =
    activePortal ?? resolvePortalForPage(activePage, 'operations', currentUser.role);
  const portalMeta = PORTAL_BY_ID[resolvedPortal];
  const PortalIcon = portalMeta.icon;

  const filterByRole = (items: NavMenuItem[]): NavMenuItem[] =>
    items.filter((item) => canAccessPage(currentUser.role, item.id));

  const handleSelect = (id: AppPage) => {
    onNavigate(id);
    onCloseMobile();
  };

  const renderMenuButton = (item: NavMenuItem) => {
    const Icon = item.icon;
    const isActive = activePage === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelect(item.id)}
        className={`flex min-h-[36px] w-full items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-[13px] transition-colors ${
          isActive
            ? 'bg-zinc-950 font-semibold text-white dark:bg-brand-500/15 dark:text-brand-300'
            : 'font-medium text-slate-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-slate-300 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100'
        }`}
      >
        <span className="flex items-center gap-2.5 truncate">
          <Icon
            className={`h-4 w-4 shrink-0 ${
              isActive
                ? 'text-brand-500 dark:text-brand-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          />
          <span className="truncate">{item.label}</span>
        </span>
        {typeof item.count === 'number' && (
          <span
            className={`text-xs font-medium tabular-nums ${
              isActive
                ? 'text-zinc-300 dark:text-brand-300/80'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {item.count}
          </span>
        )}
      </button>
    );
  };

  const renderShortcutButton = (
    targetPage: AppPage,
    label: string,
    Icon: typeof LayoutDashboard
  ) => (
    <button
      key={`shortcut-${targetPage}`}
      type="button"
      onClick={() => handleSelect(targetPage)}
      className="flex min-h-[34px] w-full items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition-colors hover:border-brand-500/60 hover:bg-zinc-100 dark:border-zinc-700/80 dark:bg-zinc-800/60 dark:text-zinc-200 dark:hover:bg-zinc-800"
    >
      <span className="flex items-center gap-2 truncate">
        <Icon className="h-3.5 w-3.5 shrink-0 text-brand-700 dark:text-brand-400" />
        <span className="truncate">{label}</span>
      </span>
      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
    </button>
  );

  const renderGroups = (groups: NavGroup[]) => {
    const visibleGroups = groups
      .map((g) => ({ ...g, items: isClient ? g.items : filterByRole(g.items) }))
      .filter((g) => g.items.length > 0);

    return (
      <div className="space-y-4">
        {visibleGroups.map((group, idx) => (
          <div
            key={group.key}
            className={
              idx > 0
                ? 'border-t border-zinc-100 pt-3 dark:border-zinc-800/80'
                : undefined
            }
          >
            {group.heading && (
              <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {group.heading}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => renderMenuButton(item))}
            </div>
          </div>
        ))}
      </div>
    );
  };

  // Client portal navigation (strictly isolated)
  const buildClientGroups = (): NavGroup[] => {
    if (isClientFinance) {
      return [
        {
          key: 'cf_home',
          items: [
            {
              id: 'client_portal',
              label: t('Ringkasan Portal Finance', 'Finance Portal Overview'),
              icon: LayoutDashboard,
            },
          ],
        },
        {
          key: 'cf_docs',
          heading: t('Dokumen & Pembayaran', 'Documents & Payments'),
          items: [
            {
              id: 'client_quotations',
              label: t('Penawaran Harga', 'Price Quotations'),
              icon: FileSpreadsheet,
              count: counts.clientPendingQuotations,
            },
            {
              id: 'client_invoices',
              label: t('Invoice & Kwitansi', 'Invoices & Receipts'),
              icon: Receipt,
              count: counts.clientUnpaidInvoices,
            },
          ],
        },
        {
          key: 'cf_services',
          heading: t('Layanan & Profil', 'Services & Profile'),
          items: [
            {
              id: 'client_managed_services',
              label: t('Layanan Terkontrak', 'Contracted Services'),
              icon: ShieldCheck,
              count: counts.clientManagedServices,
            },
            {
              id: 'client_services',
              label: t('Progres Project & BA', 'Project Progress & Reports'),
              icon: FolderKanban,
              count: counts.clientServices,
            },
            {
              id: 'cloud_files',
              label: t('Dokumen Perusahaan', 'Company Documents'),
              icon: Cloud,
            },
            {
              id: 'doc_verify',
              label: t('Verifikasi Dokumen QR', 'QR Document Verification'),
              icon: QrCode,
            },
            {
              id: 'client_profile',
              label: t('Profil & PIC Perusahaan', 'Company Profile & PIC'),
              icon: Building2,
            },
          ],
        },
      ];
    }

    return [
      {
        key: 'c_home',
        items: [
          {
            id: 'client_portal',
            label: t('Ringkasan Portal', 'Portal Overview'),
            icon: LayoutDashboard,
          },
        ],
      },
      {
        key: 'c_assets',
        heading: t('Data Aset Perusahaan', 'Company Asset Data'),
        items: [
          {
            id: 'client_assets',
            label: t('Daftar Aset & Lisensi', 'Assets & Licenses List'),
            icon: HardDrive,
            count: counts.clientAssets,
          },
          {
            id: 'client_repairs',
            label: t('Riwayat Perbaikan & Part', 'Repair & Part History'),
            icon: Wrench,
            count: counts.clientRepairs,
          },
        ],
      },
      {
        key: 'c_services',
        heading: t('Layanan & Profil', 'Services & Profile'),
        items: [
          {
            id: 'client_managed_services',
            label: t('Layanan Terkontrak', 'Contracted Services'),
            icon: ShieldCheck,
            count: counts.clientManagedServices,
          },
          {
            id: 'client_tickets',
            label: t('Tiket & Bantuan IT', 'IT Tickets & Support'),
            icon: Headset,
            count: counts.clientTicketsOpen,
          },
          {
            id: 'client_services',
            label: t('Progres & Berita Acara', 'Progress & Service Reports'),
            icon: FileText,
            count: counts.clientServices,
          },
          {
            id: 'cloud_files',
            label: t('Dokumen Perusahaan', 'Company Documents'),
            icon: Cloud,
          },
          {
            id: 'doc_verify',
            label: t('Verifikasi Dokumen QR', 'QR Document Verification'),
            icon: QrCode,
          },
          {
            id: 'client_profile',
            label: t('Profil & PIC Perusahaan', 'Company Profile & PIC'),
            icon: Building2,
          },
        ],
      },
    ];
  };

  // Dedicated focused groups per internal portal
  const buildPortalGroups = (): { groups: NavGroup[]; shortcuts: ReactNode[] } => {
    switch (resolvedPortal) {
      case 'operations':
        return {
          groups: [
            {
              key: 'ops_main',
              items: [
                {
                  id: 'summary',
                  label: t('Dashboard Operasional', 'Operations Dashboard'),
                  icon: LayoutDashboard,
                },
              ],
            },
            {
              key: 'ops_services',
              heading: t('Layanan & Pekerjaan', 'Services & Field Work'),
              items: [
                {
                  id: 'managed_services',
                  label: t('Kontrak Managed Service', 'Managed Service Contracts'),
                  icon: ShieldCheck,
                  count: counts.managedServices,
                },
                {
                  id: 'third_party_services',
                  label: t('Layanan Pihak Ketiga', 'Third-Party Services'),
                  icon: Handshake,
                  count: counts.thirdPartyWorkOrders,
                },
                {
                  id: 'device_handovers',
                  label: t('Serah Terima Unit', 'Device Handovers'),
                  icon: Laptop,
                  count: counts.deviceHandovers,
                },
                {
                  id: 'maintenance',
                  label: t('Maintenance / Perbaikan', 'Maintenance / Repairs'),
                  icon: Wrench,
                  count: counts.maintenance,
                },
                {
                  id: 'projects',
                  label: t('Service Project Base', 'Service Projects'),
                  icon: FolderKanban,
                  count: counts.projects,
                },
                {
                  id: 'service_reports',
                  label: t('Berita Acara & Report', 'Service Reports'),
                  icon: FileText,
                  count: counts.serviceReports,
                },
              ],
            },
            {
              key: 'ops_cost',
              heading: t('Biaya Lapangan', 'Field Expenses'),
              items: [
                {
                  id: 'fin_bop',
                  label: t('BOP Kunjungan', 'Field Visit BOP'),
                  icon: Wallet,
                  count: counts.finBop,
                },
              ],
            },
          ],
          shortcuts: [
            ...(canAccessPage(currentUser.role, 'hd_tickets')
              ? [renderShortcutButton('hd_tickets', t('Buka Helpdesk & SLA', 'Open Helpdesk & SLA'), Headset)]
              : []),
          ],
        };

      case 'helpdesk':
        return {
          groups: [
            {
              key: 'hd_queue',
              heading: t('Antrean & SLA', 'Queue & SLA'),
              items: [
                {
                  id: 'hd_tickets',
                  label: t('Antrean & Tiket', 'Ticket Queue'),
                  icon: Headset,
                  count: counts.hdOpen,
                },
                {
                  id: 'hd_board',
                  label: t('Papan Status (Kanban)', 'Status Board (Kanban)'),
                  icon: Columns3,
                  count: counts.hdTotal,
                },
                {
                  id: 'hd_sla',
                  label: t('Pemantauan SLA', 'SLA Monitoring'),
                  icon: ClockAlert,
                  count: counts.hdSlaAlerts,
                },
              ],
            },
            {
              key: 'hd_refs',
              heading: t('Referensi & Laporan', 'Reference & Analytics'),
              items: [
                {
                  id: 'hd_contracts',
                  label: t('Kontrak Vendor IT', 'IT Vendor Contracts'),
                  icon: FileCheck2,
                  count: counts.hdContracts,
                },
                {
                  id: 'hd_kb',
                  label: t('Basis Pengetahuan (SOP)', 'Knowledge Base (SOP)'),
                  icon: BookOpen,
                  count: counts.hdKb,
                },
                {
                  id: 'hd_reports',
                  label: t('Beban Agen & Statistik', 'Agent Load & Stats'),
                  icon: BarChart3,
                },
              ],
            },
          ],
          shortcuts: [],
        };

      case 'clients':
        return {
          groups: [
            {
              key: 'cmp_main',
              heading: t('Manajemen Klien B2B', 'B2B Client Management'),
              items: [
                {
                  id: 'cmp_directory',
                  label: t('Profil & Daftar Klien', 'Client Profiles & List'),
                  icon: Building2,
                  count: counts.companies,
                },
                {
                  id: 'cmp_branches',
                  label: t('Lokasi & Cabang Klien', 'Client Sites & Branches'),
                  icon: MapPin,
                  count: counts.cmpBranches,
                },
                {
                  id: 'cmp_contacts',
                  label: t('Direktori Kontak & PIC', 'Contacts & PIC Directory'),
                  icon: Users,
                  count: counts.cmpContacts,
                },
              ],
            },
            {
              key: 'cmp_summary',
              heading: t('Ringkasan Klien', 'Client Summaries'),
              items: [
                {
                  id: 'cmp_assets',
                  label: t('Rekap Aset & Part Klien', 'Client Assets & Parts'),
                  icon: HardDrive,
                  count: counts.total,
                },
                {
                  id: 'cmp_services',
                  label: t('Ringkasan Layanan & Biaya', 'Service & Cost Summary'),
                  icon: Briefcase,
                },
              ],
            },
          ],
          shortcuts: [],
        };

      case 'commercial':
        return {
          groups: [
            {
              key: 'com_main',
              heading: t('Penjualan & Pengadaan', 'Sales & Procurement'),
              items: [
                {
                  id: 'com_quotations',
                  label: t('Penawaran (Quotation)', 'Quotations'),
                  icon: FileSpreadsheet,
                  count: counts.comQuotations,
                },
                {
                  id: 'com_purchase_requests',
                  label: 'Purchase Request (PR)',
                  icon: ShoppingCart,
                  count: counts.comPurchaseRequests,
                },
              ],
            },
            {
              key: 'com_ref',
              heading: t('Referensi Master', 'Master Reference'),
              items: [
                {
                  id: 'com_catalog',
                  label: t('Master Katalog SKU', 'Master SKU Catalog'),
                  icon: PackageCheck,
                  count: counts.comCatalog,
                },
                {
                  id: 'inv_suppliers',
                  label: t('Direktori Supplier', 'Supplier Directory'),
                  icon: Truck,
                  count: counts.invSuppliers,
                },
              ],
            },
          ],
          shortcuts: [],
        };

      case 'inventory':
        return {
          groups: [
            {
              key: 'inv_ops',
              heading: t('Operasional Gudang', 'Warehouse Operations'),
              items: [
                {
                  id: 'inv_stock',
                  label: t('Stok Gudang', 'Warehouse Stock'),
                  icon: Boxes,
                  count: counts.invStock,
                },
                {
                  id: 'inv_inbound',
                  label: t('Barang Masuk (Beli)', 'Stock Inbound (Purchase)'),
                  icon: ArrowDownLeft,
                  count: counts.invInbound,
                },
                {
                  id: 'inv_outbound',
                  label: t('Keluar & Ganti Part', 'Outbound & Part Swap'),
                  icon: ArrowUpRight,
                  count: counts.invOutbound,
                },
                {
                  id: 'inv_reorder',
                  label: t('Peringatan Restock', 'Restock Alerts'),
                  icon: AlertTriangle,
                  count: counts.invLowStock,
                },
              ],
            },
            {
              key: 'inv_ctrl',
              heading: t('Audit & Master Data', 'Audit & Master Data'),
              items: [
                {
                  id: 'inv_opname',
                  label: t('Stok Opname (Audit)', 'Stock Opname (Audit)'),
                  icon: ClipboardCheck,
                  count: counts.invOpname,
                },
                {
                  id: 'inv_warranty',
                  label: t('Pemantauan Garansi', 'Warranty Monitoring'),
                  icon: ShieldCheck,
                  count: counts.invWarrantyAlerts,
                },
                {
                  id: 'com_catalog',
                  label: t('Master Katalog SKU', 'Master SKU Catalog'),
                  icon: PackageCheck,
                  count: counts.comCatalog,
                },
                {
                  id: 'inv_suppliers',
                  label: t('Direktori Supplier', 'Supplier Directory'),
                  icon: Truck,
                  count: counts.invSuppliers,
                },
              ],
            },
          ],
          shortcuts: [],
        };

      case 'assets':
        return {
          groups: [
            {
              key: 'ast_data',
              heading: t('Inventaris & Koneksi', 'Inventory & Connections'),
              items: [
                {
                  id: 'data_all',
                  label: t('Semua Data Aset', 'All Asset Data'),
                  icon: Database,
                  count: counts.total,
                },
                {
                  id: 'data_session',
                  label: t('Sesi Remote', 'Remote Sessions'),
                  icon: Monitor,
                  count: counts.byCategory.session,
                },
                {
                  id: 'data_asset',
                  label: t('Aset Hardware', 'Hardware Assets'),
                  icon: HardDrive,
                  count: counts.byCategory.asset,
                },
                {
                  id: 'data_credential',
                  label: t('Kredensial', 'Credentials'),
                  icon: KeyRound,
                  count: counts.byCategory.credential,
                },
                {
                  id: 'data_network',
                  label: t('Jaringan & VPN', 'Network & VPN'),
                  icon: Network,
                  count: counts.byCategory.network,
                },
                {
                  id: 'data_license',
                  label: t('Lisensi Software', 'Software Licenses'),
                  icon: Award,
                  count: counts.byCategory.license,
                },
              ],
            },
            {
              key: 'ast_struct',
              heading: t('Struktur & Relasi', 'Structure & Relations'),
              items: [
                {
                  id: 'scopes',
                  label: t('Ruang Lingkup', 'Scopes'),
                  icon: Layers,
                  count: counts.scopes,
                },
                {
                  id: 'folders',
                  label: t('Direktori Folder', 'Folder Directory'),
                  icon: FolderTree,
                  count: counts.folders,
                },
                {
                  id: 'tags',
                  label: t('Manajemen Tag', 'Tag Management'),
                  icon: Tag,
                  count: counts.tags,
                },
              ],
            },
          ],
          shortcuts: [],
        };

      case 'finance':
        return {
          groups: [
            {
              key: 'fin_home',
              items: [
                {
                  id: 'fin_overview',
                  label: t('Dashboard Keuangan', 'Finance Dashboard'),
                  icon: TrendingUp,
                },
              ],
            },
            {
              key: 'fin_cash',
              heading: t('Kas, Bank & Transaksi', 'Cash, Bank & Transactions'),
              items: [
                {
                  id: 'fin_accounts',
                  label: t('Rekening Kas & Transfer', 'Cash Accounts & Transfers'),
                  icon: Landmark,
                  count: counts.finAccounts,
                },
                {
                  id: 'fin_ledger',
                  label: t('Tagihan & Kas Ops', 'Billing & Ops Cash'),
                  icon: ReceiptText,
                  count: counts.finLedger,
                },
                {
                  id: 'fin_bop',
                  label: t('BOP Kunjungan', 'Field Visit Expenses (BOP)'),
                  icon: Wallet,
                  count: counts.finBop,
                },
              ],
            },
            {
              key: 'fin_arap',
              heading: t('Piutang & Hutang', 'AR & AP'),
              items: [
                {
                  id: 'fin_invoices',
                  label: t('Invoice & Piutang (AR)', 'Invoices & AR'),
                  icon: Receipt,
                  count:
                    counts.finPendingConfirmations > 0
                      ? counts.finPendingConfirmations
                      : counts.finInvoices,
                },
                {
                  id: 'fin_payables',
                  label: t('Hutang Supplier (AP)', 'Supplier Payables (AP)'),
                  icon: ClipboardCheck,
                  count: counts.finPendingPayables,
                },
                {
                  id: 'fin_aging_ar',
                  label: t('Aging Piutang (AR)', 'AR Aging'),
                  icon: ClockAlert,
                },
                {
                  id: 'fin_reports',
                  label: t('Laporan Laba Rugi & PPN', 'P&L & VAT Reports'),
                  icon: BarChart3,
                },
              ],
            },
          ],
          shortcuts:
            financeLevel === 'full' && canAccessPage(currentUser.role, 'fin_acc_tax')
              ? [
                  renderShortcutButton(
                    'fin_acc_tax',
                    t('Portal Akuntansi & Pajak', 'Accounting & Tax Portal'),
                    FileSpreadsheet
                  ),
                ]
              : [],
        };

      case 'accounting':
        return {
          groups: [
            {
              key: 'acc_reports',
              heading: t('Pajak & Laporan PSAK', 'Tax & PSAK Reports'),
              items: [
                { id: 'fin_acc_tax', label: t('Pajak (PPN & PPh)', 'Tax (VAT & WHT)'), icon: Calculator },
                { id: 'fin_acc_reports', label: t('Laporan PSAK (5)', 'PSAK Reports (5)'), icon: Scale },
                { id: 'fin_accounting', label: t('Ringkasan Akuntansi', 'Accounting Overview'), icon: TrendingUp },
              ],
            },
            {
              key: 'acc_book',
              heading: t('Pembukuan Inti', 'Core Bookkeeping'),
              items: [
                { id: 'fin_acc_journals', label: t('Jurnal Umum', 'General Journal'), icon: BookOpen },
                { id: 'fin_acc_ledger', label: t('Buku Besar', 'General Ledger'), icon: FileSpreadsheet },
                { id: 'fin_acc_reconciliation', label: t('Rekonsiliasi Bank', 'Bank Reconciliation'), icon: Landmark },
                { id: 'fin_acc_closing', label: t('Saldo Awal & Tutup Buku', 'Opening & Closing'), icon: Lock },
              ],
            },
            {
              key: 'acc_analysis',
              heading: t('Aset Tetap & Analisis', 'Fixed Assets & Analysis'),
              items: [
                { id: 'fin_acc_fixed_assets', label: t('Aset Tetap', 'Fixed Assets'), icon: Building2 },
                { id: 'fin_acc_recurring', label: t('Jurnal Berulang', 'Recurring Journals'), icon: RefreshCw },
                { id: 'fin_acc_budget', label: t('Anggaran & Realisasi', 'Budget vs Actual'), icon: BarChart3 },
                { id: 'fin_acc_cost_center', label: t('Laba-Rugi Klien & Proyek', 'Client & Project P&L'), icon: Briefcase },
                { id: 'fin_acc_currency', label: t('Multi-Currency & Kurs', 'Multi-Currency & FX'), icon: Coins },
              ],
            },
            {
              key: 'acc_setup',
              heading: t('Konfigurasi Akun', 'Account Setup'),
              items: [
                { id: 'fin_acc_mapping', label: t('Pemetaan Akun', 'Account Mapping'), icon: Settings2 },
                { id: 'fin_acc_coa', label: t('Bagan Akun (COA)', 'Chart of Accounts (COA)'), icon: Layers },
              ],
            },
          ],
          shortcuts: canAccessPage(currentUser.role, 'fin_overview')
            ? [
                renderShortcutButton(
                  'fin_overview',
                  t('Kembali ke Finance & Kas', 'Go to Finance & Cash'),
                  Coins
                ),
              ]
            : [],
        };

      case 'hris':
        return {
          groups: [
            {
              key: 'hr_ess',
              heading: t('Portal Karyawan Pribadi', 'Personal Employee Portal'),
              items: [
                { id: 'hris_profile', label: t('Profil Saya (ESS)', 'My Profile (ESS)'), icon: UserCircle2 },
                { id: 'hris_identity', label: t('Identitas Karyawan Saya', 'My Employee ID'), icon: IdCard },
                { id: 'hris_attendance', label: t('Absensi & Kehadiran', 'Attendance & Logs'), icon: UserCheck },
                {
                  id: 'hris_leave',
                  label: t('Cuti & Izin Kerja', 'Leave & Permissions'),
                  icon: CalendarOff,
                  count: counts.hrisPendingLeaves,
                },
                { id: 'hris_overtime', label: t('Lembur & Koreksi Absen', 'Overtime & Corrections'), icon: Clock },
                {
                  id: 'hris_payroll',
                  label: canManagePayroll(currentUser.role)
                    ? t('Penggajian & Slip Gaji', 'Payroll & Payslips')
                    : t('Slip Gaji Saya', 'My Payslips'),
                  icon: Wallet,
                },
                { id: 'hris_announcements', label: t('Pengumuman & SOP HR', 'HR Announcements & SOP'), icon: Megaphone },
              ],
            },
            {
              key: 'hr_mgmt',
              heading: t('Manajemen SDM & Kebijakan', 'HR & Policy Management'),
              items: [
                {
                  id: 'hris_employees',
                  label: t('Direktori Karyawan', 'Employee Directory'),
                  icon: Users,
                  count: counts.hrisEmployees,
                },
                { id: 'hris_shifts', label: t('Shift & Kalender Libur', 'Shifts & Holiday Calendar'), icon: CalendarClock },
                { id: 'hris_contracts', label: t('Kontrak & Dokumen HR', 'HR Contracts & Docs'), icon: FileText },
              ],
            },
          ],
          shortcuts: [],
        };

      case 'kpi':
        return {
          groups: [
            {
              key: 'kpi_main',
              heading: t('Kinerja & Bonus Tim', 'Team Performance & Bonus'),
              items: [
                {
                  id: 'kpi_quest',
                  label: t('Arena Misi KPI', 'KPI Quest Arena'),
                  icon: Trophy,
                  count: counts.kpiQuestBadge > 0 ? counts.kpiQuestBadge : undefined,
                },
              ],
            },
          ],
          shortcuts: [],
        };

      case 'cloud_files':
        return {
          groups: [
            {
              key: 'cf_docs',
              heading: t('Manajemen Dokumen', 'Document Management'),
              items: [
                {
                  id: 'cloud_files',
                  label: t('Cloud File Manager', 'Cloud File Manager'),
                  icon: Cloud,
                },
                {
                  id: 'doc_verify',
                  label: t('Verifikasi Dokumen QR', 'QR Document Verification'),
                  icon: QrCode,
                },
              ],
            },
          ],
          shortcuts: canAccessPage(currentUser.role, 'backup')
            ? [
                renderShortcutButton(
                  'backup',
                  t('Backup & Server Lokal', 'Backups & Local Server'),
                  DatabaseBackup
                ),
              ]
            : [],
        };

      case 'security':
        return {
          groups: [
            {
              key: 'sec_ctrl',
              heading: t('Keamanan & Akses', 'Security & Access'),
              items: [
                { id: 'sys_users', label: t('Pengguna & Hak Akses', 'Users & Access Roles'), icon: UserCheck },
                { id: 'sys_signatures', label: t('TTD & Stempel Resmi', 'Digital Signatures & Stamps'), icon: PenTool },
                { id: 'doc_verify', label: t('Verifikasi Dokumen QR', 'QR Document Verification'), icon: QrCode },
                { id: 'sys_audit', label: t('Audit Log Sistem', 'System Audit Log'), icon: Activity },
              ],
            },
            {
              key: 'sec_infra',
              heading: t('Infrastruktur & Backup', 'Infrastructure & Backup'),
              items: [
                { id: 'backup', label: t('Cadangan & Server Lokal', 'Backup & Local Server'), icon: DatabaseBackup },
              ],
            },
          ],
          shortcuts: [],
        };
    }
  };

  const internalContent = !isClient ? buildPortalGroups() : null;

  const sidebarContent = (
    <div className="flex h-full w-[268px] flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      {/* Brand Header */}
      <div className="flex h-14 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
        <a
          href="#portal"
          onClick={(e) => {
            e.preventDefault();
            if (!isClient && onOpenPortalHub) {
              onOpenPortalHub();
              onCloseMobile();
            } else {
              handleSelect(getDefaultPageForRole(currentUser.role));
            }
          }}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black p-1 ring-1 ring-zinc-900/10 dark:ring-zinc-700">
            <img
              src="/assets/aistudio/image_3bcb1cb6.png"
              alt="Logo AIVA SKT"
              className="h-full w-full object-contain"
            />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-display text-base font-bold tracking-tight text-zinc-950 dark:text-white">
              AIVA <span className="text-brand-600 dark:text-brand-400">SKT</span>
            </span>
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {isClient
                ? isClientFinance
                  ? t('Portal Keuangan Klien', 'Client Finance Portal')
                  : t('Portal Layanan Klien', 'Client Service Portal')
                : isEn
                  ? portalMeta.shortLabelEn
                  : portalMeta.shortLabelId}
            </span>
          </span>
        </a>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label={t('Tutup menu sistem', 'Close system menu')}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 lg:hidden dark:hover:bg-zinc-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Active Portal Context Strip (Internal Users) */}
      {!isClient && (
        <div className="border-b border-zinc-100 bg-zinc-50/70 px-3 py-2.5 dark:border-zinc-800/80 dark:bg-zinc-950/40">
          <div className="flex items-center gap-2.5 rounded-xl border border-zinc-200/80 bg-white px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-900">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-800 dark:bg-brand-500/15 dark:text-brand-300">
              <PortalIcon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-xs font-bold text-zinc-900 dark:text-zinc-100">
                {isEn ? portalMeta.titleEn : portalMeta.titleId}
              </div>
              <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                {t('Portal Aktif', 'Active Portal')}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Focused Portal Navigation */}
      <nav
        className="flex-1 overflow-y-auto p-3"
        aria-label={t('Menu Portal Aktif', 'Active Portal Menu')}
      >
        {isClient ? (
          renderGroups(buildClientGroups())
        ) : (
          <div className="space-y-4">
            {internalContent && renderGroups(internalContent.groups)}
            {internalContent && internalContent.shortcuts.length > 0 && (
              <div className="space-y-1.5 border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
                <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  {t('Lintas Portal', 'Related Portal')}
                </div>
                {internalContent.shortcuts}
              </div>
            )}
          </div>
        )}
      </nav>

      {/* Back to Portal Hub Footer (Internal Users) */}
      {!isClient && onOpenPortalHub && (
        <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => {
              onOpenPortalHub();
              onCloseMobile();
            }}
            className="flex h-9 w-full items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-700 transition-colors hover:border-brand-500/70 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <span className="flex items-center gap-2">
              <ArrowLeft className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
              {t('Semua Portal', 'All Portals')}
            </span>
            <LayoutGrid className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <div className="hidden shrink-0 lg:flex">{sidebarContent}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
