import {
  Boxes,
  Building2,
  Cloud,
  Coins,
  Database,
  FileSpreadsheet,
  Headset,
  Laptop,
  ShieldCheck,
  ShoppingCart,
  Trophy,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { AppPage } from '../components/SystemSidebar';
import type { AuthUser, UserRole } from '../types/auth';
import { canAccessPage } from './rbac';

export type PortalId =
  | 'operations'
  | 'helpdesk'
  | 'assets'
  | 'kpi'
  | 'clients'
  | 'commercial'
  | 'inventory'
  | 'finance'
  | 'accounting'
  | 'hris'
  | 'cloud_files'
  | 'security';

export type PortalClusterId =
  | 'operations_it'
  | 'business_clients'
  | 'finance_people'
  | 'docs_system';

export interface PortalClusterMeta {
  id: PortalClusterId;
  labelId: string;
  labelEn: string;
  subtitleId: string;
  subtitleEn: string;
}

export interface PortalMeta {
  id: PortalId;
  cluster: PortalClusterId;
  titleId: string;
  titleEn: string;
  shortLabelId: string;
  shortLabelEn: string;
  descriptionId: string;
  descriptionEn: string;
  icon: LucideIcon;
  requiresCheckIn: boolean;
  metaNoteId: string;
  metaNoteEn: string;
  defaultPageOrder: AppPage[];
}

export const PORTAL_CLUSTERS: PortalClusterMeta[] = [
  {
    id: 'operations_it',
    labelId: 'Operasional & Layanan IT',
    labelEn: 'IT Operations & Services',
    subtitleId: 'Pelayanan teknis, tiket SLA, aset perangkat, dan target tim',
    subtitleEn: 'Technical delivery, SLA tickets, device assets, and team targets',
  },
  {
    id: 'business_clients',
    labelId: 'Bisnis, Klien & Gudang',
    labelEn: 'Business, Clients & Warehouse',
    subtitleId: 'Relasi B2B, penawaran komersial, pengadaan, dan stok gudang',
    subtitleEn: 'B2B relationships, commercial quotes, procurement, and warehouse stock',
  },
  {
    id: 'finance_people',
    labelId: 'Keuangan, Pajak & SDM',
    labelEn: 'Finance, Tax & People',
    subtitleId: 'Arus kas harian, akuntansi PSAK & perpajakan, serta HRIS karyawan',
    subtitleEn: 'Daily cashflow, PSAK accounting & tax, and employee HRIS',
  },
  {
    id: 'docs_system',
    labelId: 'Dokumen & Sistem Admin',
    labelEn: 'Documents & System Admin',
    subtitleId: 'Penyimpanan cloud terenkripsi, keamanan akun, dan backup server',
    subtitleEn: 'Encrypted cloud storage, account security, and server backups',
  },
];

export const PORTAL_DEFINITIONS: PortalMeta[] = [
  {
    id: 'operations',
    cluster: 'operations_it',
    titleId: 'Operasional & Layanan IT',
    titleEn: 'IT Operations & Services',
    shortLabelId: 'Operasional IT',
    shortLabelEn: 'IT Operations',
    descriptionId:
      'Dashboard eksekutif, Managed Service, layanan mitra, serah terima unit, maintenance, proyek, dan BAIT.',
    descriptionEn:
      'Executive overview, Managed Services, partner WOs, unit handovers, maintenance, projects, and reports.',
    icon: Laptop,
    requiresCheckIn: true,
    metaNoteId: 'Dashboard · Layanan · BAIT',
    metaNoteEn: 'Dashboard · Services · Reports',
    defaultPageOrder: ['summary', 'maintenance', 'projects', 'device_handovers', 'managed_services'],
  },
  {
    id: 'helpdesk',
    cluster: 'operations_it',
    titleId: 'Helpdesk & SLA',
    titleEn: 'Helpdesk & SLA',
    shortLabelId: 'Helpdesk & SLA',
    shortLabelEn: 'Helpdesk & SLA',
    descriptionId:
      'Antrean tiket bantuan IT, papan Kanban, pemantauan SLA, kontrak vendor, basis SOP, dan beban agen.',
    descriptionEn:
      'IT support ticket queue, Kanban board, SLA alerts, vendor contracts, SOP base, and agent stats.',
    icon: Headset,
    requiresCheckIn: true,
    metaNoteId: 'Tiket · Kanban · SLA',
    metaNoteEn: 'Tickets · Kanban · SLA',
    defaultPageOrder: ['hd_tickets', 'hd_board', 'hd_sla', 'hd_contracts', 'hd_kb'],
  },
  {
    id: 'assets',
    cluster: 'operations_it',
    titleId: 'Basis Data Aset & Remote',
    titleEn: 'Asset & Remote Database',
    shortLabelId: 'Aset & Remote',
    shortLabelEn: 'Assets & Remote',
    descriptionId:
      'Inventaris perangkat IT, sesi remote RDM, kredensial aman, jaringan/VPN, lisensi, dan struktur folder.',
    descriptionEn:
      'IT device inventory, RDM remote sessions, credentials, network/VPN, licenses, and folder structure.',
    icon: Database,
    requiresCheckIn: true,
    metaNoteId: 'RDM · Kredensial · Lisensi',
    metaNoteEn: 'RDM · Credentials · Licenses',
    defaultPageOrder: ['data_all', 'data_session', 'data_asset', 'data_network', 'data_license'],
  },
  {
    id: 'kpi',
    cluster: 'operations_it',
    titleId: 'Arena Misi KPI',
    titleEn: 'KPI Quest Arena',
    shortLabelId: 'Arena KPI',
    shortLabelEn: 'KPI Arena',
    descriptionId:
      'Target misi harian tim teknis & admin, leaderboard poin kinerja, serta pencairan cashback bonus KPI.',
    descriptionEn:
      'Daily mission targets, team performance points leaderboard, and KPI bonus cashback claims.',
    icon: Trophy,
    requiresCheckIn: true,
    metaNoteId: 'Misi · Poin · Bonus',
    metaNoteEn: 'Quests · Points · Bonuses',
    defaultPageOrder: ['kpi_quest'],
  },
  {
    id: 'clients',
    cluster: 'business_clients',
    titleId: 'Perusahaan Klien (B2B)',
    titleEn: 'Client Companies (B2B)',
    shortLabelId: 'Perusahaan Klien',
    shortLabelEn: 'Client Companies',
    descriptionId:
      'Direktori perusahaan klien, lokasi cabang, kontak PIC, rekap aset terpasang, dan histori biaya layanan.',
    descriptionEn:
      'Client directory, branch sites, PIC contacts, installed asset summary, and service cost history.',
    icon: Building2,
    requiresCheckIn: true,
    metaNoteId: 'Klien · Cabang · PIC',
    metaNoteEn: 'Clients · Branches · PIC',
    defaultPageOrder: ['cmp_directory', 'cmp_branches', 'cmp_contacts', 'cmp_assets', 'cmp_services'],
  },
  {
    id: 'commercial',
    cluster: 'business_clients',
    titleId: 'Komersial & Pengadaan',
    titleEn: 'Commercial & Procurement',
    shortLabelId: 'Komersial & PR',
    shortLabelEn: 'Commercial & PR',
    descriptionId:
      'Surat penawaran harga (Quotation), persetujuan Purchase Request (PR), katalog SKU, dan supplier.',
    descriptionEn:
      'Price Quotations, Purchase Request (PR) approvals, SKU catalog, and supplier references.',
    icon: ShoppingCart,
    requiresCheckIn: true,
    metaNoteId: 'Quotation · PR · Katalog',
    metaNoteEn: 'Quotations · PR · Catalog',
    defaultPageOrder: ['com_quotations', 'com_purchase_requests', 'com_catalog'],
  },
  {
    id: 'inventory',
    cluster: 'business_clients',
    titleId: 'Inventory & Gudang',
    titleEn: 'Inventory & Warehouse',
    shortLabelId: 'Inventory',
    shortLabelEn: 'Inventory',
    descriptionId:
      'Stok gudang spare part, barang masuk supplier, keluar & ganti part, restock, opname, dan garansi.',
    descriptionEn:
      'Warehouse spare part stock, supplier inbound, part outbound, restock alerts, opname, and warranties.',
    icon: Boxes,
    requiresCheckIn: true,
    metaNoteId: 'Stok · Mutasi · Opname',
    metaNoteEn: 'Stock · Movements · Audit',
    defaultPageOrder: ['inv_stock', 'inv_inbound', 'inv_outbound', 'inv_opname', 'inv_suppliers'],
  },
  {
    id: 'finance',
    cluster: 'finance_people',
    titleId: 'Finance & Kas',
    titleEn: 'Finance & Treasury',
    shortLabelId: 'Finance & Kas',
    shortLabelEn: 'Finance & Cash',
    descriptionId:
      'Dashboard kas, rekening bank, tagihan & BOP, invoice piutang (AR), hutang supplier (AP), dan Laba Rugi.',
    descriptionEn:
      'Cash dashboard, bank accounts, billing & BOP, AR invoices, AP payables, and P&L overview.',
    icon: Coins,
    requiresCheckIn: true,
    metaNoteId: 'Kas · AR/AP · Invoice',
    metaNoteEn: 'Cash · AR/AP · Invoices',
    defaultPageOrder: ['fin_overview', 'fin_invoices', 'fin_payables', 'fin_accounts', 'fin_bop'],
  },
  {
    id: 'accounting',
    cluster: 'finance_people',
    titleId: 'Akuntansi & Pajak',
    titleEn: 'Accounting & Tax',
    shortLabelId: 'Akuntansi & Pajak',
    shortLabelEn: 'Accounting & Tax',
    descriptionId:
      'COA, Jurnal Umum ganda, Buku Besar, Laporan PSAK, rekonsiliasi bank, aset tetap, tutup buku & PPN/PPh.',
    descriptionEn:
      'COA, double-entry Journals, Ledger, PSAK Reports, bank reconciliation, fixed assets, closing & VAT/WHT.',
    icon: FileSpreadsheet,
    requiresCheckIn: true,
    metaNoteId: 'PSAK · Jurnal · PPN/PPh',
    metaNoteEn: 'PSAK · Journals · Tax',
    defaultPageOrder: [
      'fin_acc_tax',
      'fin_acc_reports',
      'fin_acc_journals',
      'fin_acc_ledger',
      'fin_accounting',
    ],
  },
  {
    id: 'hris',
    cluster: 'finance_people',
    titleId: 'HRIS & Karyawan',
    titleEn: 'HRIS & Employee Portal',
    shortLabelId: 'HRIS & Karyawan',
    shortLabelEn: 'HRIS & People',
    descriptionId:
      'Profil karyawan, absensi, cuti/izin, lembur, jadwal shift, kontrak HR, pengumuman, dan slip gaji.',
    descriptionEn:
      'Employee profiles, attendance logs, leave, overtime, shift schedules, HR contracts, and payslips.',
    icon: Users,
    requiresCheckIn: false,
    metaNoteId: 'Akses langsung tanpa Check-In',
    metaNoteEn: 'Direct access without Check-In',
    defaultPageOrder: ['hris_employees', 'hris_profile', 'hris_attendance', 'hris_leave'],
  },
  {
    id: 'cloud_files',
    cluster: 'docs_system',
    titleId: 'Portal Dokumen (Cloud)',
    titleEn: 'Document Portal (Cloud)',
    shortLabelId: 'Dokumen Cloud',
    shortLabelEn: 'Cloud Docs',
    descriptionId:
      'Penyimpanan file & folder terenkripsi AES-256-GCM dengan kontrol akses tim/klien dan verifikasi QR.',
    descriptionEn:
      'AES-256-GCM encrypted file & folder manager with team/client access control and QR verification.',
    icon: Cloud,
    requiresCheckIn: false,
    metaNoteId: 'Akses langsung · Terenkripsi',
    metaNoteEn: 'Direct access · Encrypted',
    defaultPageOrder: ['cloud_files', 'doc_verify'],
  },
  {
    id: 'security',
    cluster: 'docs_system',
    titleId: 'Sistem, Keamanan & Backup',
    titleEn: 'System, Security & Backup',
    shortLabelId: 'Sistem & Backup',
    shortLabelEn: 'System & Backup',
    descriptionId:
      'Manajemen akun & hak akses, tanda tangan digital resmi, audit log, PostgreSQL & backup terenkripsi.',
    descriptionEn:
      'User roles, official digital signatures, audit logs, PostgreSQL & full encrypted backups.',
    icon: ShieldCheck,
    requiresCheckIn: true,
    metaNoteId: 'Kontrol Administrator',
    metaNoteEn: 'Admin Controls',
    defaultPageOrder: ['sys_users', 'backup', 'sys_signatures', 'sys_audit'],
  },
];

export const PORTAL_BY_ID: Record<PortalId, PortalMeta> = PORTAL_DEFINITIONS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PortalId, PortalMeta>
);

