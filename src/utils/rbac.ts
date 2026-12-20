import type { AppPage } from '../components/SystemSidebar';
import type { UserRole } from '../types/auth';

const CLIENT_ALLOWED_PAGES = new Set<AppPage>([
  'client_portal',
  'client_assets',
  'client_repairs',
  'client_tickets',
  'client_managed_services',
  'client_services',
  'doc_verify',
  'client_profile',
]);

const CLIENT_FINANCE_ALLOWED_PAGES = new Set<AppPage>([
  'client_portal',
  'client_quotations',
  'client_invoices',
  'client_managed_services',
  'client_services',
  'doc_verify',
  'client_profile',
]);

const ANY_CLIENT_PORTAL_PAGES = new Set<AppPage>([
  ...CLIENT_ALLOWED_PAGES,
  ...CLIENT_FINANCE_ALLOWED_PAGES,
]);

const EMPLOYEE_ALLOWED_PAGES = new Set<AppPage>([
  'portal_hub',
  'hris_profile',
  'hris_identity',
  'hris_attendance',
  'hris_leave',
  'hris_overtime',
  'hris_payroll',
  'hris_announcements',
]);

const HR_ALLOWED_PAGES = new Set<AppPage>([
  'portal_hub',
  'summary',
  'kpi_quest',
  'cmp_directory',
  'cmp_branches',
  'cmp_contacts',
  'cmp_assets',
  'cmp_services',
  'add_company',
  'add_branch',
  'add_contact',
  'inv_stock',
  'inv_inbound',
  'inv_outbound',
  'inv_reorder',
  'inv_opname',
  'inv_warranty',
  'inv_suppliers',
  'add_sparepart',
  'add_part_in',
  'add_part_out',
  'add_opname',
  'add_supplier',
  'hd_tickets',
  'hd_board',
  'hd_sla',
  'hd_contracts',
  'hd_kb',
  'hd_reports',
  'add_ticket',
  'add_contract',
  'add_kb',
  'device_handovers',
  'maintenance',
  'projects',
  'service_reports',
  'managed_services',
  'third_party_services',
  'add_handover',
  'add_maintenance',
  'add_project',
  'add_service_report',
  'add_third_party_wo',
  'com_catalog',
  'com_quotations',
  'add_quotation',
  'com_purchase_requests',
  'add_purchase_request',
  'fin_bop',
  'add_finance',
  'data_all',
  'data_asset',
  'data_network',
  'data_license',
  'add_asset',
  'add_network',
  'add_license',
  'scopes',
  'folders',
  'tags',
  'doc_verify',
  'hris_profile',
  'hris_identity',
  'hris_attendance',
  'hris_employees',
  'hris_leave',
  'hris_shifts',
  'hris_overtime',
  'hris_payroll',
  'hris_contracts',
  'hris_announcements',
]);

const TECHNICIAN_BLOCKED_PAGES = new Set<AppPage>([
  'fin_overview',
  'fin_accounts',
  'fin_invoices',
  'fin_payables',
  'fin_aging_ar',
  'add_invoice',
  'fin_ledger',
  'fin_reports',
  'fin_accounting',
  'fin_acc_tax',
  'fin_acc_journals',
  'fin_acc_ledger',
  'fin_acc_reports',
  'fin_acc_reconciliation',
  'fin_acc_fixed_assets',
  'fin_acc_closing',
  'fin_acc_mapping',
  'fin_acc_coa',
  'fin_acc_recurring',
  'fin_acc_budget',
  'fin_acc_cost_center',
  'fin_acc_currency',
  'com_quotations',
  'add_quotation',
  'add_managed_service',
  'hris_employees',
  'hris_shifts',
  'hris_contracts',
  'backup',
  'sys_users',
  'sys_signatures',
  'sys_audit',
  'client_portal',
  'client_assets',
  'client_repairs',
  'client_tickets',
  'client_quotations',
  'client_invoices',
  'client_managed_services',
  'client_services',
  'client_profile',
]);