const SHARED_PORTAL_PAGES: Partial<Record<AppPage, PortalId[]>> = {
  fin_bop: ['operations', 'finance'],
  add_finance: ['operations', 'finance'],
  com_catalog: ['inventory', 'commercial'],
  inv_suppliers: ['inventory', 'commercial'],
  add_supplier: ['inventory', 'commercial'],
  doc_verify: ['cloud_files', 'security'],
};

const STRICT_PAGE_PORTAL: Partial<Record<AppPage, PortalId>> = {
  // Operations & IT Services
  summary: 'operations',
  managed_services: 'operations',
  add_managed_service: 'operations',
  third_party_services: 'operations',
  add_third_party_wo: 'operations',
  device_handovers: 'operations',
  add_handover: 'operations',
  maintenance: 'operations',
  add_maintenance: 'operations',
  projects: 'operations',
  add_project: 'operations',
  service_reports: 'operations',
  add_service_report: 'operations',

  // Helpdesk & SLA
  hd_tickets: 'helpdesk',
  add_ticket: 'helpdesk',
  hd_board: 'helpdesk',
  hd_sla: 'helpdesk',
  hd_contracts: 'helpdesk',
  add_contract: 'helpdesk',
  hd_kb: 'helpdesk',
  add_kb: 'helpdesk',
  hd_reports: 'helpdesk',

  // Client Companies
  cmp_directory: 'clients',
  add_company: 'clients',
  cmp_branches: 'clients',
  add_branch: 'clients',
  cmp_contacts: 'clients',
  add_contact: 'clients',
  cmp_assets: 'clients',
  cmp_services: 'clients',

  // Commercial & Procurement
  com_quotations: 'commercial',
  add_quotation: 'commercial',
  com_purchase_requests: 'commercial',
  add_purchase_request: 'commercial',

  // Inventory & Warehouse
  inv_stock: 'inventory',
  add_sparepart: 'inventory',
  inv_inbound: 'inventory',
  add_part_in: 'inventory',
  inv_outbound: 'inventory',
  add_part_out: 'inventory',
  inv_reorder: 'inventory',
  inv_opname: 'inventory',
  add_opname: 'inventory',
  inv_warranty: 'inventory',

  // Asset & Remote Database
  data_all: 'assets',
  data_session: 'assets',
  add_session: 'assets',
  data_asset: 'assets',
  add_asset: 'assets',
  data_credential: 'assets',
  add_credential: 'assets',
  data_network: 'assets',
  add_network: 'assets',
  data_license: 'assets',
  add_license: 'assets',
  scopes: 'assets',
  folders: 'assets',
  tags: 'assets',

  // KPI Quest Arena
  kpi_quest: 'kpi',

  // Finance & Kas
  fin_overview: 'finance',
  fin_accounts: 'finance',
  fin_ledger: 'finance',
  fin_invoices: 'finance',
  add_invoice: 'finance',
  fin_payables: 'finance',
  fin_aging_ar: 'finance',
  fin_reports: 'finance',

  // Accounting & Tax
  fin_accounting: 'accounting',
  fin_acc_tax: 'accounting',
  fin_acc_reports: 'accounting',
  fin_acc_journals: 'accounting',
  fin_acc_ledger: 'accounting',
  fin_acc_reconciliation: 'accounting',
  fin_acc_fixed_assets: 'accounting',
  fin_acc_closing: 'accounting',
  fin_acc_recurring: 'accounting',
  fin_acc_budget: 'accounting',
  fin_acc_cost_center: 'accounting',
  fin_acc_currency: 'accounting',
  fin_acc_mapping: 'accounting',
  fin_acc_coa: 'accounting',

  // HRIS & Employee
  hris_profile: 'hris',
  hris_identity: 'hris',
  hris_attendance: 'hris',
  hris_leave: 'hris',
  hris_overtime: 'hris',
  hris_payroll: 'hris',
  hris_announcements: 'hris',
  hris_employees: 'hris',
  hris_shifts: 'hris',
  hris_contracts: 'hris',

  // Cloud Documents
  cloud_files: 'cloud_files',

  // System, Security & Backup
  sys_users: 'security',
  sys_signatures: 'security',
  sys_audit: 'security',
  backup: 'security',
};