const STAFF_ADMIN_ALLOWED_PAGES = new Set<AppPage>([
  'portal_hub',
  'summary',
  'kpi_quest',
  'cmp_directory',
  'cmp_branches',
  'cmp_contacts',
  'cmp_assets',
  'cmp_services',
  'add_company',
  'add_branch',
  'add_contact',
  'inv_stock',
  'inv_inbound',
  'inv_outbound',
  'inv_reorder',
  'inv_opname',
  'inv_warranty',
  'inv_suppliers',
  'add_sparepart',
  'add_part_in',
  'add_part_out',
  'add_opname',
  'add_supplier',
  'hd_tickets',
  'hd_board',
  'hd_sla',
  'hd_contracts',
  'hd_kb',
  'hd_reports',
  'add_ticket',
  'add_contract',
  'add_kb',
  'device_handovers',
  'maintenance',
  'projects',
  'service_reports',
  'managed_services',
  'third_party_services',
  'add_handover',
  'add_maintenance',
  'add_project',
  'add_service_report',
  'add_managed_service',
  'add_third_party_wo',
  'com_catalog',
  'com_quotations',
  'add_quotation',
  'com_purchase_requests',
  'add_purchase_request',
  'fin_bop',
  'add_finance',
  'data_all',
  'data_asset',
  'data_network',
  'data_license',
  'add_asset',
  'add_network',
  'add_license',
  'scopes',
  'folders',
  'tags',
  'doc_verify',
  'hris_profile',
  'hris_identity',
  'hris_attendance',
  'hris_leave',
  'hris_overtime',
  'hris_payroll',
  'hris_announcements',
]);

const FINANCE_ALLOWED_PAGES = new Set<AppPage>([
  'portal_hub',
  'summary',
  'kpi_quest',
  'cmp_directory',
  'cmp_branches',
  'cmp_contacts',
  'cmp_assets',
  'cmp_services',
  'inv_stock',
  'inv_inbound',
  'inv_outbound',
  'inv_reorder',
  'inv_opname',
  'inv_warranty',
  'inv_suppliers',
  'hd_contracts',
  'projects',
  'service_reports',
  'device_handovers',
  'managed_services',
  'third_party_services',
  'com_catalog',
  'com_quotations',
  'add_quotation',
  'com_purchase_requests',
  'add_purchase_request',
  'fin_overview',
  'fin_accounts',
  'fin_invoices',
  'fin_payables',
  'fin_aging_ar',
  'add_invoice',
  'fin_bop',
  'fin_ledger',
  'fin_reports',
  'fin_accounting',
  'fin_acc_tax',
  'fin_acc_journals',
  'fin_acc_ledger',
  'fin_acc_reports',
  'fin_acc_reconciliation',
  'fin_acc_fixed_assets',
  'fin_acc_closing',
  'fin_acc_mapping',
  'fin_acc_coa',
  'fin_acc_recurring',
  'fin_acc_budget',
  'fin_acc_cost_center',
  'fin_acc_currency',
  'add_finance',
  'doc_verify',
  'hris_profile',
  'hris_identity',
  'hris_attendance',
  'hris_leave',
  'hris_overtime',
  'hris_payroll',
  'hris_contracts',
  'hris_announcements',
]);

export function isAnyClientRole(role: UserRole): boolean {
  return role === 'client' || role === 'client_finance';
}

export function getInitialLoginPageForRole(role: UserRole): AppPage {
  if (role === 'client' || role === 'client_finance') return 'client_portal';
  return 'portal_hub';
}

export function getDefaultPageForRole(role: UserRole): AppPage {
  if (role === 'client' || role === 'client_finance') return 'client_portal';
  if (role === 'employee') return 'hris_profile';
  if (role === 'hr') return 'hris_employees';
  if (role === 'finance') return 'fin_overview';
  return 'summary';
}