export function resolvePortalTargetPage(portal: PortalMeta, user: AuthUser): AppPage | null {
  if (portal.id === 'hris') {
    if (user.role === 'hr' && canAccessPage(user.role, 'hris_employees')) {
      return 'hris_employees';
    }
    return canAccessPage(user.role, 'hris_profile') ? 'hris_profile' : null;
  }
  for (const page of portal.defaultPageOrder) {
    if (canAccessPage(user.role, page)) return page;
  }
  return null;
}

export function getAccessiblePortals(user: AuthUser): {
  portal: PortalMeta;
  targetPage: AppPage;
}[] {
  return PORTAL_DEFINITIONS.map((portal) => ({
    portal,
    targetPage: resolvePortalTargetPage(portal, user),
  })).filter(
    (entry): entry is { portal: PortalMeta; targetPage: AppPage } => Boolean(entry.targetPage)
  );
}

export function resolvePortalForPage(
  page: AppPage,
  currentPortal: PortalId = 'operations',
  role?: UserRole
): PortalId {
  if (role === 'employee') return 'hris';

  const shared = SHARED_PORTAL_PAGES[page];
  if (shared && shared.length > 0) {
    if (shared.includes(currentPortal)) return currentPortal;
    return shared[0];
  }

  const strict = STRICT_PAGE_PORTAL[page];
  if (strict) return strict;

  return currentPortal;
}

export function isPageProtectedByCheckIn(page: AppPage): boolean {
  if (page === 'portal_hub' || page === 'cloud_files' || page.startsWith('hris_')) {
    return false;
  }
  return true;
}

export function getPortalShortTitle(portalId: PortalId, isEn: boolean): string {
  const meta = PORTAL_BY_ID[portalId];
  return isEn ? meta.shortLabelEn : meta.shortLabelId;
}