export function canAccessPage(role: UserRole, page: AppPage): boolean {
  if (page === 'cloud_files') {
    return true;
  }
  if (role === 'admin') {
    return !ANY_CLIENT_PORTAL_PAGES.has(page);
  }
  if (role === 'client') {
    return CLIENT_ALLOWED_PAGES.has(page);
  }
  if (role === 'client_finance') {
    return CLIENT_FINANCE_ALLOWED_PAGES.has(page);
  }
  if (role === 'employee') {
    return EMPLOYEE_ALLOWED_PAGES.has(page);
  }
  if (role === 'hr') {
    return HR_ALLOWED_PAGES.has(page);
  }
  if (role === 'staff_admin') {
    return STAFF_ADMIN_ALLOWED_PAGES.has(page);
  }
  if (role === 'finance') {
    return FINANCE_ALLOWED_PAGES.has(page);
  }
  if (role === 'technician') {
    return !TECHNICIAN_BLOCKED_PAGES.has(page);
  }
  return false;
}

export function canSeeCredentials(role: UserRole): boolean {
  return role === 'admin' || role === 'technician';
}

export function canManageUsersAndAudit(role: UserRole): boolean {
  return role === 'admin';
}

export function getFinanceAccessLevel(role: UserRole): 'full' | 'bop_only' | 'none' {
  if (role === 'admin' || role === 'finance') return 'full';
  if (role === 'staff_admin' || role === 'technician' || role === 'hr') return 'bop_only';
  return 'none';
}

export function canSeePayroll(role: UserRole): boolean {
  return role === 'admin' || role === 'finance' || role === 'hr';
}

export function canManagePayroll(role: UserRole): boolean {
  return role === 'admin' || role === 'finance' || role === 'hr';
}

export function canReleasePayroll(role: UserRole): boolean {
  return role === 'admin' || role === 'finance';
}

export function canManageEmployeeDirectory(role: UserRole): boolean {
  return role === 'admin' || role === 'hr';
}

export function canManageHrPolicies(role: UserRole): boolean {
  return role === 'admin' || role === 'hr';
}

export function canApproveLeaveRequests(role: UserRole): boolean {
  return role === 'admin' || role === 'hr' || role === 'staff_admin';
}

export function canApprovePrAdmin(role: UserRole): boolean {
  return role === 'admin' || role === 'staff_admin';
}

export function canApprovePrFinance(role: UserRole): boolean {
  return role === 'admin' || role === 'finance';
}

export function canViewAllAttendance(role: UserRole): boolean {
  return role === 'admin' || role === 'hr' || role === 'staff_admin' || role === 'finance';
}

export function canPlayKpiQuest(role: UserRole): boolean {
  return role === 'staff_admin' || role === 'technician';
}

export function canConfigureKpiQuest(role: UserRole): boolean {
  return role === 'admin';
}

export function canApproveKpiCashbackOwner(role: UserRole): boolean {
  return role === 'admin';
}

export function canDisburseKpiCashbackFinance(role: UserRole): boolean {
  return role === 'admin' || role === 'finance';
}

export function canManageProductCatalog(role: UserRole): boolean {
  return role === 'admin' || role === 'staff_admin' || role === 'finance';
}

export function canSeeProductCatalogCost(role: UserRole): boolean {
  return role === 'admin' || role === 'staff_admin' || role === 'finance';
}

export function canCreateEditManagedServices(role: UserRole): boolean {
  return role === 'admin' || role === 'staff_admin';
}

export function canUpdateManagedServiceOperations(role: UserRole): boolean {
  return role === 'admin' || role === 'staff_admin' || role === 'technician';
}

export function canConvertManagedBillingToInvoice(role: UserRole): boolean {
  return role === 'admin' || role === 'finance';
}

export function canManageThirdPartyServices(role: UserRole): boolean {
  return role === 'admin' || role === 'staff_admin' || role === 'technician' || role === 'hr';
}

export function canConvertThirdPartyToAp(role: UserRole): boolean {
  return role === 'admin' || role === 'finance';
}

export function canManageCompanySignatures(role: UserRole): boolean {
  return role === 'admin';
}


