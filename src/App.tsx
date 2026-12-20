import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Bell,
  ClipboardCheck,
  Coins,
  LayoutGrid,
  Loader2,
  Menu,
  PackageCheck,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trophy,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { AddDeviceHandoverPage } from './components/AddDeviceHandoverPage';
import { AddFinancePage } from './components/AddFinancePage';
import { AuthGateView } from './components/AuthGateView';
import { ForcePasswordChangeView } from './components/ForcePasswordChangeView';
import { BackupRestoreView } from './components/BackupRestoreView';
import { CloudFileManagerView } from './components/CloudFileManagerView';
import {
  ClientAssetsSummaryView,
  ClientBranchesView,
  ClientContactsView,
  ClientServicesSummaryView,
} from './components/ClientManagementViews';
import {
  ClientFinanceInvoicesView,
  ClientFinanceOverviewView,
  ClientFinanceQuotationsView,
} from './components/ClientFinancePortalViews';
import {
  ClientPortalAssetsView,
  ClientPortalManagedServicesView,
  ClientPortalOverviewView,
  ClientPortalProfileView,
  ClientPortalRepairsView,
  ClientPortalServicesView,
  ClientPortalTicketsView,
} from './components/ClientPortalViews';
import { AddManagedServicePage } from './components/AddManagedServicePage';
import { ManagedServicesView } from './components/ManagedServicesView';
import {
  AddThirdPartyWorkOrderPage,
  ThirdPartyServicesView,
} from './components/ThirdPartyServicesViews';
import {
  CompanySignatureSettingsView,
  DocumentVerifyView,
} from './components/SignatureAndVerifyViews';
import { CompaniesView } from './components/CompanyModulesView';
import { DatabaseModuleView } from './components/DatabaseModuleView';
import {
  AddAssetPage,
  AddCredentialPage,
  AddLicensePage,
  AddNetworkPage,
  AddSessionPage,
  DedicatedEntryPageProps,
} from './components/DedicatedEntryPages';
import {
  AddInvoicePage,
  AddPurchaseRequestPage,
  AddQuotationPage,
  InvoicePrefillDraft,
} from './components/CommercialAddPages';
import {
  FinanceInvoicesView,
  PrPurchaseCompletionMeta,
  PurchaseRequestsView,
  QuotationsView,
} from './components/CommercialViews';
import { AccountingTab, AccountingTaxView } from './components/AccountingTaxViews';
import {
  BudgetVsActualView,
  CostCenterProfitabilityView,
  MultiCurrencyFxView,
  RecurringJournalsView,
} from './components/AccountingPriority3Panels';
import {
  CheckOutConfirmModal,
  HrisAttendanceView,
  HrisEmployeesView,
  HrisLeaveView,
} from './components/HrisViews';
import { SaasPortalHubView } from './components/SaasPortalHubView';
import {
  HrisAnnouncementsView,
  HrisContractsDocsView,
  HrisMyIdentityView,
  HrisMyProfileView,
  HrisOvertimeCorrectionView,
  HrisPayrollView,
  HrisShiftHolidaysView,
} from './components/HrisExtendedViews';
import { KpiQuestView, playKpiChimeSound } from './components/KpiQuestView';
import { DeviceHandoversView } from './components/DeviceHandoversView';
import { EntryDetailDrawer } from './components/EntryDetailDrawer';
import {
  FinanceAccountsView,
  FinancePayablesAgingView,
  FinanceReportsView,
} from './components/FinanceEnterpriseViews';
import {
  FinanceBopView,
  FinanceLedgerView,
  FinanceOverviewView,
} from './components/FinanceViews';
import { FolderManagerView } from './components/FolderManagerView';
import {
  AddClientBranchPage,
  AddClientContactPage,
  AddCompanyPage,
  AddContractPage,
  AddKnowledgeArticlePage,
  AddMaintenancePage,
  AddPartInboundPage,
  AddPartOutboundPage,
  AddProjectPage,
  AddSparePartPage,
  AddStockOpnamePage,
  AddSupplierPage,
  AddTicketPage,
} from './components/GlpiAddPages';
import { VendorContractsView } from './components/HelpdeskContractsView';
import {
  HelpdeskBoardView,
  HelpdeskKnowledgeView,
  HelpdeskReportsView,
  HelpdeskSlaView,
  HelpdeskTicketsView,
} from './components/HelpdeskManagementViews';
import {
  InventoryInboundView,
  InventoryOpnameView,
  InventoryOutboundView,
  InventoryReorderView,
  InventoryStockView,
  InventorySuppliersView,
  InventoryWarrantyView,
} from './components/InventoryManagementViews';
import { InventorySummaryView } from './components/InventorySummaryView';
import { MaintenanceView } from './components/MaintenanceView';
import { ProductCatalogView } from './components/ProductCatalogView';
import type { CatalogImportRow } from './utils/catalogExcel';
import { ScopeExplorerView } from './components/ScopeExplorerView';
import { ServiceProjectsView } from './components/ServiceProjectsView';
import {
  AddServiceReportPage,
  ServiceReportPrefillDraft,
} from './components/AddServiceReportPage';
import { ServiceReportsView } from './components/ServiceReportsView';
import {
  AppPage,
  isFullFinancePage,
  isHrisPage,
  isSharedFinanceOperationalPage,
  SystemSidebar,
} from './components/SystemSidebar';
import { AuditLogView, UserManagementView } from './components/SystemSecurityViews';
import { TagManagerView } from './components/TagManagerView';
import { AuthUser } from './types/auth';
import { LanguageSwitcher, useI18n } from './utils/i18n';
import { TopBarProfileMenu } from './components/TopBarProfileMenu';
import { PortalSwitcherMenu } from './components/PortalSwitcherMenu';
import {
  isPageProtectedByCheckIn,
  PortalId,
  resolvePortalForPage,
} from './utils/portalConfig';
import { PinLockScreen } from './components/PinLockScreen';
import { PinSetupModal } from './components/PinSetupModal';
import {
  AttendanceCorrectionRequest,
  AttendanceRecord,
  AttendanceStatus,
  AttendanceWorkMode,
  ClientBranch,
  ClientContact,
  ClientInvoice,
  ClientInvoiceLineItem,
  ClientInvoiceStatus,
  ClientQuotation,
  CompanyEntity,
  CompanySignatureConfig,
  DeviceHandover,
  DeviceHandoverStatus,
  DigitalSignatureStamp,
  EmployeeContractDoc,
  EmployeeProfile,
  EntryCategory,
  FinanceAccount,
  FinancePaymentMethod,
  FinancePaymentStatus,
  FinanceTransaction,
  FinanceTransactionType,
  FinanceTransfer,
  HelpdeskTicket,
  HrAnnouncement,
  HrAnnouncementCategory,
  HrShiftSettings,
  InvoicePaymentConfirmation,
  InvoicePaymentRecord,
  KnowledgeArticle,
  KpiCashbackClaim,
  KpiMissionRuleKey,
  KpiPointTransaction,
  KpiQuestConfig,
  LeaveRequest,
  LeaveRequestType,
  MaintenanceRecord,
  MaintenanceStatus,
  ManagedServiceBillingPeriod,
  ManagedServiceContract,
  ManagedServiceVisitSchedule,
  OvertimeRequest,
  PartInboundLog,
  PartReplacementLog,
  PartUsageItem,
  PayrollSlip,
  AccountBudgetItem,
  AccountingAccountMapping,
  AccountingPeriodLock,
  BankStatementLine,
  CoaAccount,
  CurrencyRateItem,
  FixedAssetRecord,
  JournalEntry,
  RecurringJournalTemplate,
  ProductCatalogItem,
  ProjectStatus,
  PurchaseReceiptAttachment,
  PurchaseRequest,
  QuotationStatus,
  TaxFilingRecord,
  ServiceProject,
  ServiceReport,
  ServiceReportPartItem,
  ServiceReportStatus,
  SparePartItem,
  StockOpnameRecord,
  SupplierEntity,
  SupplierPayable,
  SupplierPayableStatus,
  SupplierPaymentRecord,
  ThirdPartyPartner,
  ThirdPartyWorkOrder,
  ThirdPartyWorkOrderStatus,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  UserSignatureProfile,
  VaultData,
  VaultEntry,
  VaultFolder,
  VaultScope,
  VendorContract,
} from './types/vault';
import { buildReversalJournal } from './utils/accountingHelpers';
import {
  fetchRemoteVault,
  lockCurrentSession,
  logoutSession,
  postAuditEvent,
  restoreSessionOnBoot,
  saveRemoteVault,
  submitClientVaultAction,
  unlockSessionWithPin,
} from './utils/authClient';
import {
  canAccessPage,
  canApproveKpiCashbackOwner,
  canApproveLeaveRequests,
  canApprovePrAdmin,
  canApprovePrFinance,
  canConfigureKpiQuest,
  canConvertManagedBillingToInvoice,
  canConvertThirdPartyToAp,
  canCreateEditManagedServices,
  canDisburseKpiCashbackFinance,
  canManageCompanySignatures,
  canManageEmployeeDirectory,
  canManageHrPolicies,
  canManagePayroll,
  canManageProductCatalog,
  canManageThirdPartyServices,
  canManageUsersAndAudit,
  canPlayKpiQuest,
  canReleasePayroll,
  canSeeCredentials,
  canSeePayroll,
  canSeeProductCatalogCost,
  canUpdateManagedServiceOperations,
  canViewAllAttendance,
  getDefaultPageForRole,
  getFinanceAccessLevel,
  getInitialLoginPageForRole,
  isAnyClientRole,
} from './utils/rbac';
import {
  addMonthsToIsoDate,
  clearInMemoryVaultCache,
  createEmptyEntry,
  createEmptyVaultData,
  generateId,
  generateNextSequenceNumber,
  getDefaultCompanySignatureConfig,
  getDefaultHrShiftSettings,
  getDefaultKpiQuestConfig,
  getLocalDateIso,
  loadThemePreference,
  loadVaultData,
  normalizeVaultData,
  resolveManagedContractStatus,
  saveThemePreference,
  saveVaultData,
} from './utils/storage';
import { resolveUniqueSktDocumentNumber } from './utils/sktLetterhead';

const ADD_PAGE_BY_CATEGORY: Record<EntryCategory, AppPage> = {
  session: 'add_session',
  asset: 'add_asset',
  credential: 'add_credential',
  network: 'add_network',
  license: 'add_license',
};

const DATA_PAGE_BY_CATEGORY: Record<EntryCategory, AppPage> = {
  session: 'data_session',
  asset: 'data_asset',
  credential: 'data_credential',
  network: 'data_network',
  license: 'data_license',
};

function isAddPage(page: AppPage): boolean {
  return page.startsWith('add_');
}

function applyPartUsageDelta(
  parts: SparePartItem[],
  previousUsed: PartUsageItem[],
  nextUsed: PartUsageItem[],
  now: string
): SparePartItem[] {
  const deltaByPartId = new Map<string, number>();
  for (const prevItem of previousUsed) {
    deltaByPartId.set(prevItem.partId, (deltaByPartId.get(prevItem.partId) ?? 0) - prevItem.qty);
  }
  for (const nextItem of nextUsed) {
    deltaByPartId.set(nextItem.partId, (deltaByPartId.get(nextItem.partId) ?? 0) + nextItem.qty);
  }
  if (deltaByPartId.size === 0) return parts;

  return parts.map((part) => {
    const delta = deltaByPartId.get(part.id);
    if (!delta) return part;
    return {
      ...part,
      stockQty: Math.max(0, part.stockQty - delta),
      updatedAt: now,
    };
  });
}

export default function App() {
  const { isEn, t, getCategoryLabel, getRoleLabel } = useI18n();
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [sessionChecking, setSessionChecking] = useState(true);
  const [sessionLocked, setSessionLocked] = useState(false);
  const [pinRemainingAttempts, setPinRemainingAttempts] = useState(5);
  const [pinSetupOpen, setPinSetupOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [syncErrorMsg, setSyncErrorMsg] = useState<string | null>(null);
  const [vault, setVault] = useState<VaultData>(() => loadVaultData());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [activePage, setActivePage] = useState<AppPage>('portal_hub');
  const [activePortal, setActivePortal] = useState<PortalId>('operations');
  const [workspaceContext, setWorkspaceContext] = useState<'operations' | 'finance'>('operations');
  const [lastOperationalPage, setLastOperationalPage] = useState<AppPage>('summary');
  const [activeCompanyId, setActiveCompanyId] = useState<string>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // RDM Entry Editor State
  const [detailEntryId, setDetailEntryId] = useState<string | null>(null);
  const [editingEntry, setEditingEntry] = useState<VaultEntry | null>(null);
  const [editorDefaultFolderId, setEditorDefaultFolderId] = useState<string | null>(null);
  const [editorDefaultScopeId, setEditorDefaultScopeId] = useState<string | null>(null);
  const [editorDefaultLinkedAssetId, setEditorDefaultLinkedAssetId] = useState<string | null>(null);
  const [editorDefaultLinkedCredentialId, setEditorDefaultLinkedCredentialId] = useState<string | null>(null);
  const [editorDefaultRelatedIds, setEditorDefaultRelatedIds] = useState<string[]>([]);
  const [editorChainedFromName, setEditorChainedFromName] = useState<string | null>(null);
  const [editorInstanceKey, setEditorInstanceKey] = useState(0);
  const [returnPageAfterEdit, setReturnPageAfterEdit] = useState<AppPage>('data_all');

  // GLPI & Inventory Module Editor State
  const [glpiFormKey, setGlpiFormKey] = useState(0);
  const [editingCompany, setEditingCompany] = useState<CompanyEntity | null>(null);
  const [editingBranch, setEditingBranch] = useState<ClientBranch | null>(null);
  const [editingContact, setEditingContact] = useState<ClientContact | null>(null);
  const [editingSupplier, setEditingSupplier] = useState<SupplierEntity | null>(null);
  const [editingSparePart, setEditingSparePart] = useState<SparePartItem | null>(null);
  const [editingPartReplacement, setEditingPartReplacement] = useState<PartReplacementLog | null>(
    null
  );
  const [defaultPartForMovement, setDefaultPartForMovement] = useState<string | null>(null);
  const [defaultAssetForPartOut, setDefaultAssetForPartOut] = useState<string | null>(null);
  const [editingMaintenance, setEditingMaintenance] = useState<MaintenanceRecord | null>(null);
  const [maintenancePrefill, setMaintenancePrefill] =
    useState<Partial<MaintenanceRecord> | null>(null);
  const [editingProject, setEditingProject] = useState<ServiceProject | null>(null);
  const [editingServiceReport, setEditingServiceReport] = useState<ServiceReport | null>(null);
  const [serviceReportDraftPrefill, setServiceReportDraftPrefill] =
    useState<ServiceReportPrefillDraft | null>(null);
  const [editingHandover, setEditingHandover] = useState<DeviceHandover | null>(null);
  const [editingContract, setEditingContract] = useState<VendorContract | null>(null);
  const [editingManagedContract, setEditingManagedContract] =
    useState<ManagedServiceContract | null>(null);
  const [renewingManagedContract, setRenewingManagedContract] =
    useState<ManagedServiceContract | null>(null);
  const [editingThirdPartyWo, setEditingThirdPartyWo] = useState<ThirdPartyWorkOrder | null>(null);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  const remoteHydratedRef = useRef(false);
  const lastActivityRef = useRef<number>(Date.now());
  const [editingTicket, setEditingTicket] = useState<HelpdeskTicket | null>(null);
  const [editingKnowledgeArticle, setEditingKnowledgeArticle] = useState<KnowledgeArticle | null>(
    null
  );
  const [defaultTicketContractId, setDefaultTicketContractId] = useState<string | null>(null);
  const [defaultTicketManagedContractId, setDefaultTicketManagedContractId] = useState<
    string | null
  >(null);
  const [selectedTicketForQueue, setSelectedTicketForQueue] = useState<string | null>(null);
  const [editingFinance, setEditingFinance] = useState<FinanceTransaction | null>(null);
  const [defaultFinanceType, setDefaultFinanceType] =
    useState<FinanceTransactionType>('BOP Kunjungan');
  const [editingInvoice, setEditingInvoice] = useState<ClientInvoice | null>(null);
  const [invoicePrefillDraft, setInvoicePrefillDraft] =
    useState<InvoicePrefillDraft | null>(null);
  const [editingQuotation, setEditingQuotation] = useState<ClientQuotation | null>(null);
  const [editingPurchaseRequest, setEditingPurchaseRequest] =
    useState<PurchaseRequest | null>(null);
  const [bypassCheckInAsSupervisor, setBypassCheckInAsSupervisor] = useState(false);
  const [checkOutModalOpen, setCheckOutModalOpen] = useState(false);
  const [pendingBlockedPortalTitle, setPendingBlockedPortalTitle] = useState<string | null>(null);
  const [kpiToast, setKpiToast] = useState<{
    title: string;
    points: number;
    ref: string;
  } | null>(null);

  const [preFilterFolder, setPreFilterFolder] = useState<string>('all');
  const [preFilterScope, setPreFilterScope] = useState<string>('all');

  useEffect(() => {
    if (!kpiToast) return;
    const timer = window.setTimeout(() => setKpiToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [kpiToast]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    if (!currentUser) return;
    if (!canAccessPage(currentUser.role, activePage)) {
      setActivePage(getInitialLoginPageForRole(currentUser.role));
      return;
    }
    if (isAnyClientRole(currentUser.role)) {
      const boundId = currentUser.companyId ?? '__unassigned_client__';
      if (activeCompanyId !== boundId) {
        setActiveCompanyId(boundId);
      }
      if (detailEntryId) {
        setDetailEntryId(null);
      }
    }
  }, [currentUser, activePage, activeCompanyId, detailEntryId]);

  const effectiveCompanyId =
    currentUser && isAnyClientRole(currentUser.role)
      ? currentUser.companyId ?? '__unassigned_client__'
      : activeCompanyId;

  const persistVault = (updater: (prev: VaultData) => VaultData) => {
    setVault((prev) => saveVaultData(updater(prev)));
  };

  const hydrateVaultForUser = useCallback(async (user: AuthUser) => {
    remoteHydratedRef.current = false;
    try {
      const res = await fetchRemoteVault<VaultData>();
      let mergedVault: VaultData | null = null;
      if (res.exists && res.vault) {
        mergedVault = normalizeVaultData(res.vault);
      }
      if (mergedVault) {
        setVault(saveVaultData(mergedVault));
      } else if (!res.exists && !isAnyClientRole(user.role)) {
        const empty = createEmptyVaultData();
        setVault(saveVaultData(empty));
      }
      setSyncStatus('idle');
      setSyncErrorMsg(null);
    } catch (err) {
      const e = err as Error & { status?: number; code?: string };
      if (e.status === 423 || e.code === 'SESSION_LOCKED') {
        remoteHydratedRef.current = false;
        clearInMemoryVaultCache();
        setVault(createEmptyVaultData());
        setSessionLocked(true);
        return;
      }
      setSyncStatus('error');
      setSyncErrorMsg(e.message || t('Gagal memuat data dari server.', 'Failed to load data from server.'));
    } finally {
      remoteHydratedRef.current = true;
    }
  }, [t]);

  const handleLockScreen = useCallback(() => {
    remoteHydratedRef.current = false;
    clearInMemoryVaultCache();
    setVault(createEmptyVaultData());
    setDetailEntryId(null);
    setNotifPopoverOpen(false);
    setPinSetupOpen(false);
    setCheckOutModalOpen(false);
    setSyncStatus('idle');
    setSyncErrorMsg(null);
    setSessionLocked(true);
    void lockCurrentSession();
  }, []);

  // Restore cookie-backed session on initial page load / refresh (F5).
  // If the user has a PIN configured, server auto-locks the session and triggers PinLockScreen.
  useEffect(() => {
    let active = true;
    void restoreSessionOnBoot()
      .then(async (res) => {
        if (!active) return;
        if (res.authenticated && res.user) {
          const u = res.user;
          setCurrentUser(u);
          const initialPage = getInitialLoginPageForRole(u.role);
          const roleOpDefault = getDefaultPageForRole(u.role);
          setActivePage(initialPage);
          if (!isHrisPage(roleOpDefault) && !isAnyClientRole(u.role)) {
            setLastOperationalPage(roleOpDefault);
          }
          if (isAnyClientRole(u.role)) {
            setActiveCompanyId(u.companyId ?? '__unassigned_client__');
          } else {
            setActiveCompanyId('all');
          }
          if (res.locked) {
            remoteHydratedRef.current = false;
            clearInMemoryVaultCache();
            setVault(createEmptyVaultData());
            setPinRemainingAttempts(res.remainingAttempts ?? 5);
            setSessionLocked(true);
          } else {
            setSessionLocked(false);
            if (!u.mustChangePassword) {
              await hydrateVaultForUser(u);
            }
          }
        } else {
          setCurrentUser(null);
          setSessionLocked(false);
          clearInMemoryVaultCache();
        }
      })
      .finally(() => {
        if (active) setSessionChecking(false);
      });
    return () => {
      active = false;
    };
  }, [hydrateVaultForUser]);

  // Idle auto-lock timer when user has a PIN enabled
  useEffect(() => {
    if (!currentUser || sessionLocked || currentUser.mustChangePassword || !currentUser.hasPin) {
      return;
    }
    const timeoutMinutes = currentUser.idleTimeoutMinutes ?? 10;
    const timeoutMs = Math.max(1, timeoutMinutes) * 60 * 1000;
    lastActivityRef.current = Date.now();

    let lastTouch = 0;
    const markActivity = () => {
      const now = Date.now();
      if (now - lastTouch > 1500) {
        lastTouch = now;
        lastActivityRef.current = now;
      }
    };

    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const;
    events.forEach((ev) => window.addEventListener(ev, markActivity, { passive: true }));
    const interval = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current >= timeoutMs) {
        handleLockScreen();
      }
    }, 10_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActivity));
      window.clearInterval(interval);
    };
  }, [currentUser, sessionLocked, handleLockScreen]);

  const performVaultSync = useCallback(
    async (dataToSync: VaultData, _user: AuthUser) => {
      setSyncStatus('saving');
      setSyncErrorMsg(null);
      try {
        await saveRemoteVault(dataToSync);
        setSyncStatus('saved');
      } catch (err) {
        const e = err as Error & { status?: number; code?: string };
        if (e.status === 423 || e.code === 'SESSION_LOCKED') {
          handleLockScreen();
          return;
        }
        setSyncStatus('error');
        setSyncErrorMsg(
          e.message ||
            t('Gagal menyimpan perubahan ke server. Silakan coba lagi.', 'Failed to save changes to server. Please try again.')
        );
      }
    },
    [handleLockScreen, t]
  );

  useEffect(() => {
    if (
      !currentUser ||
      sessionLocked ||
      currentUser.mustChangePassword ||
      isAnyClientRole(currentUser.role) ||
      !remoteHydratedRef.current
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void performVaultSync(vault, currentUser);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [vault, currentUser, sessionLocked, performVaultSync]);

  const myUserSignature = useMemo(() => {
    if (!currentUser) return null;
    return vault.userSignatures.find((s) => s.userId === currentUser.id) ?? null;
  }, [vault.userSignatures, currentUser]);
  const myUserSignatureDataUrl = myUserSignature?.signatureDataUrl ?? '';

  // Client-scoped datasets (SparePart inventory stays global, NOT filtered by client!)
  const companyFilteredEntries = useMemo(() => {
    if (effectiveCompanyId === 'all') return vault.entries;
    return vault.entries.filter((e) => e.companyId === effectiveCompanyId);
  }, [vault.entries, effectiveCompanyId]);

  const companyFilteredScopes = useMemo(() => {
    if (effectiveCompanyId === 'all') return vault.scopes;
    return vault.scopes.filter((s) => !s.companyId || s.companyId === effectiveCompanyId);
  }, [vault.scopes, effectiveCompanyId]);

  const companyFilteredMaintenance = useMemo(() => {
    if (effectiveCompanyId === 'all') return vault.maintenanceRecords;
    return vault.maintenanceRecords.filter((m) => m.companyId === effectiveCompanyId);
  }, [vault.maintenanceRecords, effectiveCompanyId]);

  const companyFilteredProjects = useMemo(() => {
    if (effectiveCompanyId === 'all') return vault.serviceProjects;
    return vault.serviceProjects.filter((p) => p.companyId === effectiveCompanyId);
  }, [vault.serviceProjects, effectiveCompanyId]);

  const companyFilteredServiceReports = useMemo(() => {
    if (effectiveCompanyId === 'all') return vault.serviceReports;
    return vault.serviceReports.filter((r) => r.companyId === effectiveCompanyId);
  }, [vault.serviceReports, effectiveCompanyId]);

  const companyFilteredHandovers = useMemo(() => {
    if (effectiveCompanyId === 'all') return vault.deviceHandovers;
    return vault.deviceHandovers.filter((h) => h.companyId === effectiveCompanyId);
  }, [vault.deviceHandovers, effectiveCompanyId]);

  const companyFilteredContracts = useMemo(() => {
    if (effectiveCompanyId === 'all') return vault.vendorContracts;
    return vault.vendorContracts.filter((c) => c.companyId === effectiveCompanyId);
  }, [vault.vendorContracts, effectiveCompanyId]);

  const companyFilteredManagedContracts = useMemo(() => {
    if (effectiveCompanyId === 'all') return vault.managedServiceContracts;
    return vault.managedServiceContracts.filter((c) => c.companyId === effectiveCompanyId);
  }, [vault.managedServiceContracts, effectiveCompanyId]);

  const companyFilteredThirdPartyWorkOrders = useMemo(() => {
    if (effectiveCompanyId === 'all') return vault.thirdPartyWorkOrders;
    return vault.thirdPartyWorkOrders.filter((wo) => wo.companyId === effectiveCompanyId);
  }, [vault.thirdPartyWorkOrders, effectiveCompanyId]);

  const companyFilteredTickets = useMemo(() => {
    if (effectiveCompanyId === 'all') return vault.helpdeskTickets;
    return vault.helpdeskTickets.filter((t) => t.companyId === effectiveCompanyId);
  }, [vault.helpdeskTickets, effectiveCompanyId]);

  const companyFilteredFinanceTransactions = useMemo(() => {
    if (effectiveCompanyId === 'all') return vault.financeTransactions;
    return vault.financeTransactions.filter((t) => t.companyId === effectiveCompanyId);
  }, [vault.financeTransactions, effectiveCompanyId]);

  const companyFilteredInvoices = useMemo(() => {
    if (effectiveCompanyId === 'all') return vault.clientInvoices;
    return vault.clientInvoices.filter((i) => i.companyId === effectiveCompanyId);
  }, [vault.clientInvoices, effectiveCompanyId]);

  const companyFilteredQuotations = useMemo(() => {
    if (effectiveCompanyId === 'all') return vault.clientQuotations;
    return vault.clientQuotations.filter((q) => q.companyId === effectiveCompanyId);
  }, [vault.clientQuotations, effectiveCompanyId]);

  const companyFilteredPaymentConfirmations = useMemo(() => {
    if (effectiveCompanyId === 'all') return vault.invoicePaymentConfirmations;
    return vault.invoicePaymentConfirmations.filter((c) => c.companyId === effectiveCompanyId);
  }, [vault.invoicePaymentConfirmations, effectiveCompanyId]);

  const todayIso = getLocalDateIso();
  const activeShift = useMemo(() => {
    if (!currentUser || isAnyClientRole(currentUser.role)) return null;
    return (
      vault.attendanceRecords.find(
        (r) => r.userId === currentUser.id && r.date === todayIso && !r.checkOutAt
      ) ?? null
    );
  }, [vault.attendanceRecords, currentUser, todayIso]);

  useEffect(() => {
    if (!currentUser) return;
    if (
      !isAnyClientRole(currentUser.role) &&
      activePage !== 'portal_hub' &&
      !isHrisPage(activePage) &&
      !activeShift &&
      !(currentUser.role === 'admin' && bypassCheckInAsSupervisor)
    ) {
      setPendingBlockedPortalTitle(
        t('Sistem Operasional & Bisnis', 'Operational & Business Systems')
      );
      setActivePage('portal_hub');
    }
  }, [currentUser, activePage, activeShift, bypassCheckInAsSupervisor, t]);

  const todayCompletedShifts = useMemo(() => {
    if (!currentUser || isAnyClientRole(currentUser.role)) return [];
    return vault.attendanceRecords.filter(
      (r) => r.userId === currentUser.id && r.date === todayIso && Boolean(r.checkOutAt)
    );
  }, [vault.attendanceRecords, currentUser, todayIso]);

  const staleOpenShifts = useMemo(() => {
    if (!currentUser || isAnyClientRole(currentUser.role)) return [];
    return vault.attendanceRecords.filter(
      (r) => r.userId === currentUser.id && !r.checkOutAt && r.date < todayIso
    );
  }, [vault.attendanceRecords, currentUser, todayIso]);

  const todayHoliday = useMemo(
    () => vault.hrShiftSettings.holidays.find((h) => h.date === todayIso) ?? null,
    [vault.hrShiftSettings.holidays, todayIso]
  );

  const approvedLeaveToday = useMemo(() => {
    if (!currentUser || isAnyClientRole(currentUser.role)) return null;
    return (
      vault.leaveRequests.find(
        (l) =>
          l.userId === currentUser.id &&
          l.status === 'Disetujui' &&
          l.startDate <= todayIso &&
          l.endDate >= todayIso
      ) ?? null
    );
  }, [vault.leaveRequests, currentUser, todayIso]);

  const sidebarCounts = useMemo(() => {
    const byCategory: Record<EntryCategory, number> = {
      session: 0,
      asset: 0,
      credential: 0,
      network: 0,
      license: 0,
    };
    const tagSet = new Set<string>();
    for (const e of companyFilteredEntries) {
      byCategory[e.category] += 1;
      for (const t of e.tags) {
        if (t.trim()) tagSet.add(t.trim().toLowerCase());
      }
    }

    const nowMs = Date.now();
    const isAlertWarranty = (dateStr: string) => {
      if (!dateStr) return false;
      const ms = new Date(`${dateStr}T00:00:00`).getTime();
      if (Number.isNaN(ms)) return false;
      return Math.ceil((ms - nowMs) / (1000 * 60 * 60 * 24)) <= 30;
    };

    const filteredReplacements =
      effectiveCompanyId === 'all'
        ? vault.partReplacementLogs
        : vault.partReplacementLogs.filter((l) => l.companyId === effectiveCompanyId);

    const warrantyAlerts =
      vault.partInboundLogs.filter((l) => isAlertWarranty(l.supplierWarrantyExpiry)).length +
      filteredReplacements.filter(
        (l) => isAlertWarranty(l.partWarrantyExpiry) || isAlertWarranty(l.installWarrantyExpiry)
      ).length;

    const openHelpdeskTickets = companyFilteredTickets.filter(
      (t) => t.status !== 'Selesai' && t.status !== 'Ditutup'
    );
    const hdSlaAlerts = openHelpdeskTickets.filter((t) => {
      if (!t.slaDueDate) return t.priority === 'Kritis';
      const ms = new Date(`${t.slaDueDate}T00:00:00`).getTime();
      if (Number.isNaN(ms)) return t.priority === 'Kritis';
      return Math.ceil((ms - nowMs) / (1000 * 60 * 60 * 24)) <= 1 || t.priority === 'Kritis';
    }).length;

    const filteredBranchesCount =
      effectiveCompanyId === 'all'
        ? vault.clientBranches.length
        : vault.clientBranches.filter((b) => b.companyId === effectiveCompanyId).length;
    const filteredContactsCount =
      effectiveCompanyId === 'all'
        ? vault.clientContacts.length
        : vault.clientContacts.filter((c) => c.companyId === effectiveCompanyId).length;

    const clientAssetsCount = companyFilteredEntries.filter(
      (e) => e.category === 'asset' || e.category === 'network' || e.category === 'license'
    ).length;
    const clientRepairsCount =
      filteredReplacements.length +
      companyFilteredMaintenance.length +
      companyFilteredHandovers.length;
    const clientServicesCount =
      companyFilteredServiceReports.filter((r) => r.status !== 'Draft').length;

    return {
      total: companyFilteredEntries.length,
      byCategory,
      companies: vault.companies.length,
      cmpBranches: filteredBranchesCount,
      cmpContacts: filteredContactsCount,
      invStock: vault.spareParts.length,
      invInbound: vault.partInboundLogs.length,
      invOutbound: filteredReplacements.length,
      invLowStock: vault.spareParts.filter((p) => p.stockQty <= p.minStock).length,
      invOpname: vault.stockOpnames.length,
      invWarrantyAlerts: warrantyAlerts,
      invSuppliers: vault.suppliers.length,
      hdTotal: companyFilteredTickets.length,
      hdOpen: openHelpdeskTickets.length,
      hdSlaAlerts,
      hdContracts: companyFilteredContracts.length,
      hdKb: vault.knowledgeArticles.length,
      maintenance: companyFilteredMaintenance.length,
      managedServices: companyFilteredManagedContracts.length,
      thirdPartyWorkOrders: companyFilteredThirdPartyWorkOrders.length,
      projects: companyFilteredProjects.length,
      serviceReports: companyFilteredServiceReports.length,
      deviceHandovers: companyFilteredHandovers.length,
      comCatalog: vault.productCatalog.filter((c) => c.isActive).length,
      comQuotations: companyFilteredQuotations.length,
      comPurchaseRequests: vault.purchaseRequests.filter(
        (pr) =>
          pr.status === 'Menunggu Approval Admin' ||
          pr.status === 'Menunggu Approval Finance' ||
          pr.status === 'Disetujui / Siap Beli'
      ).length,
      finInvoices: companyFilteredInvoices.length,
      finAccounts: vault.financeAccounts.filter((a) => a.isActive).length,
      finPendingPayables: vault.supplierPayables.filter((p) => p.status !== 'Lunas').length,
      finPendingConfirmations: companyFilteredPaymentConfirmations.filter(
        (c) => c.status === 'Menunggu Verifikasi'
      ).length,
      finBop: companyFilteredFinanceTransactions.filter((t) => t.type === 'BOP Kunjungan').length,
      finLedger: companyFilteredFinanceTransactions.length,
      hrisEmployees: vault.employeeProfiles.filter((e) => e.isActive).length,
      hrisPendingLeaves: vault.leaveRequests.filter((l) => l.status === 'Diajukan').length,
      hrisPendingApprovals:
        vault.leaveRequests.filter((l) => l.status === 'Diajukan').length +
        vault.overtimeRequests.filter((o) => o.status === 'Diajukan').length +
        vault.attendanceCorrections.filter((c) => c.status === 'Diajukan').length,
      kpiQuestBadge: currentUser
        ? canApproveKpiCashbackOwner(currentUser.role)
          ? vault.kpiCashbackClaims.filter((c) => c.status === 'Menunggu Owner').length
          : currentUser.role === 'finance'
            ? vault.kpiCashbackClaims.filter((c) => c.status === 'Disetujui Owner').length
            : canPlayKpiQuest(currentUser.role)
              ? Math.max(
                  0,
                  vault.kpiPointTransactions
                    .filter((t) => t.userId === currentUser.id)
                    .reduce((s, t) => s + t.pointsDelta, 0)
                )
              : 0
        : 0,
      scopes: companyFilteredScopes.length,
      folders: vault.folders.length,
      tags: tagSet.size,
      clientAssets: clientAssetsCount,
      clientRepairs: clientRepairsCount,
      clientTicketsOpen: openHelpdeskTickets.length,
      clientServices: clientServicesCount,
      clientManagedServices: companyFilteredManagedContracts.filter((m) => m.status !== 'Draft')
        .length,
      clientPendingQuotations: companyFilteredQuotations.filter(
        (q) => q.status === 'Dikirim ke Klien'
      ).length,
      clientUnpaidInvoices: companyFilteredInvoices.filter(
        (i) =>
          i.status !== 'Draft' &&
          i.status !== 'Dibatalkan' &&
          i.status !== 'Lunas' &&
          Math.max(0, i.totalAmount - i.paidAmount) > 0
      ).length,
    };
  }, [
    currentUser,
    effectiveCompanyId,
    companyFilteredEntries,
    companyFilteredScopes.length,
    companyFilteredMaintenance.length,
    companyFilteredManagedContracts,
    companyFilteredThirdPartyWorkOrders.length,
    companyFilteredProjects.length,
    companyFilteredServiceReports,
    companyFilteredHandovers.length,
    companyFilteredContracts.length,
    companyFilteredTickets,
    companyFilteredFinanceTransactions,
    companyFilteredInvoices,
    companyFilteredQuotations,
    companyFilteredPaymentConfirmations,
    vault.financeAccounts,
    vault.supplierPayables,
    vault.productCatalog,
    vault.purchaseRequests,
    vault.employeeProfiles,
    vault.leaveRequests,
    vault.overtimeRequests,
    vault.attendanceCorrections,
    vault.kpiCashbackClaims,
    vault.kpiPointTransactions,
    vault.companies.length,
    vault.clientBranches,
    vault.clientContacts,
    vault.spareParts,
    vault.partInboundLogs,
    vault.partReplacementLogs,
    vault.stockOpnames.length,
    vault.suppliers.length,
    vault.knowledgeArticles.length,
    vault.folders.length,
  ]);

  const activeCompanyName = useMemo(() => {
    if (effectiveCompanyId === 'all') return null;
    return vault.companies.find((c) => c.id === effectiveCompanyId)?.name ?? null;
  }, [vault.companies, effectiveCompanyId]);

  const actionCenterAlerts = useMemo(() => {
    if (!currentUser) return [];
    const alerts: {
      id: string;
      severity: 'critical' | 'warning' | 'info';
      title: string;
      subtitle: string;
      targetPage: AppPage;
    }[] = [];

    const todayStr = getLocalDateIso();
    const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
    const daysUntil = (dateStr?: string) => {
      if (!dateStr) return null;
      const ms = new Date(`${dateStr}T00:00:00`).getTime();
      if (Number.isNaN(ms)) return null;
      return Math.round((ms - todayMs) / 86400000);
    };

    if (isAnyClientRole(currentUser.role)) {
      const unpaid = companyFilteredInvoices.filter(
        (i) => i.status !== 'Draft' && i.status !== 'Dibatalkan' && i.status !== 'Lunas' && i.totalAmount - i.paidAmount > 0
      );
      if (unpaid.length > 0 && canAccessPage(currentUser.role, 'client_invoices')) {
        const overdue = unpaid.filter((i) => i.dueDate && i.dueDate < todayStr);
        alerts.push({
          id: 'cli-inv',
          severity: overdue.length > 0 ? 'critical' : 'warning',
          title: t(
            `${unpaid.length} Invoice Menunggu Pembayaran`,
            `${unpaid.length} Invoice(s) Awaiting Payment`
          ),
          subtitle:
            overdue.length > 0
              ? t(
                  `${overdue.length} invoice melewati jatuh tempo`,
                  `${overdue.length} invoice(s) past due`
                )
              : t(
                  'Segera cek & konfirmasi transfer pembayaran',
                  'Review & submit payment transfer confirmation'
                ),
          targetPage: 'client_invoices',
        });
      }

      const pendingQtns = companyFilteredQuotations.filter((q) => q.status === 'Dikirim ke Klien');
      if (pendingQtns.length > 0 && canAccessPage(currentUser.role, 'client_quotations')) {
        alerts.push({
          id: 'cli-qtn',
          severity: 'info',
          title: t(
            `${pendingQtns.length} Penawaran (Quotation) Menunggu Keputusan`,
            `${pendingQtns.length} Quotation(s) Awaiting Decision`
          ),
          subtitle: t(
            'Setujui atau ajukan revisi penawaran langsung di portal',
            'Approve or request quotation revisions directly in the portal'
          ),
          targetPage: 'client_quotations',
        });
      }

      const readyReports = companyFilteredServiceReports.filter(
        (r) => r.status === 'Final / Siap Kirim' && !r.clientSignature
      );
      if (readyReports.length > 0 && canAccessPage(currentUser.role, 'client_services')) {
        alerts.push({
          id: 'cli-bast',
          severity: 'info',
          title: t(
            `${readyReports.length} BAST/BAIT Siap Ditandatangani`,
            `${readyReports.length} Service Report(s) Ready to Sign`
          ),
          subtitle: t(
            'Tanda tangan digital klien tersedia di menu Berita Acara',
            'Client digital signature is available under Service Reports'
          ),
          targetPage: 'client_services',
        });
      }

      const expiringMsp = companyFilteredManagedContracts.filter((m) => {
        const d = daysUntil(m.endDate);
        return d !== null && d <= 30 && m.status !== 'Berakhir' && m.status !== 'Diperpanjang';
      });
      if (expiringMsp.length > 0 && canAccessPage(currentUser.role, 'client_managed_services')) {
        alerts.push({
          id: 'cli-msp',
          severity: 'warning',
          title: t(
            `${expiringMsp.length} Kontrak Managed Service Segera Berakhir`,
            `${expiringMsp.length} Managed Service Contract(s) Expiring Soon`
          ),
          subtitle: t('Berakhir dalam <= 30 hari ke depan', 'Expiring within <= 30 days'),
          targetPage: 'client_managed_services',
        });
      }
      return alerts;
    }

    // Internal roles notifications
    if (canAccessPage(currentUser.role, 'fin_invoices')) {
      const overdueInvoices = companyFilteredInvoices.filter(
        (i) =>
          i.status !== 'Draft' &&
          i.status !== 'Dibatalkan' &&
          i.status !== 'Lunas' &&
          i.dueDate &&
          i.dueDate < todayStr
      );
      if (overdueInvoices.length > 0) {
        alerts.push({
          id: 'int-inv-overdue',
          severity: 'critical',
          title: t(
            `${overdueInvoices.length} Invoice Klien Jatuh Tempo`,
            `${overdueInvoices.length} Overdue Client Invoice(s)`
          ),
          subtitle: t(
            'Tindak lanjuti penagihan piutang AR yang melewati tempo',
            'Follow up on overdue accounts receivable collections'
          ),
          targetPage: 'fin_invoices',
        });
      }

      const pendingConf = companyFilteredPaymentConfirmations.filter(
        (c) => c.status === 'Menunggu Verifikasi'
      );
      if (pendingConf.length > 0) {
        alerts.push({
          id: 'int-pay-conf',
          severity: 'warning',
          title: t(
            `${pendingConf.length} Konfirmasi Transfer Klien Masuk`,
            `${pendingConf.length} Incoming Client Payment Confirmation(s)`
          ),
          subtitle: t(
            'Perlu verifikasi mutasi rekening Finance',
            'Requires Finance bank statement verification'
          ),
          targetPage: 'fin_invoices',
        });
      }
    }

    if (canAccessPage(currentUser.role, 'fin_payables')) {
      const duePayables = vault.supplierPayables.filter(
        (ap) => ap.status !== 'Lunas' && ap.dueDate && ap.dueDate <= todayStr
      );
      if (duePayables.length > 0) {
        alerts.push({
          id: 'int-ap-due',
          severity: 'warning',
          title: t(
            `${duePayables.length} Hutang Supplier/Mitra Jatuh Tempo`,
            `${duePayables.length} Due Supplier/Partner Payable(s)`
          ),
          subtitle: t(
            'Cek antrean pembayaran AP Finance',
            'Check Finance accounts payable queue'
          ),
          targetPage: 'fin_payables',
        });
      }
    }

    if (canAccessPage(currentUser.role, 'managed_services')) {
      const expContracts = companyFilteredManagedContracts.filter((m) => {
        const d = daysUntil(m.endDate);
        return d !== null && d <= 30 && m.status !== 'Diperpanjang';
      });
      if (expContracts.length > 0) {
        alerts.push({
          id: 'int-msp-exp',
          severity: 'warning',
          title: t(
            `${expContracts.length} Kontrak Managed Service <= 30 Hari`,
            `${expContracts.length} Managed Service Contract(s) <= 30 Days`
          ),
          subtitle: t(
            'Perlu konfirmasi perpanjangan atau jadwal billing',
            'Needs renewal confirmation or billing schedule update'
          ),
          targetPage: 'managed_services',
        });
      }

      const sslWarnings = companyFilteredManagedContracts.filter((m) => {
        const d = daysUntil(m.technicalSpecs?.sslOrDomainExpiry);
        return d !== null && d <= 30 && m.status !== 'Berakhir' && m.status !== 'Diperpanjang';
      });
      if (sslWarnings.length > 0) {
        alerts.push({
          id: 'int-msp-ssl',
          severity: 'critical',
          title: t(
            `${sslWarnings.length} Domain / SSL Klien Segera Kadaluwarsa`,
            `${sslWarnings.length} Client Domain / SSL Expiring Soon`
          ),
          subtitle: t(
            'Periksa masa aktif domain, hosting, atau SSL dalam <= 30 hari',
            'Check domain, hosting, or SSL validity within <= 30 days'
          ),
          targetPage: 'managed_services',
        });
      }

      const upcomingVisits = companyFilteredManagedContracts.reduce((sum, m) => {
        const count = (m.visitSchedules ?? []).filter((v) => {
          if (v.status === 'Selesai') return false;
          const d = daysUntil(v.scheduledDate);
          return d !== null && d <= 7;
        }).length;
        return sum + count;
      }, 0);
      if (upcomingVisits > 0) {
        alerts.push({
          id: 'int-msp-visit',
          severity: 'info',
          title: t(
            `${upcomingVisits} Kunjungan Rutin MSP Jatuh Tempo <= 7 Hari`,
            `${upcomingVisits} Routine MSP Visit(s) Due <= 7 Days`
          ),
          subtitle: t(
            'Jadwal maintenance berkala klien menunggu realisasi',
            'Scheduled client maintenance visits awaiting completion'
          ),
          targetPage: 'managed_services',
        });
      }
    }

    if (canAccessPage(currentUser.role, 'third_party_services')) {
      const overdueSpk = companyFilteredThirdPartyWorkOrders.filter(
        (wo) =>
          wo.status !== 'Selesai' &&
          wo.status !== 'Dibatalkan' &&
          wo.targetCompletionDate &&
          wo.targetCompletionDate <= todayStr
      );
      if (overdueSpk.length > 0) {
        alerts.push({
          id: 'int-spk-due',
          severity: 'warning',
          title: t(
            `${overdueSpk.length} SPK Pihak Ketiga Lewat / Tiba Target`,
            `${overdueSpk.length} Third-Party Work Order(s) Due / Overdue`
          ),
          subtitle: t(
            'Tindak lanjuti progres & verifikasi pekerjaan mitra',
            'Follow up progress & verify partner work deliverables'
          ),
          targetPage: 'third_party_services',
        });
      }
    }

    if (canAccessPage(currentUser.role, 'inv_reorder')) {
      const lowStock = vault.spareParts.filter((p) => p.stockQty <= p.minStock);
      if (lowStock.length > 0) {
        alerts.push({
          id: 'int-low-stock',
          severity: 'warning',
          title: t(
            `${lowStock.length} Spare Part Stok Menipis`,
            `${lowStock.length} Low-Stock Spare Part(s)`
          ),
          subtitle: t(
            'Di bawah batas minimum gudang, pertimbangkan PR restock',
            'Below warehouse minimum threshold, consider a restock PR'
          ),
          targetPage: 'inv_reorder',
        });
      }
    }

    if (canAccessPage(currentUser.role, 'com_purchase_requests')) {
      const prNeedsApproval = vault.purchaseRequests.filter(
        (p) =>
          (p.status === 'Menunggu Approval Admin' && canApprovePrAdmin(currentUser.role)) ||
          (p.status === 'Menunggu Approval Finance' && canApprovePrFinance(currentUser.role))
      );
      if (prNeedsApproval.length > 0) {
        alerts.push({
          id: 'int-pr-app',
          severity: 'info',
          title: t(
            `${prNeedsApproval.length} Purchase Request Menunggu Approval Anda`,
            `${prNeedsApproval.length} Purchase Request(s) Awaiting Your Approval`
          ),
          subtitle: t(
            'Tinjau & setujui pengadaan barang/jasa',
            'Review & approve goods/services procurement'
          ),
          targetPage: 'com_purchase_requests',
        });
      }
    }

    if (canApproveLeaveRequests(currentUser.role) && canAccessPage(currentUser.role, 'hris_leave')) {
      const leaves = vault.leaveRequests.filter((l) => l.status === 'Diajukan').length;
      if (leaves > 0) {
        alerts.push({
          id: 'int-hr-leave',
          severity: 'info',
          title: t(
            `${leaves} Pengajuan Cuti/Izin Karyawan`,
            `${leaves} Pending Employee Leave Request(s)`
          ),
          subtitle: t('Menunggu persetujuan HR / Supervisor', 'Awaiting HR / Supervisor approval'),
          targetPage: 'hris_leave',
        });
      }
    }

    if (canManageHrPolicies(currentUser.role)) {
      const otAndCorr =
        vault.overtimeRequests.filter((o) => o.status === 'Diajukan').length +
        vault.attendanceCorrections.filter((c) => c.status === 'Diajukan').length;
      if (otAndCorr > 0 && canAccessPage(currentUser.role, 'hris_overtime')) {
        alerts.push({
          id: 'int-hr-ot',
          severity: 'info',
          title: t(
            `${otAndCorr} Pengajuan Lembur & Koreksi Absen`,
            `${otAndCorr} Overtime & Attendance Correction Request(s)`
          ),
          subtitle: t('Perlu verifikasi HRD', 'Requires HR verification'),
          targetPage: 'hris_overtime',
        });
      }

      const expHrContracts = vault.employeeContracts.filter((ec) => {
        const d = daysUntil(ec.endDate);
        return d !== null && d <= (ec.reminderDaysBefore || 30) && d >= -7;
      });
      if (expHrContracts.length > 0 && canAccessPage(currentUser.role, 'hris_contracts')) {
        alerts.push({
          id: 'int-hr-ctr',
          severity: 'warning',
          title: t(
            `${expHrContracts.length} Kontrak Kerja Karyawan <= 30 Hari`,
            `${expHrContracts.length} Employee Contract(s) Expiring <= 30 Days`
          ),
          subtitle: t(
            'Segera evaluasi perpanjangan PKWT/kontrak',
            'Evaluate employee contract renewal promptly'
          ),
          targetPage: 'hris_contracts',
        });
      }
    }

    if (canAccessPage(currentUser.role, 'kpi_quest')) {
      const kpiClaims = canApproveKpiCashbackOwner(currentUser.role)
        ? vault.kpiCashbackClaims.filter((c) => c.status === 'Menunggu Owner').length
        : canDisburseKpiCashbackFinance(currentUser.role)
          ? vault.kpiCashbackClaims.filter((c) => c.status === 'Disetujui Owner').length
          : 0;
      if (kpiClaims > 0) {
        alerts.push({
          id: 'int-kpi-claim',
          severity: 'info',
          title: t(
            `${kpiClaims} Klaim Cashback KPI Menunggu Tindakan`,
            `${kpiClaims} KPI Cashback Claim(s) Awaiting Action`
          ),
          subtitle: t('Approval Owner atau pencairan Finance', 'Owner approval or Finance disbursement'),
          targetPage: 'kpi_quest',
        });
      }
    }

    return alerts;
  }, [
    currentUser,
    companyFilteredInvoices,
    companyFilteredQuotations,
    companyFilteredServiceReports,
    companyFilteredManagedContracts,
    companyFilteredPaymentConfirmations,
    companyFilteredThirdPartyWorkOrders,
    vault.supplierPayables,
    vault.spareParts,
    vault.purchaseRequests,
    vault.leaveRequests,
    vault.overtimeRequests,
    vault.attendanceCorrections,
    vault.employeeContracts,
    vault.kpiCashbackClaims,
    t,
  ]);

  const headerBreadcrumb = useMemo(() => {
    const map: Record<AppPage, string> = {
      portal_hub: t('Portal SaaS AIVA SKT / Pilih Sistem', 'AIVA SKT SaaS Portal / Select System'),
      summary: 'AIVA SKT / Dashboard',
      inv_stock: t('Inventory & Stok / Stok Gudang', 'Inventory & Stock / Warehouse Stock'),
      inv_inbound: t(
        'Inventory & Stok / Barang Masuk (Pembelian)',
        'Inventory & Stock / Stock Inbound (Purchases)'
      ),
      inv_outbound: t(
        'Inventory & Stok / Keluar & Log Pergantian Part',
        'Inventory & Stock / Stock Outbound & Part Replacement Log'
      ),
      inv_reorder: t(
        'Inventory & Stok / Peringatan Stok & Restock',
        'Inventory & Stock / Low-Stock Alerts & Restock'
      ),
      inv_opname: t(
        'Inventory & Stok / Stok Opname (Audit Fisik)',
        'Inventory & Stock / Stock Opname (Physical Audit)'
      ),
      inv_warranty: t(
        'Inventory & Stok / Pemantauan Garansi',
        'Inventory & Stock / Warranty Tracking'
      ),
      inv_suppliers: t(
        'Inventory & Stok / Direktori Supplier',
        'Inventory & Stock / Supplier Directory'
      ),
      hd_tickets: t('Helpdesk & SLA / Antrean & Tiket', 'Helpdesk & SLA / Ticket Queue'),
      hd_board: t('Helpdesk & SLA / Papan Status (Kanban)', 'Helpdesk & SLA / Status Board (Kanban)'),
      hd_sla: t('Helpdesk & SLA / Pemantauan SLA & Eskalasi', 'Helpdesk & SLA / SLA & Escalation'),
      hd_contracts: t('Helpdesk & SLA / Kontrak Vendor IT', 'Helpdesk & SLA / IT Vendor Contracts'),
      hd_kb: t('Helpdesk & SLA / Basis Pengetahuan (SOP)', 'Helpdesk & SLA / Knowledge Base (SOP)'),
      hd_reports: t('Helpdesk & SLA / Beban Agen & Statistik', 'Helpdesk & SLA / Agent Load & Stats'),
      cmp_directory: t(
        'Perusahaan Klien / Profil & Daftar Klien',
        'Client Companies / Profiles & Directory'
      ),
      cmp_branches: t('Perusahaan Klien / Lokasi & Cabang', 'Client Companies / Locations & Branches'),
      cmp_contacts: t(
        'Perusahaan Klien / Direktori Kontak & PIC',
        'Client Companies / Contacts & PIC Directory'
      ),
      cmp_assets: t('Perusahaan Klien / Rekap Aset & Part', 'Client Companies / Asset & Part Summary'),
      cmp_services: t(
        'Perusahaan Klien / Ringkasan Layanan & Biaya',
        'Client Companies / Service & Cost Summary'
      ),
      maintenance: t('Operasional IT / Maintenance & Perbaikan', 'IT Operations / Maintenance & Repair'),
      managed_services: t(
        'Operasional IT / Kontrak Managed Service',
        'IT Operations / Managed Service Contracts'
      ),
      third_party_services: t(
        'Operasional IT / Layanan Pihak Ketiga (SPK Mitra)',
        'IT Operations / Third-Party Services (Partner WO)'
      ),
      projects: t('Operasional IT / Service Project Base', 'IT Operations / Project-Based Services'),
      service_reports: t(
        'Operasional IT / Berita Acara & Report Layanan',
        'IT Operations / Service Reports & Handover Docs'
      ),
      device_handovers: t(
        'Operasional IT / Serah Terima & Identitas Unit',
        'IT Operations / Unit Handover & Identity'
      ),
      com_catalog: t('Inventory & Stok / Master Katalog SKU', 'Inventory & Stock / Master SKU Catalog'),
      com_quotations: t(
        'Komersial & Pengadaan / Surat Penawaran (Quotation)',
        'Commercial & Procurement / Quotations'
      ),
      com_purchase_requests: t(
        'Komersial & Pengadaan / Purchase Request (PR)',
        'Commercial & Procurement / Purchase Requests (PR)'
      ),
      fin_overview: t('Portal Finance / Dashboard Keuangan', 'Finance Portal / Finance Dashboard'),
      fin_accounts: t(
        'Portal Finance / Rekening Kas & Transfer Saldo',
        'Finance Portal / Cash Accounts & Transfers'
      ),
      fin_invoices: t(
        'Portal Finance / Invoice & Piutang Klien',
        'Finance Portal / Invoices & Receivables'
      ),
      fin_payables: t(
        'Portal Finance / Hutang Supplier (AP)',
        'Finance Portal / Supplier Payables (AP)'
      ),
      fin_aging_ar: t(
        'Portal Finance / Aging Piutang (AR)',
        'Finance Portal / AR Aging'
      ),
      fin_bop: t(
        'Portal Finance / BOP Kunjungan & Lapangan',
        'Finance Portal / Operational Expenses (BOP)'
      ),
      fin_ledger: t(
        'Portal Finance / Tagihan Klien & Kas Ops',
        'Finance Portal / Client Billing & Ops Cash'
      ),
      fin_reports: t(
        'Portal Finance / Laporan Laba Rugi & PPN',
        'Finance Portal / P&L & VAT Reports'
      ),
      fin_accounting: t(
        'Portal Finance / Pajak (PPN & PPh)',
        'Finance Portal / Tax (VAT & WHT)'
      ),
      fin_acc_tax: t(
        'Portal Finance / Pajak (PPN & PPh)',
        'Finance Portal / Tax (VAT & WHT)'
      ),
      fin_acc_journals: t(
        'Portal Finance / Jurnal Umum',
        'Finance Portal / General Journal'
      ),
      fin_acc_ledger: t(
        'Portal Finance / Buku Besar',
        'Finance Portal / General Ledger'
      ),
      fin_acc_reports: t(
        'Portal Finance / Laporan Keuangan PSAK (5)',
        'Finance Portal / PSAK Financial Statements (5)'
      ),
      fin_acc_reconciliation: t(
        'Portal Finance / Rekonsiliasi Bank',
        'Finance Portal / Bank Reconciliation'
      ),
      fin_acc_fixed_assets: t(
        'Portal Finance / Aset Tetap & Penyusutan',
        'Finance Portal / Fixed Assets & Depreciation'
      ),
      fin_acc_closing: t(
        'Portal Finance / Saldo Awal & Tutup Buku',
        'Finance Portal / Opening Balance & Period Closing'
      ),
      fin_acc_mapping: t(
        'Portal Finance / Pemetaan Akun Otomatis',
        'Finance Portal / Account Mapping'
      ),
      fin_acc_coa: t(
        'Portal Finance / Bagan Akun (COA)',
        'Finance Portal / Chart of Accounts (COA)'
      ),
      fin_acc_recurring: t(
        'Portal Finance / Jurnal Berulang',
        'Finance Portal / Recurring Journals'
      ),
      fin_acc_budget: t(
        'Portal Finance / Anggaran & Realisasi',
        'Finance Portal / Budget vs Actual'
      ),
      fin_acc_cost_center: t(
        'Portal Finance / Laba-Rugi Klien & Proyek',
        'Finance Portal / Client & Project P&L'
      ),
      fin_acc_currency: t(
        'Portal Finance / Multi-Currency & Kurs',
        'Finance Portal / Multi-Currency & FX'
      ),
      kpi_quest: t('Arena Misi KPI & Cashback Bonus', 'KPI Quest Arena & Cashback Bonus'),
      hris_profile: t('Portal HRMS / Profil Saya (ESS)', 'HRMS Portal / My Profile (ESS)'),
      hris_identity: t(
        'Portal HRMS / Identitas Karyawan Saya',
        'HRMS Portal / My Employee Identity'
      ),
      hris_attendance: t(
        'Portal HRMS / Absensi & Kehadiran',
        'HRMS Portal / Attendance & Presence'
      ),
      hris_employees: t('Portal HRMS / Direktori Karyawan', 'HRMS Portal / Employee Directory'),
      hris_leave: t(
        'Portal HRMS / Pengajuan Cuti & Izin',
        'HRMS Portal / Leave & Permission Requests'
      ),
      hris_shifts: t(
        'Portal HRMS / Jadwal Shift & Hari Libur',
        'HRMS Portal / Shift & Holiday Schedules'
      ),
      hris_overtime: t(
        'Portal HRMS / Lembur & Koreksi Absen',
        'HRMS Portal / Overtime & Attendance Corrections'
      ),
      hris_payroll: t('Portal HRMS / Penggajian & Slip Gaji', 'HRMS Portal / Payroll & Payslips'),
      hris_contracts: t(
        'Portal HRMS / Dokumen & Masa Kontrak',
        'HRMS Portal / Contracts & HR Documents'
      ),
      hris_announcements: t(
        'Portal HRMS / Pengumuman & Kebijakan',
        'HRMS Portal / Announcements & Policies'
      ),
      data_all: t('Basis Data Aset / Semua Data', 'Asset Database / All Entries'),
      data_session: t('Basis Data Aset / Sesi Remote', 'Asset Database / Remote Sessions'),
      data_asset: t('Basis Data Aset / Aset Hardware', 'Asset Database / Hardware Assets'),
      data_credential: t('Basis Data Aset / Kredensial', 'Asset Database / Credentials'),
      data_network: t('Basis Data Aset / Jaringan & VPN', 'Asset Database / Network & VPN'),
      data_license: t('Basis Data Aset / Lisensi Software', 'Asset Database / Software Licenses'),
      add_session: editingEntry
        ? `${t('Sesi Remote / Edit / ', 'Remote Session / Edit / ')}${editingEntry.name}`
        : t('Sesi Remote / Entri Baru', 'Remote Session / New Entry'),
      add_asset: editingEntry
        ? `${t('Aset Hardware / Edit / ', 'Hardware Asset / Edit / ')}${editingEntry.name}`
        : t('Aset Hardware / Entri Baru', 'Hardware Asset / New Entry'),
      add_credential: editingEntry
        ? `${t('Kredensial / Edit / ', 'Credentials / Edit / ')}${editingEntry.name}`
        : t('Kredensial / Entri Baru', 'Credentials / New Entry'),
      add_network: editingEntry
        ? `${t('Jaringan & VPN / Edit / ', 'Network & VPN / Edit / ')}${editingEntry.name}`
        : t('Jaringan & VPN / Entri Baru', 'Network & VPN / New Entry'),
      add_license: editingEntry
        ? `${t('Lisensi Software / Edit / ', 'Software License / Edit / ')}${editingEntry.name}`
        : t('Lisensi Software / Entri Baru', 'Software License / New Entry'),
      add_company: editingCompany
        ? `${t('Perusahaan Klien / Edit / ', 'Client Company / Edit / ')}${editingCompany.name}`
        : t('Perusahaan Klien / Tambah Baru', 'Client Company / Add New'),
      add_branch: editingBranch
        ? `${t('Lokasi & Cabang Klien / Edit / ', 'Client Branch / Edit / ')}${editingBranch.name}`
        : t('Lokasi & Cabang Klien / Tambah Baru', 'Client Branch / Add New'),
      add_contact: editingContact
        ? `${t('Kontak & PIC Klien / Edit / ', 'Client Contact / Edit / ')}${editingContact.name}`
        : t('Kontak & PIC Klien / Tambah Baru', 'Client Contact / Add New'),
      add_sparepart: editingSparePart
        ? `${t('Inventory & Stok / Pengaturan Rak & Stok / ', 'Inventory & Stock / Shelf & Stock Setup / ')}${editingSparePart.name}`
        : t('Inventory & Stok / Pengaturan Stok Gudang', 'Inventory & Stock / Warehouse Stock Setup'),
      add_part_in: t(
        'Inventory & Stok / Catat Barang Masuk (Supplier)',
        'Inventory & Stock / Record Inbound Stock (Supplier)'
      ),
      add_part_out: editingPartReplacement
        ? `${t('Inventory & Stok / Edit Log / ', 'Inventory & Stock / Edit Log / ')}${editingPartReplacement.partName}`
        : t(
            'Inventory & Stok / Keluarkan & Catat Pergantian Part',
            'Inventory & Stock / Issue & Log Part Replacement'
          ),
      add_opname: t(
        'Inventory & Stok / Catat Stok Opname',
        'Inventory & Stock / Record Stock Opname'
      ),
      add_supplier: editingSupplier
        ? `${t('Direktori Supplier / Edit / ', 'Supplier Directory / Edit / ')}${editingSupplier.name}`
        : t('Direktori Supplier / Tambah Baru', 'Supplier Directory / Add New'),
      add_maintenance: editingMaintenance
        ? `Maintenance / Edit / ${editingMaintenance.title}`
        : t('Maintenance / Catat Pekerjaan Baru', 'Maintenance / Log New Maintenance'),
      add_managed_service: editingManagedContract
        ? `Managed Service / Edit / ${editingManagedContract.contractNumber}`
        : renewingManagedContract
          ? `${t('Managed Service / Perpanjang / ', 'Managed Service / Renew / ')}${renewingManagedContract.contractNumber}`
          : t('Managed Service / Buat Kontrak Baru', 'Managed Service / Create New Contract'),
      add_third_party_wo: editingThirdPartyWo
        ? `${t('Layanan Pihak Ketiga / Edit / ', 'Third-Party Services / Edit / ')}${editingThirdPartyWo.spkNumber}`
        : t(
            'Layanan Pihak Ketiga / Terbitkan SPK Mitra',
            'Third-Party Services / Issue Partner Work Order'
          ),
      add_project: editingProject
        ? `Service Project / Edit / ${editingProject.title}`
        : t('Service Project / Buat Project Baru', 'Service Project / Create New Project'),
      add_service_report: editingServiceReport
        ? `${t('Berita Acara & Report / Edit / ', 'Service Reports / Edit / ')}${editingServiceReport.reportNumber}`
        : t('Berita Acara & Report / Buat Dokumen Baru', 'Service Reports / Create New Document'),
      add_handover: editingHandover
        ? `${t('Serah Terima Unit / Edit / ', 'Device Handover / Edit / ')}${editingHandover.handoverNumber}`
        : t(
            'Serah Terima Unit / Catat Pengambilan Unit Baru',
            'Device Handover / Record New Unit Handover'
          ),
      add_quotation: editingQuotation
        ? `Quotation / Edit / ${editingQuotation.quotationNumber}`
        : t('Quotation / Buat Penawaran Baru', 'Quotation / Create New Quotation'),
      add_purchase_request: editingPurchaseRequest
        ? `Purchase Request / Edit / ${editingPurchaseRequest.prNumber}`
        : t('Purchase Request / Ajukan Pengadaan Baru', 'Purchase Request / Submit New PR'),
      add_invoice: editingInvoice
        ? `${t('Divisi Finance / Edit Invoice / ', 'Finance Division / Edit Invoice / ')}${editingInvoice.invoiceNumber}`
        : t('Divisi Finance / Terbitkan Invoice Klien Baru', 'Finance Division / Issue New Client Invoice'),
      add_contract: editingContract
        ? `${t('Kontrak Vendor / Edit / ', 'Vendor Contract / Edit / ')}${editingContract.vendorName}`
        : t('Kontrak Vendor / Tambah Baru', 'Vendor Contract / Add New'),
      add_ticket: editingTicket
        ? `Helpdesk / Edit / ${editingTicket.ticketNumber}`
        : t('Helpdesk / Buat Tiket Baru', 'Helpdesk / Create New Ticket'),
      add_kb: editingKnowledgeArticle
        ? `${t('Basis Pengetahuan / Edit / ', 'Knowledge Base / Edit / ')}${editingKnowledgeArticle.articleCode}`
        : t('Basis Pengetahuan / Tambah Artikel SOP', 'Knowledge Base / Add SOP Article'),
      add_finance: editingFinance
        ? `Finance & BOP / Edit / ${editingFinance.recordNumber}`
        : t('Finance & BOP / Catat Transaksi Baru', 'Finance & BOP / Record New Transaction'),
      scopes: t('Struktur & Relasi / Ruang Lingkup', 'Structure & Relations / Scopes'),
      folders: t('Struktur & Relasi / Direktori Folder', 'Structure & Relations / Folders'),
      tags: t('Struktur & Relasi / Manajemen Tag', 'Structure & Relations / Tag Management'),
      backup: t('Utilitas / Cadangan & Impor', 'Utilities / Backup & Restore'),
      cloud_files: t('Portal Dokumen / Cloud File Manager', 'Document Portal / Cloud File Manager'),
      sys_users: t(
        'Sistem & Keamanan / Pengguna & Hak Akses',
        'System & Security / Users & Access Control'
      ),
      sys_signatures: t(
        'Sistem & Keamanan / Tanda Tangan & Stempel Perusahaan',
        'System & Security / Company Signatures & Stamp'
      ),
      sys_audit: t('Sistem & Keamanan / Audit Log Sistem', 'System & Security / System Audit Log'),
      doc_verify: t(
        'Verifikasi Dokumen QR & Keaslian',
        'QR Document & Authenticity Verification'
      ),
      client_portal:
        currentUser?.role === 'client_finance'
          ? t(
              'Portal Client Finance / Ringkasan Keuangan',
              'Client Finance Portal / Finance Summary'
            )
          : t('Portal Klien / Ringkasan Layanan', 'Client Portal / Service Summary'),
      client_assets: t(
        'Data Aset Perusahaan / Daftar Aset & Lisensi',
        'Company Assets / Assets & Licenses'
      ),
      client_repairs: t(
        'Data Aset Perusahaan / Riwayat Perbaikan & Part',
        'Company Assets / Repair & Part History'
      ),
      client_tickets: t('Portal Klien / Tiket & Bantuan IT', 'Client Portal / IT Helpdesk Tickets'),
      client_quotations: t(
        'Portal Client Finance / Penawaran Harga (Quotation)',
        'Client Finance Portal / Quotations'
      ),
      client_invoices: t(
        'Portal Client Finance / Invoice & Kwitansi Pembayaran',
        'Client Finance Portal / Invoices & Receipts'
      ),
      client_services: t(
        'Portal Klien / Progres & Berita Acara',
        'Client Portal / Progress & Service Reports'
      ),
      client_managed_services: t(
        'Portal Klien / Layanan Terkontrak & SLA',
        'Client Portal / Managed Services & SLA'
      ),
      client_profile: t(
        'Portal Klien / Profil & PIC Perusahaan',
        'Client Portal / Company Profile & PICs'
      ),
    };
    const base = map[activePage];
    if (isHrisPage(activePage)) return base;
    return activeCompanyName ? `${activeCompanyName} · ${base}` : base;
  }, [
    activePage,
    activeCompanyName,
    editingEntry,
    editingCompany,
    editingBranch,
    editingContact,
    editingSupplier,
    editingSparePart,
    editingPartReplacement,
    editingMaintenance,
    editingManagedContract,
    renewingManagedContract,
    editingThirdPartyWo,
    editingProject,
    editingServiceReport,
    editingHandover,
    editingQuotation,
    editingPurchaseRequest,
    editingInvoice,
    editingContract,
    editingTicket,
    editingKnowledgeArticle,
    editingFinance,
    currentUser?.role,
    t,
  ]);

  const detailEntry = useMemo(
    () => vault.entries.find((e) => e.id === detailEntryId) ?? null,
    [vault.entries, detailEntryId]
  );

  // Scope CRUD
  const handleCreateScope = (name: string, owner = '', description = ''): string => {
    if (!currentUser || !canAccessPage(currentUser.role, 'scopes')) return '';
    const existing = vault.scopes.find(
      (s) => s.name.trim().toLowerCase() === name.trim().toLowerCase()
    );
    if (existing) return existing.id;

    const newScope: VaultScope = {
      id: generateId('scp'),
      companyId: activeCompanyId === 'all' ? null : activeCompanyId,
      name: name.trim(),
      owner,
      description,
      createdAt: new Date().toISOString(),
    };
    persistVault((prev) => ({
      ...prev,
      scopes: [...prev.scopes, newScope],
    }));
    return newScope.id;
  };

  const handleCreateInlineScope = (name: string): VaultScope => {
    const existing = vault.scopes.find(
      (s) => s.name.trim().toLowerCase() === name.trim().toLowerCase()
    );
    if (existing) return existing;
    if (
      !currentUser ||
      (!canAccessPage(currentUser.role, 'scopes') &&
        !canAccessPage(currentUser.role, 'add_asset') &&
        !canAccessPage(currentUser.role, 'add_network') &&
        !canAccessPage(currentUser.role, 'add_session'))
    ) {
      return {
        id: '',
        companyId: activeCompanyId === 'all' ? null : activeCompanyId,
        name: name.trim(),
        owner: '',
        description: '',
        createdAt: new Date().toISOString(),
      };
    }

    const newScope: VaultScope = {
      id: generateId('scp'),
      companyId: activeCompanyId === 'all' ? null : activeCompanyId,
      name: name.trim(),
      owner: '',
      description: '',
      createdAt: new Date().toISOString(),
    };
    persistVault((prev) => ({
      ...prev,
      scopes: [...prev.scopes, newScope],
    }));
    return newScope;
  };

  const handleUpdateScope = (scopeId: string, name: string, owner: string, description: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'scopes')) return;
    persistVault((prev) => ({
      ...prev,
      scopes: prev.scopes.map((s) =>
        s.id === scopeId ? { ...s, name, owner, description } : s
      ),
      entries: prev.entries.map((e) => (e.scopeId === scopeId ? { ...e, scope: name } : e)),
    }));
  };

  const handleDeleteScope = (scopeId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'scopes')) return;
    persistVault((prev) => ({
      ...prev,
      scopes: prev.scopes.filter((s) => s.id !== scopeId),
      entries: prev.entries.map((e) =>
        e.scopeId === scopeId ? { ...e, scopeId: null, scope: '' } : e
      ),
    }));
  };

  // Folder CRUD
  const handleCreateFolder = (name: string, parentId: string | null, description = ''): string => {
    if (!currentUser || !canAccessPage(currentUser.role, 'folders')) return '';
    const newFolder: VaultFolder = {
      id: generateId('fld'),
      name,
      parentId,
      description,
      createdAt: new Date().toISOString(),
    };
    persistVault((prev) => ({
      ...prev,
      folders: [...prev.folders, newFolder],
    }));
    return newFolder.id;
  };

  const handleUpdateFolder = (folderId: string, name: string, description: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'folders')) return;
    persistVault((prev) => ({
      ...prev,
      folders: prev.folders.map((f) => (f.id === folderId ? { ...f, name, description } : f)),
    }));
  };

  const handleDeleteFolder = (folderId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'folders')) return;
    const toRemove = new Set<string>([folderId]);
    const queue = [folderId];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const f of vault.folders) {
        if (f.parentId === curr && !toRemove.has(f.id)) {
          toRemove.add(f.id);
          queue.push(f.id);
        }
      }
    }
    persistVault((prev) => ({
      ...prev,
      folders: prev.folders.filter((f) => !toRemove.has(f.id)),
      entries: prev.entries.map((e) =>
        e.folderId && toRemove.has(e.folderId) ? { ...e, folderId: null } : e
      ),
    }));
  };

  const handleMoveEntryToFolder = (entryId: string, folderId: string | null) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'folders')) return;
    persistVault((prev) => ({
      ...prev,
      entries: prev.entries.map((e) =>
        e.id === entryId ? { ...e, folderId, updatedAt: new Date().toISOString() } : e
      ),
    }));
  };

  // Tag CRUD
  const handleRenameTag = (oldTag: string, newTag: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'tags')) return;
    persistVault((prev) => ({
      ...prev,
      entries: prev.entries.map((e) => {
        if (!e.tags.some((t) => t.toLowerCase() === oldTag.toLowerCase())) return e;
        const updated = e.tags.map((t) =>
          t.toLowerCase() === oldTag.toLowerCase() ? newTag : t
        );
        return { ...e, tags: Array.from(new Set(updated)) };
      }),
    }));
  };

  const handleDeleteTag = (tag: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'tags')) return;
    persistVault((prev) => ({
      ...prev,
      entries: prev.entries.map((e) => ({
        ...e,
        tags: e.tags.filter((t) => t.toLowerCase() !== tag.toLowerCase()),
      })),
    }));
  };

  // RDM Entry Editor & CRUD
  const openNewEntryPage = (opts?: {
    category?: EntryCategory;
    folderId?: string | null;
    scopeId?: string | null;
  }) => {
    const fallbackCategory: EntryCategory =
      currentUser && canAccessPage(currentUser.role, 'add_session') ? 'session' : 'asset';
    const targetCategory = opts?.category ?? fallbackCategory;
    if (!currentUser || !canAccessPage(currentUser.role, ADD_PAGE_BY_CATEGORY[targetCategory])) {
      return;
    }
    setReturnPageAfterEdit(isAddPage(activePage) ? 'data_all' : activePage);
    setEditingEntry(null);
    setEditorDefaultFolderId(opts?.folderId ?? null);
    setEditorDefaultScopeId(opts?.scopeId ?? null);
    setEditorDefaultLinkedAssetId(null);
    setEditorDefaultLinkedCredentialId(null);
    setEditorDefaultRelatedIds([]);
    setEditorChainedFromName(null);
    setEditorInstanceKey((k) => k + 1);
    setActivePage(ADD_PAGE_BY_CATEGORY[targetCategory]);
  };

  const openEditEntryPage = (entry: VaultEntry) => {
    if (!currentUser || !canAccessPage(currentUser.role, ADD_PAGE_BY_CATEGORY[entry.category])) {
      return;
    }
    setReturnPageAfterEdit(isAddPage(activePage) ? 'data_all' : activePage);
    setEditingEntry(entry);
    setEditorDefaultFolderId(entry.folderId);
    setEditorDefaultScopeId(entry.scopeId);
    setEditorDefaultLinkedAssetId(null);
    setEditorDefaultLinkedCredentialId(null);
    setEditorDefaultRelatedIds([]);
    setEditorChainedFromName(null);
    setEditorInstanceKey((k) => k + 1);
    setActivePage(ADD_PAGE_BY_CATEGORY[entry.category]);
  };

  const handleSaveEntry = (
    data: Omit<VaultEntry, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
    chainNextCategory?: EntryCategory
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, ADD_PAGE_BY_CATEGORY[data.category])) {
      return;
    }
    const now = new Date().toISOString();
    let savedId = existingId ?? '';
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        entries: prev.entries.map((e) =>
          e.id === existingId ? { ...e, ...data, updatedAt: now } : e
        ),
      }));
      setDetailEntryId(existingId);
      void postAuditEvent({
        action: 'UPDATE',
        module: 'Aset & Remote',
        targetLabel: data.name,
        detail: `Memperbarui entri ${getCategoryLabel(data.category)} "${data.name}".`,
        companyId: data.companyId,
      });
    } else {
      const created: VaultEntry = {
        ...data,
        id: generateId('ent'),
        createdAt: now,
        updatedAt: now,
      };
      savedId = created.id;
      persistVault((prev) => ({
        ...prev,
        entries: [created, ...prev.entries],
      }));
      void postAuditEvent({
        action: 'CREATE',
        module: 'Aset & Remote',
        targetLabel: created.name,
        detail: `Menambahkan entri baru ${getCategoryLabel(created.category)} "${created.name}".`,
        companyId: created.companyId,
      });
    }
    setEditingEntry(null);

    if (
      chainNextCategory &&
      canAccessPage(currentUser.role, ADD_PAGE_BY_CATEGORY[chainNextCategory])
    ) {
      setEditorDefaultFolderId(data.folderId);
      setEditorDefaultScopeId(data.scopeId);
      setEditorDefaultLinkedAssetId(
        data.category === 'asset' ? savedId : data.linkedAssetId
      );
      setEditorDefaultLinkedCredentialId(
        data.category === 'credential' ? savedId : data.linkedCredentialId
      );
      setEditorDefaultRelatedIds([savedId]);
      setEditorChainedFromName(data.name);
      setEditorInstanceKey((k) => k + 1);
      setActivePage(ADD_PAGE_BY_CATEGORY[chainNextCategory]);
      return;
    }

    setEditorDefaultLinkedAssetId(null);
    setEditorDefaultLinkedCredentialId(null);
    setEditorDefaultRelatedIds([]);
    setEditorChainedFromName(null);

    if (
      returnPageAfterEdit === 'scopes' ||
      returnPageAfterEdit === 'folders' ||
      returnPageAfterEdit === 'data_all'
    ) {
      setActivePage(returnPageAfterEdit);
    } else {
      setActivePage(DATA_PAGE_BY_CATEGORY[data.category]);
    }
  };

  const handleDuplicateEntry = (entry: VaultEntry) => {
    if (!currentUser || !canAccessPage(currentUser.role, ADD_PAGE_BY_CATEGORY[entry.category])) {
      return;
    }
    const now = new Date().toISOString();
    const copy: VaultEntry = {
      ...entry,
      id: generateId('ent'),
      name: `${entry.name} (Salinan)`,
      createdAt: now,
      updatedAt: now,
    };
    persistVault((prev) => ({
      ...prev,
      entries: [copy, ...prev.entries],
    }));
    setDetailEntryId(copy.id);
  };

  const handleDeleteEntry = (entryId: string) => {
    const target = vault.entries.find((e) => e.id === entryId);
    if (
      !currentUser ||
      !target ||
      !canAccessPage(currentUser.role, ADD_PAGE_BY_CATEGORY[target.category])
    ) {
      return;
    }
    persistVault((prev) => ({
      ...prev,
      entries: prev.entries
        .filter((e) => e.id !== entryId)
        .map((e) => ({
          ...e,
          linkedAssetId: e.linkedAssetId === entryId ? null : e.linkedAssetId,
          linkedCredentialId: e.linkedCredentialId === entryId ? null : e.linkedCredentialId,
          relatedEntryIds: e.relatedEntryIds.filter((id) => id !== entryId),
        })),
    }));
    if (detailEntryId === entryId) setDetailEntryId(null);
    void postAuditEvent({
      action: 'DELETE',
      module: 'Aset & Remote',
      targetLabel: target.name,
      detail: `Menghapus entri aset "${target.name}".`,
      companyId: target.companyId ?? null,
    });
  };

  const handleToggleFavorite = (entryId: string) => {
    const target = vault.entries.find((e) => e.id === entryId);
    if (
      !currentUser ||
      !target ||
      !canAccessPage(currentUser.role, ADD_PAGE_BY_CATEGORY[target.category])
    ) {
      return;
    }
    persistVault((prev) => ({
      ...prev,
      entries: prev.entries.map((e) =>
        e.id === entryId ? { ...e, favorite: !e.favorite } : e
      ),
    }));
  };

  // GLPI & Inventory Module Navigation Helpers
  const openGlpiAddPage = (
    page:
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
      | 'add_contract'
      | 'add_ticket'
      | 'add_kb'
      | 'add_finance',
    opts?: {
      contractId?: string | null;
      managedContractId?: string | null;
      partId?: string | null;
      financeType?: FinanceTransactionType;
    }
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, page)) return;
    setReturnPageAfterEdit(isAddPage(activePage) ? 'summary' : activePage);
    setEditingCompany(null);
    setEditingBranch(null);
    setEditingContact(null);
    setEditingSupplier(null);
    setEditingSparePart(null);
    setEditingPartReplacement(null);
    setDefaultPartForMovement(opts?.partId ?? null);
    setDefaultAssetForPartOut(null);
    setEditingMaintenance(null);
    setMaintenancePrefill(null);
    setEditingManagedContract(null);
    setRenewingManagedContract(null);
    setEditingThirdPartyWo(null);
    setEditingProject(null);
    setEditingServiceReport(null);
    setServiceReportDraftPrefill(null);
    setEditingHandover(null);
    setEditingQuotation(null);
    setEditingPurchaseRequest(null);
    setEditingInvoice(null);
    setInvoicePrefillDraft(null);
    setEditingContract(null);
    setEditingTicket(null);
    setEditingKnowledgeArticle(null);
    setEditingFinance(null);
    setDefaultFinanceType(opts?.financeType ?? 'BOP Kunjungan');
    setDefaultTicketContractId(opts?.contractId ?? null);
    setDefaultTicketManagedContractId(opts?.managedContractId ?? null);
    setGlpiFormKey((k) => k + 1);
    setActivePage(page);
  };

  const openPartReplacementFromAsset = (asset: VaultEntry) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_part_out')) return;
    setReturnPageAfterEdit(isAddPage(activePage) ? 'data_asset' : activePage);
    setEditingPartReplacement(null);
    setDefaultPartForMovement(null);
    setDefaultAssetForPartOut(asset.id);
    setGlpiFormKey((k) => k + 1);
    setActivePage('add_part_out');
  };

  const openMaintenanceFromAsset = (asset: VaultEntry) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_maintenance')) return;
    setReturnPageAfterEdit(isAddPage(activePage) ? 'data_asset' : activePage);
    setEditingMaintenance(null);
    setMaintenancePrefill({
      companyId: asset.companyId,
      assetEntryId: asset.id,
      title: `Perbaikan / Servis ${asset.name}`,
      maintenanceType: 'Korektif / Perbaikan',
      status: 'Proses',
      scheduledDate: new Date().toISOString().slice(0, 10),
    });
    setGlpiFormKey((k) => k + 1);
    setActivePage('add_maintenance');
  };

  // 1. Client Company, Branch & Contact CRUD
  const handleSaveCompany = (data: Omit<CompanyEntity, 'id' | 'createdAt'>, existingId?: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_company')) return;
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        companies: prev.companies.map((c) => (c.id === existingId ? { ...c, ...data } : c)),
      }));
      void postAuditEvent({
        action: 'UPDATE',
        module: 'Perusahaan Klien',
        targetLabel: data.name,
        detail: `Memperbarui profil perusahaan klien "${data.name}".`,
        companyId: existingId,
      });
    } else {
      const created: CompanyEntity = {
        ...data,
        id: generateId('cmp'),
        createdAt: new Date().toISOString(),
      };
      persistVault((prev) => ({
        ...prev,
        companies: [...prev.companies, created],
      }));
      void postAuditEvent({
        action: 'CREATE',
        module: 'Perusahaan Klien',
        targetLabel: created.name,
        detail: `Menambahkan perusahaan klien baru "${created.name}".`,
        companyId: created.id,
      });
    }
    setEditingCompany(null);
    setActivePage('cmp_directory');
  };

  const handleDeleteCompany = (companyId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_company')) return;
    const target = vault.companies.find((c) => c.id === companyId);
    persistVault((prev) => ({
      ...prev,
      companies: prev.companies.filter((c) => c.id !== companyId),
      clientBranches: prev.clientBranches.filter((b) => b.companyId !== companyId),
      clientContacts: prev.clientContacts.filter((c) => c.companyId !== companyId),
      entries: prev.entries.map((e) => (e.companyId === companyId ? { ...e, companyId: null } : e)),
      scopes: prev.scopes.map((s) => (s.companyId === companyId ? { ...s, companyId: null } : s)),
      partReplacementLogs: prev.partReplacementLogs.map((l) =>
        l.companyId === companyId ? { ...l, companyId: null } : l
      ),
      maintenanceRecords: prev.maintenanceRecords.map((m) =>
        m.companyId === companyId ? { ...m, companyId: null } : m
      ),
      serviceProjects: prev.serviceProjects.map((p) =>
        p.companyId === companyId ? { ...p, companyId: null } : p
      ),
      serviceReports: prev.serviceReports.map((r) =>
        r.companyId === companyId ? { ...r, companyId: null } : r
      ),
      deviceHandovers: prev.deviceHandovers.map((h) =>
        h.companyId === companyId ? { ...h, companyId: null } : h
      ),
      vendorContracts: prev.vendorContracts.map((c) =>
        c.companyId === companyId ? { ...c, companyId: null } : c
      ),
      managedServiceContracts: prev.managedServiceContracts.map((mc) =>
        mc.companyId === companyId ? { ...mc, companyId: null } : mc
      ),
      thirdPartyWorkOrders: prev.thirdPartyWorkOrders.map((wo) =>
        wo.companyId === companyId ? { ...wo, companyId: null } : wo
      ),
      helpdeskTickets: prev.helpdeskTickets.map((t) =>
        t.companyId === companyId ? { ...t, companyId: null } : t
      ),
      financeTransactions: prev.financeTransactions.map((f) =>
        f.companyId === companyId ? { ...f, companyId: null } : f
      ),
      clientInvoices: prev.clientInvoices.map((inv) =>
        inv.companyId === companyId ? { ...inv, companyId: null } : inv
      ),
      invoicePaymentConfirmations: prev.invoicePaymentConfirmations.map((conf) =>
        conf.companyId === companyId ? { ...conf, companyId: null } : conf
      ),
      clientQuotations: prev.clientQuotations.map((qtn) =>
        qtn.companyId === companyId ? { ...qtn, companyId: null } : qtn
      ),
      purchaseRequests: prev.purchaseRequests.map((pr) =>
        pr.companyId === companyId ? { ...pr, companyId: null } : pr
      ),
    }));
    if (activeCompanyId === companyId) setActiveCompanyId('all');
    void postAuditEvent({
      action: 'DELETE',
      module: 'Perusahaan Klien',
      targetLabel: target?.name ?? companyId,
      detail: `Menghapus entitas perusahaan klien "${target?.name ?? companyId}".`,
      companyId,
    });
  };

  const handleSaveBranch = (
    data: Omit<ClientBranch, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_branch')) return;
    const now = new Date().toISOString();
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        clientBranches: prev.clientBranches.map((b) =>
          b.id === existingId ? { ...b, ...data, updatedAt: now } : b
        ),
      }));
    } else {
      const created: ClientBranch = {
        ...data,
        id: generateId('br'),
        createdAt: now,
        updatedAt: now,
      };
      persistVault((prev) => ({
        ...prev,
        clientBranches: [created, ...prev.clientBranches],
      }));
    }
    setEditingBranch(null);
    setActivePage('cmp_branches');
  };

  const handleDeleteBranch = (branchId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_branch')) return;
    persistVault((prev) => ({
      ...prev,
      clientBranches: prev.clientBranches.filter((b) => b.id !== branchId),
      clientContacts: prev.clientContacts.map((c) =>
        c.branchId === branchId ? { ...c, branchId: null } : c
      ),
    }));
  };

  const handleSaveContact = (
    data: Omit<ClientContact, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_contact')) return;
    const now = new Date().toISOString();
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        clientContacts: prev.clientContacts.map((c) =>
          c.id === existingId ? { ...c, ...data, updatedAt: now } : c
        ),
      }));
    } else {
      const created: ClientContact = {
        ...data,
        id: generateId('cnt'),
        createdAt: now,
        updatedAt: now,
      };
      persistVault((prev) => ({
        ...prev,
        clientContacts: [created, ...prev.clientContacts],
      }));
    }
    setEditingContact(null);
    setActivePage('cmp_contacts');
  };

  const handleDeleteContact = (contactId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_contact')) return;
    persistVault((prev) => ({
      ...prev,
      clientContacts: prev.clientContacts.filter((c) => c.id !== contactId),
    }));
  };

  // 2. Global Spare Part CRUD + Inbound (Supplier) + Outbound / Replacement Logs (Client)
  const handleSaveSparePart = (
    data: Omit<SparePartItem, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_sparepart')) return;
    const now = new Date().toISOString();
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        spareParts: prev.spareParts.map((p) =>
          p.id === existingId ? { ...p, ...data, updatedAt: now } : p
        ),
      }));
    } else {
      const created: SparePartItem = {
        ...data,
        id: generateId('prt'),
        createdAt: now,
        updatedAt: now,
      };
      const initialInbound: PartInboundLog | null =
        created.stockQty > 0
          ? {
              id: generateId('pin'),
              partId: created.id,
              partCode: created.partCode,
              partName: created.name,
              qty: created.stockQty,
              unitPrice: created.unitPrice,
              supplierName: created.supplierName || 'Stok Awal Gudang',
              supplierContact: created.supplierContact,
              invoiceNo: created.supplierInvoice,
              purchaseDate: created.purchaseDate || now.slice(0, 10),
              supplierWarrantyMonths: created.supplierWarrantyMonths,
              supplierWarrantyExpiry: created.supplierWarrantyExpiry,
              notes: created.notes || 'Stok awal pendaftaran master part.',
              createdAt: now,
            }
          : null;

      persistVault((prev) => ({
        ...prev,
        spareParts: [created, ...prev.spareParts],
        partInboundLogs: initialInbound
          ? [initialInbound, ...prev.partInboundLogs]
          : prev.partInboundLogs,
      }));
    }
    setEditingSparePart(null);
    setActivePage(returnPageAfterEdit === 'inv_reorder' ? 'inv_reorder' : 'inv_stock');
  };

  const handleDeleteSparePart = (partId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_sparepart')) return;
    persistVault((prev) => ({
      ...prev,
      spareParts: prev.spareParts.filter((p) => p.id !== partId),
    }));
  };

  const handleSavePartInbound = (data: Omit<PartInboundLog, 'id' | 'createdAt'>) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_part_in')) return;
    const now = new Date().toISOString();
    persistVault((prev) => {
      let targetPartId = data.partId;
      let nextSpareParts = prev.spareParts;
      let nextCatalog = prev.productCatalog;

      const linkedCatalog = data.catalogItemId
        ? prev.productCatalog.find((c) => c.id === data.catalogItemId)
        : prev.productCatalog.find((c) => c.linkedSparePartId === targetPartId);

      if (!targetPartId && linkedCatalog) {
        if (
          linkedCatalog.linkedSparePartId &&
          prev.spareParts.some((sp) => sp.id === linkedCatalog.linkedSparePartId)
        ) {
          targetPartId = linkedCatalog.linkedSparePartId;
        } else {
          targetPartId = generateId('prt');
          const createdPart: SparePartItem = {
            id: targetPartId,
            partCode: data.sku || linkedCatalog.sku,
            name: data.partName || linkedCatalog.name,
            category: linkedCatalog.partCategory ?? 'Lainnya',
            brandModel: linkedCatalog.brandModel ?? '',
            unit: linkedCatalog.unit || 'Unit',
            stockQty: 0,
            minStock: linkedCatalog.minStock ?? 2,
            location: linkedCatalog.location || 'Gudang Internal',
            unitPrice: data.unitPrice > 0 ? data.unitPrice : linkedCatalog.costPrice,
            supplierName: data.supplierName,
            supplierContact: data.supplierContact,
            supplierInvoice: data.invoiceNo,
            purchaseDate: data.purchaseDate || now.slice(0, 10),
            supplierWarrantyMonths: data.supplierWarrantyMonths,
            supplierWarrantyExpiry: data.supplierWarrantyExpiry,
            notes: linkedCatalog.description || '',
            createdAt: now,
            updatedAt: now,
          };
          nextSpareParts = [createdPart, ...prev.spareParts];
          nextCatalog = prev.productCatalog.map((c) =>
            c.id === linkedCatalog.id
              ? { ...c, trackStock: true, linkedSparePartId: targetPartId, updatedAt: now }
              : c
          );
        }
      }

      const created: PartInboundLog = {
        ...data,
        partId: targetPartId,
        catalogItemId: data.catalogItemId ?? linkedCatalog?.id ?? null,
        sku: data.sku || linkedCatalog?.sku || data.partCode,
        id: generateId('pin'),
        createdAt: now,
      };

      return {
        ...prev,
        productCatalog: nextCatalog,
        partInboundLogs: [created, ...prev.partInboundLogs],
        spareParts: nextSpareParts.map((part) =>
          part.id === targetPartId
            ? {
                ...part,
                stockQty: part.stockQty + data.qty,
                unitPrice: data.unitPrice > 0 ? data.unitPrice : part.unitPrice,
                supplierName: data.supplierName || part.supplierName,
                supplierContact: data.supplierContact || part.supplierContact,
                supplierInvoice: data.invoiceNo || part.supplierInvoice,
                purchaseDate: data.purchaseDate || part.purchaseDate,
                supplierWarrantyMonths: data.supplierWarrantyMonths,
                supplierWarrantyExpiry: data.supplierWarrantyExpiry,
                updatedAt: now,
              }
            : part
        ),
      };
    });
    setDefaultPartForMovement(null);
    void postAuditEvent({
      action: 'CREATE',
      module: 'Inventory & Stok',
      targetLabel: data.partName,
      detail: `Mencatat barang masuk ${data.qty} unit "${data.sku ? `${data.sku} · ` : ''}${data.partName}" dari ${data.supplierName || 'Supplier'}.`,
    });
    setActivePage(
      returnPageAfterEdit === 'inv_stock' || returnPageAfterEdit === 'inv_reorder'
        ? returnPageAfterEdit
        : 'inv_inbound'
    );
  };

  const handleDeleteInboundLog = (logId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_part_in')) return;
    persistVault((prev) => ({
      ...prev,
      partInboundLogs: prev.partInboundLogs.filter((l) => l.id !== logId),
    }));
  };

  const handleSavePartOutbound = (
    data: Omit<PartReplacementLog, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_part_out')) return;
    const now = new Date().toISOString();
    persistVault((prev) => {
      let targetPartId = data.partId;
      let baseSpareParts = prev.spareParts;
      let nextCatalog = prev.productCatalog;

      const linkedCatalog = data.catalogItemId
        ? prev.productCatalog.find((c) => c.id === data.catalogItemId)
        : prev.productCatalog.find((c) => c.linkedSparePartId === targetPartId);

      if (!targetPartId && linkedCatalog) {
        if (
          linkedCatalog.linkedSparePartId &&
          prev.spareParts.some((sp) => sp.id === linkedCatalog.linkedSparePartId)
        ) {
          targetPartId = linkedCatalog.linkedSparePartId;
        } else {
          targetPartId = generateId('prt');
          const createdPart: SparePartItem = {
            id: targetPartId,
            partCode: data.sku || linkedCatalog.sku,
            name: data.partName || linkedCatalog.name,
            category: linkedCatalog.partCategory ?? 'Lainnya',
            brandModel: linkedCatalog.brandModel ?? '',
            unit: linkedCatalog.unit || 'Unit',
            stockQty: 0,
            minStock: linkedCatalog.minStock ?? 2,
            location: linkedCatalog.location || 'Gudang Internal',
            unitPrice: (data.costPrice ?? 0) > 0 ? (data.costPrice ?? 0) : linkedCatalog.costPrice,
            supplierName: '',
            supplierContact: '',
            supplierInvoice: '',
            purchaseDate: now.slice(0, 10),
            supplierWarrantyMonths: data.partWarrantyMonths,
            supplierWarrantyExpiry: data.partWarrantyExpiry,
            notes: linkedCatalog.description || '',
            createdAt: now,
            updatedAt: now,
          };
          baseSpareParts = [createdPart, ...prev.spareParts];
          nextCatalog = prev.productCatalog.map((c) =>
            c.id === linkedCatalog.id
              ? { ...c, trackStock: true, linkedSparePartId: targetPartId, updatedAt: now }
              : c
          );
        }
      }

      const resolvedData: Omit<PartReplacementLog, 'id' | 'createdAt' | 'updatedAt'> = {
        ...data,
        partId: targetPartId,
        catalogItemId: data.catalogItemId ?? linkedCatalog?.id ?? null,
        sku: data.sku || linkedCatalog?.sku || data.partCode,
      };

      const existing = existingId
        ? prev.partReplacementLogs.find((l) => l.id === existingId)
        : undefined;
      const previousUsed: PartUsageItem[] = existing
        ? [{ partId: existing.partId, partName: existing.partName, qty: existing.qty }]
        : [];
      const nextUsed: PartUsageItem[] = [
        { partId: resolvedData.partId, partName: resolvedData.partName, qty: resolvedData.qty },
      ];
      const updatedSpareParts = applyPartUsageDelta(baseSpareParts, previousUsed, nextUsed, now);

      const nextLogs = existingId
        ? prev.partReplacementLogs.map((l) =>
            l.id === existingId ? { ...l, ...resolvedData, updatedAt: now } : l
          )
        : [
            {
              ...resolvedData,
              id: generateId('pout'),
              createdAt: now,
              updatedAt: now,
            },
            ...prev.partReplacementLogs,
          ];

      return {
        ...prev,
        productCatalog: nextCatalog,
        spareParts: updatedSpareParts,
        partReplacementLogs: nextLogs,
      };
    });
    void postAuditEvent({
      action: existingId ? 'UPDATE' : 'CREATE',
      module: 'Inventory & Stok',
      targetLabel: data.partName,
      detail: `${existingId ? 'Memperbarui' : 'Mencatat'} keluar/ganti part ${data.qty} unit "${data.sku ? `${data.sku} · ` : ''}${data.partName}".`,
      companyId: data.companyId,
    });
    setEditingPartReplacement(null);
    setDefaultPartForMovement(null);
    setDefaultAssetForPartOut(null);
    setActivePage(
      returnPageAfterEdit === 'inv_stock' ||
        returnPageAfterEdit === 'data_asset' ||
        returnPageAfterEdit === 'data_all' ||
        returnPageAfterEdit === 'summary'
        ? returnPageAfterEdit
        : 'inv_outbound'
    );
  };

  const handleDeleteReplacementLog = (logId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_part_out')) return;
    persistVault((prev) => ({
      ...prev,
      partReplacementLogs: prev.partReplacementLogs.filter((l) => l.id !== logId),
    }));
  };

  const handleSaveOpname = (data: Omit<StockOpnameRecord, 'id' | 'createdAt'>) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_opname')) return;
    const now = new Date().toISOString();
    const created: StockOpnameRecord = {
      ...data,
      id: generateId('opn'),
      createdAt: now,
    };
    persistVault((prev) => ({
      ...prev,
      stockOpnames: [created, ...prev.stockOpnames],
      spareParts: prev.spareParts.map((part) =>
        part.id === data.partId
          ? { ...part, stockQty: Math.max(0, data.physicalQty), updatedAt: now }
          : part
      ),
    }));
    setActivePage('inv_opname');
  };

  const handleDeleteOpname = (opnameId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_opname')) return;
    persistVault((prev) => ({
      ...prev,
      stockOpnames: prev.stockOpnames.filter((o) => o.id !== opnameId),
    }));
  };

  const handleSaveSupplier = (
    data: Omit<SupplierEntity, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_supplier')) return;
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        suppliers: prev.suppliers.map((s) => (s.id === existingId ? { ...s, ...data } : s)),
      }));
    } else {
      const created: SupplierEntity = {
        ...data,
        id: generateId('sup'),
        createdAt: new Date().toISOString(),
      };
      persistVault((prev) => ({
        ...prev,
        suppliers: [created, ...prev.suppliers],
      }));
    }
    setEditingSupplier(null);
    setActivePage('inv_suppliers');
  };

  const handleDeleteSupplier = (supplierId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_supplier')) return;
    persistVault((prev) => ({
      ...prev,
      suppliers: prev.suppliers.filter((s) => s.id !== supplierId),
    }));
  };

  // 3. Maintenance CRUD (auto-deduct spare part stock & log newly added part replacements)
  const handleSaveMaintenance = (
    data: Omit<MaintenanceRecord, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_maintenance')) return;
    const now = new Date().toISOString();
    persistVault((prev) => {
      const existing = existingId
        ? prev.maintenanceRecords.find((m) => m.id === existingId)
        : undefined;
      const updatedSpareParts = applyPartUsageDelta(
        prev.spareParts,
        existing?.usedParts ?? [],
        data.usedParts,
        now
      );

      const recordId = existingId ?? generateId('mnt');
      const nextRecords = existingId
        ? prev.maintenanceRecords.map((m) =>
            m.id === existingId ? { ...m, ...data, updatedAt: now } : m
          )
        : [
            {
              ...data,
              id: recordId,
              createdAt: now,
              updatedAt: now,
            },
            ...prev.maintenanceRecords,
          ];

      // Sync PartReplacementLog per spare part line with explicit target asset
      const existingMntLogs = prev.partReplacementLogs.filter(
        (l) => l.maintenanceId === recordId
      );
      const matchedLogIds = new Set<string>();
      const updatedExistingLogs = new Map<string, PartReplacementLog>();
      const autoReplacementLogs: PartReplacementLog[] = [];
      const defaultDate = data.completedDate || data.scheduledDate || now.slice(0, 10);

      for (const u of data.usedParts) {
        const targetAssetId =
          u.assetEntryId !== undefined ? u.assetEntryId : data.assetEntryId;
        const linkedAsset = targetAssetId
          ? prev.entries.find((e) => e.id === targetAssetId)
          : undefined;
        const resolvedLabel = linkedAsset
          ? linkedAsset.assetTag
            ? `${linkedAsset.name} (${linkedAsset.assetTag})`
            : linkedAsset.name
          : u.assetLabel || data.title;

        let matched = existingMntLogs.find(
          (l) =>
            !matchedLogIds.has(l.id) &&
            l.partId === u.partId &&
            (l.assetEntryId ?? null) === (targetAssetId ?? null)
        );
        if (!matched) {
          matched = existingMntLogs.find(
            (l) => !matchedLogIds.has(l.id) && l.partId === u.partId
          );
        }

        if (matched) {
          matchedLogIds.add(matched.id);
          updatedExistingLogs.set(matched.id, {
            ...matched,
            qty: u.qty,
            companyId: data.companyId,
            assetEntryId: targetAssetId ?? null,
            assetLabel: resolvedLabel,
            installedBy: data.technician,
            updatedAt: now,
          });
        } else {
          const partMeta = prev.spareParts.find((sp) => sp.id === u.partId);
          const partMonths = partMeta?.supplierWarrantyMonths ?? 12;
          autoReplacementLogs.push({
            id: generateId('pout'),
            partId: u.partId,
            partCode: partMeta?.partCode ?? '',
            partName: u.partName,
            qty: u.qty,
            costPrice: partMeta?.unitPrice ?? 0,
            sellingPrice: 0,
            partSerialNumber: '',
            companyId: data.companyId,
            assetEntryId: targetAssetId ?? null,
            assetLabel: resolvedLabel,
            replacementDate: defaultDate,
            partWarrantyMonths: partMonths,
            partWarrantyExpiry: addMonthsToIsoDate(defaultDate, partMonths),
            installedBy: data.technician,
            installationDate: defaultDate,
            installWarrantyMonths: 3,
            installWarrantyExpiry: addMonthsToIsoDate(defaultDate, 3),
            installationNotes:
              data.resolutionNotes || `Pemasangan via Maintenance: ${data.title}`,
            maintenanceId: recordId,
            createdAt: now,
            updatedAt: now,
          });
        }
      }

      const nextLogs = [
        ...autoReplacementLogs,
        ...prev.partReplacementLogs.map((l) => updatedExistingLogs.get(l.id) ?? l),
      ];

      const nextManagedContracts =
        data.managedContractId && data.managedVisitId
          ? prev.managedServiceContracts.map((mc) =>
              mc.id === data.managedContractId
                ? {
                    ...mc,
                    visitSchedules: mc.visitSchedules.map((vs) =>
                      vs.id === data.managedVisitId
                        ? {
                            ...vs,
                            linkedMaintenanceId: recordId,
                            status: data.status === 'Selesai' ? ('Selesai' as const) : vs.status,
                            completedAt:
                              data.status === 'Selesai'
                                ? data.completedDate || now.slice(0, 10)
                                : vs.completedAt,
                          }
                        : vs
                    ),
                    updatedAt: now,
                  }
                : mc
            )
          : prev.managedServiceContracts;

      return {
        ...prev,
        spareParts: updatedSpareParts,
        maintenanceRecords: nextRecords,
        partReplacementLogs: nextLogs,
        managedServiceContracts: nextManagedContracts,
      };
    });
    setEditingMaintenance(null);
    setMaintenancePrefill(null);
    setActivePage(
      returnPageAfterEdit === 'device_handovers' ||
        returnPageAfterEdit === 'managed_services' ||
        returnPageAfterEdit === 'data_asset' ||
        returnPageAfterEdit === 'data_all' ||
        returnPageAfterEdit === 'summary'
        ? returnPageAfterEdit
        : 'maintenance'
    );
  };

  const handleDeleteMaintenance = (recordId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_maintenance')) return;
    persistVault((prev) => ({
      ...prev,
      maintenanceRecords: prev.maintenanceRecords.filter((m) => m.id !== recordId),
    }));
  };

  const handleChangeMaintenanceStatus = (recordId: string, status: MaintenanceStatus) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_maintenance')) return;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    persistVault((prev) => ({
      ...prev,
      maintenanceRecords: prev.maintenanceRecords.map((m) =>
        m.id === recordId
          ? {
              ...m,
              status,
              completedDate: status === 'Selesai' && !m.completedDate ? today : m.completedDate,
              updatedAt: now,
            }
          : m
      ),
    }));
  };

  // 4. Service Project CRUD (auto-deduct spare parts & log newly allocated part replacements)
  const handleSaveProject = (
    data: Omit<ServiceProject, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_project')) return;
    const now = new Date().toISOString();
    persistVault((prev) => {
      const existing = existingId
        ? prev.serviceProjects.find((p) => p.id === existingId)
        : undefined;
      const updatedSpareParts = applyPartUsageDelta(
        prev.spareParts,
        existing?.usedParts ?? [],
        data.usedParts,
        now
      );

      const projectId = existingId ?? generateId('prj');
      const nextProjects = existingId
        ? prev.serviceProjects.map((p) =>
            p.id === existingId ? { ...p, ...data, updatedAt: now } : p
          )
        : [
            {
              ...data,
              id: projectId,
              createdAt: now,
              updatedAt: now,
            },
            ...prev.serviceProjects,
          ];

      const existingPrjLogs = prev.partReplacementLogs.filter((l) => l.projectId === projectId);
      const matchedLogIds = new Set<string>();
      const updatedExistingLogs = new Map<string, PartReplacementLog>();
      const autoReplacementLogs: PartReplacementLog[] = [];
      const defaultDate = data.startDate || now.slice(0, 10);

      for (const u of data.usedParts) {
        const targetAssetId =
          u.assetEntryId !== undefined
            ? u.assetEntryId
            : data.linkedAssetIds.length === 1
              ? data.linkedAssetIds[0]
              : null;
        const resolvedEntry = targetAssetId
          ? prev.entries.find((e) => e.id === targetAssetId)
          : undefined;
        const resolvedLabel =
          resolvedEntry?.name ||
          u.assetLabel ||
          `Project ${data.projectCode}: ${data.title}`;

        let matched = existingPrjLogs.find(
          (l) =>
            !matchedLogIds.has(l.id) &&
            l.partId === u.partId &&
            (l.assetEntryId ?? null) === (targetAssetId ?? null)
        );
        if (!matched) {
          matched = existingPrjLogs.find(
            (l) => !matchedLogIds.has(l.id) && l.partId === u.partId
          );
        }

        if (matched) {
          matchedLogIds.add(matched.id);
          updatedExistingLogs.set(matched.id, {
            ...matched,
            qty: u.qty,
            companyId: data.companyId,
            assetEntryId: targetAssetId ?? null,
            assetLabel: resolvedLabel,
            installedBy: data.leadTechnician,
            updatedAt: now,
          });
        } else {
          const partMeta = prev.spareParts.find((sp) => sp.id === u.partId);
          const partMonths = partMeta?.supplierWarrantyMonths ?? 12;
          autoReplacementLogs.push({
            id: generateId('pout'),
            partId: u.partId,
            partCode: partMeta?.partCode ?? '',
            partName: u.partName,
            qty: u.qty,
            costPrice: partMeta?.unitPrice ?? 0,
            sellingPrice: 0,
            partSerialNumber: '',
            companyId: data.companyId,
            assetEntryId: targetAssetId ?? null,
            assetLabel: resolvedLabel,
            replacementDate: defaultDate,
            partWarrantyMonths: partMonths,
            partWarrantyExpiry: addMonthsToIsoDate(defaultDate, partMonths),
            installedBy: data.leadTechnician,
            installationDate: defaultDate,
            installWarrantyMonths: 3,
            installWarrantyExpiry: addMonthsToIsoDate(defaultDate, 3),
            installationNotes: `Alokasi spare part untuk Service Project ${data.projectCode}`,
            projectId,
            createdAt: now,
            updatedAt: now,
          });
        }
      }

      const nextLogs = [
        ...autoReplacementLogs,
        ...prev.partReplacementLogs.map((l) => updatedExistingLogs.get(l.id) ?? l),
      ];

      return {
        ...prev,
        spareParts: updatedSpareParts,
        serviceProjects: nextProjects,
        partReplacementLogs: nextLogs,
      };
    });
    setEditingProject(null);
    setActivePage('projects');
  };

  const handleDeleteProject = (projectId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_project')) return;
    persistVault((prev) => ({
      ...prev,
      serviceProjects: prev.serviceProjects.filter((p) => p.id !== projectId),
    }));
  };

  const handleToggleProjectTask = (projectId: string, taskId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_project')) return;
    const now = new Date().toISOString();
    persistVault((prev) => ({
      ...prev,
      serviceProjects: prev.serviceProjects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t)),
              updatedAt: now,
            }
          : p
      ),
    }));
  };

  const handleAddProjectTask = (projectId: string, title: string, assignee: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_project')) return;
    const now = new Date().toISOString();
    persistVault((prev) => ({
      ...prev,
      serviceProjects: prev.serviceProjects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              tasks: [
                ...p.tasks,
                { id: generateId('tsk'), title, assignee, done: false },
              ],
              updatedAt: now,
            }
          : p
      ),
    }));
  };

  const handleChangeProjectStatus = (projectId: string, status: ProjectStatus) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_project')) return;
    const now = new Date().toISOString();
    persistVault((prev) => ({
      ...prev,
      serviceProjects: prev.serviceProjects.map((p) =>
        p.id === projectId ? { ...p, status, updatedAt: now } : p
      ),
    }));
  };

  // 4B. Service Report / Berita Acara CRUD & Shortcut Helpers
  const handleSaveServiceReport = (
    data: Omit<ServiceReport, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_service_report')) return;
    const now = new Date().toISOString();
    const reportId = existingId ?? generateId('rpt');
    const installDate = data.workEndDate || data.workStartDate || now.slice(0, 10);
    const resolvedReportNumber = existingId
      ? data.reportNumber
      : resolveUniqueSktDocumentNumber(
          'BAIT',
          data.reportNumber,
          installDate,
          vault.serviceReports.map((r) => r.reportNumber)
        );

    persistVault((prev) => {
      const sparePartDeltaById = new Map<string, number>();
      const updatedLogsMap = new Map<string, PartReplacementLog>();
      const newlyCreatedLogs: PartReplacementLog[] = [];

      const sanitizedUsedParts: ServiceReportPartItem[] = data.usedParts.map((partItem) => {
        const resolvedEntry = partItem.assetEntryId
          ? prev.entries.find((e) => e.id === partItem.assetEntryId)
          : undefined;
        const resolvedAssetId = partItem.assetEntryId ?? null;
        const resolvedAssetLabel =
          resolvedEntry?.name ||
          partItem.assetLabel ||
          (data.assetEntryIds.length === 1
            ? prev.entries.find((e) => e.id === data.assetEntryIds[0])?.name ?? ''
            : '');

        const existingLog = partItem.replacementLogId
          ? prev.partReplacementLogs.find((l) => l.id === partItem.replacementLogId)
          : undefined;

        let finalReplacementLogId: string | null = partItem.replacementLogId ?? null;

        if (existingLog) {
          if (partItem.partId && partItem.qty !== existingLog.qty) {
            sparePartDeltaById.set(
              partItem.partId,
              (sparePartDeltaById.get(partItem.partId) ?? 0) + (partItem.qty - existingLog.qty)
            );
          }
          updatedLogsMap.set(existingLog.id, {
            ...existingLog,
            qty: partItem.qty,
            partSerialNumber: partItem.serialNumber,
            companyId: data.companyId ?? existingLog.companyId,
            assetEntryId: resolvedAssetId,
            assetLabel: resolvedAssetLabel || existingLog.assetLabel,
            partWarrantyMonths: partItem.partWarrantyMonths,
            partWarrantyExpiry: partItem.partWarrantyExpiry,
            installWarrantyMonths: partItem.installWarrantyMonths,
            installWarrantyExpiry: partItem.installWarrantyExpiry,
            reportId,
            updatedAt: now,
          });
        } else if (partItem.syncToReplacementLog && partItem.partId) {
          const partMeta = prev.spareParts.find((sp) => sp.id === partItem.partId);
          const newLogId = generateId('pout');
          finalReplacementLogId = newLogId;
          sparePartDeltaById.set(
            partItem.partId,
            (sparePartDeltaById.get(partItem.partId) ?? 0) + partItem.qty
          );
          newlyCreatedLogs.push({
            id: newLogId,
            partId: partItem.partId,
            partCode: partItem.partCode || partMeta?.partCode || '',
            partName: partItem.partName || partMeta?.name || '',
            qty: partItem.qty,
            costPrice: partMeta?.unitPrice ?? 0,
            sellingPrice: 0,
            partSerialNumber: partItem.serialNumber,
            companyId: data.companyId,
            assetEntryId: resolvedAssetId,
            assetLabel: resolvedAssetLabel || `BAST ${data.reportNumber}`,
            replacementDate: installDate,
            partWarrantyMonths: partItem.partWarrantyMonths,
            partWarrantyExpiry: partItem.partWarrantyExpiry,
            installedBy: data.technician,
            installationDate: installDate,
            installWarrantyMonths: partItem.installWarrantyMonths,
            installWarrantyExpiry: partItem.installWarrantyExpiry,
            installationNotes: `Pemasangan via Berita Acara ${data.reportNumber}: ${data.title}`,
            projectId: data.linkedProjectId ?? null,
            maintenanceId: data.linkedMaintenanceId ?? null,
            reportId,
            createdAt: now,
            updatedAt: now,
          });
        }

        const { syncToReplacementLog: _transientSync, ...cleanPart } = partItem;
        return {
          ...cleanPart,
          assetEntryId: resolvedAssetId,
          assetLabel: resolvedAssetLabel,
          replacementLogId: finalReplacementLogId,
        };
      });

      const nextSpareParts =
        sparePartDeltaById.size > 0
          ? prev.spareParts.map((sp) => {
              const delta = sparePartDeltaById.get(sp.id);
              if (!delta) return sp;
              return {
                ...sp,
                stockQty: Math.max(0, sp.stockQty - delta),
                updatedAt: now,
              };
            })
          : prev.spareParts;

      const nextLogs = [
        ...newlyCreatedLogs,
        ...prev.partReplacementLogs.map((l) => updatedLogsMap.get(l.id) ?? l),
      ];

      const finalReportNumber = existingId
        ? data.reportNumber
        : resolveUniqueSktDocumentNumber(
            'BAIT',
            resolvedReportNumber,
            installDate,
            prev.serviceReports.map((r) => r.reportNumber)
          );

      const nextData: Omit<ServiceReport, 'id' | 'createdAt' | 'updatedAt'> = {
        ...data,
        reportNumber: finalReportNumber,
        usedParts: sanitizedUsedParts,
      };

      const nextReports = existingId
        ? prev.serviceReports.map((r) =>
            r.id === existingId ? { ...r, ...nextData, updatedAt: now } : r
          )
        : [
            {
              ...nextData,
              id: reportId,
              createdAt: now,
              updatedAt: now,
            },
            ...prev.serviceReports,
          ];

      const nextManagedContracts =
        nextData.linkedManagedContractId && nextData.linkedManagedVisitId
          ? prev.managedServiceContracts.map((mc) =>
              mc.id === nextData.linkedManagedContractId
                ? {
                    ...mc,
                    visitSchedules: mc.visitSchedules.map((vs) =>
                      vs.id === nextData.linkedManagedVisitId
                        ? {
                            ...vs,
                            linkedReportId: reportId,
                            status: 'Selesai' as const,
                            completedAt: vs.completedAt || installDate,
                          }
                        : vs
                    ),
                    updatedAt: now,
                  }
                : mc
            )
          : prev.managedServiceContracts;

      return {
        ...prev,
        spareParts: nextSpareParts,
        partReplacementLogs: nextLogs,
        serviceReports: nextReports,
        managedServiceContracts: nextManagedContracts,
      };
    });

    void postAuditEvent({
      action: existingId ? 'UPDATE' : 'CREATE',
      module: 'Operasional & Report',
      targetLabel: resolvedReportNumber,
      detail: existingId
        ? `Memperbarui Berita Acara "${resolvedReportNumber} · ${data.title}".`
        : `Membuat Berita Acara baru "${resolvedReportNumber} · ${data.title}".`,
      companyId: data.companyId,
    });

    setEditingServiceReport(null);
    setServiceReportDraftPrefill(null);
    setActivePage(
      returnPageAfterEdit === 'managed_services' ? 'managed_services' : 'service_reports'
    );
  };

  const handleDeleteServiceReport = (reportId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_service_report')) return;
    const target = vault.serviceReports.find((r) => r.id === reportId);
    persistVault((prev) => ({
      ...prev,
      serviceReports: prev.serviceReports.filter((r) => r.id !== reportId),
    }));
    void postAuditEvent({
      action: 'DELETE',
      module: 'Operasional & Report',
      targetLabel: target?.reportNumber ?? reportId,
      detail: `Menghapus Berita Acara "${target?.reportNumber ?? reportId}".`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleChangeServiceReportStatus = (reportId: string, status: ServiceReportStatus) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_service_report')) return;
    const now = new Date().toISOString();
    const target = vault.serviceReports.find((r) => r.id === reportId);
    persistVault((prev) => ({
      ...prev,
      serviceReports: prev.serviceReports.map((r) =>
        r.id === reportId ? { ...r, status, updatedAt: now } : r
      ),
    }));
    void postAuditEvent({
      action: status === 'Disetujui Klien' ? 'APPROVE' : 'UPDATE',
      module: 'Operasional & Report',
      targetLabel: target?.reportNumber ?? reportId,
      detail: `Status Berita Acara "${target?.reportNumber ?? reportId}" diubah menjadi "${status}".`,
      companyId: target?.companyId ?? null,
    });
  };

  const openServiceReportFromMaintenance = (rec: MaintenanceRecord) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_service_report')) return;
    const today = new Date().toISOString().slice(0, 10);
    const workEnd = rec.completedDate || rec.scheduledDate || today;
    const mntLogs = vault.partReplacementLogs.filter((l) => l.maintenanceId === rec.id);
    const comp = rec.companyId ? vault.companies.find((c) => c.id === rec.companyId) : undefined;
    const mainAsset = rec.assetEntryId
      ? vault.entries.find((e) => e.id === rec.assetEntryId)
      : undefined;

    const usedParts: ServiceReportPartItem[] =
      mntLogs.length > 0
        ? mntLogs.map((l) => {
            const targetId = l.assetEntryId ?? rec.assetEntryId ?? null;
            const targetEntry = targetId
              ? vault.entries.find((e) => e.id === targetId)
              : undefined;
            return {
              id: generateId('rp_part'),
              partId: l.partId,
              partCode: l.partCode,
              partName: l.partName,
              qty: l.qty,
              serialNumber: l.partSerialNumber,
              assetEntryId: targetId,
              assetLabel: targetEntry?.name || l.assetLabel || '',
              replacementLogId: l.id,
              partWarrantyMonths: l.partWarrantyMonths,
              partWarrantyExpiry: l.partWarrantyExpiry,
              installWarrantyMonths: l.installWarrantyMonths,
              installWarrantyExpiry: l.installWarrantyExpiry,
            };
          })
        : rec.usedParts.map((up) => {
            const sp = vault.spareParts.find((p) => p.id === up.partId);
            const pMonths = sp?.supplierWarrantyMonths ?? 12;
            const targetId =
              up.assetEntryId !== undefined ? up.assetEntryId : rec.assetEntryId ?? null;
            const targetEntry = targetId
              ? vault.entries.find((e) => e.id === targetId)
              : undefined;
            return {
              id: generateId('rp_part'),
              partId: up.partId,
              partCode: sp?.partCode ?? '',
              partName: up.partName,
              qty: up.qty,
              serialNumber: '',
              assetEntryId: targetId,
              assetLabel: targetEntry?.name || up.assetLabel || '',
              replacementLogId: null,
              syncToReplacementLog: false,
              partWarrantyMonths: pMonths,
              partWarrantyExpiry: addMonthsToIsoDate(workEnd, pMonths),
              installWarrantyMonths: 3,
              installWarrantyExpiry: addMonthsToIsoDate(workEnd, 3),
            };
          });

    const acts = [];
    if (rec.diagnosis) {
      acts.push({
        id: generateId('act'),
        title: `Diagnosa Awal (${rec.maintenanceType})`,
        detail: rec.diagnosis,
        assetEntryId: rec.assetEntryId ?? null,
        assetLabel: mainAsset?.name ?? '',
        done: true,
      });
    }
    if (rec.resolutionNotes) {
      acts.push({
        id: generateId('act'),
        title: 'Pelaksanaan Perbaikan / Pemasangan',
        detail: rec.resolutionNotes,
        assetEntryId: rec.assetEntryId ?? null,
        assetLabel: mainAsset?.name ?? '',
        done: rec.status === 'Selesai',
      });
    }

    setReturnPageAfterEdit('maintenance');
    setEditingServiceReport(null);
    setServiceReportDraftPrefill({
      title: `Laporan ${rec.title}`,
      sourceType: 'Maintenance',
      linkedMaintenanceId: rec.id,
      linkedProjectId: null,
      companyId: rec.companyId,
      clientPic: comp?.picName ?? '',
      technician: rec.technician,
      workStartDate: rec.scheduledDate || today,
      workEndDate: workEnd,
      serviceWarrantyMonths: 3,
      serviceWarrantyExpiry: addMonthsToIsoDate(workEnd, 3),
      assetEntryIds: rec.assetEntryId ? [rec.assetEntryId] : [],
      manualAssetLabels: [],
      workSummary: [
        rec.diagnosis ? `Diagnosa: ${rec.diagnosis}` : '',
        rec.resolutionNotes ? `Tindakan: ${rec.resolutionNotes}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      activities: acts,
      usedParts,
    });
    setGlpiFormKey((k) => k + 1);
    setActivePage('add_service_report');
  };

  const openServiceReportFromProject = (prj: ServiceProject) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_service_report')) return;
    const today = new Date().toISOString().slice(0, 10);
    const workEnd = prj.dueDate || prj.startDate || today;
    const prjLogs = vault.partReplacementLogs.filter((l) => l.projectId === prj.id);
    const singleProjectAsset =
      prj.linkedAssetIds.length === 1
        ? vault.entries.find((e) => e.id === prj.linkedAssetIds[0])
        : undefined;

    const usedParts: ServiceReportPartItem[] =
      prjLogs.length > 0
        ? prjLogs.map((l) => {
            const targetEntry = l.assetEntryId
              ? vault.entries.find((e) => e.id === l.assetEntryId)
              : undefined;
            return {
              id: generateId('rp_part'),
              partId: l.partId,
              partCode: l.partCode,
              partName: l.partName,
              qty: l.qty,
              serialNumber: l.partSerialNumber,
              assetEntryId: l.assetEntryId ?? null,
              assetLabel: targetEntry?.name || l.assetLabel || '',
              replacementLogId: l.id,
              partWarrantyMonths: l.partWarrantyMonths,
              partWarrantyExpiry: l.partWarrantyExpiry,
              installWarrantyMonths: l.installWarrantyMonths,
              installWarrantyExpiry: l.installWarrantyExpiry,
            };
          })
        : prj.usedParts.map((up) => {
            const sp = vault.spareParts.find((p) => p.id === up.partId);
            const pMonths = sp?.supplierWarrantyMonths ?? 12;
            const targetId =
              up.assetEntryId !== undefined
                ? up.assetEntryId
                : singleProjectAsset?.id ?? null;
            const targetEntry = targetId
              ? vault.entries.find((e) => e.id === targetId)
              : undefined;
            return {
              id: generateId('rp_part'),
              partId: up.partId,
              partCode: sp?.partCode ?? '',
              partName: up.partName,
              qty: up.qty,
              serialNumber: '',
              assetEntryId: targetId,
              assetLabel: targetEntry?.name || up.assetLabel || '',
              replacementLogId: null,
              syncToReplacementLog: false,
              partWarrantyMonths: pMonths,
              partWarrantyExpiry: addMonthsToIsoDate(workEnd, pMonths),
              installWarrantyMonths: 3,
              installWarrantyExpiry: addMonthsToIsoDate(workEnd, 3),
            };
          });

    setReturnPageAfterEdit('projects');
    setEditingServiceReport(null);
    setServiceReportDraftPrefill({
      title: `Berita Acara ${prj.title}`,
      sourceType: 'Project Base',
      linkedProjectId: prj.id,
      linkedMaintenanceId: null,
      companyId: prj.companyId,
      clientPic: prj.clientPic,
      technician: prj.leadTechnician,
      workStartDate: prj.startDate || today,
      workEndDate: workEnd,
      serviceWarrantyMonths: 3,
      serviceWarrantyExpiry: addMonthsToIsoDate(workEnd, 3),
      assetEntryIds: prj.linkedAssetIds,
      manualAssetLabels: [],
      workSummary: prj.scopeOfWork,
      activities: prj.tasks.map((t) => ({
        id: generateId('act'),
        title: t.title,
        detail: t.assignee ? `PIC Tugas: ${t.assignee}` : '',
        assetEntryId: singleProjectAsset?.id ?? null,
        assetLabel: singleProjectAsset?.name ?? '',
        done: t.done,
      })),
      usedParts,
    });
    setGlpiFormKey((k) => k + 1);
    setActivePage('add_service_report');
  };

  const handleConvertServiceReportToInvoice = (report: ServiceReport) => {
    if (!canAccessPage(currentUser?.role ?? 'client', 'add_invoice')) return;
    setReturnPageAfterEdit('service_reports');
    setEditingInvoice(null);
    const cmp = vault.companies.find((c) => c.id === report.companyId);

    const serviceItems: ClientInvoiceLineItem[] = (report.serviceCatalogItems ?? []).map(
      (svc) => ({
        id: generateId('cili'),
        catalogItemId: svc.catalogItemId,
        linkedSparePartId: null,
        itemType: 'Jasa / Layanan',
        itemCode: svc.sku || 'SKT-SVC',
        productName: svc.serviceName,
        description: svc.notes || `${svc.category} · ${svc.serviceName}`,
        qty: svc.qty,
        unit: svc.unit || 'Paket',
        unitPrice: svc.unitPrice,
      })
    );

    const partItems: ClientInvoiceLineItem[] = report.usedParts.map((up) => {
      const linkedSku = vault.productCatalog.find(
        (c) => up.partId && c.linkedSparePartId === up.partId
      );
      const sp = vault.spareParts.find((p) => p.id === up.partId);
      const log = up.replacementLogId
        ? vault.partReplacementLogs.find((l) => l.id === up.replacementLogId)
        : undefined;
      const suggestedUnitPrice =
        log?.sellingPrice && log.sellingPrice > 0
          ? log.sellingPrice
          : linkedSku?.sellingPrice ?? Math.round((sp?.unitPrice ?? 0) * 1.2);
      return {
        id: generateId('cili'),
        catalogItemId: linkedSku?.id ?? null,
        linkedSparePartId: null, // Stok part BAIT dikelola langsung saat simpan BAIT agar tidak terpotong ganda
        itemType: 'Spare Part / Hardware',
        itemCode: linkedSku?.sku || up.partCode || 'PRT-ITM',
        productName: up.partName,
        description: [
          up.assetLabel ? `Unit: ${up.assetLabel}` : '',
          up.serialNumber ? `S/N: ${up.serialNumber}` : '',
          up.partWarrantyMonths > 0 ? `Garansi Part ${up.partWarrantyMonths} Bln` : '',
        ]
          .filter(Boolean)
          .join(' · ') || up.partName,
        qty: up.qty,
        unit: sp?.unit || 'Unit',
        unitPrice: suggestedUnitPrice,
      };
    });

    const combinedItems: ClientInvoiceLineItem[] =
      serviceItems.length + partItems.length > 0
        ? [...serviceItems, ...partItems]
        : [
            {
              id: generateId('cili'),
              catalogItemId: null,
              linkedSparePartId: null,
              itemType: 'Jasa / Layanan',
              itemCode: 'SKT-SVC-001',
              productName: report.title,
              description: report.workSummary || `Tagihan berdasarkan Berita Acara ${report.reportNumber}`,
              qty: 1,
              unit: 'Paket',
              unitPrice: 0,
            },
          ];

    setInvoicePrefillDraft({
      companyId: report.companyId,
      branchId: report.branchId,
      clientPic: report.clientPic || cmp?.picName || '',
      clientPhone: cmp?.picContact ?? '',
      quotationId: null,
      linkedProjectId: report.linkedProjectId,
      linkedReportId: report.id,
      title: `Tagihan ${report.title}`,
      items: combinedItems,
      discountAmount: 0,
      handlingFee: 0,
      taxPercent: 11,
      pphPercent: 0.5,
      terminLabel: 'PELUNASAN',
      notes: `Ditarik dari Berita Acara Layanan ${report.reportNumber} (${report.title}).`,
    });
    setGlpiFormKey((k) => k + 1);
    setActivePage('add_invoice');
  };

  // 4D. Device Handovers (Serah Terima & Identitas Unit Perangkat Klien)
  const handleSaveHandover = (
    data: Omit<DeviceHandover, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
    opts?: { registerNewAsset?: boolean; syncAssetStatus?: boolean }
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_handover')) return;
    const now = new Date().toISOString();
    const handoverDate = data.handoverDate || now.slice(0, 10);
    const resolvedHandoverNumber = existingId
      ? data.handoverNumber
      : resolveUniqueSktDocumentNumber(
          'BAST',
          data.handoverNumber,
          handoverDate,
          vault.deviceHandovers.map((h) => h.handoverNumber)
        );
    persistVault((prev) => {
      let nextEntries = prev.entries;
      let resolvedAssetId = data.assetEntryId;
      const finalHandoverNumber = existingId
        ? data.handoverNumber
        : resolveUniqueSktDocumentNumber(
            'BAST',
            resolvedHandoverNumber,
            handoverDate,
            prev.deviceHandovers.map((h) => h.handoverNumber)
          );

      if (!existingId && !resolvedAssetId && opts?.registerNewAsset) {
        const subTypeMap: Record<DeviceHandover['deviceCategory'], string> = {
          Laptop: 'Laptop Inventaris',
          'Komputer / PC': 'Workstation / PC',
          'Mini PC / Workstation': 'Workstation / PC',
          'Server / NAS': 'Server Fisik',
          'Printer / Scanner': 'Printer / Scanner',
          'Perangkat Jaringan': 'Router / Switch',
          Lainnya: 'Workstation / PC',
        };
        const baseEntry = createEmptyEntry(null, null, '', 'asset', data.companyId);
        const brandParts = data.brandModel.trim().split(/\s+/);
        const createdAsset: VaultEntry = {
          ...baseEntry,
          id: generateId('ent'),
          name: data.deviceName,
          subType: subTypeMap[data.deviceCategory] || 'Workstation / PC',
          status:
            opts.syncAssetStatus !== false && data.status !== 'Dikembalikan ke Klien'
              ? 'Maintenance'
              : 'Aktif',
          manufacturer: brandParts[0] || '',
          model: brandParts.slice(1).join(' '),
          assetTag: data.assetTag,
          serialNumber: data.serialNumber,
          macAddress: data.hostnameOrMac,
          assignedTo: data.unitHolderName || data.clientHandedBy,
          notes: `Didaftarkan otomatis dari Serah Terima Unit ${finalHandoverNumber} (${data.identityCode}). ${data.specsSummary}`.trim(),
          createdAt: now,
          updatedAt: now,
        };
        nextEntries = [createdAsset, ...prev.entries];
        resolvedAssetId = createdAsset.id;
      } else if (resolvedAssetId && opts?.syncAssetStatus) {
        const targetStatus = data.status === 'Dikembalikan ke Klien' ? 'Aktif' : 'Maintenance';
        nextEntries = prev.entries.map((entry) =>
          entry.id === resolvedAssetId
            ? { ...entry, status: targetStatus, updatedAt: now }
            : entry
        );
      }

      const payload: Omit<DeviceHandover, 'id' | 'createdAt' | 'updatedAt'> = {
        ...data,
        handoverNumber: finalHandoverNumber,
        assetEntryId: resolvedAssetId,
      };

      const nextHandovers = existingId
        ? prev.deviceHandovers.map((h) =>
            h.id === existingId ? { ...h, ...payload, updatedAt: now } : h
          )
        : [
            {
              ...payload,
              id: generateId('hnd'),
              createdAt: now,
              updatedAt: now,
            },
            ...prev.deviceHandovers,
          ];

      return {
        ...prev,
        entries: nextEntries,
        deviceHandovers: nextHandovers,
      };
    });

    void postAuditEvent({
      action: existingId ? 'UPDATE' : 'CREATE',
      module: 'Serah Terima Unit',
      targetLabel: `${resolvedHandoverNumber} · ${data.identityCode}`,
      detail: existingId
        ? `Memperbarui serah terima unit "${data.deviceName}" (${data.identityCode}).`
        : `Mencatat serah terima unit "${data.deviceName}" (${data.identityCode}) oleh ${data.technicianName}.`,
      companyId: data.companyId,
    });

    setEditingHandover(null);
    setActivePage('device_handovers');
  };

  const handleDeleteHandover = (handoverId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_handover')) return;
    const target = vault.deviceHandovers.find((h) => h.id === handoverId);
    persistVault((prev) => ({
      ...prev,
      deviceHandovers: prev.deviceHandovers.filter((h) => h.id !== handoverId),
    }));
    void postAuditEvent({
      action: 'DELETE',
      module: 'Serah Terima Unit',
      targetLabel: target?.handoverNumber ?? handoverId,
      detail: `Menghapus catatan serah terima unit "${target?.deviceName ?? handoverId}".`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleChangeHandoverStatus = (handoverId: string, status: DeviceHandoverStatus) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_handover')) return;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const target = vault.deviceHandovers.find((h) => h.id === handoverId);
    persistVault((prev) => {
      const nextHandovers = prev.deviceHandovers.map((h) =>
        h.id === handoverId
          ? {
              ...h,
              status,
              returnedDate:
                status === 'Dikembalikan ke Klien' && !h.returnedDate ? today : h.returnedDate,
              updatedAt: now,
            }
          : h
      );
      const nextEntries = target?.assetEntryId
        ? prev.entries.map((entry) =>
            entry.id === target.assetEntryId
              ? {
                  ...entry,
                  status: status === 'Dikembalikan ke Klien' ? ('Aktif' as const) : ('Maintenance' as const),
                  updatedAt: now,
                }
              : entry
          )
        : prev.entries;
      return {
        ...prev,
        deviceHandovers: nextHandovers,
        entries: nextEntries,
      };
    });
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Serah Terima Unit',
      targetLabel: target?.handoverNumber ?? handoverId,
      detail: `Status unit "${target?.deviceName ?? handoverId}" diubah menjadi "${status}".`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleMarkHandoverReturned = (
    handoverId: string,
    payload: {
      returnedDate: string;
      returnedTime: string;
      returnedByTechnician: string;
      receivedBackByClient: string;
      returnChecklistVerified: boolean;
      returnConditionNotes: string;
      returnTechSignature?: DigitalSignatureStamp | null;
      returnClientSignature?: DigitalSignatureStamp | null;
    }
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_handover')) return;
    const now = new Date().toISOString();
    const target = vault.deviceHandovers.find((h) => h.id === handoverId);
    persistVault((prev) => {
      const nextHandovers = prev.deviceHandovers.map((h) =>
        h.id === handoverId
          ? {
              ...h,
              status: 'Dikembalikan ke Klien' as const,
              ...payload,
              returnTechSignature:
                payload.returnTechSignature !== undefined
                  ? payload.returnTechSignature
                  : h.returnTechSignature ?? null,
              returnClientSignature:
                payload.returnClientSignature !== undefined
                  ? payload.returnClientSignature
                  : h.returnClientSignature ?? null,
              updatedAt: now,
            }
          : h
      );
      const nextEntries = target?.assetEntryId
        ? prev.entries.map((entry) =>
            entry.id === target.assetEntryId
              ? { ...entry, status: 'Aktif' as const, updatedAt: now }
              : entry
          )
        : prev.entries;
      return {
        ...prev,
        deviceHandovers: nextHandovers,
        entries: nextEntries,
      };
    });
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Serah Terima Unit',
      targetLabel: target?.handoverNumber ?? handoverId,
      detail: `Unit "${target?.deviceName ?? handoverId}" (${target?.identityCode ?? ''}) telah dikembalikan kepada ${payload.receivedBackByClient}.`,
      companyId: target?.companyId ?? null,
    });
  };

  const openMaintenanceFromHandover = (h: DeviceHandover) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_maintenance')) return;
    setReturnPageAfterEdit('device_handovers');
    setEditingMaintenance(null);
    setMaintenancePrefill({
      companyId: h.companyId,
      assetEntryId: h.assetEntryId,
      title: `Perbaikan / Servis ${h.deviceName} (${h.identityCode})`,
      maintenanceType: 'Korektif / Perbaikan',
      status: 'Proses',
      scheduledDate: h.handoverDate || new Date().toISOString().slice(0, 10),
      technician: h.technicianName,
      diagnosis: h.issueOrPurpose,
    });
    setGlpiFormKey((k) => k + 1);
    setActivePage('add_maintenance');
  };

  const openServiceReportFromHandover = (h: DeviceHandover) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_service_report')) return;
    const today = new Date().toISOString().slice(0, 10);
    const workEnd = h.returnedDate || today;
    setReturnPageAfterEdit('device_handovers');
    setEditingServiceReport(null);
    setServiceReportDraftPrefill({
      title: `Berita Acara Pekerjaan ${h.deviceName}`,
      sourceType: 'Layanan Reguler / On-Site',
      linkedProjectId: h.linkedProjectId,
      linkedMaintenanceId: h.linkedMaintenanceId,
      companyId: h.companyId,
      clientPic: h.unitHolderName || h.clientHandedBy,
      technician: h.technicianName,
      workStartDate: h.handoverDate || today,
      workEndDate: workEnd,
      serviceWarrantyMonths: 3,
      serviceWarrantyExpiry: addMonthsToIsoDate(workEnd, 3),
      assetEntryIds: h.assetEntryId ? [h.assetEntryId] : [],
      manualAssetLabels: h.assetEntryId ? [] : [`${h.deviceName} (${h.identityCode})`],
      deviceItems: [
        {
          id: `dev_ho_${h.id}`,
          assetEntryId: h.assetEntryId || null,
          deviceName: h.deviceName,
          userName: h.unitHolderName || h.clientHandedBy || '-',
          deviceType: [h.deviceCategory, h.brandModel].filter(Boolean).join(' · ') || 'Perangkat IT',
          specsSummary: h.specsSummary || '-',
          serviceStatus: 'Selesai',
          activityDescription: `Ref Serah Terima Unit ${h.handoverNumber} (${h.identityCode}). ${h.issueOrPurpose}`.trim(),
        },
      ],
      workSummary: `Ref Serah Terima Unit ${h.handoverNumber} (${h.identityCode}). ${h.issueOrPurpose}`.trim(),
      activities: [],
      usedParts: [],
    });
    setGlpiFormKey((k) => k + 1);
    setActivePage('add_service_report');
  };

  // 4C. Finance & BOP Kunjungan CRUD
  const handleSaveFinance = (
    data: Omit<FinanceTransaction, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_finance')) return;
    const level = getFinanceAccessLevel(currentUser.role);
    if (level === 'none') return;
    if (existingId && level === 'bop_only') {
      const existingTx = vault.financeTransactions.find((t) => t.id === existingId);
      if (existingTx && existingTx.type !== 'BOP Kunjungan') return;
    }
    const now = new Date().toISOString();
    const finalData: Omit<FinanceTransaction, 'id' | 'createdAt' | 'updatedAt'> =
      level === 'bop_only' ? { ...data, type: 'BOP Kunjungan' } : data;
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        financeTransactions: prev.financeTransactions.map((t) =>
          t.id === existingId ? { ...t, ...finalData, updatedAt: now } : t
        ),
      }));
      void postAuditEvent({
        action: 'UPDATE',
        module: 'Finance & BOP',
        targetLabel: finalData.recordNumber,
        detail: `Memperbarui transaksi ${finalData.type} "${finalData.recordNumber}".`,
        companyId: finalData.companyId,
      });
    } else {
      const existingInvNumbers = [
        ...vault.clientInvoices.map((i) => i.invoiceNumber),
        ...vault.financeTransactions
          .filter((f) => f.recordNumber.toUpperCase().startsWith('INV-'))
          .map((f) => f.recordNumber),
      ];
      const resolvedRecordNumber =
        finalData.type === 'Pemasukan / Tagihan Klien'
          ? resolveUniqueSktDocumentNumber(
              'INV',
              finalData.recordNumber,
              finalData.transactionDate || now.slice(0, 10),
              existingInvNumbers
            )
          : finalData.recordNumber;
      const created: FinanceTransaction = {
        ...finalData,
        recordNumber: resolvedRecordNumber,
        id: generateId('fin'),
        createdAt: now,
        updatedAt: now,
      };
      persistVault((prev) => ({
        ...prev,
        financeTransactions: [created, ...prev.financeTransactions],
      }));
      void postAuditEvent({
        action: 'CREATE',
        module: 'Finance & BOP',
        targetLabel: created.recordNumber,
        detail: `Mencatat transaksi baru ${created.type} "${created.recordNumber}" (${created.title}).`,
        companyId: created.companyId,
      });
    }
    setEditingFinance(null);
    if (returnPageAfterEdit === 'fin_ledger' || returnPageAfterEdit === 'fin_overview') {
      setActivePage(returnPageAfterEdit);
    } else {
      setActivePage(finalData.type === 'BOP Kunjungan' ? 'fin_bop' : 'fin_ledger');
    }
  };

  const handleDeleteFinance = (txId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_finance')) return;
    const level = getFinanceAccessLevel(currentUser.role);
    const target = vault.financeTransactions.find((t) => t.id === txId);
    if (level === 'none' || (level === 'bop_only' && target?.type !== 'BOP Kunjungan')) return;
    persistVault((prev) => ({
      ...prev,
      financeTransactions: prev.financeTransactions.filter((t) => t.id !== txId),
    }));
    void postAuditEvent({
      action: 'DELETE',
      module: 'Finance & BOP',
      targetLabel: target?.recordNumber ?? txId,
      detail: `Menghapus transaksi keuangan "${target?.recordNumber ?? txId}".`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleChangeFinanceStatus = (txId: string, status: FinancePaymentStatus) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_finance')) return;
    const level = getFinanceAccessLevel(currentUser.role);
    const target = vault.financeTransactions.find((t) => t.id === txId);
    if (level === 'none' || (level === 'bop_only' && target?.type !== 'BOP Kunjungan')) return;
    const now = new Date().toISOString();
    persistVault((prev) => ({
      ...prev,
      financeTransactions: prev.financeTransactions.map((t) =>
        t.id === txId ? { ...t, paymentStatus: status, updatedAt: now } : t
      ),
    }));
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Finance & BOP',
      targetLabel: target?.recordNumber ?? txId,
      detail: `Mengubah status pembayaran "${target?.recordNumber ?? txId}" menjadi "${status}".`,
      companyId: target?.companyId ?? null,
    });
  };

  // 4D. Client Invoices CRUD, Auto-Stock Deduction & Payments
  const applyInvoiceLinkedStockDeduction = (
    prev: VaultData,
    invoice: ClientInvoice,
    operatorName: string,
    now: string
  ): { spareParts: SparePartItem[]; partReplacementLogs: PartReplacementLog[] } => {
    if (invoice.status === 'Draft' || invoice.status === 'Dibatalkan') {
      return { spareParts: prev.spareParts, partReplacementLogs: prev.partReplacementLogs };
    }

    const targetByPartId = new Map<string, { qty: number; sellingPrice: number }>();
    for (const item of invoice.items) {
      const matchedCatalog = prev.productCatalog.find(
        (c) =>
          (item.catalogItemId && c.id === item.catalogItemId) ||
          (item.itemCode && c.sku.toUpperCase() === item.itemCode.trim().toUpperCase())
      );
      const resolvedPartId =
        item.linkedSparePartId ?? matchedCatalog?.linkedSparePartId ?? null;
      if (!resolvedPartId) continue;

      const isStandaloneHardwareSale =
        Boolean(item.linkedSparePartId) ||
        matchedCatalog?.category === 'Penjualan Hardware Tanpa Pasang';
      if (!isStandaloneHardwareSale) continue;

      const existingEntry = targetByPartId.get(resolvedPartId);
      targetByPartId.set(resolvedPartId, {
        qty: (existingEntry?.qty ?? 0) + Math.max(0, item.qty),
        sellingPrice: item.unitPrice,
      });
    }

    if (targetByPartId.size === 0) {
      return { spareParts: prev.spareParts, partReplacementLogs: prev.partReplacementLogs };
    }

    const stockDeltaByPartId = new Map<string, number>();
    const newLogs: PartReplacementLog[] = [];
    const issueDate = invoice.issueDate || now.slice(0, 10);

    for (const [partId, info] of targetByPartId.entries()) {
      const alreadyDeducted = prev.partReplacementLogs
        .filter((l) => l.invoiceId === invoice.id && l.partId === partId)
        .reduce((sum, l) => sum + l.qty, 0);
      const delta = info.qty - alreadyDeducted;
      if (delta <= 0) continue;

      const part = prev.spareParts.find((sp) => sp.id === partId);
      if (!part) continue;

      stockDeltaByPartId.set(partId, delta);
      const pMonths = part.supplierWarrantyMonths ?? 0;
      newLogs.push({
        id: generateId('pout'),
        partId: part.id,
        partCode: part.partCode,
        partName: part.name,
        qty: delta,
        costPrice: part.unitPrice,
        sellingPrice: info.sellingPrice,
        partSerialNumber: '',
        companyId: invoice.companyId,
        assetEntryId: null,
        assetLabel: 'Penjualan Hardware Tanpa Pasang',
        replacementDate: issueDate,
        partWarrantyMonths: pMonths,
        partWarrantyExpiry: pMonths > 0 ? addMonthsToIsoDate(issueDate, pMonths) : '',
        installedBy: operatorName,
        installationDate: issueDate,
        installWarrantyMonths: 0,
        installWarrantyExpiry: '',
        installationNotes: `Pemotongan stok otomatis dari Invoice ${invoice.invoiceNumber} (${invoice.title})`,
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (newLogs.length === 0) {
      return { spareParts: prev.spareParts, partReplacementLogs: prev.partReplacementLogs };
    }

    const nextSpareParts = prev.spareParts.map((part) => {
      const delta = stockDeltaByPartId.get(part.id);
      if (!delta) return part;
      return {
        ...part,
        stockQty: Math.max(0, part.stockQty - delta),
        updatedAt: now,
      };
    });

    return {
      spareParts: nextSpareParts,
      partReplacementLogs: [...newLogs, ...prev.partReplacementLogs],
    };
  };

  const handleSaveInvoice = (
    data: Omit<ClientInvoice, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_invoice')) return;
    const now = new Date().toISOString();
    const operatorName = currentUser.name ?? data.createdBy ?? 'Admin / Finance';
    if (existingId) {
      persistVault((prev) => {
        const existingInv = prev.clientInvoices.find((inv) => inv.id === existingId);
        const updatedInvoice: ClientInvoice = {
          ...(existingInv ?? ({} as ClientInvoice)),
          ...data,
          id: existingId,
          createdAt: existingInv?.createdAt ?? now,
          updatedAt: now,
        };
        const stockUpdate = applyInvoiceLinkedStockDeduction(
          prev,
          updatedInvoice,
          operatorName,
          now
        );
        const syncBillingPeriodStatus =
          updatedInvoice.status === 'Lunas'
            ? ('Lunas' as const)
            : updatedInvoice.status === 'Dibatalkan'
              ? ('Menunggu Penagihan' as const)
              : ('Invoice Terbit' as const);
        const nextManagedContracts =
          updatedInvoice.linkedManagedContractId && updatedInvoice.linkedBillingPeriodId
            ? prev.managedServiceContracts.map((mc) =>
                mc.id === updatedInvoice.linkedManagedContractId
                  ? {
                      ...mc,
                      billingSchedules: mc.billingSchedules.map((bp) =>
                        bp.id === updatedInvoice.linkedBillingPeriodId
                          ? {
                              ...bp,
                              status: syncBillingPeriodStatus,
                              invoiceId:
                                updatedInvoice.status === 'Dibatalkan'
                                  ? null
                                  : updatedInvoice.id,
                              invoiceNumber:
                                updatedInvoice.status === 'Dibatalkan'
                                  ? ''
                                  : updatedInvoice.invoiceNumber,
                            }
                          : bp
                      ),
                      updatedAt: now,
                    }
                  : mc
              )
            : prev.managedServiceContracts;
        return {
          ...prev,
          clientInvoices: prev.clientInvoices.map((inv) =>
            inv.id === existingId ? updatedInvoice : inv
          ),
          spareParts: stockUpdate.spareParts,
          partReplacementLogs: stockUpdate.partReplacementLogs,
          managedServiceContracts: nextManagedContracts,
        };
      });
      void postAuditEvent({
        action: 'UPDATE',
        module: 'Invoice & Quotation',
        targetLabel: data.invoiceNumber,
        detail: `Memperbarui invoice "${data.invoiceNumber} · ${data.title}".`,
        companyId: data.companyId,
      });
    } else {
      const existingInvNumbers = [
        ...vault.clientInvoices.map((i) => i.invoiceNumber),
        ...vault.financeTransactions
          .filter((f) => f.recordNumber.toUpperCase().startsWith('INV-'))
          .map((f) => f.recordNumber),
      ];
      const resolvedInvoiceNumber = resolveUniqueSktDocumentNumber(
        'INV',
        data.invoiceNumber,
        data.issueDate || now.slice(0, 10),
        existingInvNumbers
      );
      const created: ClientInvoice = {
        ...data,
        invoiceNumber: resolvedInvoiceNumber,
        id: generateId('inv'),
        createdAt: now,
        updatedAt: now,
      };
      const kpiAward = buildAutoKpiTransaction(
        'create_invoice',
        created.id,
        created.invoiceNumber
      );
      persistVault((prev) => {
        const canAppendKpi =
          kpiAward &&
          !prev.kpiPointTransactions.some(
            (t) =>
              t.sourceEntityId === kpiAward.sourceEntityId &&
              t.ruleKey === kpiAward.ruleKey
          );
        const stockUpdate = applyInvoiceLinkedStockDeduction(prev, created, operatorName, now);
        const createdBillingStatus =
          created.status === 'Lunas'
            ? ('Lunas' as const)
            : created.status === 'Dibatalkan'
              ? ('Menunggu Penagihan' as const)
              : ('Invoice Terbit' as const);
        const nextManagedContracts =
          created.linkedManagedContractId && created.linkedBillingPeriodId
            ? prev.managedServiceContracts.map((mc) =>
                mc.id === created.linkedManagedContractId
                  ? {
                      ...mc,
                      billingSchedules: mc.billingSchedules.map((bp) =>
                        bp.id === created.linkedBillingPeriodId
                          ? {
                              ...bp,
                              status: createdBillingStatus,
                              invoiceId: created.id,
                              invoiceNumber: created.invoiceNumber,
                            }
                          : bp
                      ),
                      updatedAt: now,
                    }
                  : mc
              )
            : prev.managedServiceContracts;
        return {
          ...prev,
          clientInvoices: [created, ...prev.clientInvoices],
          spareParts: stockUpdate.spareParts,
          partReplacementLogs: stockUpdate.partReplacementLogs,
          managedServiceContracts: nextManagedContracts,
          clientQuotations: created.quotationId
            ? prev.clientQuotations.map((q) =>
                q.id === created.quotationId
                  ? {
                      ...q,
                      status: 'Dikonversi ke Invoice',
                      convertedInvoiceId: created.id,
                      updatedAt: now,
                    }
                  : q
              )
            : prev.clientQuotations,
          kpiPointTransactions: canAppendKpi
            ? [kpiAward, ...prev.kpiPointTransactions]
            : prev.kpiPointTransactions,
        };
      });
      if (kpiAward) {
        notifyKpiAward(kpiAward);
      }
      void postAuditEvent({
        action: 'CREATE',
        module: 'Invoice & Quotation',
        targetLabel: created.invoiceNumber,
        detail: `Menerbitkan invoice baru "${created.invoiceNumber} · ${created.title}".`,
        companyId: created.companyId,
      });
    }
    setEditingInvoice(null);
    setInvoicePrefillDraft(null);
    setActivePage('fin_invoices');
  };

  const handleDeleteInvoice = (invoiceId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_invoice')) return;
    const target = vault.clientInvoices.find((i) => i.id === invoiceId);
    const now = new Date().toISOString();
    persistVault((prev) => ({
      ...prev,
      clientInvoices: prev.clientInvoices.filter((i) => i.id !== invoiceId),
      managedServiceContracts:
        target?.linkedManagedContractId && target?.linkedBillingPeriodId
          ? prev.managedServiceContracts.map((mc) =>
              mc.id === target.linkedManagedContractId
                ? {
                    ...mc,
                    billingSchedules: mc.billingSchedules.map((bp) =>
                      bp.id === target.linkedBillingPeriodId
                        ? {
                            ...bp,
                            status: 'Menunggu Penagihan' as const,
                            invoiceId: null,
                            invoiceNumber: '',
                          }
                        : bp
                    ),
                    updatedAt: now,
                  }
                : mc
            )
          : prev.managedServiceContracts,
    }));
    void postAuditEvent({
      action: 'DELETE',
      module: 'Invoice & Quotation',
      targetLabel: target?.invoiceNumber ?? invoiceId,
      detail: `Menghapus invoice "${target?.invoiceNumber ?? invoiceId}".`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleChangeInvoiceStatus = (invoiceId: string, status: ClientInvoiceStatus) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_invoice')) return;
    const now = new Date().toISOString();
    const target = vault.clientInvoices.find((i) => i.id === invoiceId);
    const operatorName = currentUser.name ?? 'Admin / Finance';
    persistVault((prev) => {
      const existingInv = prev.clientInvoices.find((inv) => inv.id === invoiceId);
      if (!existingInv) return prev;
      const updatedInvoice: ClientInvoice = { ...existingInv, status, updatedAt: now };
      const stockUpdate = applyInvoiceLinkedStockDeduction(
        prev,
        updatedInvoice,
        operatorName,
        now
      );
      const nextPeriodStatus =
        status === 'Lunas'
          ? ('Lunas' as const)
          : status === 'Dibatalkan'
            ? ('Menunggu Penagihan' as const)
            : ('Invoice Terbit' as const);
      const nextManagedContracts =
        existingInv.linkedManagedContractId && existingInv.linkedBillingPeriodId
          ? prev.managedServiceContracts.map((mc) =>
              mc.id === existingInv.linkedManagedContractId
                ? {
                    ...mc,
                    billingSchedules: mc.billingSchedules.map((bp) =>
                      bp.id === existingInv.linkedBillingPeriodId
                        ? {
                            ...bp,
                            status: nextPeriodStatus,
                            invoiceId: status === 'Dibatalkan' ? null : existingInv.id,
                            invoiceNumber:
                              status === 'Dibatalkan' ? '' : existingInv.invoiceNumber,
                          }
                        : bp
                    ),
                    updatedAt: now,
                  }
                : mc
            )
          : prev.managedServiceContracts;
      return {
        ...prev,
        clientInvoices: prev.clientInvoices.map((inv) =>
          inv.id === invoiceId ? updatedInvoice : inv
        ),
        spareParts: stockUpdate.spareParts,
        partReplacementLogs: stockUpdate.partReplacementLogs,
        managedServiceContracts: nextManagedContracts,
      };
    });
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Invoice & Quotation',
      targetLabel: target?.invoiceNumber ?? invoiceId,
      detail: `Status invoice "${target?.invoiceNumber ?? invoiceId}" diubah menjadi "${status}".`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleRecordInvoicePayment = (
    invoiceId: string,
    payment: Omit<InvoicePaymentRecord, 'id' | 'recordedBy'>,
    syncToLedger: boolean
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_invoice')) return;
    const now = new Date().toISOString();
    const target = vault.clientInvoices.find((i) => i.id === invoiceId);
    if (!target) return;

    const paymentRec: InvoicePaymentRecord = {
      ...payment,
      id: generateId('pay'),
      recordedBy: currentUser?.name ?? 'Divisi Finance',
    };

    const nextPaidAmount = target.paidAmount + payment.amount;
    const nextStatus: ClientInvoiceStatus =
      nextPaidAmount >= target.totalAmount ? 'Lunas' : 'Sebagian Dibayar';

    persistVault((prev) => {
      let nextTransactions = prev.financeTransactions;
      if (syncToLedger) {
        const finRec: FinanceTransaction = {
          id: generateId('fin'),
          recordNumber: generateNextSequenceNumber(
            'KAS-INV-',
            prev.financeTransactions.map((t) => t.recordNumber)
          ),
          transactionDate: payment.paidAt,
          type: 'Pemasukan / Tagihan Klien',
          category: 'Tagihan Jasa / Project',
          title: `Pelunasan ${target.invoiceNumber}: ${target.title}`,
          companyId: target.companyId,
          branchId: target.branchId,
          linkedProjectId: target.linkedProjectId,
          linkedMaintenanceId: null,
          linkedReportId: target.linkedReportId,
          picOrTechnician: paymentRec.recordedBy,
          isBillableToClient: false,
          paymentStatus: 'Lunas',
          paymentMethod: payment.method,
          bankAccountId: payment.bankAccountId ?? null,
          items: [
            {
              id: generateId('fl'),
              description: `Pembayaran ${target.invoiceNumber} (${payment.referenceNo || payment.method})`,
              qty: 1,
              unitAmount: payment.amount,
            },
          ],
          totalAmount: payment.amount,
          notes: payment.notes,
          createdAt: now,
          updatedAt: now,
        };
        nextTransactions = [finRec, ...prev.financeTransactions];
      }

      const nextManagedContracts =
        nextStatus === 'Lunas' &&
        target.linkedManagedContractId &&
        target.linkedBillingPeriodId
          ? prev.managedServiceContracts.map((mc) =>
              mc.id === target.linkedManagedContractId
                ? {
                    ...mc,
                    billingSchedules: mc.billingSchedules.map((bp) =>
                      bp.id === target.linkedBillingPeriodId
                        ? { ...bp, status: 'Lunas' as const }
                        : bp
                    ),
                    updatedAt: now,
                  }
                : mc
            )
          : prev.managedServiceContracts;

      return {
        ...prev,
        clientInvoices: prev.clientInvoices.map((inv) =>
          inv.id === invoiceId
            ? {
                ...inv,
                paidAmount: nextPaidAmount,
                status: nextStatus,
                payments: [...inv.payments, paymentRec],
                updatedAt: now,
              }
            : inv
        ),
        financeTransactions: nextTransactions,
        managedServiceContracts: nextManagedContracts,
      };
    });

    void postAuditEvent({
      action: 'APPROVE',
      module: 'Invoice & Quotation',
      targetLabel: target.invoiceNumber,
      detail: `Mencatat pembayaran invoice ${target.invoiceNumber} sebesar ${payment.amount} (${nextStatus}).`,
      companyId: target.companyId,
    });
  };

  // 4D-bis. Enterprise Finance Management (Accounts, Transfers, AP Payables, Client Payment Verifications)
  const handleSaveFinanceAccount = (
    data: Omit<FinanceAccount, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || getFinanceAccessLevel(currentUser.role) !== 'full') return;
    const now = new Date().toISOString();

    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        financeAccounts: prev.financeAccounts.map((acc) => {
          if (acc.id === existingId) return { ...acc, ...data, updatedAt: now };
          return data.isDefault ? { ...acc, isDefault: false } : acc;
        }),
      }));
    } else {
      const created: FinanceAccount = {
        ...data,
        id: generateId('acc'),
        createdAt: now,
        updatedAt: now,
      };
      persistVault((prev) => ({
        ...prev,
        financeAccounts: [
          created,
          ...prev.financeAccounts.map((acc) =>
            data.isDefault ? { ...acc, isDefault: false } : acc
          ),
        ],
      }));
    }

    void postAuditEvent({
      action: existingId ? 'UPDATE' : 'CREATE',
      module: 'Finance & BOP',
      targetLabel: `${data.code} · ${data.name}`,
      detail: `${existingId ? 'Memperbarui' : 'Menambahkan'} rekening kas "${data.name}" (${data.accountType}).`,
    });
  };

  const handleCreateFinanceTransfer = (
    data: Omit<FinanceTransfer, 'id' | 'createdAt' | 'createdBy'>
  ) => {
    if (!currentUser || getFinanceAccessLevel(currentUser.role) !== 'full') return;
    const now = new Date().toISOString();
    const created: FinanceTransfer = {
      ...data,
      id: generateId('trf'),
      createdBy: currentUser.name,
      createdAt: now,
    };
    persistVault((prev) => ({
      ...prev,
      financeTransfers: [created, ...prev.financeTransfers],
    }));
    void postAuditEvent({
      action: 'CREATE',
      module: 'Finance & BOP',
      targetLabel: created.transferNumber,
      detail: `Mencatat transfer antar rekening ${created.transferNumber} sebesar Rp ${created.amount.toLocaleString('id-ID')}.`,
    });
  };

  const handleSaveSupplierPayable = (
    data: Omit<
      SupplierPayable,
      'id' | 'createdAt' | 'updatedAt' | 'paidAmount' | 'payments' | 'status'
    >,
    existingId?: string
  ) => {
    if (!currentUser || getFinanceAccessLevel(currentUser.role) !== 'full') return;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);

    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        supplierPayables: prev.supplierPayables.map((ap) => {
          if (ap.id !== existingId) return ap;
          const nextStatus: SupplierPayableStatus =
            ap.paidAmount >= data.totalAmount
              ? 'Lunas'
              : ap.paidAmount > 0
                ? 'Dibayar Sebagian'
                : data.dueDate && data.dueDate < today
                  ? 'Jatuh Tempo'
                  : 'Belum Lunas';
          return {
            ...ap,
            ...data,
            status: nextStatus,
            updatedAt: now,
          };
        }),
      }));
    } else {
      const nextStatus: SupplierPayableStatus =
        data.dueDate && data.dueDate < today ? 'Jatuh Tempo' : 'Belum Lunas';
      const created: SupplierPayable = {
        ...data,
        id: generateId('ap'),
        paidAmount: 0,
        status: nextStatus,
        payments: [],
        createdBy: currentUser.name,
        createdAt: now,
        updatedAt: now,
      };
      persistVault((prev) => ({
        ...prev,
        supplierPayables: [created, ...prev.supplierPayables],
      }));
    }

    void postAuditEvent({
      action: existingId ? 'UPDATE' : 'CREATE',
      module: 'Finance & BOP',
      targetLabel: data.payableNumber,
      detail: `${existingId ? 'Memperbarui' : 'Mencatat'} hutang supplier ${data.payableNumber} (${data.supplierName}).`,
    });
  };

  const handlePaySupplierPayable = (
    payableId: string,
    payment: Omit<SupplierPaymentRecord, 'id' | 'recordedBy'>
  ) => {
    if (!currentUser || getFinanceAccessLevel(currentUser.role) !== 'full') return;
    const target = vault.supplierPayables.find((ap) => ap.id === payableId);
    if (!target) return;

    const now = new Date().toISOString();
    const paymentRec: SupplierPaymentRecord = {
      ...payment,
      id: generateId('appay'),
      recordedBy: currentUser.name,
    };

    const nextPaidAmount = target.paidAmount + payment.amount;
    const nextStatus: SupplierPayableStatus =
      nextPaidAmount >= target.totalAmount ? 'Lunas' : 'Dibayar Sebagian';

    persistVault((prev) => ({
      ...prev,
      supplierPayables: prev.supplierPayables.map((ap) =>
        ap.id === payableId
          ? {
              ...ap,
              paidAmount: nextPaidAmount,
              status: nextStatus,
              payments: [...ap.payments, paymentRec],
              updatedAt: now,
            }
          : ap
      ),
    }));

    void postAuditEvent({
      action: 'APPROVE',
      module: 'Finance & BOP',
      targetLabel: target.payableNumber,
      detail: `Mencatat pembayaran hutang ${target.payableNumber} (${target.supplierName}) sebesar Rp ${payment.amount.toLocaleString('id-ID')}.`,
    });
  };

  const handleDeleteSupplierPayable = (payableId: string) => {
    if (!currentUser || getFinanceAccessLevel(currentUser.role) !== 'full') return;
    const target = vault.supplierPayables.find((ap) => ap.id === payableId);
    persistVault((prev) => ({
      ...prev,
      supplierPayables: prev.supplierPayables.filter((ap) => ap.id !== payableId),
    }));
    void postAuditEvent({
      action: 'DELETE',
      module: 'Finance & BOP',
      targetLabel: target?.payableNumber ?? payableId,
      detail: `Menghapus catatan hutang supplier "${target?.payableNumber ?? payableId}".`,
    });
  };

  const handleVerifyClientPaymentConfirmation = (
    confirmationId: string,
    bankAccountId: string | null,
    reviewNote: string
  ) => {
    if (!currentUser || getFinanceAccessLevel(currentUser.role) !== 'full') return;
    const targetConf = vault.invoicePaymentConfirmations.find((c) => c.id === confirmationId);
    if (!targetConf || targetConf.status !== 'Menunggu Verifikasi') return;

    const now = new Date().toISOString();
    persistVault((prev) => {
      const conf = prev.invoicePaymentConfirmations.find((c) => c.id === confirmationId);
      if (!conf || conf.status !== 'Menunggu Verifikasi') return prev;
      const inv = prev.clientInvoices.find((i) => i.id === conf.invoiceId);
      if (!inv) return prev;

      const paymentRec: InvoicePaymentRecord = {
        id: generateId('pay'),
        paidAt: conf.transferDate,
        amount: conf.amount,
        method: conf.method,
        bankAccountId: bankAccountId ?? null,
        referenceNo: conf.referenceNo,
        recordedBy: currentUser.name,
        notes:
          reviewNote ||
          conf.notes ||
          `Verifikasi konfirmasi transfer ${conf.confirmationNumber} dari ${conf.submittedByName}`,
      };

      const nextPaid = inv.paidAmount + conf.amount;
      const nextStatus: ClientInvoiceStatus =
        nextPaid >= inv.totalAmount ? 'Lunas' : 'Sebagian Dibayar';

      const finRec: FinanceTransaction = {
        id: generateId('fin'),
        recordNumber: generateNextSequenceNumber(
          'KAS-INV-',
          prev.financeTransactions.map((t) => t.recordNumber)
        ),
        transactionDate: conf.transferDate,
        type: 'Pemasukan / Tagihan Klien',
        category: 'Tagihan Jasa / Project',
        title: `Pelunasan ${inv.invoiceNumber}: ${inv.title}`,
        companyId: inv.companyId,
        branchId: inv.branchId,
        linkedProjectId: inv.linkedProjectId,
        linkedMaintenanceId: null,
        linkedReportId: inv.linkedReportId,
        picOrTechnician: currentUser.name,
        isBillableToClient: false,
        paymentStatus: 'Lunas',
        paymentMethod: conf.method,
        bankAccountId: bankAccountId ?? null,
        items: [
          {
            id: generateId('fl'),
            description: `Verifikasi ${conf.confirmationNumber} · ${inv.invoiceNumber} (${conf.referenceNo || conf.senderBankOrNote})`,
            qty: 1,
            unitAmount: conf.amount,
          },
        ],
        totalAmount: conf.amount,
        notes: paymentRec.notes,
        createdAt: now,
        updatedAt: now,
      };

      const nextManagedContracts =
        nextStatus === 'Lunas' &&
        inv.linkedManagedContractId &&
        inv.linkedBillingPeriodId
          ? prev.managedServiceContracts.map((mc) =>
              mc.id === inv.linkedManagedContractId
                ? {
                    ...mc,
                    billingSchedules: mc.billingSchedules.map((bp) =>
                      bp.id === inv.linkedBillingPeriodId
                        ? { ...bp, status: 'Lunas' as const }
                        : bp
                    ),
                    updatedAt: now,
                  }
                : mc
            )
          : prev.managedServiceContracts;

      return {
        ...prev,
        invoicePaymentConfirmations: prev.invoicePaymentConfirmations.map((c) =>
          c.id === confirmationId
            ? {
                ...c,
                status: 'Diverifikasi',
                reviewedBy: currentUser.name,
                reviewedAt: now,
                reviewNote: reviewNote || 'Transfer terverifikasi masuk ke rekening.',
                verifiedBankAccountId: bankAccountId ?? null,
                updatedAt: now,
              }
            : c
        ),
        clientInvoices: prev.clientInvoices.map((item) =>
          item.id === inv.id
            ? {
                ...item,
                paidAmount: nextPaid,
                status: nextStatus,
                payments: [...item.payments, paymentRec],
                updatedAt: now,
              }
            : item
        ),
        financeTransactions: [finRec, ...prev.financeTransactions],
        managedServiceContracts: nextManagedContracts,
      };
    });

    void postAuditEvent({
      action: 'APPROVE',
      module: 'Invoice & Quotation',
      targetLabel: targetConf.confirmationNumber,
      detail: `Memverifikasi konfirmasi pembayaran klien ${targetConf.confirmationNumber} (${targetConf.invoiceNumber}) sebesar Rp ${targetConf.amount.toLocaleString('id-ID')}.`,
      companyId: targetConf.companyId,
    });
  };

  const handleRejectClientPaymentConfirmation = (
    confirmationId: string,
    reviewNote: string
  ) => {
    if (!currentUser || getFinanceAccessLevel(currentUser.role) !== 'full') return;
    const targetConf = vault.invoicePaymentConfirmations.find((c) => c.id === confirmationId);
    if (!targetConf || targetConf.status !== 'Menunggu Verifikasi') return;

    const now = new Date().toISOString();
    persistVault((prev) => ({
      ...prev,
      invoicePaymentConfirmations: prev.invoicePaymentConfirmations.map((c) =>
        c.id === confirmationId
          ? {
              ...c,
              status: 'Ditolak',
              reviewedBy: currentUser.name,
              reviewedAt: now,
              reviewNote: reviewNote || 'Mutasi transfer belum ditemukan pada rekening tujuan.',
              updatedAt: now,
            }
          : c
      ),
    }));

    void postAuditEvent({
      action: 'UPDATE',
      module: 'Invoice & Quotation',
      targetLabel: targetConf.confirmationNumber,
      detail: `Menolak konfirmasi pembayaran klien ${targetConf.confirmationNumber}: ${reviewNote || 'Periksa bukti transfer.'}`,
      companyId: targetConf.companyId,
    });
  };

  // 4E. Quotations CRUD & Conversions
  const handleSaveQuotation = (
    data: Omit<ClientQuotation, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_quotation')) return;
    const now = new Date().toISOString();
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        clientQuotations: prev.clientQuotations.map((q) =>
          q.id === existingId ? { ...q, ...data, updatedAt: now } : q
        ),
      }));
      void postAuditEvent({
        action: 'UPDATE',
        module: 'Invoice & Quotation',
        targetLabel: data.quotationNumber,
        detail: `Memperbarui quotation "${data.quotationNumber} · ${data.title}".`,
        companyId: data.companyId,
      });
    } else {
      const resolvedQuotationNumber = resolveUniqueSktDocumentNumber(
        'QTN',
        data.quotationNumber,
        data.quoteDate || now.slice(0, 10),
        vault.clientQuotations.map((q) => q.quotationNumber)
      );
      const created: ClientQuotation = {
        ...data,
        quotationNumber: resolvedQuotationNumber,
        id: generateId('qtn'),
        createdAt: now,
        updatedAt: now,
      };
      const kpiAward = buildAutoKpiTransaction(
        'create_quotation',
        created.id,
        created.quotationNumber
      );
      persistVault((prev) => {
        const canAppendKpi =
          kpiAward &&
          !prev.kpiPointTransactions.some(
            (t) =>
              t.sourceEntityId === kpiAward.sourceEntityId &&
              t.ruleKey === kpiAward.ruleKey
          );
        return {
          ...prev,
          clientQuotations: [created, ...prev.clientQuotations],
          kpiPointTransactions: canAppendKpi
            ? [kpiAward, ...prev.kpiPointTransactions]
            : prev.kpiPointTransactions,
        };
      });
      if (kpiAward) {
        notifyKpiAward(kpiAward);
      }
      void postAuditEvent({
        action: 'CREATE',
        module: 'Invoice & Quotation',
        targetLabel: created.quotationNumber,
        detail: `Membuat penawaran baru "${created.quotationNumber} · ${created.title}".`,
        companyId: created.companyId,
      });
    }
    setEditingQuotation(null);
    setActivePage('com_quotations');
  };

  const handleDeleteQuotation = (quotationId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_quotation')) return;
    const target = vault.clientQuotations.find((q) => q.id === quotationId);
    persistVault((prev) => ({
      ...prev,
      clientQuotations: prev.clientQuotations.filter((q) => q.id !== quotationId),
    }));
    void postAuditEvent({
      action: 'DELETE',
      module: 'Invoice & Quotation',
      targetLabel: target?.quotationNumber ?? quotationId,
      detail: `Menghapus quotation "${target?.quotationNumber ?? quotationId}".`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleChangeQuotationStatus = (quotationId: string, status: QuotationStatus) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_quotation')) return;
    const now = new Date().toISOString();
    const target = vault.clientQuotations.find((q) => q.id === quotationId);
    persistVault((prev) => ({
      ...prev,
      clientQuotations: prev.clientQuotations.map((q) =>
        q.id === quotationId ? { ...q, status, updatedAt: now } : q
      ),
    }));
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Invoice & Quotation',
      targetLabel: target?.quotationNumber ?? quotationId,
      detail: `Status quotation "${target?.quotationNumber ?? quotationId}" diubah menjadi "${status}".`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleConvertQuotationToInvoice = (qtn: ClientQuotation) => {
    if (!canAccessPage(currentUser?.role ?? 'client', 'add_invoice')) return;
    setReturnPageAfterEdit('com_quotations');
    setEditingInvoice(null);
    const cmp = vault.companies.find((c) => c.id === qtn.companyId);
    setInvoicePrefillDraft({
      companyId: qtn.companyId,
      branchId: qtn.branchId,
      clientPic: qtn.clientPic,
      clientPhone: cmp?.picContact ?? '',
      quotationId: qtn.id,
      linkedProjectId: qtn.convertedProjectId,
      title: `Tagihan ${qtn.title}`,
      items: qtn.items.map((it, idx) => ({
        id: generateId('cili'),
        catalogItemId: it.catalogItemId ?? null,
        linkedSparePartId: it.linkedSparePartId ?? null,
        itemType: it.itemType,
        itemCode: it.itemCode || `SKT-SVC-${String(idx + 1).padStart(3, '0')}`,
        productName: it.productName || it.description,
        description: it.specOrNote || it.description,
        qty: it.qty,
        unit: it.unit?.trim() || 'Unit',
        unitPrice: it.unitPrice,
      })),
      discountAmount: qtn.discountAmount,
      handlingFee: 0,
      taxPercent: qtn.taxPercent,
      pphPercent: 0.5,
      termsAndConditions: qtn.termsAndConditions,
      terminLabel: 'TERMIN I',
      notes: `Dikonversi dari Penawaran ${qtn.quotationNumber}`,
    });
    setGlpiFormKey((k) => k + 1);
    setActivePage('add_invoice');
  };

  // 4E-bis. Master Katalog Produk & Layanan SKU CRUD (Single Source of Truth untuk Gudang & Komersial)
  const handleSaveCatalogItem = (
    data: Omit<ProductCatalogItem, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
    initialStockQty?: number
  ) => {
    if (!currentUser || !canManageProductCatalog(currentUser.role)) return;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    persistVault((prev) => {
      const existingCatalog = existingId
        ? prev.productCatalog.find((c) => c.id === existingId)
        : undefined;
      const shouldTrackStock =
        Boolean(data.trackStock) || data.category === 'Penjualan Hardware Tanpa Pasang';

      let nextSpareParts = prev.spareParts;
      let nextInboundLogs = prev.partInboundLogs;
      let finalLinkedPartId =
        data.linkedSparePartId ?? existingCatalog?.linkedSparePartId ?? null;

      const existingLinkedPart = finalLinkedPartId
        ? prev.spareParts.find((sp) => sp.id === finalLinkedPartId)
        : undefined;

      const targetCatalogId = existingId || generateId('sku');

      if (shouldTrackStock) {
        if (existingLinkedPart) {
          nextSpareParts = prev.spareParts.map((sp) =>
            sp.id === existingLinkedPart.id
              ? {
                  ...sp,
                  partCode: data.sku || sp.partCode,
                  name: data.name,
                  category: data.partCategory ?? sp.category,
                  brandModel: data.brandModel ?? sp.brandModel,
                  unit: data.unit || sp.unit,
                  minStock: typeof data.minStock === 'number' ? data.minStock : sp.minStock,
                  location: data.location || sp.location,
                  unitPrice: data.costPrice > 0 ? data.costPrice : sp.unitPrice,
                  supplierWarrantyMonths: data.warrantyMonths,
                  notes: data.description || sp.notes,
                  updatedAt: now,
                }
              : sp
          );
        } else {
          const newPartId = generateId('prt');
          finalLinkedPartId = newPartId;
          const openingQty = !existingId ? Math.max(0, Math.round(initialStockQty ?? 0)) : 0;
          const createdPart: SparePartItem = {
            id: newPartId,
            partCode: data.sku,
            name: data.name,
            category: data.partCategory ?? 'Lainnya',
            brandModel: data.brandModel ?? '',
            unit: data.unit || 'Unit',
            stockQty: openingQty,
            minStock: typeof data.minStock === 'number' ? data.minStock : 2,
            location: data.location || 'Gudang Internal',
            unitPrice: data.costPrice,
            supplierName: openingQty > 0 ? 'Stok Awal Master SKU' : '',
            supplierContact: '',
            supplierInvoice: '',
            purchaseDate: today,
            supplierWarrantyMonths: data.warrantyMonths,
            supplierWarrantyExpiry:
              data.warrantyMonths > 0 ? addMonthsToIsoDate(today, data.warrantyMonths) : '',
            notes: data.description || '',
            createdAt: now,
            updatedAt: now,
          };
          nextSpareParts = [createdPart, ...prev.spareParts];

          if (openingQty > 0) {
            const initialInbound: PartInboundLog = {
              id: generateId('pin'),
              catalogItemId: targetCatalogId,
              sku: data.sku,
              partId: newPartId,
              partCode: data.sku,
              partName: data.name,
              qty: openingQty,
              unitPrice: data.costPrice,
              supplierName: 'Stok Awal Master SKU',
              supplierContact: '',
              invoiceNo: '',
              purchaseDate: today,
              supplierWarrantyMonths: data.warrantyMonths,
              supplierWarrantyExpiry:
                data.warrantyMonths > 0 ? addMonthsToIsoDate(today, data.warrantyMonths) : '',
              notes: 'Stok awal pendaftaran Master Katalog SKU.',
              createdAt: now,
            };
            nextInboundLogs = [initialInbound, ...prev.partInboundLogs];
          }
        }
      }

      const payload: Omit<ProductCatalogItem, 'id' | 'createdAt' | 'updatedAt'> = {
        ...data,
        trackStock: shouldTrackStock,
        linkedSparePartId: finalLinkedPartId,
      };

      const nextCatalog = existingId
        ? prev.productCatalog.map((c) =>
            c.id === existingId ? { ...c, ...payload, updatedAt: now } : c
          )
        : [
            {
              ...payload,
              id: targetCatalogId,
              createdAt: now,
              updatedAt: now,
            },
            ...prev.productCatalog,
          ];

      return {
        ...prev,
        productCatalog: nextCatalog,
        spareParts: nextSpareParts,
        partInboundLogs: nextInboundLogs,
      };
    });
    void postAuditEvent({
      action: existingId ? 'UPDATE' : 'CREATE',
      module: 'Master Katalog SKU',
      targetLabel: `${data.sku} · ${data.name}`,
      detail: `${existingId ? 'Memperbarui' : 'Menambahkan'} item katalog "${data.sku} · ${data.name}" (${data.category}).`,
    });
  };

  const handleBulkImportCatalogItems = (
    rows: CatalogImportRow[],
    duplicateMode: 'skip' | 'update'
  ) => {
    if (!currentUser || !canManageProductCatalog(currentUser.role) || rows.length === 0) return;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    let createdCount = 0;
    let updatedCount = 0;

    persistVault((prev) => {
      let nextCatalog = [...prev.productCatalog];
      let nextSpareParts = [...prev.spareParts];
      let nextInboundLogs = [...prev.partInboundLogs];

      for (const row of rows) {
        if (row.status === 'error') continue;
        const cleanSku = row.sku.trim().toUpperCase();
        const existingIdx = nextCatalog.findIndex(
          (c) =>
            (row.existingId && c.id === row.existingId) ||
            c.sku.trim().toUpperCase() === cleanSku
        );
        if (existingIdx >= 0 && duplicateMode === 'skip') continue;

        const existing = existingIdx >= 0 ? nextCatalog[existingIdx] : undefined;
        const shouldTrackStock =
          Boolean(row.trackStock) || row.category === 'Penjualan Hardware Tanpa Pasang';
        let finalLinkedPartId = existing?.linkedSparePartId ?? null;
        const targetCatalogId = existing?.id ?? generateId('sku');

        if (shouldTrackStock) {
          const partIdx = finalLinkedPartId
            ? nextSpareParts.findIndex((sp) => sp.id === finalLinkedPartId)
            : -1;
          if (partIdx >= 0) {
            const sp = nextSpareParts[partIdx];
            nextSpareParts[partIdx] = {
              ...sp,
              partCode: cleanSku || sp.partCode,
              name: row.name,
              category: row.partCategory ?? sp.category,
              brandModel: row.brandModel ?? sp.brandModel,
              unit: row.unit || sp.unit,
              minStock: row.minStock,
              location: row.location || sp.location,
              unitPrice: row.costPrice > 0 ? row.costPrice : sp.unitPrice,
              supplierWarrantyMonths: row.warrantyMonths,
              notes: row.description || sp.notes,
              updatedAt: now,
            };
          } else {
            const newPartId = generateId('prt');
            finalLinkedPartId = newPartId;
            const openingQty = !existing ? Math.max(0, Math.round(row.initialStockQty)) : 0;
            const createdPart: SparePartItem = {
              id: newPartId,
              partCode: cleanSku,
              name: row.name,
              category: row.partCategory ?? 'Lainnya',
              brandModel: row.brandModel ?? '',
              unit: row.unit || 'Unit',
              stockQty: openingQty,
              minStock: row.minStock,
              location: row.location || 'Gudang Internal',
              unitPrice: row.costPrice,
              supplierName: openingQty > 0 ? 'Import Excel Master SKU' : '',
              supplierContact: '',
              supplierInvoice: '',
              purchaseDate: today,
              supplierWarrantyMonths: row.warrantyMonths,
              supplierWarrantyExpiry:
                row.warrantyMonths > 0 ? addMonthsToIsoDate(today, row.warrantyMonths) : '',
              notes: row.description || '',
              createdAt: now,
              updatedAt: now,
            };
            nextSpareParts = [createdPart, ...nextSpareParts];

            if (openingQty > 0) {
              nextInboundLogs = [
                {
                  id: generateId('pin'),
                  catalogItemId: targetCatalogId,
                  sku: cleanSku,
                  partId: newPartId,
                  partCode: cleanSku,
                  partName: row.name,
                  qty: openingQty,
                  unitPrice: row.costPrice,
                  supplierName: 'Import Excel Master SKU',
                  supplierContact: '',
                  invoiceNo: '',
                  purchaseDate: today,
                  supplierWarrantyMonths: row.warrantyMonths,
                  supplierWarrantyExpiry:
                    row.warrantyMonths > 0 ? addMonthsToIsoDate(today, row.warrantyMonths) : '',
                  notes: 'Stok awal dari import Excel Master Katalog SKU.',
                  createdAt: now,
                },
                ...nextInboundLogs,
              ];
            }
          }
        }

        const itemPayload: ProductCatalogItem = {
          id: targetCatalogId,
          sku: cleanSku,
          name: row.name,
          category: row.category,
          unit: row.unit || 'Paket',
          costPrice: row.costPrice,
          sellingPrice: row.sellingPrice,
          defaultTaxPercent: row.defaultTaxPercent,
          warrantyMonths: row.warrantyMonths,
          trackStock: shouldTrackStock,
          partCategory: shouldTrackStock ? row.partCategory : undefined,
          brandModel: shouldTrackStock ? row.brandModel : undefined,
          minStock: shouldTrackStock ? row.minStock : undefined,
          location: shouldTrackStock ? row.location : undefined,
          linkedSparePartId: finalLinkedPartId,
          description: row.description,
          isActive: row.isActive,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        };

        if (existingIdx >= 0) {
          nextCatalog[existingIdx] = itemPayload;
          updatedCount++;
        } else {
          nextCatalog = [itemPayload, ...nextCatalog];
          createdCount++;
        }
      }

      return {
        ...prev,
        productCatalog: nextCatalog,
        spareParts: nextSpareParts,
        partInboundLogs: nextInboundLogs,
      };
    });

    void postAuditEvent({
      action: 'CREATE',
      module: 'Master Katalog SKU',
      targetLabel: `Import Excel (${rows.length} baris)`,
      detail: `Import Excel Master Katalog SKU: ${createdCount} baru, ${updatedCount} diperbarui (mode duplikat: ${duplicateMode}).`,
    });
  };

  const handleDeleteCatalogItem = (catalogId: string) => {
    if (!currentUser || !canManageProductCatalog(currentUser.role)) return;
    const target = vault.productCatalog.find((c) => c.id === catalogId);
    persistVault((prev) => ({
      ...prev,
      productCatalog: prev.productCatalog.filter((c) => c.id !== catalogId),
    }));
    void postAuditEvent({
      action: 'DELETE',
      module: 'Master Katalog SKU',
      targetLabel: target?.sku ?? catalogId,
      detail: `Menghapus item katalog SKU "${target ? `${target.sku} · ${target.name}` : catalogId}".`,
    });
  };

  const handleToggleCatalogItemActive = (catalogId: string) => {
    if (!currentUser || !canManageProductCatalog(currentUser.role)) return;
    const now = new Date().toISOString();
    persistVault((prev) => ({
      ...prev,
      productCatalog: prev.productCatalog.map((c) =>
        c.id === catalogId ? { ...c, isActive: !c.isActive, updatedAt: now } : c
      ),
    }));
  };

  const handleConvertQuotationToProject = (qtn: ClientQuotation) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_project')) return;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const createdProject: ServiceProject = {
      id: generateId('prj'),
      companyId: qtn.companyId,
      projectCode: generateNextSequenceNumber(
        `PRJ-${new Date().getFullYear()}-`,
        vault.serviceProjects.map((p) => p.projectCode),
        3
      ),
      title: qtn.title,
      clientPic: qtn.clientPic,
      status: 'Perencanaan',
      startDate: today,
      dueDate: qtn.validUntil || today,
      leadTechnician: '',
      budgetEstimate: qtn.subtotal,
      scopeOfWork: qtn.items.map((i) => `- ${i.description} (${i.qty} ${i.unit})`).join('\n'),
      tasks: qtn.items.map((i) => ({
        id: generateId('tsk'),
        title: i.description,
        done: false,
        assignee: '',
      })),
      linkedAssetIds: [],
      usedParts: [],
      notes: `Dibuat otomatis dari Quotation ${qtn.quotationNumber}.`,
      createdAt: now,
      updatedAt: now,
    };

    persistVault((prev) => ({
      ...prev,
      serviceProjects: [createdProject, ...prev.serviceProjects],
      clientQuotations: prev.clientQuotations.map((q) =>
        q.id === qtn.id
          ? {
              ...q,
              status: q.status === 'Dikirim ke Klien' ? 'Disetujui Klien' : q.status,
              convertedProjectId: createdProject.id,
              updatedAt: now,
            }
          : q
      ),
    }));

    void postAuditEvent({
      action: 'CREATE',
      module: 'Invoice & Quotation',
      targetLabel: createdProject.projectCode,
      detail: `Mengonversi Quotation ${qtn.quotationNumber} menjadi Service Project ${createdProject.projectCode}.`,
      companyId: qtn.companyId,
    });
    setActivePage('projects');
  };

  // 4F. Purchase Requests (PR) CRUD & 2-Stage Approval
  const handleSavePurchaseRequest = (
    data: Omit<PurchaseRequest, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_purchase_request')) return;
    const now = new Date().toISOString();
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        purchaseRequests: prev.purchaseRequests.map((pr) =>
          pr.id === existingId ? { ...pr, ...data, updatedAt: now } : pr
        ),
      }));
      void postAuditEvent({
        action: 'UPDATE',
        module: 'Purchase Request',
        targetLabel: data.prNumber,
        detail: `Memperbarui Purchase Request "${data.prNumber}".`,
        companyId: data.companyId,
      });
    } else {
      const resolvedPrNumber = resolveUniqueSktDocumentNumber(
        'PR',
        data.prNumber,
        data.requestDate || now.slice(0, 10),
        vault.purchaseRequests.map((p) => p.prNumber)
      );
      const created: PurchaseRequest = {
        ...data,
        prNumber: resolvedPrNumber,
        id: generateId('pr'),
        createdAt: now,
        updatedAt: now,
      };
      persistVault((prev) => ({
        ...prev,
        purchaseRequests: [created, ...prev.purchaseRequests],
      }));
      void postAuditEvent({
        action: 'CREATE',
        module: 'Purchase Request',
        targetLabel: created.prNumber,
        detail: `Mengajukan Purchase Request baru "${created.prNumber}" (${created.purpose}).`,
        companyId: created.companyId,
      });
    }
    setEditingPurchaseRequest(null);
    setActivePage('com_purchase_requests');
  };

  const handleDeletePurchaseRequest = (prId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_purchase_request')) return;
    const target = vault.purchaseRequests.find((p) => p.id === prId);
    persistVault((prev) => ({
      ...prev,
      purchaseRequests: prev.purchaseRequests.filter((p) => p.id !== prId),
    }));
    void postAuditEvent({
      action: 'DELETE',
      module: 'Purchase Request',
      targetLabel: target?.prNumber ?? prId,
      detail: `Menghapus Purchase Request "${target?.prNumber ?? prId}".`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleApprovePrAdminStage = (prId: string) => {
    if (!currentUser || !canApprovePrAdmin(currentUser.role)) return;
    const now = new Date().toISOString();
    const target = vault.purchaseRequests.find((p) => p.id === prId);
    persistVault((prev) => ({
      ...prev,
      purchaseRequests: prev.purchaseRequests.map((pr) =>
        pr.id === prId
          ? {
              ...pr,
              status: 'Menunggu Approval Finance',
              adminApprovedBy: currentUser.name,
              adminApprovedAt: now,
              updatedAt: now,
            }
          : pr
      ),
    }));
    void postAuditEvent({
      action: 'APPROVE',
      module: 'Purchase Request',
      targetLabel: target?.prNumber ?? prId,
      detail: `Staff Admin menyetujui PR "${target?.prNumber ?? prId}" dan meneruskan ke Divisi Finance.`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleApprovePrFinanceStage = (prId: string) => {
    if (!currentUser || !canApprovePrFinance(currentUser.role)) return;
    const now = new Date().toISOString();
    const target = vault.purchaseRequests.find((p) => p.id === prId);
    persistVault((prev) => ({
      ...prev,
      purchaseRequests: prev.purchaseRequests.map((pr) =>
        pr.id === prId
          ? {
              ...pr,
              status: 'Disetujui / Siap Beli',
              financeApprovedBy: currentUser.name,
              financeApprovedAt: now,
              updatedAt: now,
            }
          : pr
      ),
    }));
    void postAuditEvent({
      action: 'APPROVE',
      module: 'Purchase Request',
      targetLabel: target?.prNumber ?? prId,
      detail: `Divisi Finance menyetujui anggaran PR "${target?.prNumber ?? prId}" (Siap Beli).`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleRejectPr = (prId: string, reason: string) => {
    if (
      !currentUser ||
      (!canApprovePrAdmin(currentUser.role) && !canApprovePrFinance(currentUser.role))
    ) {
      return;
    }
    const now = new Date().toISOString();
    const target = vault.purchaseRequests.find((p) => p.id === prId);
    persistVault((prev) => ({
      ...prev,
      purchaseRequests: prev.purchaseRequests.map((pr) =>
        pr.id === prId
          ? {
              ...pr,
              status: 'Ditolak',
              rejectionReason: `${reason} (${currentUser.name})`,
              updatedAt: now,
            }
          : pr
      ),
    }));
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Purchase Request',
      targetLabel: target?.prNumber ?? prId,
      detail: `PR "${target?.prNumber ?? prId}" ditolak: ${reason}.`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleUpdatePrReceipts = (
    prId: string,
    attachments: PurchaseReceiptAttachment[],
    invoiceNumber?: string
  ) => {
    if (!currentUser || !canApprovePrFinance(currentUser.role)) return;
    const now = new Date().toISOString();
    persistVault((prev) => ({
      ...prev,
      purchaseRequests: prev.purchaseRequests.map((pr) =>
        pr.id === prId
          ? {
              ...pr,
              receiptAttachments: attachments,
              purchaseInvoiceNumber:
                invoiceNumber !== undefined ? invoiceNumber : pr.purchaseInvoiceNumber,
              updatedAt: now,
            }
          : pr
      ),
    }));
  };

  const handleCompletePrPurchase = (
    prId: string,
    syncStockInbound: boolean,
    bankAccountId?: string | null,
    meta?: PrPurchaseCompletionMeta
  ) => {
    if (!currentUser || !canApprovePrFinance(currentUser.role)) return;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const target = vault.purchaseRequests.find((p) => p.id === prId);
    if (!target) return;

    const actualTotal =
      meta?.actualPurchaseAmount != null && meta.actualPurchaseAmount > 0
        ? meta.actualPurchaseAmount
        : target.totalEstimate;
    const receiptCount = meta?.receiptAttachments?.length ?? target.receiptAttachments?.length ?? 0;
    const invoiceNo = (meta?.purchaseInvoiceNumber ?? target.purchaseInvoiceNumber ?? '').trim();

    const txId = generateId('fin');
    persistVault((prev) => {
      const resolvedBankAccountId =
        bankAccountId !== undefined
          ? bankAccountId
          : prev.financeAccounts.find((a) => a.isActive && a.isDefault)?.id ??
            prev.financeAccounts.find((a) => a.isActive)?.id ??
            null;
      const finTx: FinanceTransaction = {
        id: txId,
        recordNumber: generateNextSequenceNumber(
          'KAS-PR-',
          prev.financeTransactions.map((t) => t.recordNumber)
        ),
        transactionDate: today,
        type: 'Operasional Umum',
        category: 'Material Habis Pakai',
        title: `Realisasi Belanja ${target.prNumber}: ${target.purpose}`,
        companyId: target.companyId,
        branchId: null,
        linkedProjectId: target.linkedProjectId,
        linkedMaintenanceId: null,
        linkedReportId: null,
        picOrTechnician: target.requesterName,
        isBillableToClient: Boolean(target.companyId),
        paymentStatus: 'Lunas',
        paymentMethod: 'Transfer Bank',
        bankAccountId: resolvedBankAccountId,
        items: target.items.map((it) => ({
          id: generateId('fl'),
          description: `${it.itemName}${it.spec ? ` (${it.spec})` : ''}`,
          qty: it.qty,
          unitAmount: it.estimatedUnitPrice,
        })),
        totalAmount: actualTotal,
        notes: `Referensi PR ${target.prNumber}${invoiceNo ? ` · Nota ${invoiceNo}` : ''} · Supplier ${target.preferredSupplierName || '-'}${receiptCount > 0 ? ` · ${receiptCount} bukti terlampir` : ''}`,
        createdAt: now,
        updatedAt: now,
      };

      let nextParts = prev.spareParts;
      const newInboundLogs: PartInboundLog[] = [];
      if (syncStockInbound) {
        target.items.forEach((it) => {
          if (!it.partId) return;
          const sp = prev.spareParts.find((p) => p.id === it.partId);
          if (!sp) return;
          nextParts = nextParts.map((p) =>
            p.id === sp.id ? { ...p, stockQty: p.stockQty + it.qty, updatedAt: now } : p
          );
          newInboundLogs.push({
            id: generateId('pin'),
            partId: sp.id,
            partCode: sp.partCode,
            partName: sp.name,
            qty: it.qty,
            unitPrice: it.estimatedUnitPrice || sp.unitPrice,
            supplierName: target.preferredSupplierName || sp.supplierName,
            supplierContact: sp.supplierContact,
            invoiceNo: invoiceNo || target.prNumber,
            purchaseDate: today,
            supplierWarrantyMonths: sp.supplierWarrantyMonths,
            supplierWarrantyExpiry: addMonthsToIsoDate(today, sp.supplierWarrantyMonths),
            notes: `Masuk otomatis dari realisasi Purchase Request ${target.prNumber}`,
            createdAt: now,
          });
        });
      }

      return {
        ...prev,
        purchaseRequests: prev.purchaseRequests.map((pr) =>
          pr.id === prId
            ? {
                ...pr,
                status: 'Sudah Dibeli',
                convertedTransactionId: txId,
                actualPurchaseAmount: actualTotal,
                purchaseTaxAmount: meta?.purchaseTaxAmount ?? pr.purchaseTaxAmount ?? 0,
                purchaseInvoiceNumber: invoiceNo,
                purchaseCompletedAt: now,
                purchaseCompletedBy: currentUser.name,
                purchaseBankAccountId: resolvedBankAccountId,
                receiptAttachments: meta?.receiptAttachments ?? pr.receiptAttachments ?? [],
                updatedAt: now,
              }
            : pr
        ),
        financeTransactions: [finTx, ...prev.financeTransactions],
        spareParts: nextParts,
        partInboundLogs: [...newInboundLogs, ...prev.partInboundLogs],
      };
    });

    void postAuditEvent({
      action: 'APPROVE',
      module: 'Purchase Request',
      targetLabel: target.prNumber,
      detail: `Menyelesaikan pembelian PR "${target.prNumber}" (${actualTotal}${invoiceNo ? `, nota ${invoiceNo}` : ''}, ${receiptCount} bukti).`,
      companyId: target.companyId,
    });
  };

  // 4F-bis. Arena Misi KPI Helpers & Cashback Approval Handlers
  const buildAutoKpiTransaction = (
    ruleKey: KpiMissionRuleKey,
    sourceEntityId: string,
    referenceNumber: string
  ): KpiPointTransaction | null => {
    if (!currentUser || !canPlayKpiQuest(currentUser.role)) return null;
    const cfg = vault.kpiQuestConfig;
    if (!cfg.isEnabled) return null;
    const rule = cfg.rules.find((r) => r.key === ruleKey && r.isActive);
    if (!rule || rule.points <= 0) return null;
    if (!rule.eligibleRoles.includes(currentUser.role as 'staff_admin' | 'technician')) {
      return null;
    }
    if (
      vault.kpiPointTransactions.some(
        (t) => t.sourceEntityId === sourceEntityId && t.ruleKey === ruleKey
      )
    ) {
      return null;
    }
    return {
      id: generateId('kpix'),
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.role as 'staff_admin' | 'technician',
      ruleKey,
      sourceEntityId,
      referenceNumber,
      title: `${rule.title} (${referenceNumber})`,
      pointsDelta: rule.points,
      createdAt: new Date().toISOString(),
    };
  };

  const notifyKpiAward = (tx: KpiPointTransaction) => {
    setKpiToast({
      title: tx.title,
      points: tx.pointsDelta,
      ref: tx.referenceNumber,
    });
    if (vault.kpiQuestConfig.soundEnabled) {
      playKpiChimeSound('earn');
    }
    void postAuditEvent({
      action: 'CREATE',
      module: 'Arena Misi KPI',
      targetLabel: tx.referenceNumber,
      detail: `${tx.userName} memperoleh +${tx.pointsDelta} poin KPI otomatis dari ${tx.title}.`,
    });
  };

  const handleRedeemKpiCashback = (points: number, note: string) => {
    if (!currentUser || !canPlayKpiQuest(currentUser.role)) return;
    const cfg = vault.kpiQuestConfig;
    if (!cfg.isEnabled) return;
    const cleanPoints = Math.floor(points);
    if (cleanPoints < cfg.minRedeemPoints) return;

    const currentBalance = vault.kpiPointTransactions
      .filter((t) => t.userId === currentUser.id)
      .reduce((sum, t) => sum + t.pointsDelta, 0);
    if (cleanPoints > currentBalance) return;

    const now = new Date().toISOString();
    const claimId = generateId('kpic');
    const claimNumber = generateNextSequenceNumber(
      `KPI-CB-${new Date().getFullYear()}-`,
      vault.kpiCashbackClaims.map((c) => c.claimNumber),
      3
    );
    const totalRupiah = cleanPoints * cfg.rupiahPerPoint;

    const claim: KpiCashbackClaim = {
      id: claimId,
      claimNumber,
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.role as 'staff_admin' | 'technician',
      pointsRedeemed: cleanPoints,
      rupiahPerPoint: cfg.rupiahPerPoint,
      totalRupiah,
      status: 'Menunggu Owner',
      note,
      ownerReviewedBy: '',
      ownerReviewedAt: '',
      ownerNote: '',
      financeDisbursedBy: '',
      financeDisbursedAt: '',
      financeNote: '',
      financeTransactionId: null,
      createdAt: now,
      updatedAt: now,
    };

    const lockTx: KpiPointTransaction = {
      id: generateId('kpix'),
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.role as 'staff_admin' | 'technician',
      ruleKey: 'cashback_lock',
      sourceEntityId: claimId,
      referenceNumber: claimNumber,
      title: `Pengajuan Cashback ${claimNumber}`,
      pointsDelta: -cleanPoints,
      createdAt: now,
    };

    persistVault((prev) => {
      const prevBal = prev.kpiPointTransactions
        .filter((t) => t.userId === currentUser.id)
        .reduce((sum, t) => sum + t.pointsDelta, 0);
      if (cleanPoints > prevBal) return prev;
      return {
        ...prev,
        kpiCashbackClaims: [claim, ...prev.kpiCashbackClaims],
        kpiPointTransactions: [lockTx, ...prev.kpiPointTransactions],
      };
    });

    if (cfg.soundEnabled) {
      playKpiChimeSound('claim');
    }

    void postAuditEvent({
      action: 'CREATE',
      module: 'Arena Misi KPI',
      targetLabel: claimNumber,
      detail: `${currentUser.name} mengajukan penukaran ${cleanPoints} poin KPI senilai Rp ${totalRupiah.toLocaleString('id-ID')}.`,
    });
  };

  const handleOwnerReviewKpiClaim = (
    claimId: string,
    decision: 'approve' | 'reject',
    note: string
  ) => {
    if (!currentUser || !canApproveKpiCashbackOwner(currentUser.role)) return;
    const target = vault.kpiCashbackClaims.find((c) => c.id === claimId);
    if (!target || target.status !== 'Menunggu Owner') return;
    const now = new Date().toISOString();

    persistVault((prev) => {
      const liveTarget = prev.kpiCashbackClaims.find((c) => c.id === claimId);
      if (!liveTarget || liveTarget.status !== 'Menunggu Owner') return prev;
      const alreadyRefunded = prev.kpiPointTransactions.some(
        (t) => t.sourceEntityId === claimId && t.ruleKey === 'cashback_refund'
      );
      const refundTx: KpiPointTransaction[] =
        decision === 'reject' && !alreadyRefunded
          ? [
              {
                id: generateId('kpix'),
                userId: liveTarget.userId,
                userName: liveTarget.userName,
                userRole: liveTarget.userRole,
                ruleKey: 'cashback_refund',
                sourceEntityId: liveTarget.id,
                referenceNumber: liveTarget.claimNumber,
                title: `Pengembalian Poin (${liveTarget.claimNumber} ditolak Owner)`,
                pointsDelta: liveTarget.pointsRedeemed,
                createdAt: now,
              },
            ]
          : [];

      return {
        ...prev,
        kpiCashbackClaims: prev.kpiCashbackClaims.map((c) =>
          c.id === claimId
            ? {
                ...c,
                status: decision === 'approve' ? 'Disetujui Owner' : 'Ditolak',
                ownerReviewedBy: currentUser.name,
                ownerReviewedAt: now,
                ownerNote: note,
                updatedAt: now,
              }
            : c
        ),
        kpiPointTransactions: [...refundTx, ...prev.kpiPointTransactions],
      };
    });

    void postAuditEvent({
      action: 'APPROVE',
      module: 'Arena Misi KPI',
      targetLabel: target.claimNumber,
      detail: `Owner (${currentUser.name}) ${decision === 'approve' ? 'menyetujui' : 'menolak'} klaim cashback ${target.claimNumber} (${target.userName}).`,
    });
  };

  const handleFinanceDisburseKpiClaim = (
    claimId: string,
    decision: 'disburse' | 'reject',
    note: string,
    bankAccountId?: string | null
  ) => {
    if (!currentUser || !canDisburseKpiCashbackFinance(currentUser.role)) return;
    const target = vault.kpiCashbackClaims.find((c) => c.id === claimId);
    if (!target || target.status !== 'Disetujui Owner') return;
    const now = new Date().toISOString();
    const todayDate = now.slice(0, 10);

    persistVault((prev) => {
      const liveTarget = prev.kpiCashbackClaims.find((c) => c.id === claimId);
      if (!liveTarget || liveTarget.status !== 'Disetujui Owner') return prev;

      if (decision === 'disburse') {
        const finTxId = generateId('fin');
        const resolvedBankAccountId =
          bankAccountId !== undefined
            ? bankAccountId
            : prev.financeAccounts.find((a) => a.isActive && a.isDefault)?.id ??
              prev.financeAccounts.find((a) => a.isActive)?.id ??
              null;
        const finRec: FinanceTransaction = {
          id: finTxId,
          recordNumber: generateNextSequenceNumber(
            'KAS-KPI-',
            prev.financeTransactions.map((t) => t.recordNumber)
          ),
          transactionDate: todayDate,
          type: 'Operasional Umum',
          category: 'Lainnya',
          title: `Cashback Bonus KPI · ${liveTarget.userName} (${liveTarget.claimNumber})`,
          companyId: null,
          branchId: null,
          linkedProjectId: null,
          linkedMaintenanceId: null,
          linkedReportId: null,
          picOrTechnician: liveTarget.userName,
          isBillableToClient: false,
          paymentStatus: 'Lunas',
          paymentMethod: 'Transfer Bank',
          bankAccountId: resolvedBankAccountId,
          items: [
            {
              id: generateId('fl'),
              description: `Pencairan Cashback ${liveTarget.pointsRedeemed} poin KPI @ Rp ${liveTarget.rupiahPerPoint.toLocaleString('id-ID')}`,
              qty: liveTarget.pointsRedeemed,
              unitAmount: liveTarget.rupiahPerPoint,
            },
          ],
          totalAmount: liveTarget.totalRupiah,
          notes: note || `Disetujui Owner (${liveTarget.ownerReviewedBy}) & dicairkan Finance (${currentUser.name})`,
          createdAt: now,
          updatedAt: now,
        };

        return {
          ...prev,
          financeTransactions: [finRec, ...prev.financeTransactions],
          kpiCashbackClaims: prev.kpiCashbackClaims.map((c) =>
            c.id === claimId
              ? {
                  ...c,
                  status: 'Dicairkan Finance',
                  financeDisbursedBy: currentUser.name,
                  financeDisbursedAt: now,
                  financeNote: note,
                  financeTransactionId: finTxId,
                  updatedAt: now,
                }
              : c
          ),
        };
      }

      const alreadyRefunded = prev.kpiPointTransactions.some(
        (t) => t.sourceEntityId === claimId && t.ruleKey === 'cashback_refund'
      );
      const refundTx: KpiPointTransaction[] = !alreadyRefunded
        ? [
            {
              id: generateId('kpix'),
              userId: liveTarget.userId,
              userName: liveTarget.userName,
              userRole: liveTarget.userRole,
              ruleKey: 'cashback_refund',
              sourceEntityId: liveTarget.id,
              referenceNumber: liveTarget.claimNumber,
              title: `Pengembalian Poin (${liveTarget.claimNumber} ditolak Finance)`,
              pointsDelta: liveTarget.pointsRedeemed,
              createdAt: now,
            },
          ]
        : [];

      return {
        ...prev,
        kpiCashbackClaims: prev.kpiCashbackClaims.map((c) =>
          c.id === claimId
            ? {
                ...c,
                status: 'Ditolak',
                financeDisbursedBy: currentUser.name,
                financeDisbursedAt: now,
                financeNote: note,
                updatedAt: now,
              }
            : c
        ),
        kpiPointTransactions: [...refundTx, ...prev.kpiPointTransactions],
      };
    });

    if (decision === 'disburse' && vault.kpiQuestConfig.soundEnabled) {
      playKpiChimeSound('claim');
    }

    void postAuditEvent({
      action: 'APPROVE',
      module: 'Arena Misi KPI',
      targetLabel: target.claimNumber,
      detail:
        decision === 'disburse'
          ? `Finance (${currentUser.name}) mencairkan cashback ${target.claimNumber} (${target.userName}) Rp ${target.totalRupiah.toLocaleString('id-ID')} & mencatat ke Buku Kas.`
          : `Finance (${currentUser.name}) menolak klaim cashback ${target.claimNumber} dan mengembalikan poin.`,
    });
  };

  const handleSaveKpiConfig = (next: KpiQuestConfig) => {
    if (!currentUser || !canConfigureKpiQuest(currentUser.role)) return;
    persistVault((prev) => ({
      ...prev,
      kpiQuestConfig: next,
    }));
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Arena Misi KPI',
      targetLabel: 'Konfigurasi Arena Misi KPI',
      detail: `Owner memperbarui konfigurasi KPI Quest (Rp ${next.rupiahPerPoint}/poin, min tukar ${next.minRedeemPoints} poin).`,
    });
  };

  const handleToggleKpiSound = () => {
    persistVault((prev) => ({
      ...prev,
      kpiQuestConfig: {
        ...prev.kpiQuestConfig,
        soundEnabled: !prev.kpiQuestConfig.soundEnabled,
      },
    }));
  };

  // 4G. HRIS Attendance (Check-In Gate & Check-Out Auto-Logout), Employees & Leave
  const handleSubmitCheckIn = (payload: {
    workMode: AttendanceWorkMode;
    clientCompanyId: string | null;
    locationNote: string;
    checkInNotes: string;
  }) => {
    if (!currentUser) return;
    const now = new Date();
    const nowIso = now.toISOString();
    const dateStr = getLocalDateIso(now);
    const [startH, startM] = vault.hrShiftSettings.workStartTime
      .split(':')
      .map((n) => Number(n) || 0);
    const cutoffTotalMins = startH * 60 + startM + vault.hrShiftSettings.lateToleranceMinutes;
    const nowTotalMins = now.getHours() * 60 + now.getMinutes();
    const isLate = nowTotalMins > cutoffTotalMins;
    const lateMinutes = isLate ? Math.max(1, nowTotalMins - cutoffTotalMins) : 0;

    const created: AttendanceRecord = {
      id: generateId('att'),
      userId: currentUser.id,
      employeeName: currentUser.name,
      employeeRole: getRoleLabel(currentUser.role),
      date: dateStr,
      workMode: payload.workMode,
      locationNote: payload.locationNote,
      clientCompanyId: payload.clientCompanyId,
      checkInAt: nowIso,
      checkOutAt: null,
      durationMinutes: 0,
      checkInNotes: payload.checkInNotes,
      checkOutNotes: '',
      status: isLate ? 'Terlambat' : 'Hadir',
      isLate,
      lateMinutes,
    };

    persistVault((prev) => ({
      ...prev,
      attendanceRecords: [created, ...prev.attendanceRecords],
    }));

    setBypassCheckInAsSupervisor(false);

    void postAuditEvent({
      action: 'CREATE',
      module: 'HRIS & Absensi',
      targetLabel: `${currentUser.name} · Check-In`,
      detail: `Karyawan melakukan absensi Check-In (${payload.workMode}) di ${payload.locationNote}${isLate ? ` (Terlambat ${lateMinutes} menit)` : ''}.`,
      companyId: payload.clientCompanyId,
    });
  };

  const handleConfirmCheckOut = async (checkOutNotes: string) => {
    if (!currentUser || !activeShift) return;
    const nowIso = new Date().toISOString();
    const startMs = new Date(activeShift.checkInAt).getTime();
    const durationMinutes = Number.isNaN(startMs)
      ? 0
      : Math.max(1, Math.round((Date.now() - startMs) / 60000));

    persistVault((prev) => ({
      ...prev,
      attendanceRecords: prev.attendanceRecords.map((rec) =>
        rec.id === activeShift.id
          ? {
              ...rec,
              checkOutAt: nowIso,
              durationMinutes,
              checkOutNotes,
              status: 'Selesai (Check-Out)',
              isLate: rec.isLate ?? rec.status === 'Terlambat',
              lateMinutes: rec.lateMinutes,
            }
          : rec
      ),
    }));

    setCheckOutModalOpen(false);
    await postAuditEvent({
      action: 'UPDATE',
      module: 'HRIS & Absensi',
      targetLabel: `${currentUser.name} · Check-Out`,
      detail: `Karyawan menyelesaikan absensi Check-Out (${durationMinutes} menit) dan sistem melakukan Logout.`,
      companyId: activeShift.clientCompanyId,
    });
    handleLogout();
  };

  const handleCloseStaleAttendanceShift = (
    recordId: string,
    checkOutTimeHHmm: string,
    reason: string
  ) => {
    if (!currentUser || !canManageHrPolicies(currentUser.role)) return;
    const target = vault.attendanceRecords.find((r) => r.id === recordId);
    if (!target || target.checkOutAt) return;

    const cleanTime = /^\d{2}:\d{2}$/.test(checkOutTimeHHmm) ? checkOutTimeHHmm : '17:30';
    const checkOutDt = new Date(`${target.date}T${cleanTime}:00`);
    const fallbackDt = new Date(`${target.date}T17:30:00`);
    const resolvedCheckOutDt = Number.isNaN(checkOutDt.getTime()) ? fallbackDt : checkOutDt;
    const startMs = new Date(target.checkInAt).getTime();
    const endMs = resolvedCheckOutDt.getTime();
    const safeEndIso = Number.isNaN(endMs)
      ? new Date().toISOString()
      : resolvedCheckOutDt.toISOString();
    const durationMinutes =
      !Number.isNaN(startMs) && !Number.isNaN(endMs)
        ? Math.max(0, Math.round((endMs - startMs) / 60000))
        : 0;
    const closedByNote = `Ditutup oleh ${currentUser.name}: ${reason}`;

    persistVault((prev) => ({
      ...prev,
      attendanceRecords: prev.attendanceRecords.map((rec) =>
        rec.id === recordId
          ? {
              ...rec,
              checkOutAt: safeEndIso,
              durationMinutes,
              status: 'Lupa Check-Out',
              isLate: rec.isLate ?? rec.status === 'Terlambat',
              lateMinutes: rec.lateMinutes,
              closedByNote,
              checkOutNotes: rec.checkOutNotes
                ? `${rec.checkOutNotes} · ${closedByNote}`
                : closedByNote,
            }
          : rec
      ),
    }));

    void postAuditEvent({
      action: 'UPDATE',
      module: 'HRIS & Absensi',
      targetLabel: `${target.employeeName} · Tutup Shift (${target.date})`,
      detail: `HR/Admin menutup shift absensi ${target.employeeName} tanggal ${target.date} pukul ${cleanTime} WIB (${reason}).`,
      companyId: target.clientCompanyId,
    });
  };

  const handleSaveEmployee = (
    data: Omit<EmployeeProfile, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    const now = new Date().toISOString();
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        employeeProfiles: prev.employeeProfiles.map((e) =>
          e.id === existingId ? { ...e, ...data, updatedAt: now } : e
        ),
      }));
      void postAuditEvent({
        action: 'UPDATE',
        module: 'HRIS & Absensi',
        targetLabel: `${data.nip} · ${data.fullName}`,
        detail: `Memperbarui profil HRIS karyawan "${data.fullName}".`,
      });
    } else {
      const created: EmployeeProfile = {
        ...data,
        id: generateId('emp'),
        createdAt: now,
        updatedAt: now,
      };
      persistVault((prev) => ({
        ...prev,
        employeeProfiles: [created, ...prev.employeeProfiles],
      }));
      void postAuditEvent({
        action: 'CREATE',
        module: 'HRIS & Absensi',
        targetLabel: `${created.nip} · ${created.fullName}`,
        detail: `Menambahkan profil karyawan HRIS baru "${created.fullName}" (${created.division}).`,
      });
    }
  };

  const handleDeleteEmployee = (employeeId: string) => {
    const target = vault.employeeProfiles.find((e) => e.id === employeeId);
    persistVault((prev) => ({
      ...prev,
      employeeProfiles: prev.employeeProfiles.filter((e) => e.id !== employeeId),
    }));
    void postAuditEvent({
      action: 'DELETE',
      module: 'HRIS & Absensi',
      targetLabel: target?.fullName ?? employeeId,
      detail: `Menghapus profil karyawan "${target?.fullName ?? employeeId}".`,
    });
  };

  const handleSubmitLeaveRequest = (payload: {
    leaveType: LeaveRequestType;
    startDate: string;
    endDate: string;
    totalDays: number;
    reason: string;
  }) => {
    if (!currentUser) return;
    const now = new Date().toISOString();
    const reqNum = generateNextSequenceNumber(
      `CUTI-${new Date().getFullYear()}-`,
      vault.leaveRequests.map((l) => l.requestNumber),
      3
    );
    const created: LeaveRequest = {
      id: generateId('lv'),
      requestNumber: reqNum,
      userId: currentUser.id,
      employeeName: currentUser.name,
      leaveType: payload.leaveType,
      startDate: payload.startDate,
      endDate: payload.endDate,
      totalDays: payload.totalDays,
      reason: payload.reason,
      status: 'Diajukan',
      reviewedBy: '',
      reviewedAt: '',
      reviewNote: '',
      createdAt: now,
    };
    persistVault((prev) => ({
      ...prev,
      leaveRequests: [created, ...prev.leaveRequests],
    }));
    void postAuditEvent({
      action: 'CREATE',
      module: 'HRIS & Absensi',
      targetLabel: reqNum,
      detail: `${currentUser.name} mengajukan ${payload.leaveType} (${payload.totalDays} hari).`,
    });
  };

  const handleReviewLeaveRequest = (
    requestId: string,
    status: 'Disetujui' | 'Ditolak',
    reviewNote: string
  ) => {
    if (!currentUser || !canApproveLeaveRequests(currentUser.role)) return;
    const now = new Date().toISOString();
    const target = vault.leaveRequests.find((l) => l.id === requestId);
    if (!target) return;

    persistVault((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.map((l) =>
        l.id === requestId
          ? {
              ...l,
              status,
              reviewedBy: currentUser.name,
              reviewedAt: now,
              reviewNote,
            }
          : l
      ),
      employeeProfiles:
        status === 'Disetujui' && target.leaveType === 'Cuti Tahunan'
          ? prev.employeeProfiles.map((emp) =>
              emp.authUserId === target.userId ||
              emp.fullName.toLowerCase() === target.employeeName.toLowerCase()
                ? {
                    ...emp,
                    usedLeaveDays: emp.usedLeaveDays + target.totalDays,
                    updatedAt: now,
                  }
                : emp
            )
          : prev.employeeProfiles,
    }));

    void postAuditEvent({
      action: 'APPROVE',
      module: 'HRIS & Absensi',
      targetLabel: target.requestNumber,
      detail: `Pengajuan ${target.requestNumber} (${target.employeeName}) ${status} oleh ${currentUser.name}.`,
    });
  };

  // 4G-bis. Extended HRMS Handlers (Shift, Overtime & Correction, Payroll, Contracts, Announcements)
  const handleSaveShiftSettings = (next: HrShiftSettings) => {
    if (!currentUser || !canManageHrPolicies(currentUser.role)) return;
    persistVault((prev) => ({
      ...prev,
      hrShiftSettings: next,
    }));
    void postAuditEvent({
      action: 'UPDATE',
      module: 'HRIS & Absensi',
      targetLabel: 'Jadwal Shift & Hari Libur',
      detail: `Memperbarui jam kerja (${next.workStartTime}-${next.workEndTime}, toleransi ${next.lateToleranceMinutes} mnt) & ${next.holidays.length} hari libur.`,
    });
  };

  const handleSubmitOvertime = (payload: {
    date: string;
    startTime: string;
    endTime: string;
    durationHours: number;
    taskDescription: string;
  }) => {
    if (!currentUser) return;
    const now = new Date().toISOString();
    const reqNumber = generateNextSequenceNumber(
      `OT-${new Date().getFullYear()}-`,
      vault.overtimeRequests.map((o) => o.requestNumber),
      3
    );
    const created: OvertimeRequest = {
      id: generateId('ot'),
      requestNumber: reqNumber,
      userId: currentUser.id,
      employeeName: currentUser.name,
      date: payload.date,
      startTime: payload.startTime,
      endTime: payload.endTime,
      durationHours: payload.durationHours,
      taskDescription: payload.taskDescription,
      status: 'Diajukan',
      reviewedBy: '',
      reviewedAt: '',
      reviewNote: '',
      createdAt: now,
    };
    persistVault((prev) => ({
      ...prev,
      overtimeRequests: [created, ...prev.overtimeRequests],
    }));
    void postAuditEvent({
      action: 'CREATE',
      module: 'HRIS & Absensi',
      targetLabel: reqNumber,
      detail: `${currentUser.name} mengajukan lembur ${payload.durationHours} jam pada ${payload.date}.`,
    });
  };

  const handleReviewOvertime = (
    id: string,
    status: 'Disetujui' | 'Ditolak',
    reviewNote: string
  ) => {
    if (!currentUser || !canManageHrPolicies(currentUser.role)) return;
    const target = vault.overtimeRequests.find((o) => o.id === id);
    if (!target) return;
    const now = new Date().toISOString();
    persistVault((prev) => ({
      ...prev,
      overtimeRequests: prev.overtimeRequests.map((o) =>
        o.id === id
          ? {
              ...o,
              status,
              reviewedBy: currentUser.name,
              reviewedAt: now,
              reviewNote,
            }
          : o
      ),
    }));
    void postAuditEvent({
      action: 'APPROVE',
      module: 'HRIS & Absensi',
      targetLabel: target.requestNumber,
      detail: `Pengajuan lembur ${target.requestNumber} (${target.employeeName}) ${status} oleh ${currentUser.name}.`,
    });
  };

  const handleSubmitAttendanceCorrection = (payload: {
    date: string;
    requestedCheckIn: string;
    requestedCheckOut: string;
    workMode: AttendanceWorkMode;
    reason: string;
  }) => {
    if (!currentUser) return;
    const now = new Date().toISOString();
    const reqNumber = generateNextSequenceNumber(
      `KOR-${new Date().getFullYear()}-`,
      vault.attendanceCorrections.map((c) => c.requestNumber),
      3
    );
    const created: AttendanceCorrectionRequest = {
      id: generateId('kor'),
      requestNumber: reqNumber,
      userId: currentUser.id,
      employeeName: currentUser.name,
      date: payload.date,
      requestedCheckIn: payload.requestedCheckIn,
      requestedCheckOut: payload.requestedCheckOut,
      workMode: payload.workMode,
      reason: payload.reason,
      status: 'Diajukan',
      reviewedBy: '',
      reviewedAt: '',
      reviewNote: '',
      createdAt: now,
    };
    persistVault((prev) => ({
      ...prev,
      attendanceCorrections: [created, ...prev.attendanceCorrections],
    }));
    void postAuditEvent({
      action: 'CREATE',
      module: 'HRIS & Absensi',
      targetLabel: reqNumber,
      detail: `${currentUser.name} mengajukan koreksi absensi untuk tanggal ${payload.date}.`,
    });
  };

  const handleReviewAttendanceCorrection = (
    id: string,
    status: 'Disetujui' | 'Ditolak',
    reviewNote: string
  ) => {
    if (!currentUser || !canManageHrPolicies(currentUser.role)) return;
    const target = vault.attendanceCorrections.find((c) => c.id === id);
    if (!target) return;
    const now = new Date().toISOString();

    persistVault((prev) => {
      let nextAttendance = prev.attendanceRecords;
      if (status === 'Disetujui') {
        const startDt = new Date(`${target.date}T${target.requestedCheckIn}:00`);
        const endDt = new Date(`${target.date}T${target.requestedCheckOut}:00`);
        const checkInIso = Number.isNaN(startDt.getTime())
          ? `${target.date}T08:30:00.000Z`
          : startDt.toISOString();
        const checkOutIso = Number.isNaN(endDt.getTime())
          ? `${target.date}T17:30:00.000Z`
          : endDt.toISOString();
        const durationMinutes =
          !Number.isNaN(startDt.getTime()) && !Number.isNaN(endDt.getTime())
            ? Math.max(0, Math.round((endDt.getTime() - startDt.getTime()) / 60000))
            : 540;
        const resolvedStatus: AttendanceStatus = 'Selesai (Check-Out)';
        const [startH, startM] = prev.hrShiftSettings.workStartTime
          .split(':')
          .map((n) => Number(n) || 0);
        const [reqH, reqM] = target.requestedCheckIn
          .split(':')
          .map((n) => Number(n) || 0);
        const cutoffMins = startH * 60 + startM + prev.hrShiftSettings.lateToleranceMinutes;
        const reqMins = reqH * 60 + reqM;
        const correctedIsLate = reqMins > cutoffMins;
        const correctedLateMinutes = correctedIsLate ? Math.max(1, reqMins - cutoffMins) : 0;

        const existingRec = prev.attendanceRecords.find(
          (r) => r.userId === target.userId && r.date === target.date
        );
        if (existingRec) {
          nextAttendance = prev.attendanceRecords.map((r) =>
            r.id === existingRec.id
              ? {
                  ...r,
                  workMode: target.workMode,
                  checkInAt: checkInIso,
                  checkOutAt: checkOutIso,
                  durationMinutes,
                  status: resolvedStatus,
                  isLate: correctedIsLate,
                  lateMinutes: correctedLateMinutes,
                  checkOutNotes: `${r.checkOutNotes ? `${r.checkOutNotes} · ` : ''}Koreksi disetujui (${target.requestNumber})`,
                }
              : r
          );
        } else {
          const newRec: AttendanceRecord = {
            id: generateId('att'),
            userId: target.userId,
            employeeName: target.employeeName,
            employeeRole: 'Karyawan',
            date: target.date,
            workMode: target.workMode,
            locationNote: `Koreksi Absensi (${target.requestNumber})`,
            clientCompanyId: null,
            checkInAt: checkInIso,
            checkOutAt: checkOutIso,
            durationMinutes,
            checkInNotes: target.reason,
            checkOutNotes: `Disetujui oleh ${currentUser.name}`,
            status: resolvedStatus,
            isLate: correctedIsLate,
            lateMinutes: correctedLateMinutes,
          };
          nextAttendance = [newRec, ...prev.attendanceRecords];
        }
      }

      return {
        ...prev,
        attendanceRecords: nextAttendance,
        attendanceCorrections: prev.attendanceCorrections.map((c) =>
          c.id === id
            ? {
                ...c,
                status,
                reviewedBy: currentUser.name,
                reviewedAt: now,
                reviewNote,
              }
            : c
        ),
      };
    });

    void postAuditEvent({
      action: 'APPROVE',
      module: 'HRIS & Absensi',
      targetLabel: target.requestNumber,
      detail: `Koreksi absensi ${target.requestNumber} (${target.employeeName}) ${status} oleh ${currentUser.name}.`,
    });
  };

  const handleGenerateMonthPayroll = (periodMonth: string) => {
    if (!currentUser || !canManagePayroll(currentUser.role)) return;
    const now = new Date().toISOString();
    let createdCount = 0;

    persistVault((prev) => {
      const activeEmployees = prev.employeeProfiles.filter((e) => e.isActive);
      const newSlips: PayrollSlip[] = [];

      for (const emp of activeEmployees) {
        const exists = prev.payrollSlips.some(
          (s) => s.employeeId === emp.id && s.periodMonth === periodMonth
        );
        if (exists) continue;

        const matchAttendance = prev.attendanceRecords.filter((r) => {
          if (r.date.slice(0, 7) !== periodMonth) return false;
          if (emp.authUserId && r.userId === emp.authUserId) return true;
          return r.employeeName.trim().toLowerCase() === emp.fullName.trim().toLowerCase();
        });
        const presentDays = new Set(matchAttendance.map((r) => r.date)).size;
        const lateCount = matchAttendance.filter((r) =>
          Boolean(r.isLate || r.status === 'Terlambat')
        ).length;

        const overtimeHours = prev.overtimeRequests
          .filter((o) => {
            if (o.status !== 'Disetujui' || o.date.slice(0, 7) !== periodMonth) return false;
            if (emp.authUserId && o.userId === emp.authUserId) return true;
            return o.employeeName.trim().toLowerCase() === emp.fullName.trim().toLowerCase();
          })
          .reduce((sum, o) => sum + o.durationHours, 0);

        const overtimePay = Math.round(overtimeHours * prev.hrShiftSettings.overtimeHourlyRate);

        const kpiCashbackBonus = prev.kpiCashbackClaims
          .filter((c) => {
            if (c.status !== 'Dicairkan Finance') return false;
            const monthKey = (c.financeDisbursedAt || c.createdAt).slice(0, 7);
            if (monthKey !== periodMonth) return false;
            if (emp.authUserId && c.userId === emp.authUserId) return true;
            return c.userName.trim().toLowerCase() === emp.fullName.trim().toLowerCase();
          })
          .reduce((sum, c) => sum + c.totalRupiah, 0);

        const netSalary = Math.max(
          0,
          emp.baseSalary + emp.allowance + overtimePay + kpiCashbackBonus
        );

        const slipNumber = generateNextSequenceNumber(
          `PAY-${periodMonth.replace('-', '')}-`,
          [
            ...prev.payrollSlips.map((s) => s.slipNumber),
            ...newSlips.map((s) => s.slipNumber),
          ],
          3
        );
        newSlips.push({
          id: generateId('pay'),
          slipNumber,
          periodMonth,
          employeeId: emp.id,
          authUserId: emp.authUserId,
          nip: emp.nip,
          employeeName: emp.fullName,
          division: emp.division,
          roleTitle: emp.roleTitle,
          bankInfo: emp.bankInfo,
          presentDays,
          lateCount,
          overtimeHours,
          baseSalary: emp.baseSalary,
          allowance: emp.allowance,
          overtimePay,
          kpiCashbackBonus,
          deductions: 0,
          netSalary,
          status: 'Draft',
          notes: '',
          releasedAt: '',
          releasedBy: '',
          createdAt: now,
          updatedAt: now,
        });
      }

      createdCount = newSlips.length;
      if (newSlips.length === 0) return prev;
      return {
        ...prev,
        payrollSlips: [...newSlips, ...prev.payrollSlips],
      };
    });

    if (createdCount > 0) {
      void postAuditEvent({
        action: 'CREATE',
        module: 'HRIS & Absensi',
        targetLabel: `Payroll ${periodMonth}`,
        detail: `Membuat ${createdCount} draft slip gaji periode ${periodMonth}.`,
      });
    }
  };

  const handleUpdatePayrollStatus = (
    slipId: string,
    status: PayrollSlip['status'],
    bankAccountId?: string | null
  ) => {
    if (!currentUser) return;
    if (status === 'Dirilis (Lunas)' && !canReleasePayroll(currentUser.role)) return;
    if (status === 'Siap Bayar (HR)' && !canManagePayroll(currentUser.role)) return;

    const target = vault.payrollSlips.find((s) => s.id === slipId);
    if (!target) return;
    const now = new Date().toISOString();
    const todayDate = now.slice(0, 10);

    persistVault((prev) => {
      const liveSlip = prev.payrollSlips.find((s) => s.id === slipId);
      if (!liveSlip) return prev;

      const shouldPostLedger =
        status === 'Dirilis (Lunas)' &&
        liveSlip.status !== 'Dirilis (Lunas)' &&
        liveSlip.netSalary > 0 &&
        !prev.financeTransactions.some(
          (tx) =>
            tx.recordNumber.startsWith('KAS-PAY-') &&
            (tx.title.includes(liveSlip.slipNumber) || tx.notes.includes(liveSlip.slipNumber))
        );

      let extraTransactions: FinanceTransaction[] = [];
      if (shouldPostLedger) {
        const resolvedBankAccountId =
          bankAccountId !== undefined
            ? bankAccountId
            : prev.financeAccounts.find((a) => a.isActive && a.isDefault)?.id ??
              prev.financeAccounts.find((a) => a.isActive)?.id ??
              null;
        extraTransactions = [
          {
            id: generateId('fin'),
            recordNumber: generateNextSequenceNumber(
              'KAS-PAY-',
              prev.financeTransactions.map((t) => t.recordNumber)
            ),
            transactionDate: todayDate,
            type: 'Operasional Umum',
            category: 'Lainnya',
            title: `Payroll ${liveSlip.periodMonth} · ${liveSlip.employeeName} (${liveSlip.slipNumber})`,
            companyId: null,
            branchId: null,
            linkedProjectId: null,
            linkedMaintenanceId: null,
            linkedReportId: null,
            picOrTechnician: liveSlip.employeeName,
            isBillableToClient: false,
            paymentStatus: 'Lunas',
            paymentMethod: 'Transfer Bank',
            bankAccountId: resolvedBankAccountId,
            items: [
              {
                id: generateId('fl'),
                description: `Take-Home Pay ${liveSlip.slipNumber} (${liveSlip.periodMonth})`,
                qty: 1,
                unitAmount: liveSlip.netSalary,
              },
            ],
            totalAmount: liveSlip.netSalary,
            notes: `Pencairan gaji ${liveSlip.slipNumber} (${liveSlip.nip} · ${liveSlip.division}) dirilis oleh ${currentUser.name}.`,
            createdAt: now,
            updatedAt: now,
          },
        ];
      }

      return {
        ...prev,
        financeTransactions: [...extraTransactions, ...prev.financeTransactions],
        payrollSlips: prev.payrollSlips.map((s) =>
          s.id === slipId
            ? {
                ...s,
                status,
                releasedAt: status === 'Dirilis (Lunas)' ? now : s.releasedAt,
                releasedBy: status === 'Dirilis (Lunas)' ? currentUser.name : s.releasedBy,
                updatedAt: now,
              }
            : s
        ),
      };
    });

    void postAuditEvent({
      action: 'APPROVE',
      module: 'HRIS & Absensi',
      targetLabel: target.slipNumber,
      detail: `Status slip gaji ${target.slipNumber} (${target.employeeName}) diubah menjadi "${status}".`,
    });
  };

  const handleEditPayrollDeduction = (slipId: string, deductions: number, notes: string) => {
    if (!currentUser || !canManagePayroll(currentUser.role)) return;
    const now = new Date().toISOString();
    persistVault((prev) => ({
      ...prev,
      payrollSlips: prev.payrollSlips.map((s) =>
        s.id === slipId
          ? {
              ...s,
              deductions,
              notes,
              netSalary: Math.max(
                0,
                s.baseSalary + s.allowance + s.overtimePay + s.kpiCashbackBonus - deductions
              ),
              updatedAt: now,
            }
          : s
      ),
    }));
  };

  const handleSaveEmployeeContract = (
    data: Omit<EmployeeContractDoc, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canManageHrPolicies(currentUser.role)) return;
    const now = new Date().toISOString();
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        employeeContracts: prev.employeeContracts.map((c) =>
          c.id === existingId ? { ...c, ...data, updatedAt: now } : c
        ),
      }));
    } else {
      const created: EmployeeContractDoc = {
        ...data,
        id: generateId('econt'),
        createdAt: now,
        updatedAt: now,
      };
      persistVault((prev) => ({
        ...prev,
        employeeContracts: [created, ...prev.employeeContracts],
      }));
    }
    void postAuditEvent({
      action: existingId ? 'UPDATE' : 'CREATE',
      module: 'HRIS & Absensi',
      targetLabel: data.docNumber || data.title,
      detail: `${existingId ? 'Memperbarui' : 'Menambahkan'} dokumen kontrak "${data.title}" (${data.employeeName}).`,
    });
  };

  const handleDeleteEmployeeContract = (id: string) => {
    if (!currentUser || !canManageHrPolicies(currentUser.role)) return;
    const target = vault.employeeContracts.find((c) => c.id === id);
    persistVault((prev) => ({
      ...prev,
      employeeContracts: prev.employeeContracts.filter((c) => c.id !== id),
    }));
    void postAuditEvent({
      action: 'DELETE',
      module: 'HRIS & Absensi',
      targetLabel: target?.docNumber ?? id,
      detail: `Menghapus dokumen kontrak "${target?.title ?? id}".`,
    });
  };

  const handlePublishHrAnnouncement = (payload: {
    title: string;
    category: HrAnnouncementCategory;
    content: string;
    isPinned: boolean;
  }) => {
    if (!currentUser || !canManageHrPolicies(currentUser.role)) return;
    const now = new Date().toISOString();
    const created: HrAnnouncement = {
      id: generateId('hrann'),
      title: payload.title,
      category: payload.category,
      content: payload.content,
      publishDate: now.slice(0, 10),
      authorName: currentUser.name,
      isPinned: payload.isPinned,
      createdAt: now,
    };
    persistVault((prev) => ({
      ...prev,
      hrAnnouncements: [created, ...prev.hrAnnouncements],
    }));
    void postAuditEvent({
      action: 'CREATE',
      module: 'HRIS & Absensi',
      targetLabel: payload.title,
      detail: `Menerbitkan pengumuman HR "${payload.title}" (${payload.category}).`,
    });
  };

  const handleDeleteHrAnnouncement = (id: string) => {
    if (!currentUser || !canManageHrPolicies(currentUser.role)) return;
    persistVault((prev) => ({
      ...prev,
      hrAnnouncements: prev.hrAnnouncements.filter((a) => a.id !== id),
    }));
  };

  // 4G. Managed Service & Kontrak Layanan SKT CRUD + Cross-Module Actions
  const handleSaveManagedService = (
    data: Omit<ManagedServiceContract, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canCreateEditManagedServices(currentUser.role)) return;
    const now = new Date().toISOString();
    const resolvedStatus = resolveManagedContractStatus({
      status: data.status,
      endDate: data.endDate,
      reminderDaysBeforeExpiry: data.reminderDaysBeforeExpiry,
    });

    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        managedServiceContracts: prev.managedServiceContracts.map((mc) =>
          mc.id === existingId
            ? {
                ...mc,
                ...data,
                status: resolvedStatus,
                updatedAt: now,
              }
            : mc
        ),
      }));
      void postAuditEvent({
        action: 'UPDATE',
        module: 'Managed Service SKT',
        targetLabel: data.contractNumber,
        detail: `Memperbarui kontrak Managed Service "${data.contractNumber} · ${data.title}".`,
        companyId: data.companyId,
      });
    } else {
      const resolvedNum = resolveUniqueSktDocumentNumber(
        'MSP',
        data.contractNumber,
        data.startDate || now.slice(0, 10),
        vault.managedServiceContracts.map((m) => m.contractNumber)
      );
      const created: ManagedServiceContract = {
        ...data,
        contractNumber: resolvedNum,
        status: resolvedStatus,
        id: generateId('msc'),
        createdAt: now,
        updatedAt: now,
      };
      persistVault((prev) => ({
        ...prev,
        managedServiceContracts: [created, ...prev.managedServiceContracts],
      }));
      void postAuditEvent({
        action: 'CREATE',
        module: 'Managed Service SKT',
        targetLabel: created.contractNumber,
        detail: `Menerbitkan kontrak Managed Service baru "${created.contractNumber} · ${created.title}".`,
        companyId: created.companyId,
      });
    }

    setEditingManagedContract(null);
    setRenewingManagedContract(null);
    setActivePage('managed_services');
  };

  const handleDeleteManagedService = (contractId: string) => {
    if (!currentUser || !canCreateEditManagedServices(currentUser.role)) return;
    const target = vault.managedServiceContracts.find((m) => m.id === contractId);
    persistVault((prev) => ({
      ...prev,
      managedServiceContracts: prev.managedServiceContracts.filter((m) => m.id !== contractId),
      helpdeskTickets: prev.helpdeskTickets.map((t) =>
        t.managedContractId === contractId ? { ...t, managedContractId: null } : t
      ),
    }));
    void postAuditEvent({
      action: 'DELETE',
      module: 'Managed Service SKT',
      targetLabel: target?.contractNumber ?? contractId,
      detail: `Menghapus kontrak Managed Service "${target?.contractNumber ?? contractId}".`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleOpenRenewManagedService = (contract: ManagedServiceContract) => {
    if (!currentUser || !canCreateEditManagedServices(currentUser.role)) return;
    setEditingManagedContract(null);
    setRenewingManagedContract(contract);
    setGlpiFormKey((k) => k + 1);
    setActivePage('add_managed_service');
  };

  const handleMarkManagedVisitDone = (contractId: string, visitId: string) => {
    if (!currentUser || !canUpdateManagedServiceOperations(currentUser.role)) return;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    persistVault((prev) => ({
      ...prev,
      managedServiceContracts: prev.managedServiceContracts.map((mc) =>
        mc.id === contractId
          ? {
              ...mc,
              visitSchedules: mc.visitSchedules.map((v) =>
                v.id === visitId
                  ? {
                      ...v,
                      status: 'Selesai' as const,
                      completedAt: v.completedAt || today,
                      assignedTechnician: v.assignedTechnician || currentUser.name,
                    }
                  : v
              ),
              updatedAt: now,
            }
          : mc
      ),
    }));
  };

  const handlePatchManagedService = (
    contractId: string,
    patch: Partial<ManagedServiceContract>
  ) => {
    if (!currentUser) return;
    const canEdit = canCreateEditManagedServices(currentUser.role);
    const canOps = canUpdateManagedServiceOperations(currentUser.role);
    const canCost = canSeeProductCatalogCost(currentUser.role);
    if (!canEdit && !canOps) return;

    const now = new Date().toISOString();
    persistVault((prev) => ({
      ...prev,
      managedServiceContracts: prev.managedServiceContracts.map((mc) => {
        if (mc.id !== contractId) return mc;
        const safePatch: Partial<ManagedServiceContract> = { ...patch };

        // Only roles with catalog cost access and edit rights can change base vendor cost
        if ('vendorCostEstimate' in safePatch && !(canEdit && canCost)) {
          delete safePatch.vendorCostEstimate;
        }

        // Preserve existing vendorCost values when role cannot see/edit margin
        if (safePatch.digitalAssets && !canCost) {
          const prevCostById = new Map(
            (mc.digitalAssets || []).map((a) => [a.id, a.vendorCost])
          );
          safePatch.digitalAssets = safePatch.digitalAssets.map((a) => ({
            ...a,
            vendorCost: prevCostById.get(a.id) ?? 0,
          }));
        }

        return { ...mc, ...safePatch, updatedAt: now };
      }),
    }));
  };

  const handleOpenMaintenanceFromVisit = (
    contract: ManagedServiceContract,
    visit: ManagedServiceVisitSchedule
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_maintenance')) return;
    setReturnPageAfterEdit('managed_services');
    setEditingMaintenance(null);
    setMaintenancePrefill({
      companyId: contract.companyId,
      assetEntryId: contract.technicalSpecs.managedAssetIds[0] ?? null,
      managedContractId: contract.id,
      managedVisitId: visit.id,
      title: `${visit.visitType}: ${contract.title} (${visit.visitNumber})`,
      maintenanceType:
        visit.visitType === 'Preventive Maintenance On-Site'
          ? 'Preventif'
          : 'Korektif / Perbaikan',
      status: 'Proses',
      scheduledDate: visit.scheduledDate,
      technician: visit.assignedTechnician || contract.assignedLead,
      diagnosis: `Pelaksanaan jadwal kontrak ${contract.contractNumber} (${visit.visitNumber} · ${visit.deliveryMode}).`,
    });
    setGlpiFormKey((k) => k + 1);
    setActivePage('add_maintenance');
  };

  const handleOpenBaitFromVisit = (
    contract: ManagedServiceContract,
    visit: ManagedServiceVisitSchedule
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_service_report')) return;
    const today = getLocalDateIso();
    const workDate = visit.completedAt || visit.scheduledDate || today;
    setReturnPageAfterEdit('managed_services');
    setEditingServiceReport(null);
    setServiceReportDraftPrefill({
      title: `Berita Acara ${visit.visitType} — ${contract.title} (${visit.visitNumber})`,
      sourceType: 'Layanan Reguler / On-Site',
      linkedProjectId: null,
      linkedMaintenanceId: visit.linkedMaintenanceId ?? null,
      linkedManagedContractId: contract.id,
      linkedManagedVisitId: visit.id,
      companyId: contract.companyId,
      branchId: contract.branchId,
      clientPic: contract.clientPic,
      technician: visit.assignedTechnician || contract.assignedLead,
      workStartDate: visit.scheduledDate || workDate,
      workEndDate: workDate,
      serviceWarrantyMonths: 1,
      serviceWarrantyExpiry: addMonthsToIsoDate(workDate, 1),
      assetEntryIds: contract.technicalSpecs.managedAssetIds,
      manualAssetLabels: [],
      workSummary: `Pemeliharaan berkala kontrak ${contract.contractNumber} (${contract.serviceCategory}) · Agenda ${visit.visitNumber} (${visit.deliveryMode}).`,
      activities: [],
      usedParts: [],
    });
    setGlpiFormKey((k) => k + 1);
    setActivePage('add_service_report');
  };

  const handleCreateInvoiceFromManagedPeriod = (
    contract: ManagedServiceContract,
    period: ManagedServiceBillingPeriod
  ) => {
    if (!currentUser || !canConvertManagedBillingToInvoice(currentUser.role)) return;
    const cmp = vault.companies.find((c) => c.id === contract.companyId);
    const items: ClientInvoiceLineItem[] =
      contract.catalogLineItems.length > 0
        ? contract.catalogLineItems.map((it) => ({
            id: generateId('cili'),
            catalogItemId: it.catalogItemId,
            linkedSparePartId: null,
            itemType: 'Jasa / Layanan',
            itemCode: it.sku || 'SKT-MSP-001',
            productName: it.name,
            description: `${contract.contractNumber} · ${period.periodLabel}${it.notes ? ` — ${it.notes}` : ''}`,
            qty: it.qty,
            unit: it.unit || 'Paket',
            unitPrice: it.unitPrice,
          }))
        : [
            {
              id: generateId('cili'),
              catalogItemId: null,
              linkedSparePartId: null,
              itemType: 'Jasa / Layanan',
              itemCode: 'SKT-MSP-001',
              productName: contract.title,
              description: `${contract.serviceCategory} (${contract.contractNumber}) · ${period.periodLabel}`,
              qty: 1,
              unit: contract.billingCycle,
              unitPrice: contract.recurringFee,
            },
          ];

    setReturnPageAfterEdit('managed_services');
    setEditingInvoice(null);
    setInvoicePrefillDraft({
      companyId: contract.companyId,
      branchId: contract.branchId,
      clientPic: contract.clientPic || cmp?.picName || '',
      clientPhone: contract.clientPhone || cmp?.picContact || '',
      quotationId: null,
      linkedProjectId: null,
      linkedReportId: null,
      linkedManagedContractId: contract.id,
      linkedBillingPeriodId: period.id,
      title: `Tagihan Managed Service: ${contract.title} (${period.periodLabel})`,
      items,
      discountAmount: 0,
      handlingFee: 0,
      taxPercent: contract.taxPercent,
      pphPercent: 0,
      terminLabel: period.periodLabel.toUpperCase(),
      termsAndConditions: contract.termsAndConditions,
      notes: `Diterbitkan otomatis dari jadwal tagihan Kontrak Managed Service ${contract.contractNumber} (${period.periodLabel}).`,
    });
    setGlpiFormKey((k) => k + 1);
    setActivePage('add_invoice');
  };

  const handleCreateTicketFromManagedContract = (contract: ManagedServiceContract) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_ticket')) return;
    if (contract.companyId) setActiveCompanyId(contract.companyId);
    openGlpiAddPage('add_ticket', { managedContractId: contract.id });
  };

  // 4c. Digital Signatures & Company Stamp Handlers
  const handleSaveUserSignature = (sig: UserSignatureProfile | null) => {
    if (!currentUser) return;
    persistVault((prev) => {
      const filtered = prev.userSignatures.filter((item) => item.userId !== currentUser.id);
      return {
        ...prev,
        userSignatures: sig ? [sig, ...filtered] : filtered,
      };
    });
    void postAuditEvent({
      action: 'UPDATE',
      module: 'HRIS & Absensi',
      targetLabel: currentUser.name,
      detail: sig
        ? 'Menyimpan tanda tangan digital pribadi (ESS).'
        : 'Menghapus tanda tangan digital pribadi (ESS).',
    });
  };

  const handleSaveCompanySignatureConfig = (nextConfig: CompanySignatureConfig) => {
    if (!currentUser || !canManageCompanySignatures(currentUser.role)) return;
    const updated: CompanySignatureConfig = {
      ...nextConfig,
      updatedAt: new Date().toISOString(),
    };
    persistVault((prev) => ({
      ...prev,
      companySignatureConfig: updated,
    }));
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Sistem',
      targetLabel: 'TTD & Stempel Perusahaan',
      detail: `Memperbarui konfigurasi TTD resmi & stempel (${updated.directorName}, mode: ${updated.renderMode}).`,
    });
  };

  const handleSignServiceReport = (
    reportId: string,
    slot: 'sktSignature' | 'clientSignature',
    stamp: DigitalSignatureStamp
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'service_reports')) return;
    const now = new Date().toISOString();
    const target = vault.serviceReports.find((r) => r.id === reportId);
    persistVault((prev) => ({
      ...prev,
      serviceReports: prev.serviceReports.map((r) =>
        r.id === reportId ? { ...r, [slot]: stamp, updatedAt: now } : r
      ),
    }));
    void postAuditEvent({
      action: 'UPDATE',
      module: 'TTD Digital & Dokumen',
      targetLabel: target?.reportNumber ?? reportId,
      detail: `Penandatanganan digital (${slot === 'sktSignature' ? 'Tim SKT' : 'Pihak Klien'}) oleh ${stamp.signerName}.`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleSignDeviceHandover = (
    handoverId: string,
    slot:
      | 'pickupClientSignature'
      | 'pickupTechSignature'
      | 'returnTechSignature'
      | 'returnClientSignature',
    stamp: DigitalSignatureStamp
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'device_handovers')) return;
    const now = new Date().toISOString();
    const target = vault.deviceHandovers.find((h) => h.id === handoverId);
    persistVault((prev) => ({
      ...prev,
      deviceHandovers: prev.deviceHandovers.map((h) =>
        h.id === handoverId ? { ...h, [slot]: stamp, updatedAt: now } : h
      ),
    }));
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Serah Terima Unit',
      targetLabel: target?.handoverNumber ?? handoverId,
      detail: `TTD digital serah terima unit (${slot}) oleh ${stamp.signerName}.`,
      companyId: target?.companyId ?? null,
    });
  };

  // 4d. Third-Party Services (Mitra Jasa & SPK Work Order) CRUD
  const handleSaveThirdPartyPartner = (
    data: Omit<ThirdPartyPartner, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canManageThirdPartyServices(currentUser.role)) return;
    const now = new Date().toISOString();
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        thirdPartyPartners: prev.thirdPartyPartners.map((p) =>
          p.id === existingId ? { ...p, ...data, updatedAt: now } : p
        ),
      }));
    } else {
      const created: ThirdPartyPartner = {
        ...data,
        id: generateId('tpp'),
        createdAt: now,
        updatedAt: now,
      };
      persistVault((prev) => ({
        ...prev,
        thirdPartyPartners: [created, ...prev.thirdPartyPartners],
      }));
    }
    void postAuditEvent({
      action: existingId ? 'UPDATE' : 'CREATE',
      module: 'Layanan Pihak Ketiga',
      targetLabel: `${data.partnerCode} · ${data.name}`,
      detail: `${existingId ? 'Memperbarui' : 'Menambahkan'} data mitra pihak ketiga "${data.name}".`,
    });
  };

  const handleDeleteThirdPartyPartner = (partnerId: string) => {
    if (!currentUser || !canManageThirdPartyServices(currentUser.role)) return;
    const target = vault.thirdPartyPartners.find((p) => p.id === partnerId);
    persistVault((prev) => ({
      ...prev,
      thirdPartyPartners: prev.thirdPartyPartners.filter((p) => p.id !== partnerId),
      thirdPartyWorkOrders: prev.thirdPartyWorkOrders.map((wo) =>
        wo.partnerId === partnerId ? { ...wo, partnerId: null } : wo
      ),
    }));
    void postAuditEvent({
      action: 'DELETE',
      module: 'Layanan Pihak Ketiga',
      targetLabel: target?.name ?? partnerId,
      detail: `Menghapus data mitra pihak ketiga "${target?.name ?? partnerId}".`,
    });
  };

  const handleSaveThirdPartyWorkOrder = (
    data: Omit<ThirdPartyWorkOrder, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canManageThirdPartyServices(currentUser.role)) return;
    const now = new Date().toISOString();
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        thirdPartyWorkOrders: prev.thirdPartyWorkOrders.map((wo) =>
          wo.id === existingId ? { ...wo, ...data, updatedAt: now } : wo
        ),
      }));
      void postAuditEvent({
        action: 'UPDATE',
        module: 'Layanan Pihak Ketiga',
        targetLabel: data.spkNumber,
        detail: `Memperbarui SPK mitra ${data.spkNumber} ("${data.title}").`,
        companyId: data.companyId,
      });
    } else {
      const uniqueSpkNumber = resolveUniqueSktDocumentNumber(
        'SPK',
        data.spkNumber,
        data.issueDate || getLocalDateIso(),
        vault.thirdPartyWorkOrders.map((w) => w.spkNumber),
        1
      );
      const created: ThirdPartyWorkOrder = {
        ...data,
        spkNumber: uniqueSpkNumber,
        id: generateId('tpwo'),
        createdAt: now,
        updatedAt: now,
      };
      persistVault((prev) => ({
        ...prev,
        thirdPartyWorkOrders: [created, ...prev.thirdPartyWorkOrders],
      }));
      void postAuditEvent({
        action: 'CREATE',
        module: 'Layanan Pihak Ketiga',
        targetLabel: created.spkNumber,
        detail: `Menerbitkan SPK pihak ketiga baru ${created.spkNumber} ke ${created.partnerName} senilai Rp ${created.totalCost.toLocaleString('id-ID')}.`,
        companyId: created.companyId,
      });
    }
    setEditingThirdPartyWo(null);
    setActivePage('third_party_services');
  };

  const handleDeleteThirdPartyWorkOrder = (woId: string) => {
    if (!currentUser || !canManageThirdPartyServices(currentUser.role)) return;
    const target = vault.thirdPartyWorkOrders.find((wo) => wo.id === woId);
    persistVault((prev) => ({
      ...prev,
      thirdPartyWorkOrders: prev.thirdPartyWorkOrders.filter((wo) => wo.id !== woId),
    }));
    void postAuditEvent({
      action: 'DELETE',
      module: 'Layanan Pihak Ketiga',
      targetLabel: target?.spkNumber ?? woId,
      detail: `Menghapus SPK mitra ${target?.spkNumber ?? woId}.`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleUpdateThirdPartyStatus = (
    woId: string,
    status: ThirdPartyWorkOrderStatus,
    progressPercent?: number
  ) => {
    if (!currentUser || !canManageThirdPartyServices(currentUser.role)) return;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const target = vault.thirdPartyWorkOrders.find((wo) => wo.id === woId);
    persistVault((prev) => ({
      ...prev,
      thirdPartyWorkOrders: prev.thirdPartyWorkOrders.map((wo) => {
        if (wo.id !== woId) return wo;
        const nextProgress =
          progressPercent !== undefined
            ? progressPercent
            : status === 'Selesai'
              ? 100
              : wo.progressPercent;
        const actualCompletionDate =
          status === 'Selesai' && !wo.actualCompletionDate
            ? today
            : wo.actualCompletionDate;
        const warrantyExpiry =
          status === 'Selesai' && wo.warrantyMonths > 0 && !wo.warrantyExpiry
            ? addMonthsToIsoDate(actualCompletionDate || today, wo.warrantyMonths)
            : wo.warrantyExpiry;
        return {
          ...wo,
          status,
          progressPercent: nextProgress,
          actualCompletionDate,
          warrantyExpiry,
          updatedAt: now,
        };
      }),
    }));
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Layanan Pihak Ketiga',
      targetLabel: target?.spkNumber ?? woId,
      detail: `Status SPK ${target?.spkNumber ?? woId} diubah menjadi "${status}".`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleUpdateThirdPartyProgress = (woId: string, progressPercent: number) => {
    if (!currentUser || !canManageThirdPartyServices(currentUser.role)) return;
    const now = new Date().toISOString();
    const clamped = Math.max(0, Math.min(100, Math.round(progressPercent)));
    persistVault((prev) => ({
      ...prev,
      thirdPartyWorkOrders: prev.thirdPartyWorkOrders.map((wo) =>
        wo.id === woId ? { ...wo, progressPercent: clamped, updatedAt: now } : wo
      ),
    }));
  };

  const handleSignThirdPartyWorkOrder = (
    woId: string,
    slot: 'sktSignature' | 'partnerSignature',
    stamp: DigitalSignatureStamp
  ) => {
    if (!currentUser || !canManageThirdPartyServices(currentUser.role)) return;
    const now = new Date().toISOString();
    const target = vault.thirdPartyWorkOrders.find((wo) => wo.id === woId);
    persistVault((prev) => ({
      ...prev,
      thirdPartyWorkOrders: prev.thirdPartyWorkOrders.map((wo) =>
        wo.id === woId ? { ...wo, [slot]: stamp, updatedAt: now } : wo
      ),
    }));
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Layanan Pihak Ketiga',
      targetLabel: target?.spkNumber ?? woId,
      detail: `Penandatanganan SPK ${target?.spkNumber ?? woId} (${slot === 'sktSignature' ? 'Pihak SKT' : 'Mitra'}) oleh ${stamp.signerName}.`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleConvertThirdPartyToPayable = (wo: ThirdPartyWorkOrder) => {
    if (!currentUser || !canConvertThirdPartyToAp(currentUser.role)) return;
    if (wo.linkedPayableId) return;
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const dueDate = wo.targetCompletionDate || addMonthsToIsoDate(today, 1);
    const apId = generateId('ap');
    let createdApNumber = '';

    persistVault((prev) => {
      createdApNumber = generateNextSequenceNumber(
        `AP-${new Date().getFullYear()}-`,
        prev.supplierPayables.map((p) => p.payableNumber),
        3
      );
      const newPayable: SupplierPayable = {
        id: apId,
        payableNumber: createdApNumber,
        supplierId: null,
        supplierName: wo.partnerName || 'Mitra Pihak Ketiga',
        supplierInvoiceNo: wo.spkNumber,
        billDate: today,
        dueDate,
        category: 'Subkon / Pihak Ketiga',
        description: `SPK Mitra ${wo.spkNumber} · ${wo.title}`,
        linkedInboundId: null,
        linkedPrId: null,
        linkedWorkOrderId: wo.id,
        linkedSpkNumber: wo.spkNumber,
        subtotal: wo.subtotalCost,
        taxPercent: wo.taxPercent,
        taxAmount: wo.taxAmount,
        totalAmount: wo.totalCost,
        paidAmount: 0,
        status: dueDate < today ? 'Jatuh Tempo' : 'Belum Lunas',
        payments: [],
        notes: `Konversi otomatis dari Layanan Pihak Ketiga (${wo.category})${wo.pphNote ? ` · ${wo.pphNote}` : ''}.`,
        createdBy: currentUser.name,
        createdAt: now,
        updatedAt: now,
      };
      return {
        ...prev,
        supplierPayables: [newPayable, ...prev.supplierPayables],
        thirdPartyWorkOrders: prev.thirdPartyWorkOrders.map((item) =>
          item.id === wo.id
            ? {
                ...item,
                linkedPayableId: apId,
                linkedPayableNumber: createdApNumber,
                updatedAt: now,
              }
            : item
        ),
      };
    });

    void postAuditEvent({
      action: 'CREATE',
      module: 'Finance & BOP',
      targetLabel: createdApNumber || wo.spkNumber,
      detail: `Mengonversi SPK ${wo.spkNumber} (${wo.partnerName}) menjadi Hutang Supplier (AP) ${createdApNumber} senilai Rp ${wo.totalCost.toLocaleString('id-ID')}.`,
      companyId: wo.companyId,
    });
  };

  // 5. Vendor Contract CRUD
  const handleSaveContract = (
    data: Omit<VendorContract, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_contract')) return;
    const now = new Date().toISOString();
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        vendorContracts: prev.vendorContracts.map((c) =>
          c.id === existingId ? { ...c, ...data, updatedAt: now } : c
        ),
      }));
    } else {
      const created: VendorContract = {
        ...data,
        id: generateId('ctr'),
        createdAt: now,
        updatedAt: now,
      };
      persistVault((prev) => ({
        ...prev,
        vendorContracts: [created, ...prev.vendorContracts],
      }));
    }
    setEditingContract(null);
    setActivePage('hd_contracts');
  };

  const handleDeleteContract = (contractId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_contract')) return;
    persistVault((prev) => ({
      ...prev,
      vendorContracts: prev.vendorContracts.filter((c) => c.id !== contractId),
      helpdeskTickets: prev.helpdeskTickets.map((t) =>
        t.contractId === contractId ? { ...t, contractId: null } : t
      ),
    }));
  };

  // 6. Helpdesk Ticket & Knowledge Base CRUD
  const handleSaveTicket = (
    data: Omit<HelpdeskTicket, 'id' | 'ticketNumber' | 'updates' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_ticket')) return;
    const now = new Date().toISOString();
    if (existingId) {
      const prevTicket = vault.helpdeskTickets.find((t) => t.id === existingId);
      const isClosingNow =
        (data.status === 'Selesai' || data.status === 'Ditutup') &&
        prevTicket?.status !== 'Selesai' &&
        prevTicket?.status !== 'Ditutup';
      const kpiAward =
        isClosingNow && prevTicket
          ? buildAutoKpiTransaction(
              'resolve_ticket',
              existingId,
              prevTicket.ticketNumber
            )
          : null;

      persistVault((prev) => {
        const canAppendKpi =
          kpiAward &&
          !prev.kpiPointTransactions.some(
            (t) =>
              t.sourceEntityId === kpiAward.sourceEntityId &&
              t.ruleKey === kpiAward.ruleKey
          );
        return {
          ...prev,
          helpdeskTickets: prev.helpdeskTickets.map((t) =>
            t.id === existingId ? { ...t, ...data, updatedAt: now } : t
          ),
          kpiPointTransactions: canAppendKpi
            ? [kpiAward, ...prev.kpiPointTransactions]
            : prev.kpiPointTransactions,
        };
      });
      if (kpiAward) {
        notifyKpiAward(kpiAward);
      }
      void postAuditEvent({
        action: 'UPDATE',
        module: 'Helpdesk & SLA',
        targetLabel: data.title,
        detail: `Memperbarui tiket helpdesk "${data.title}".`,
        companyId: data.companyId,
      });
    } else {
      const year = new Date().getFullYear();
      const newTicketId = generateId('tkt');
      const provisionalNumber = generateNextSequenceNumber(
        `TKT-${year}-`,
        vault.helpdeskTickets.map((t) => t.ticketNumber),
        3
      );
      const isClosedOnCreate = data.status === 'Selesai' || data.status === 'Ditutup';
      const kpiAward = isClosedOnCreate
        ? buildAutoKpiTransaction('resolve_ticket', newTicketId, provisionalNumber)
        : null;

      persistVault((prev) => {
        const nextTicketNumber = generateNextSequenceNumber(
          `TKT-${year}-`,
          prev.helpdeskTickets.map((t) => t.ticketNumber),
          3
        );
        const created: HelpdeskTicket = {
          ...data,
          id: newTicketId,
          ticketNumber: nextTicketNumber,
          updates: [
            {
              id: generateId('upd'),
              author: data.requesterName || 'Pemohon',
              message: `Tiket dibuat (${data.category}) · Prioritas ${data.priority}.`,
              timestamp: now,
            },
          ],
          createdAt: now,
          updatedAt: now,
        };
        const canAppendKpi =
          kpiAward &&
          !prev.kpiPointTransactions.some(
            (t) =>
              t.sourceEntityId === kpiAward.sourceEntityId &&
              t.ruleKey === kpiAward.ruleKey
          );
        return {
          ...prev,
          helpdeskTickets: [created, ...prev.helpdeskTickets],
          kpiPointTransactions: canAppendKpi
            ? [kpiAward, ...prev.kpiPointTransactions]
            : prev.kpiPointTransactions,
        };
      });
      if (kpiAward) {
        notifyKpiAward(kpiAward);
      }
      void postAuditEvent({
        action: 'CREATE',
        module: 'Helpdesk & SLA',
        targetLabel: data.title,
        detail: `Membuat tiket helpdesk baru "${data.title}".`,
        companyId: data.companyId,
      });
    }
    setEditingTicket(null);
    setDefaultTicketContractId(null);
    setDefaultTicketManagedContractId(null);
    setActivePage(
      returnPageAfterEdit === 'hd_board'
        ? 'hd_board'
        : returnPageAfterEdit === 'managed_services'
          ? 'managed_services'
          : 'hd_tickets'
    );
  };

  const handleDeleteTicket = (ticketId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_ticket')) return;
    const target = vault.helpdeskTickets.find((t) => t.id === ticketId);
    persistVault((prev) => ({
      ...prev,
      helpdeskTickets: prev.helpdeskTickets.filter((t) => t.id !== ticketId),
    }));
    void postAuditEvent({
      action: 'DELETE',
      module: 'Helpdesk & SLA',
      targetLabel: target?.ticketNumber ?? ticketId,
      detail: `Menghapus tiket helpdesk "${target?.ticketNumber ?? ticketId}".`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleChangeTicketStatus = (ticketId: string, status: TicketStatus) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_ticket')) return;
    const now = new Date().toISOString();
    const target = vault.helpdeskTickets.find((t) => t.id === ticketId);
    const isResolvingNow =
      (status === 'Selesai' || status === 'Ditutup') &&
      target &&
      target.status !== 'Selesai' &&
      target.status !== 'Ditutup';
    const kpiAward = isResolvingNow
      ? buildAutoKpiTransaction('resolve_ticket', target.id, target.ticketNumber)
      : null;

    persistVault((prev) => {
      const canAppendKpi =
        kpiAward &&
        !prev.kpiPointTransactions.some(
          (t) =>
            t.sourceEntityId === kpiAward.sourceEntityId &&
            t.ruleKey === kpiAward.ruleKey
        );
      return {
        ...prev,
        helpdeskTickets: prev.helpdeskTickets.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                status,
                updates: [
                  ...t.updates,
                  {
                    id: generateId('upd'),
                    author: currentUser ? currentUser.name : 'Sistem Helpdesk',
                    message: `Status tiket diperbarui menjadi "${status}".`,
                    timestamp: now,
                  },
                ],
                updatedAt: now,
              }
            : t
        ),
        kpiPointTransactions: canAppendKpi
          ? [kpiAward, ...prev.kpiPointTransactions]
          : prev.kpiPointTransactions,
      };
    });
    if (kpiAward) {
      notifyKpiAward(kpiAward);
    }
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Helpdesk & SLA',
      targetLabel: target?.ticketNumber ?? ticketId,
      detail: `Status tiket "${target?.ticketNumber ?? ticketId}" diubah menjadi "${status}".`,
      companyId: target?.companyId ?? null,
    });
  };

  const handleAddTicketFollowUp = (ticketId: string, author: string, message: string) => {
    if (!currentUser) return;
    if (!canAccessPage(currentUser.role, 'add_ticket')) {
      if (currentUser.role !== 'client' || !currentUser.companyId) return;
      const ticket = vault.helpdeskTickets.find((t) => t.id === ticketId);
      if (!ticket || ticket.companyId !== currentUser.companyId) return;
    }
    const now = new Date().toISOString();
    persistVault((prev) => ({
      ...prev,
      helpdeskTickets: prev.helpdeskTickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              updates: [
                ...t.updates,
                {
                  id: generateId('upd'),
                  author,
                  message,
                  timestamp: now,
                },
              ],
              updatedAt: now,
            }
          : t
      ),
    }));
  };

  // Client Portal Scoped Actions
  const handleCreateClientTicket = (payload: {
    title: string;
    category: TicketCategory;
    priority: TicketPriority;
    assetEntryId: string | null;
    managedContractId: string | null;
    description: string;
  }) => {
    if (!currentUser || currentUser.role !== 'client' || !currentUser.companyId) return;
    const now = new Date().toISOString();
    const slaDays = payload.priority === 'Kritis' ? 1 : payload.priority === 'Tinggi' ? 2 : 4;
    const slaDueDate = new Date(Date.now() + slaDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const activeContract =
      vault.vendorContracts.find(
        (c) => c.companyId === currentUser.companyId && c.status === 'Aktif'
      ) ?? null;

    const year = new Date().getFullYear();
    const createdNumber = generateNextSequenceNumber(
      `TKT-${year}-`,
      vault.helpdeskTickets.map((t) => t.ticketNumber),
      3
    );
    const createdTicket: HelpdeskTicket = {
      id: generateId('tkt'),
      ticketNumber: createdNumber,
      companyId: currentUser.companyId,
      contractId: activeContract?.id ?? null,
      managedContractId: payload.managedContractId ?? null,
      assetEntryId: payload.assetEntryId,
      requesterName: currentUser.name,
      title: payload.title,
      category: payload.category,
      priority: payload.priority,
      status: 'Baru',
      assignedAgent: '',
      slaDueDate,
      description: payload.description,
      updates: [
        {
          id: generateId('upd'),
          author: `${currentUser.name} (Klien)`,
          message: `Tiket diajukan melalui Portal Klien (${payload.category}) · Prioritas ${payload.priority}.`,
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    persistVault((prev) => ({
      ...prev,
      helpdeskTickets: [createdTicket, ...prev.helpdeskTickets],
    }));

    void submitClientVaultAction({
      action: 'create_ticket',
      ticket: createdTicket,
    });

    void postAuditEvent({
      action: 'CREATE',
      module: 'Helpdesk & SLA',
      targetLabel: createdNumber || payload.title,
      detail: `Klien mengajukan tiket bantuan "${payload.title}" (${payload.priority}).`,
      companyId: currentUser.companyId,
    });
  };

  const handleAddClientTicketFollowUp = (ticketId: string, message: string) => {
    if (!currentUser || currentUser.role !== 'client' || !currentUser.companyId) return;
    const ticket = vault.helpdeskTickets.find((t) => t.id === ticketId);
    if (!ticket || ticket.companyId !== currentUser.companyId) return;
    const now = new Date().toISOString();
    const msgObj = {
      id: generateId('upd'),
      author: `${currentUser.name} (Klien)`,
      message,
      timestamp: now,
    };
    persistVault((prev) => ({
      ...prev,
      helpdeskTickets: prev.helpdeskTickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              updates: [...t.updates, msgObj],
              updatedAt: now,
            }
          : t
      ),
    }));
    void submitClientVaultAction({
      action: 'reply_ticket',
      ticketId,
      message: msgObj,
    });
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Helpdesk & SLA',
      targetLabel: ticket.ticketNumber,
      detail: `Klien menambahkan balasan pada tiket ${ticket.ticketNumber}.`,
      companyId: currentUser.companyId,
    });
  };

  const handleApproveClientServiceReport = (reportId: string) => {
    if (!currentUser || !isAnyClientRole(currentUser.role) || !currentUser.companyId) return;
    const report = vault.serviceReports.find((r) => r.id === reportId);
    if (!report || report.companyId !== currentUser.companyId) return;
    if (report.status !== 'Final / Siap Kirim') return;

    const now = new Date().toISOString();
    persistVault((prev) => ({
      ...prev,
      serviceReports: prev.serviceReports.map((r) =>
        r.id === reportId ? { ...r, status: 'Disetujui Klien', updatedAt: now } : r
      ),
    }));
    void postAuditEvent({
      action: 'APPROVE',
      module: 'Operasional & Report',
      targetLabel: report.reportNumber,
      detail: `Klien menyetujui Berita Acara "${report.reportNumber} · ${report.title}".`,
      companyId: currentUser.companyId,
    });
  };

  const handleClientSignServiceReport = (reportId: string, signature: DigitalSignatureStamp) => {
    if (!currentUser || !isAnyClientRole(currentUser.role) || !currentUser.companyId) return;
    const report = vault.serviceReports.find((r) => r.id === reportId);
    if (!report || report.companyId !== currentUser.companyId || report.status === 'Draft') return;

    const now = new Date().toISOString();
    persistVault((prev) => ({
      ...prev,
      serviceReports: prev.serviceReports.map((r) =>
        r.id === reportId
          ? {
              ...r,
              clientSignature: signature,
              status: 'Disetujui Klien',
              updatedAt: now,
            }
          : r
      ),
    }));
    void submitClientVaultAction({
      action: 'sign_service_report',
      reportId,
      signature,
    });
    void postAuditEvent({
      action: 'APPROVE',
      module: 'TTD Digital & Dokumen',
      targetLabel: report.reportNumber,
      detail: `Klien (${signature.signerName}) menandatangani secara digital Berita Acara "${report.reportNumber}".`,
      companyId: currentUser.companyId,
    });
  };

  const handleClientSignDeviceHandover = (
    handoverId: string,
    slot: 'pickup' | 'return',
    signature: DigitalSignatureStamp
  ) => {
    if (!currentUser || !isAnyClientRole(currentUser.role) || !currentUser.companyId) return;
    const handover = vault.deviceHandovers.find((h) => h.id === handoverId);
    if (!handover || handover.companyId !== currentUser.companyId) return;

    const now = new Date().toISOString();
    const field = slot === 'pickup' ? 'pickupClientSignature' : 'returnClientSignature';
    persistVault((prev) => ({
      ...prev,
      deviceHandovers: prev.deviceHandovers.map((h) =>
        h.id === handoverId ? { ...h, [field]: signature, updatedAt: now } : h
      ),
    }));
    void submitClientVaultAction({
      action: 'sign_device_handover',
      handoverId,
      slot,
      signature,
    });
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Serah Terima Unit',
      targetLabel: handover.handoverNumber,
      detail: `Klien (${signature.signerName}) menandatangani BAST unit "${handover.handoverNumber}" (${slot === 'pickup' ? 'Serah Terima Awal' : 'Pengembalian'}).`,
      companyId: currentUser.companyId,
    });
  };

  const handleClientQuotationDecision = (
    quotationId: string,
    decision: 'approve' | 'revision',
    note: string,
    signature?: DigitalSignatureStamp | null
  ) => {
    if (!currentUser || currentUser.role !== 'client_finance' || !currentUser.companyId) return;
    const qtn = vault.clientQuotations.find((q) => q.id === quotationId);
    if (!qtn || qtn.companyId !== currentUser.companyId || qtn.status === 'Draft') return;

    const now = new Date().toISOString();
    const nextStatus: QuotationStatus =
      decision === 'approve' ? 'Disetujui Klien' : 'Ditolak / Revisi';

    persistVault((prev) => ({
      ...prev,
      clientQuotations: prev.clientQuotations.map((q) =>
        q.id === quotationId
          ? {
              ...q,
              status: nextStatus,
              clientDecisionNote: note,
              clientDecidedBy: currentUser.name,
              clientDecidedAt: now,
              clientSignature: signature !== undefined ? signature : q.clientSignature ?? null,
              updatedAt: now,
            }
          : q
      ),
    }));

    void submitClientVaultAction({
      action: 'decision_quotation',
      quotationId,
      status: nextStatus,
      note,
      signature: signature ?? null,
    });

    void postAuditEvent({
      action: decision === 'approve' ? 'APPROVE' : 'UPDATE',
      module: 'Invoice & Quotation',
      targetLabel: qtn.quotationNumber,
      detail: `User Client Finance (${currentUser.name}) memutuskan "${nextStatus}" untuk penawaran ${qtn.quotationNumber}${note ? ` (${note})` : ''}.`,
      companyId: currentUser.companyId,
    });
  };

  const handleSubmitClientPaymentConfirmation = (payload: {
    invoiceId: string;
    transferDate: string;
    amount: number;
    method: FinancePaymentMethod;
    senderBankOrNote: string;
    targetBankAccountInfo: string;
    referenceNo: string;
    notes: string;
  }) => {
    if (!currentUser || currentUser.role !== 'client_finance' || !currentUser.companyId) return;
    const inv = vault.clientInvoices.find((i) => i.id === payload.invoiceId);
    if (!inv || inv.companyId !== currentUser.companyId || inv.status === 'Draft') return;

    const now = new Date().toISOString();
    const year = new Date().getFullYear();
    const createdNum = generateNextSequenceNumber(
      `KONF-${year}-`,
      vault.invoicePaymentConfirmations.map((c) => c.confirmationNumber),
      3
    );
    const createdConfirmation: InvoicePaymentConfirmation = {
      id: generateId('pconf'),
      confirmationNumber: createdNum,
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      companyId: currentUser.companyId,
      submittedByUserId: currentUser.id,
      submittedByName: currentUser.name,
      transferDate: payload.transferDate,
      amount: payload.amount,
      method: payload.method,
      senderBankOrNote: payload.senderBankOrNote,
      targetBankAccountInfo: payload.targetBankAccountInfo,
      referenceNo: payload.referenceNo,
      notes: payload.notes,
      status: 'Menunggu Verifikasi',
      reviewedBy: '',
      reviewedAt: '',
      reviewNote: '',
      verifiedBankAccountId: null,
      createdAt: now,
      updatedAt: now,
    };

    persistVault((prev) => ({
      ...prev,
      invoicePaymentConfirmations: [createdConfirmation, ...prev.invoicePaymentConfirmations],
    }));

    void submitClientVaultAction({
      action: 'confirm_invoice_payment',
      confirmation: createdConfirmation,
    });

    void postAuditEvent({
      action: 'CREATE',
      module: 'Invoice & Quotation',
      targetLabel: createdNum || inv.invoiceNumber,
      detail: `Client Finance (${currentUser.name}) mengirim konfirmasi pembayaran ${inv.invoiceNumber} sebesar Rp ${payload.amount.toLocaleString('id-ID')}.`,
      companyId: currentUser.companyId,
    });
  };

  const handleSaveKnowledgeArticle = (
    data: Omit<KnowledgeArticle, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_kb')) return;
    const now = new Date().toISOString();
    if (existingId) {
      persistVault((prev) => ({
        ...prev,
        knowledgeArticles: prev.knowledgeArticles.map((kb) =>
          kb.id === existingId ? { ...kb, ...data, updatedAt: now } : kb
        ),
      }));
    } else {
      const created: KnowledgeArticle = {
        ...data,
        id: generateId('kb'),
        createdAt: now,
        updatedAt: now,
      };
      persistVault((prev) => ({
        ...prev,
        knowledgeArticles: [created, ...prev.knowledgeArticles],
      }));
    }
    setEditingKnowledgeArticle(null);
    setActivePage('hd_kb');
  };

  const handleDeleteKnowledgeArticle = (articleId: string) => {
    if (!currentUser || !canAccessPage(currentUser.role, 'add_kb')) return;
    persistVault((prev) => ({
      ...prev,
      knowledgeArticles: prev.knowledgeArticles.filter((kb) => kb.id !== articleId),
    }));
  };

  // Backup / Import / Reset / Clear
  const handleImportVault = (incoming: VaultData, mode: 'replace' | 'merge') => {
    if (!currentUser || !canAccessPage(currentUser.role, 'backup')) return;
    const normalizedIncoming = normalizeVaultData(incoming);
    void postAuditEvent({
      action: 'UPDATE',
      module: 'Sistem',
      targetLabel: mode === 'replace' ? 'Ganti Seluruh Vault' : 'Gabung Data Vault',
      detail: `Mengimpor cadangan JSON (${mode}) berisi ${normalizedIncoming.entries.length} entri aset.`,
    });
    if (mode === 'replace') {
      setVault(saveVaultData(normalizedIncoming));
      setDetailEntryId(null);
      setActiveCompanyId('all');
      return;
    }

    persistVault((prev) => {
      const mergeById = <T extends { id: string }>(current: T[], added: T[]): T[] => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...added.filter((item) => !seen.has(item.id))];
      };

      return {
        ...prev,
        version: 18,
        companies: mergeById(prev.companies, normalizedIncoming.companies),
        clientBranches: mergeById(prev.clientBranches, normalizedIncoming.clientBranches),
        clientContacts: mergeById(prev.clientContacts, normalizedIncoming.clientContacts),
        suppliers: mergeById(prev.suppliers, normalizedIncoming.suppliers),
        scopes: mergeById(prev.scopes, normalizedIncoming.scopes),
        folders: mergeById(prev.folders, normalizedIncoming.folders),
        entries: mergeById(prev.entries, normalizedIncoming.entries),
        spareParts: mergeById(prev.spareParts, normalizedIncoming.spareParts),
        partInboundLogs: mergeById(prev.partInboundLogs, normalizedIncoming.partInboundLogs),
        partReplacementLogs: mergeById(
          prev.partReplacementLogs,
          normalizedIncoming.partReplacementLogs
        ),
        stockOpnames: mergeById(prev.stockOpnames, normalizedIncoming.stockOpnames),
        maintenanceRecords: mergeById(
          prev.maintenanceRecords,
          normalizedIncoming.maintenanceRecords
        ),
        serviceProjects: mergeById(prev.serviceProjects, normalizedIncoming.serviceProjects),
        serviceReports: mergeById(prev.serviceReports, normalizedIncoming.serviceReports),
        deviceHandovers: mergeById(prev.deviceHandovers, normalizedIncoming.deviceHandovers),
        vendorContracts: mergeById(prev.vendorContracts, normalizedIncoming.vendorContracts),
        managedServiceContracts: mergeById(
          prev.managedServiceContracts,
          normalizedIncoming.managedServiceContracts
        ),
        thirdPartyPartners: mergeById(
          prev.thirdPartyPartners,
          normalizedIncoming.thirdPartyPartners
        ),
        thirdPartyWorkOrders: mergeById(
          prev.thirdPartyWorkOrders,
          normalizedIncoming.thirdPartyWorkOrders
        ),
        userSignatures: [
          ...prev.userSignatures,
          ...normalizedIncoming.userSignatures.filter(
            (us) => !prev.userSignatures.some((cur) => cur.userId === us.userId)
          ),
        ],
        companySignatureConfig: prev.companySignatureConfig,
        helpdeskTickets: mergeById(prev.helpdeskTickets, normalizedIncoming.helpdeskTickets),
        knowledgeArticles: mergeById(
          prev.knowledgeArticles,
          normalizedIncoming.knowledgeArticles
        ),
        financeTransactions: mergeById(
          prev.financeTransactions,
          normalizedIncoming.financeTransactions
        ),
        financeAccounts: mergeById(prev.financeAccounts, normalizedIncoming.financeAccounts),
        financeTransfers: mergeById(prev.financeTransfers, normalizedIncoming.financeTransfers),
        supplierPayables: mergeById(prev.supplierPayables, normalizedIncoming.supplierPayables),
        invoicePaymentConfirmations: mergeById(
          prev.invoicePaymentConfirmations,
          normalizedIncoming.invoicePaymentConfirmations
        ),
        productCatalog: mergeById(prev.productCatalog, normalizedIncoming.productCatalog),
        clientInvoices: mergeById(prev.clientInvoices, normalizedIncoming.clientInvoices),
        clientQuotations: mergeById(prev.clientQuotations, normalizedIncoming.clientQuotations),
        purchaseRequests: mergeById(prev.purchaseRequests, normalizedIncoming.purchaseRequests),
        employeeProfiles: mergeById(prev.employeeProfiles, normalizedIncoming.employeeProfiles),
        attendanceRecords: mergeById(prev.attendanceRecords, normalizedIncoming.attendanceRecords),
        leaveRequests: mergeById(prev.leaveRequests, normalizedIncoming.leaveRequests),
        attendanceCorrections: mergeById(
          prev.attendanceCorrections,
          normalizedIncoming.attendanceCorrections
        ),
        overtimeRequests: mergeById(prev.overtimeRequests, normalizedIncoming.overtimeRequests),
        employeeContracts: mergeById(
          prev.employeeContracts,
          normalizedIncoming.employeeContracts
        ),
        payrollSlips: mergeById(prev.payrollSlips, normalizedIncoming.payrollSlips),
        hrAnnouncements: mergeById(prev.hrAnnouncements, normalizedIncoming.hrAnnouncements),
        kpiPointTransactions: mergeById(
          prev.kpiPointTransactions,
          normalizedIncoming.kpiPointTransactions
        ),
        kpiCashbackClaims: mergeById(prev.kpiCashbackClaims, normalizedIncoming.kpiCashbackClaims),
      };
    });
  };

  const handleClearAll = () => {
    if (!currentUser || !canAccessPage(currentUser.role, 'backup')) return;
    setVault(
      saveVaultData({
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
        companySignatureConfig: getDefaultCompanySignatureConfig(),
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
        updatedAt: new Date().toISOString(),
      })
    );
    setDetailEntryId(null);
    setActiveCompanyId('all');
    void postAuditEvent({
      action: 'DELETE',
      module: 'Sistem',
      targetLabel: 'Kosongkan Data Vault',
      detail: 'Menghapus seluruh data operasional pada workspace lokal.',
    });
  };

  const handleLogout = () => {
    remoteHydratedRef.current = false;
    setNotifPopoverOpen(false);
    setPinSetupOpen(false);
    setSessionLocked(false);
    setSyncStatus('idle');
    setSyncErrorMsg(null);
    clearInMemoryVaultCache();
    setVault(createEmptyVaultData());
    void logoutSession().finally(() => {
      setCurrentUser(null);
      setBypassCheckInAsSupervisor(false);
      setCheckOutModalOpen(false);
      setPendingBlockedPortalTitle(null);
      setDetailEntryId(null);
      setActiveCompanyId('all');
      setActivePage('portal_hub');
      setLastOperationalPage('summary');
    });
  };

  const handleUnlockWithPin = async (pin: string) => {
    try {
      const res = await unlockSessionWithPin(pin);
      setCurrentUser(res.user);
      setSessionLocked(false);
      setPinRemainingAttempts(5);
      lastActivityRef.current = Date.now();
      if (!res.user.mustChangePassword) {
        await hydrateVaultForUser(res.user);
      }
      return { ok: true };
    } catch (err) {
      const e = err as Error & { forceLogout?: boolean; remainingAttempts?: number };
      if (typeof e.remainingAttempts === 'number') {
        setPinRemainingAttempts(e.remainingAttempts);
      }
      return {
        ok: false,
        error: e.message || t('PIN tidak sesuai.', 'Incorrect PIN.'),
        forceLogout: e.forceLogout,
        remainingAttempts: e.remainingAttempts,
      };
    }
  };

  if (sessionChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-brand-500" />
          {t('Memeriksa sesi keamanan...', 'Checking security session...')}
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthGateView
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onAuthenticated={(user, options) => {
          const initialPage = getInitialLoginPageForRole(user.role);
          const roleOpDefault = getDefaultPageForRole(user.role);
          setCurrentUser(user);
          setSessionLocked(false);
          setPinRemainingAttempts(5);
          setBypassCheckInAsSupervisor(false);
          setCheckOutModalOpen(false);
          setNotifPopoverOpen(false);
          setPendingBlockedPortalTitle(null);
          setActivePage(initialPage);
          if (!isHrisPage(roleOpDefault) && !isAnyClientRole(user.role)) {
            setLastOperationalPage(roleOpDefault);
          }
          if (isAnyClientRole(user.role)) {
            setActiveCompanyId(user.companyId ?? '__unassigned_client__');
          } else {
            setActiveCompanyId('all');
          }

          if (options?.isFreshBootstrap) {
            const emptyVault = saveVaultData(createEmptyVaultData());
            setVault(emptyVault);
            remoteHydratedRef.current = false;
            void saveRemoteVault(emptyVault).finally(() => {
              remoteHydratedRef.current = true;
            });
            if (!user.mustChangePassword && !user.hasPin) {
              setPinSetupOpen(true);
            }
            return;
          }

          if (user.mustChangePassword) {
            remoteHydratedRef.current = false;
            return;
          }

          void hydrateVaultForUser(user).finally(() => {
            if (!user.hasPin) {
              setPinSetupOpen(true);
            }
          });
        }}
      />
    );
  }

  if (sessionLocked) {
    return (
      <PinLockScreen
        user={currentUser}
        initialRemainingAttempts={pinRemainingAttempts}
        onUnlock={handleUnlockWithPin}
        onForceLogout={handleLogout}
      />
    );
  }

  if (currentUser.mustChangePassword) {
    return (
      <ForcePasswordChangeView
        user={currentUser}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onLogout={handleLogout}
        onPasswordChanged={(updatedUser) => {
          setCurrentUser(updatedUser);
          void hydrateVaultForUser(updatedUser).finally(() => {
            if (!updatedUser.hasPin) {
              setPinSetupOpen(true);
            }
          });
        }}
      />
    );
  }

  if (!isAnyClientRole(currentUser.role) && activePage === 'portal_hub') {
    const activeProjectsCount = vault.serviceProjects.filter(
      (p) => p.status !== 'Selesai' && p.status !== 'Ditunda'
    ).length;
    const openTicketsList = vault.helpdeskTickets.filter(
      (t) => t.status !== 'Selesai' && t.status !== 'Ditutup'
    );
    const urgentTicketsCount = openTicketsList.filter(
      (t) => t.priority === 'Kritis' || t.priority === 'Tinggi'
    ).length;
    const activeMaintCount = vault.maintenanceRecords.filter(
      (m) => m.status === 'Terjadwal' || m.status === 'Proses'
    ).length;
    const draftReportsCount = vault.serviceReports.filter(
      (r) =>
        r.status === 'Draft' ||
        (r.status === 'Final / Siap Kirim' && !r.clientSignature)
    ).length;
    const overdueHandoversCount = vault.deviceHandovers.filter(
      (h) =>
        h.status !== 'Dikembalikan ke Klien' &&
        Boolean(h.expectedReturnDate) &&
        h.expectedReturnDate < todayIso
    ).length;
    const lowStockItemsCount = vault.spareParts.filter(
      (p) => p.stockQty <= p.minStock
    ).length;
    const unpaidInvoicesList = vault.clientInvoices.filter(
      (inv) =>
        inv.status !== 'Draft' &&
        inv.status !== 'Dibatalkan' &&
        inv.status !== 'Lunas'
    );
    const overdueInvoicesCount = unpaidInvoicesList.filter(
      (inv) =>
        inv.status === 'Jatuh Tempo' ||
        (Boolean(inv.dueDate) && inv.dueDate < todayIso)
    ).length;
    const pendingPayConfirmationsCount = vault.invoicePaymentConfirmations.filter(
      (c) => c.status === 'Menunggu Verifikasi'
    ).length;
    const pendingPrCount = vault.purchaseRequests.filter(
      (pr) =>
        pr.status === 'Menunggu Approval Admin' ||
        pr.status === 'Menunggu Approval Finance'
    ).length;
    const pendingHrApprovalsCount =
      vault.leaveRequests.filter((r) => r.status === 'Diajukan').length +
      vault.attendanceCorrections.filter((r) => r.status === 'Diajukan').length +
      vault.overtimeRequests.filter((r) => r.status === 'Diajukan').length;
    const todayAttendanceRecords = vault.attendanceRecords.filter(
      (r) => r.date === todayIso
    );
    const todayAttendanceActiveCount = todayAttendanceRecords.filter(
      (r) => !r.checkOutAt
    ).length;
    const soonIso = new Date(Date.now() + 30 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const expiringContractsCount =
      vault.managedServiceContracts.filter(
        (c) =>
          c.status !== 'Berakhir' &&
          c.status !== 'Diperpanjang' &&
          Boolean(c.endDate) &&
          c.endDate <= soonIso
      ).length +
      vault.entries.filter(
        (e) =>
          Boolean(e.warrantyExpiry) &&
          e.warrantyExpiry >= todayIso &&
          e.warrantyExpiry <= soonIso
      ).length;
    const pendingKpiClaimsCount = vault.kpiCashbackClaims.filter((c) => {
      if (currentUser.role === 'admin') return c.status === 'Menunggu Owner';
      if (currentUser.role === 'finance') return c.status === 'Disetujui Owner';
      return (
        c.status === 'Menunggu Owner' || c.status === 'Disetujui Owner'
      );
    }).length;

    return (
      <>
        <SaasPortalHubView
          currentUser={currentUser}
          companies={vault.companies}
          activeShift={activeShift}
          bypassCheckInAsSupervisor={bypassCheckInAsSupervisor}
          todayCompletedRecords={todayCompletedShifts}
          staleOpenShifts={staleOpenShifts}
          todayHoliday={todayHoliday}
          approvedLeaveToday={approvedLeaveToday}
          alerts={actionCenterAlerts}
          stats={{
            activeProjects: activeProjectsCount,
            openTickets: openTicketsList.length,
            totalClients: vault.companies.length,
            totalAssets: vault.entries.length,
          }}
          metrics={{
            openTickets: openTicketsList.length,
            urgentTickets: urgentTicketsCount,
            activeProjects: activeProjectsCount,
            activeMaint: activeMaintCount,
            draftReports: draftReportsCount,
            overdueHandovers: overdueHandoversCount,
            totalClients: vault.companies.length,
            totalAssets: vault.entries.length,
            lowStockItems: lowStockItemsCount,
            unpaidInvoices: unpaidInvoicesList.length,
            overdueInvoices: overdueInvoicesCount,
            pendingPayConfirmations: pendingPayConfirmationsCount,
            pendingPrCount,
            pendingHrApprovals: pendingHrApprovalsCount,
            todayAttendanceActive: todayAttendanceActiveCount,
            todayAttendanceTotal: todayAttendanceRecords.length,
            expiringContractsCount,
            pendingKpiClaims: pendingKpiClaimsCount,
          }}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          onSubmitCheckIn={handleSubmitCheckIn}
          onBypassAsSupervisor={
            currentUser.role === 'admin'
              ? () => {
                  setBypassCheckInAsSupervisor(true);
                  setPendingBlockedPortalTitle(null);
                }
              : undefined
          }
          onRequestCheckOut={() => setCheckOutModalOpen(true)}
          onEnterPortal={(portalId, target) => {
            if (!canAccessPage(currentUser.role, target)) return;
            setPendingBlockedPortalTitle(null);
            setActivePortal(portalId);
            setWorkspaceContext(portalId === 'finance' || portalId === 'accounting' ? 'finance' : 'operations');
            if (
              !isHrisPage(target) &&
              !isFullFinancePage(target) &&
              !isAddPage(target) &&
              target !== 'portal_hub'
            ) {
              setLastOperationalPage(target);
            }
            setActivePage(target);
          }}
          onEnterPage={(target) => {
            if (!canAccessPage(currentUser.role, target)) return;
            setPendingBlockedPortalTitle(null);
            const nextPortal = resolvePortalForPage(target, activePortal, currentUser.role);
            setActivePortal(nextPortal);
            if (isFullFinancePage(target)) {
              setWorkspaceContext('finance');
            } else {
              setWorkspaceContext('operations');
            }
            if (
              !isHrisPage(target) &&
              !isFullFinancePage(target) &&
              !isAddPage(target) &&
              target !== 'portal_hub'
            ) {
              setLastOperationalPage(target);
            }
            setActivePage(target);
          }}
          onLogout={handleLogout}
          pendingBlockedPortalTitle={pendingBlockedPortalTitle}
          onClearBlockedNotice={() => setPendingBlockedPortalTitle(null)}
        />

        {checkOutModalOpen && activeShift && (
          <CheckOutConfirmModal
            shift={activeShift}
            currentUser={currentUser}
            onConfirmCheckOut={(notes) => {
              void handleConfirmCheckOut(notes);
            }}
            onCancel={() => setCheckOutModalOpen(false)}
          />
        )}
      </>
    );
  }

  const getActiveCategoryForModule = (): 'all' | EntryCategory | null => {
    if (activePage === 'data_all') return 'all';
    if (activePage === 'data_session') return 'session';
    if (activePage === 'data_asset') return 'asset';
    if (activePage === 'data_credential') return 'credential';
    if (activePage === 'data_network') return 'network';
    if (activePage === 'data_license') return 'license';
    return null;
  };

  const moduleMode = getActiveCategoryForModule();
  const defaultCompanyForForms = effectiveCompanyId === 'all' ? null : effectiveCompanyId;
  const isClientUser = isAnyClientRole(currentUser.role);
  const isEmployeeOnlyUser = currentUser.role === 'employee';
  const isHrisWorkspace = isEmployeeOnlyUser || isHrisPage(activePage);
  const canSwitchToOperational = !isClientUser && !isEmployeeOnlyUser;
  const financeLevel = getFinanceAccessLevel(currentUser.role);
  const isFinanceWorkspace =
    !isClientUser &&
    !isHrisWorkspace &&
    financeLevel === 'full' &&
    (isFullFinancePage(activePage) ||
      (workspaceContext === 'finance' && isSharedFinanceOperationalPage(activePage)));
  const userCanSeeSecrets = canSeeCredentials(currentUser.role);

  const clientBoundCompany = currentUser.companyId
    ? vault.companies.find((c) => c.id === currentUser.companyId) ?? null
    : null;
  const clientSafeEntries = isClientUser
    ? companyFilteredEntries.map((e) => ({
        ...e,
        username: '',
        password: '',
        privateKeyOrToken: '',
        mfaNote: '',
        customFields: e.customFields.filter((cf) => !cf.isSecret),
      }))
    : companyFilteredEntries;
  const clientFilteredReplacements =
    currentUser.companyId
      ? vault.partReplacementLogs.filter((l) => l.companyId === currentUser.companyId)
      : [];
  const clientFilteredBranches =
    currentUser.companyId
      ? vault.clientBranches.filter((b) => b.companyId === currentUser.companyId)
      : [];
  const clientFilteredContacts =
    currentUser.companyId
      ? vault.clientContacts.filter((c) => c.companyId === currentUser.companyId)
      : [];

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Persistent System Menu Sidebar */}
      <SystemSidebar
        currentUser={currentUser}
        activeShift={activeShift}
        onRequestCheckOut={() => setCheckOutModalOpen(true)}
        onLogout={handleLogout}
        activePage={activePage}
        activePortal={resolvePortalForPage(activePage, activePortal, currentUser.role)}
        workspaceContext={workspaceContext}
        onOpenPortalHub={() => {
          if (
            !isHrisPage(activePage) &&
            !isFullFinancePage(activePage) &&
            !isAddPage(activePage) &&
            activePage !== 'portal_hub'
          ) {
            setLastOperationalPage(activePage);
          }
          setActivePage('portal_hub');
        }}
        onNavigate={(page) => {
          if (!canAccessPage(currentUser.role, page)) return;
          if (
            !isAnyClientRole(currentUser.role) &&
            isPageProtectedByCheckIn(page) &&
            !activeShift &&
            !(currentUser.role === 'admin' && bypassCheckInAsSupervisor)
          ) {
            setPendingBlockedPortalTitle(
              t('Sistem Operasional & Bisnis', 'Operational & Business Systems')
            );
            setActivePage('portal_hub');
            return;
          }
          const nextPortal = resolvePortalForPage(page, activePortal, currentUser.role);
          setActivePortal(nextPortal);
          if (isFullFinancePage(page)) {
            setWorkspaceContext('finance');
          } else if (
            !isSharedFinanceOperationalPage(page) &&
            !isHrisPage(page) &&
            !isAddPage(page) &&
            page !== 'portal_hub'
          ) {
            setWorkspaceContext('operations');
          }
          setPreFilterFolder('all');
          setPreFilterScope('all');
          if (
            page === 'add_company' ||
            page === 'add_branch' ||
            page === 'add_contact' ||
            page === 'add_sparepart' ||
            page === 'add_part_in' ||
            page === 'add_part_out' ||
            page === 'add_opname' ||
            page === 'add_supplier' ||
            page === 'add_maintenance' ||
            page === 'add_managed_service' ||
            page === 'add_third_party_wo' ||
            page === 'add_project' ||
            page === 'add_service_report' ||
            page === 'add_handover' ||
            page === 'add_quotation' ||
            page === 'add_purchase_request' ||
            page === 'add_invoice' ||
            page === 'add_contract' ||
            page === 'add_ticket' ||
            page === 'add_kb' ||
            page === 'add_finance'
          ) {
            openGlpiAddPage(page);
          } else if (isAddPage(page)) {
            const catMap: Partial<Record<AppPage, EntryCategory>> = {
              add_session: 'session',
              add_asset: 'asset',
              add_credential: 'credential',
              add_network: 'network',
              add_license: 'license',
            };
            openNewEntryPage({ category: catMap[page] ?? 'session' });
          } else {
            setActivePage(page);
          }
        }}
        counts={sidebarCounts}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Right Main Shell */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Contextual Top Header Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-zinc-200 bg-white px-4 lg:px-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t('Buka menu sistem', 'Open system menu')}
              className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 lg:hidden dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md bg-black p-0.5 lg:hidden">
              <img
                src="/assets/aistudio/image_3bcb1cb6.png"
                alt="Logo AIVA SKT"
                className="h-full w-full object-contain"
              />
            </span>

            <span className="truncate text-xs font-medium text-slate-600 dark:text-slate-300">
              {headerBreadcrumb}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isHrisWorkspace &&
              !isAddPage(activePage) &&
              !isClientUser &&
              !isEmployeeOnlyUser && (
              <div className="relative">
                {moduleMode && moduleMode !== 'all' && canAccessPage(currentUser.role, ADD_PAGE_BY_CATEGORY[moduleMode]) ? (
                <button
                  type="button"
                  onClick={() => openNewEntryPage({ category: moduleMode })}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Tambah', 'Add')} {getCategoryLabel(moduleMode)}
                </button>
              ) : activePage === 'cmp_directory' && canAccessPage(currentUser.role, 'add_company') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_company')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Tambah Klien', 'Add Client')}
                </button>
              ) : activePage === 'cmp_branches' && canAccessPage(currentUser.role, 'add_branch') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_branch')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Tambah Cabang', 'Add Branch')}
                </button>
              ) : activePage === 'cmp_contacts' && canAccessPage(currentUser.role, 'add_contact') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_contact')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Tambah Kontak PIC', 'Add PIC Contact')}
                </button>
              ) : activePage === 'inv_stock' && canAccessPage(currentUser.role, 'com_catalog') ? (
                <button
                  type="button"
                  onClick={() => setActivePage('com_catalog')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <PackageCheck className="h-4 w-4" />
                  {t('Master Katalog SKU', 'Master SKU Catalog')}
                </button>
              ) : activePage === 'inv_stock' && canAccessPage(currentUser.role, 'add_part_in') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_part_in')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <ArrowDownLeft className="h-4 w-4" />
                  {t('Catat Barang Masuk', 'Record Inbound Stock')}
                </button>
              ) : activePage === 'inv_inbound' && canAccessPage(currentUser.role, 'add_part_in') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_part_in')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <ArrowDownLeft className="h-4 w-4" />
                  {t('Catat Barang Masuk', 'Record Inbound Stock')}
                </button>
              ) : activePage === 'inv_outbound' && canAccessPage(currentUser.role, 'add_part_out') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_part_out')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <ArrowUpRight className="h-4 w-4" />
                  {t('Keluarkan & Ganti Part', 'Issue & Replace Part')}
                </button>
              ) : activePage === 'inv_opname' && canAccessPage(currentUser.role, 'add_opname') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_opname')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <ClipboardCheck className="h-4 w-4" />
                  {t('Catat Stok Opname', 'Record Stock Opname')}
                </button>
              ) : activePage === 'inv_suppliers' && canAccessPage(currentUser.role, 'add_supplier') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_supplier')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Tambah Supplier', 'Add Supplier')}
                </button>
              ) : activePage === 'maintenance' && canAccessPage(currentUser.role, 'add_maintenance') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_maintenance')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Catat Maintenance', 'Log Maintenance')}
                </button>
              ) : activePage === 'managed_services' && canCreateEditManagedServices(currentUser.role) ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_managed_service')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Buat Kontrak Managed Service', 'New Managed Service')}
                </button>
              ) : activePage === 'third_party_services' && canManageThirdPartyServices(currentUser.role) ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_third_party_wo')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Terbitkan SPK Mitra', 'Issue Partner WO')}
                </button>
              ) : activePage === 'projects' && canAccessPage(currentUser.role, 'add_project') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_project')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Buat Project Service', 'New Service Project')}
                </button>
              ) : activePage === 'service_reports' && canAccessPage(currentUser.role, 'add_service_report') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_service_report')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Buat Report Layanan', 'New Service Report')}
                </button>
              ) : activePage === 'device_handovers' && canAccessPage(currentUser.role, 'add_handover') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_handover')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Catat Serah Terima Unit', 'Log Unit Handover')}
                </button>
              ) : activePage === 'hd_contracts' && canAccessPage(currentUser.role, 'add_contract') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_contract')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Tambah Kontrak Vendor', 'Add Vendor Contract')}
                </button>
              ) : (activePage === 'hd_tickets' || activePage === 'hd_board') && canAccessPage(currentUser.role, 'add_ticket') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_ticket')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Buat Tiket Helpdesk', 'New Helpdesk Ticket')}
                </button>
              ) : activePage === 'hd_kb' && canAccessPage(currentUser.role, 'add_kb') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_kb')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Tambah Artikel SOP', 'Add SOP Article')}
                </button>
              ) : (activePage === 'fin_overview' || activePage === 'fin_bop') && canAccessPage(currentUser.role, 'add_finance') ? (
                <button
                  type="button"
                  onClick={() =>
                    openGlpiAddPage('add_finance', { financeType: 'BOP Kunjungan' })
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Catat BOP Kunjungan', 'Record Visit BOP')}
                </button>
              ) : activePage === 'fin_ledger' && financeLevel === 'full' ? (
                <button
                  type="button"
                  onClick={() =>
                    openGlpiAddPage('add_finance', {
                      financeType: 'Pemasukan / Tagihan Klien',
                    })
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Catat Tagihan & Kas', 'Record Billing & Cash')}
                </button>
              ) : activePage === 'fin_invoices' && canAccessPage(currentUser.role, 'add_invoice') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_invoice')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Buat Invoice Baru', 'New Invoice')}
                </button>
              ) : activePage === 'com_quotations' && canAccessPage(currentUser.role, 'add_quotation') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_quotation')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Buat Quotation', 'New Quotation')}
                </button>
              ) : activePage === 'com_purchase_requests' && canAccessPage(currentUser.role, 'add_purchase_request') ? (
                <button
                  type="button"
                  onClick={() => openGlpiAddPage('add_purchase_request')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  {t('Ajukan Purchase Request', 'New Purchase Request')}
                </button>
              ) : null}
              </div>
            )}

            {/* Action Center Bell & Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifPopoverOpen((o) => !o)}
                aria-label={t('Pusat Notifikasi & Action Center', 'Notification & Action Center')}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-brand-500/70 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Bell className="h-4 w-4" />
                {actionCenterAlerts.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                    {actionCenterAlerts.length}
                  </span>
                )}
              </button>

              {notifPopoverOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setNotifPopoverOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                    <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {t('Pusat Notifikasi', 'Notifications')} ({actionCenterAlerts.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifPopoverOpen(false)}
                        className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800"
                        aria-label={t('Tutup panel notifikasi', 'Close notifications panel')}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="max-h-80 divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800">
                      {actionCenterAlerts.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          {t(
                            'Semua operasional dan tagihan dalam kondisi aman terkendali.',
                            'All operations and billing are running smoothly.'
                          )}
                        </div>
                      ) : (
                        actionCenterAlerts.map((alert) => (
                          <button
                            key={alert.id}
                            type="button"
                            onClick={() => {
                              setNotifPopoverOpen(false);
                              if (canAccessPage(currentUser.role, alert.targetPage)) {
                                setActivePage(alert.targetPage);
                              }
                            }}
                            className="flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                          >
                            <span
                              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                alert.severity === 'critical'
                                  ? 'bg-red-500'
                                  : alert.severity === 'warning'
                                    ? 'bg-amber-500'
                                    : 'bg-brand-500'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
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

            {!isClientUser && (
              <PortalSwitcherMenu
                currentUser={currentUser}
                activePortal={resolvePortalForPage(activePage, activePortal, currentUser.role)}
                isAttendanceSatisfied={
                  Boolean(activeShift) ||
                  (currentUser.role === 'admin' && bypassCheckInAsSupervisor)
                }
                onSelectPortal={(portalId, targetPage, requiresCheckIn) => {
                  if (
                    requiresCheckIn &&
                    !activeShift &&
                    !(currentUser.role === 'admin' && bypassCheckInAsSupervisor)
                  ) {
                    setPendingBlockedPortalTitle(t('Portal Operasional & Bisnis', 'Operational & Business Portal'));
                    setActivePage('portal_hub');
                    return;
                  }
                  setActivePortal(portalId);
                  setWorkspaceContext(
                    portalId === 'finance' || portalId === 'accounting'
                      ? 'finance'
                      : 'operations'
                  );
                  setActivePage(targetPage);
                }}
                onOpenPortalHub={() => {
                  if (
                    !isHrisPage(activePage) &&
                    !isFullFinancePage(activePage) &&
                    !isAddPage(activePage) &&
                    activePage !== 'portal_hub'
                  ) {
                    setLastOperationalPage(activePage);
                  }
                  setActivePage('portal_hub');
                }}
              />
            )}

            <TopBarProfileMenu
              currentUser={currentUser}
              isClient={isClientUser}
              activeShift={activeShift}
              theme={theme}
              onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              onRequestCheckOut={() => setCheckOutModalOpen(true)}
              onOpenProfile={
                !isClientUser && canAccessPage(currentUser.role, 'hris_profile')
                  ? () => {
                      if (
                        !isHrisPage(activePage) &&
                        !isFullFinancePage(activePage) &&
                        !isAddPage(activePage) &&
                        activePage !== 'portal_hub'
                      ) {
                        setLastOperationalPage(activePage);
                      }
                      setActivePage('hris_profile');
                    }
                  : undefined
              }
              onLockScreen={handleLockScreen}
              onOpenPinSettings={() => setPinSetupOpen(true)}
              onLogout={handleLogout}
            />
          </div>
        </header>

        {/* Active Viewport */}
        {activePage === 'summary' && canAccessPage(currentUser.role, 'summary') && (
          <InventorySummaryView
            currentUserRole={currentUser.role}
            entries={companyFilteredEntries}
            folders={vault.folders}
            companies={vault.companies}
            activeCompanyId={effectiveCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            spareParts={vault.spareParts}
            maintenanceRecords={companyFilteredMaintenance}
            serviceProjects={companyFilteredProjects}
            serviceReports={companyFilteredServiceReports}
            deviceHandovers={companyFilteredHandovers}
            vendorContracts={companyFilteredContracts}
            managedContracts={companyFilteredManagedContracts}
            helpdeskTickets={companyFilteredTickets}
            clientInvoices={companyFilteredInvoices}
            clientQuotations={companyFilteredQuotations}
            paymentConfirmations={companyFilteredPaymentConfirmations}
            purchaseRequests={vault.purchaseRequests}
            financeTransactions={companyFilteredFinanceTransactions}
            financeAccounts={vault.financeAccounts}
            financeTransfers={vault.financeTransfers}
            supplierPayables={vault.supplierPayables}
            attendanceRecords={vault.attendanceRecords}
            leaveRequests={vault.leaveRequests}
            attendanceCorrections={vault.attendanceCorrections}
            overtimeRequests={vault.overtimeRequests}
            vaultUpdatedAt={vault.updatedAt}
            theme={theme}
            onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            onSelectEntryAndOpen={(entry) => setDetailEntryId(entry.id)}
            onOpenCategoryInVault={(cat) => {
              if (!canAccessPage(currentUser.role, DATA_PAGE_BY_CATEGORY[cat])) return;
              setPreFilterFolder('all');
              setPreFilterScope('all');
              setActivePage(DATA_PAGE_BY_CATEGORY[cat]);
            }}
            onOpenFolderInVault={(folderId) => {
              if (!canAccessPage(currentUser.role, 'data_all')) return;
              setPreFilterFolder(folderId);
              setPreFilterScope('all');
              setActivePage('data_all');
            }}
            onOpenVaultDirectory={() => {
              if (!canAccessPage(currentUser.role, 'data_all')) return;
              setPreFilterFolder('all');
              setPreFilterScope('all');
              setActivePage('data_all');
            }}
            onAddNew={() => {
              if (canAccessPage(currentUser.role, 'add_session')) openNewEntryPage();
            }}
            onNavigatePage={(page) => {
              if (canAccessPage(currentUser.role, page)) setActivePage(page);
            }}
          />
        )}

        {/* Portal Klien Views (Strictly Scoped to currentUser.companyId) */}
        {isClientUser && activePage === 'client_portal' && (
          currentUser.role === 'client_finance' ? (
            <ClientFinanceOverviewView
              currentUser={currentUser}
              company={clientBoundCompany}
              quotations={companyFilteredQuotations}
              invoices={companyFilteredInvoices}
              paymentConfirmations={companyFilteredPaymentConfirmations}
              serviceProjects={companyFilteredProjects}
              serviceReports={companyFilteredServiceReports}
              managedContracts={companyFilteredManagedContracts}
              onNavigate={(page) => {
                if (canAccessPage(currentUser.role, page)) setActivePage(page);
              }}
            />
          ) : (
            <ClientPortalOverviewView
              currentUser={currentUser}
              company={clientBoundCompany}
              entries={clientSafeEntries}
              tickets={companyFilteredTickets}
              maintenanceRecords={companyFilteredMaintenance}
              serviceProjects={companyFilteredProjects}
              serviceReports={companyFilteredServiceReports}
              deviceHandovers={companyFilteredHandovers}
              managedContracts={companyFilteredManagedContracts}
              onNavigate={(page) => {
                if (canAccessPage(currentUser.role, page)) setActivePage(page);
              }}
            />
          )
        )}

        {isClientUser &&
          activePage === 'client_quotations' &&
          canAccessPage(currentUser.role, 'client_quotations') && (
            <ClientFinanceQuotationsView
              company={clientBoundCompany}
              branches={clientFilteredBranches}
              quotations={companyFilteredQuotations}
              onQuotationDecision={handleClientQuotationDecision}
            />
          )}

        {isClientUser &&
          activePage === 'client_invoices' &&
          canAccessPage(currentUser.role, 'client_invoices') && (
            <ClientFinanceInvoicesView
              company={clientBoundCompany}
              branches={clientFilteredBranches}
              invoices={companyFilteredInvoices}
              accounts={vault.financeAccounts}
              paymentConfirmations={companyFilteredPaymentConfirmations}
              onSubmitPaymentConfirmation={handleSubmitClientPaymentConfirmation}
            />
          )}

        {isClientUser &&
          activePage === 'client_assets' &&
          canAccessPage(currentUser.role, 'client_assets') && (
          <ClientPortalAssetsView
            company={clientBoundCompany}
            entries={clientSafeEntries}
            replacementLogs={clientFilteredReplacements}
            maintenanceRecords={companyFilteredMaintenance}
            serviceReports={companyFilteredServiceReports}
            deviceHandovers={companyFilteredHandovers}
            onOpenRepairsPage={() => {
              if (canAccessPage(currentUser.role, 'client_repairs')) {
                setActivePage('client_repairs');
              }
            }}
          />
        )}

        {isClientUser &&
          activePage === 'client_repairs' &&
          canAccessPage(currentUser.role, 'client_repairs') && (
          <ClientPortalRepairsView
            company={clientBoundCompany}
            branches={clientFilteredBranches}
            entries={clientSafeEntries}
            replacementLogs={clientFilteredReplacements}
            maintenanceRecords={companyFilteredMaintenance}
            serviceReports={companyFilteredServiceReports}
            deviceHandovers={companyFilteredHandovers}
            currentUserName={currentUser.name}
            onNavigate={(page) => {
              if (canAccessPage(currentUser.role, page)) setActivePage(page);
            }}
            onSignServiceReport={handleClientSignServiceReport}
            onSignDeviceHandover={handleClientSignDeviceHandover}
          />
        )}

        {isClientUser &&
          activePage === 'client_tickets' &&
          canAccessPage(currentUser.role, 'client_tickets') && (
          <ClientPortalTicketsView
            currentUser={currentUser}
            company={clientBoundCompany}
            tickets={companyFilteredTickets}
            assets={clientSafeEntries}
            managedContracts={companyFilteredManagedContracts}
            onCreateTicket={handleCreateClientTicket}
            onAddFollowUp={handleAddClientTicketFollowUp}
          />
        )}

        {isClientUser &&
          activePage === 'client_services' &&
          canAccessPage(currentUser.role, 'client_services') && (
          <ClientPortalServicesView
            company={clientBoundCompany}
            branches={clientFilteredBranches}
            entries={clientSafeEntries}
            maintenanceRecords={companyFilteredMaintenance}
            serviceProjects={companyFilteredProjects}
            serviceReports={companyFilteredServiceReports}
            deviceHandovers={companyFilteredHandovers}
            currentUserName={currentUser.name}
            onApproveReport={handleApproveClientServiceReport}
            onSignServiceReport={handleClientSignServiceReport}
            onSignDeviceHandover={handleClientSignDeviceHandover}
          />
        )}

        {isClientUser &&
          activePage === 'client_managed_services' &&
          canAccessPage(currentUser.role, 'client_managed_services') && (
          <ClientPortalManagedServicesView
            company={clientBoundCompany}
            branches={clientFilteredBranches}
            entries={clientSafeEntries}
            tickets={companyFilteredTickets}
            contracts={companyFilteredManagedContracts}
          />
        )}

        {isClientUser &&
          activePage === 'client_profile' &&
          canAccessPage(currentUser.role, 'client_profile') && (
          <ClientPortalProfileView
            company={clientBoundCompany}
            branches={clientFilteredBranches}
            contacts={clientFilteredContacts}
            contracts={companyFilteredContracts}
          />
        )}

        {/* Sistem & Keamanan Views + Verifikasi QR */}
        {activePage === 'sys_users' && canManageUsersAndAudit(currentUser.role) && (
          <UserManagementView currentUser={currentUser} companies={vault.companies} />
        )}

        {activePage === 'sys_signatures' && canManageCompanySignatures(currentUser.role) && (
          <CompanySignatureSettingsView
            config={vault.companySignatureConfig}
            onSaveConfig={handleSaveCompanySignatureConfig}
          />
        )}

        {activePage === 'sys_audit' && canManageUsersAndAudit(currentUser.role) && (
          <AuditLogView />
        )}

        {activePage === 'doc_verify' && canAccessPage(currentUser.role, 'doc_verify') && (
          <DocumentVerifyView currentUser={currentUser} vault={vault} />
        )}

        {/* Dedicated Inventory & Stok Sub-Menu Views */}
        {activePage === 'inv_stock' && canAccessPage(currentUser.role, 'inv_stock') && (
          <InventoryStockView
            parts={vault.spareParts}
            productCatalog={vault.productCatalog}
            canEdit={canAccessPage(currentUser.role, 'add_sparepart')}
            canRecordInbound={canAccessPage(currentUser.role, 'add_part_in')}
            canRecordOutbound={canAccessPage(currentUser.role, 'add_part_out')}
            onOpenCatalog={() => setActivePage('com_catalog')}
            onEditPart={(part) => {
              setReturnPageAfterEdit('inv_stock');
              setEditingSparePart(part);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_sparepart');
            }}
            onDeletePart={handleDeleteSparePart}
            onAddPartInbound={(partId) => openGlpiAddPage('add_part_in', { partId })}
            onAddPartOutbound={(partId) => openGlpiAddPage('add_part_out', { partId })}
            onOpenReorder={() => setActivePage('inv_reorder')}
          />
        )}

        {activePage === 'inv_inbound' && canAccessPage(currentUser.role, 'inv_inbound') && (
          <InventoryInboundView
            inboundLogs={vault.partInboundLogs}
            productCatalog={vault.productCatalog}
            canEdit={canAccessPage(currentUser.role, 'add_part_in')}
            onAddPartInbound={(partId) => openGlpiAddPage('add_part_in', { partId })}
            onDeleteInboundLog={handleDeleteInboundLog}
          />
        )}

        {activePage === 'inv_outbound' && canAccessPage(currentUser.role, 'inv_outbound') && (
          <InventoryOutboundView
            replacementLogs={vault.partReplacementLogs}
            spareParts={vault.spareParts}
            productCatalog={vault.productCatalog}
            companies={vault.companies}
            entries={vault.entries}
            activeCompanyId={activeCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            canEdit={canAccessPage(currentUser.role, 'add_part_out')}
            onAddPartOutbound={(partId) => openGlpiAddPage('add_part_out', { partId })}
            onEditReplacementLog={(log) => {
              setReturnPageAfterEdit('inv_outbound');
              setEditingPartReplacement(log);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_part_out');
            }}
            onDeleteReplacementLog={handleDeleteReplacementLog}
            onViewAsset={(entry) => setDetailEntryId(entry.id)}
          />
        )}

        {activePage === 'inv_reorder' && canAccessPage(currentUser.role, 'inv_reorder') && (
          <InventoryReorderView
            parts={vault.spareParts}
            productCatalog={vault.productCatalog}
            canEdit={canAccessPage(currentUser.role, 'add_sparepart')}
            canRecordInbound={canAccessPage(currentUser.role, 'add_part_in')}
            onAddPartInbound={(partId) => openGlpiAddPage('add_part_in', { partId })}
            onEditPart={(part) => {
              setReturnPageAfterEdit('inv_reorder');
              setEditingSparePart(part);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_sparepart');
            }}
          />
        )}

        {activePage === 'inv_opname' && canAccessPage(currentUser.role, 'inv_opname') && (
          <InventoryOpnameView
            opnames={vault.stockOpnames}
            canEdit={canAccessPage(currentUser.role, 'add_opname')}
            onAddOpname={() => openGlpiAddPage('add_opname')}
            onDeleteOpname={handleDeleteOpname}
          />
        )}

        {activePage === 'inv_warranty' && canAccessPage(currentUser.role, 'inv_warranty') && (
          <InventoryWarrantyView
            inboundLogs={vault.partInboundLogs}
            replacementLogs={vault.partReplacementLogs}
            companies={vault.companies}
            activeCompanyId={activeCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
          />
        )}

        {activePage === 'inv_suppliers' && canAccessPage(currentUser.role, 'inv_suppliers') && (
          <InventorySuppliersView
            suppliers={vault.suppliers}
            spareParts={vault.spareParts}
            inboundLogs={vault.partInboundLogs}
            canEdit={canAccessPage(currentUser.role, 'add_supplier')}
            onAddNewSupplier={() => openGlpiAddPage('add_supplier')}
            onEditSupplier={(supplier) => {
              setReturnPageAfterEdit('inv_suppliers');
              setEditingSupplier(supplier);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_supplier');
            }}
            onDeleteSupplier={handleDeleteSupplier}
          />
        )}

        {/* Dedicated Perusahaan Klien Sub-Menu Views */}
        {activePage === 'cmp_directory' && canAccessPage(currentUser.role, 'cmp_directory') && (
          <CompaniesView
            companies={vault.companies}
            clientBranches={vault.clientBranches}
            clientContacts={vault.clientContacts}
            activeCompanyId={activeCompanyId}
            entries={vault.entries}
            maintenanceRecords={vault.maintenanceRecords}
            serviceProjects={vault.serviceProjects}
            vendorContracts={vault.vendorContracts}
            helpdeskTickets={vault.helpdeskTickets}
            partReplacementLogs={vault.partReplacementLogs}
            canEdit={canAccessPage(currentUser.role, 'add_company')}
            onSelectCompanyContext={(companyId) => setActiveCompanyId(companyId)}
            onAddNewCompany={() => openGlpiAddPage('add_company')}
            onEditCompany={(company) => {
              setReturnPageAfterEdit('cmp_directory');
              setEditingCompany(company);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_company');
            }}
            onDeleteCompany={handleDeleteCompany}
          />
        )}

        {activePage === 'cmp_branches' && canAccessPage(currentUser.role, 'cmp_branches') && (
          <ClientBranchesView
            branches={vault.clientBranches}
            companies={vault.companies}
            activeCompanyId={activeCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            canEdit={canAccessPage(currentUser.role, 'add_branch')}
            onAddNewBranch={() => openGlpiAddPage('add_branch')}
            onEditBranch={(branch) => {
              setReturnPageAfterEdit('cmp_branches');
              setEditingBranch(branch);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_branch');
            }}
            onDeleteBranch={handleDeleteBranch}
          />
        )}

        {activePage === 'cmp_contacts' && canAccessPage(currentUser.role, 'cmp_contacts') && (
          <ClientContactsView
            contacts={vault.clientContacts}
            companies={vault.companies}
            branches={vault.clientBranches}
            activeCompanyId={activeCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            canEdit={canAccessPage(currentUser.role, 'add_contact')}
            onAddNewContact={() => openGlpiAddPage('add_contact')}
            onEditContact={(contact) => {
              setReturnPageAfterEdit('cmp_contacts');
              setEditingContact(contact);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_contact');
            }}
            onDeleteContact={handleDeleteContact}
          />
        )}

        {activePage === 'cmp_assets' && canAccessPage(currentUser.role, 'cmp_assets') && (
          <ClientAssetsSummaryView
            companies={vault.companies}
            entries={vault.entries}
            replacementLogs={vault.partReplacementLogs}
            activeCompanyId={activeCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            onViewEntry={(entry) => setDetailEntryId(entry.id)}
          />
        )}

        {activePage === 'cmp_services' && canAccessPage(currentUser.role, 'cmp_services') && (
          <ClientServicesSummaryView
            companies={vault.companies}
            branches={vault.clientBranches}
            contacts={vault.clientContacts}
            vendorContracts={vault.vendorContracts}
            serviceProjects={vault.serviceProjects}
            maintenanceRecords={vault.maintenanceRecords}
            helpdeskTickets={vault.helpdeskTickets}
            activeCompanyId={activeCompanyId}
            onSelectCompanyContext={(companyId) => setActiveCompanyId(companyId)}
          />
        )}

        {activePage === 'managed_services' &&
          canAccessPage(currentUser.role, 'managed_services') && (
            <ManagedServicesView
              contracts={companyFilteredManagedContracts}
              companies={vault.companies}
              branches={vault.clientBranches}
              entries={vault.entries}
              tickets={vault.helpdeskTickets}
              maintenanceRecords={vault.maintenanceRecords}
              serviceReports={vault.serviceReports}
              invoices={vault.clientInvoices}
              activeCompanyId={effectiveCompanyId}
              onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
              canManage={canCreateEditManagedServices(currentUser.role)}
              canUpdateOps={canUpdateManagedServiceOperations(currentUser.role)}
              canConvertBilling={canConvertManagedBillingToInvoice(currentUser.role)}
              canSeeMargin={canSeeProductCatalogCost(currentUser.role)}
              actorName={currentUser.name}
              onPatchContract={handlePatchManagedService}
              onAddNew={() => openGlpiAddPage('add_managed_service')}
              onEdit={(contract) => {
                setReturnPageAfterEdit('managed_services');
                setEditingManagedContract(contract);
                setRenewingManagedContract(null);
                setGlpiFormKey((k) => k + 1);
                setActivePage('add_managed_service');
              }}
              onRenew={handleOpenRenewManagedService}
              onDelete={handleDeleteManagedService}
              onMarkVisitDone={handleMarkManagedVisitDone}
              onCreateMaintenanceFromVisit={handleOpenMaintenanceFromVisit}
              onCreateBaitFromVisit={handleOpenBaitFromVisit}
              onCreateInvoiceFromBilling={handleCreateInvoiceFromManagedPeriod}
              onCreateTicketForContract={handleCreateTicketFromManagedContract}
            />
          )}

        {activePage === 'third_party_services' &&
          canAccessPage(currentUser.role, 'third_party_services') && (
            <ThirdPartyServicesView
              workOrders={companyFilteredThirdPartyWorkOrders}
              partners={vault.thirdPartyPartners}
              companies={vault.companies}
              branches={vault.clientBranches}
              serviceProjects={vault.serviceProjects}
              tickets={vault.helpdeskTickets}
              maintenanceRecords={vault.maintenanceRecords}
              deviceHandovers={vault.deviceHandovers}
              managedContracts={vault.managedServiceContracts}
              activeCompanyId={effectiveCompanyId}
              onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
              canManage={canManageThirdPartyServices(currentUser.role)}
              canConvertPayable={canConvertThirdPartyToAp(currentUser.role)}
              currentUserName={currentUser.name}
              savedUserSignatureDataUrl={myUserSignatureDataUrl}
              onAddWorkOrder={() => openGlpiAddPage('add_third_party_wo')}
              onEditWorkOrder={(wo) => {
                setReturnPageAfterEdit('third_party_services');
                setEditingThirdPartyWo(wo);
                setGlpiFormKey((k) => k + 1);
                setActivePage('add_third_party_wo');
              }}
              onDeleteWorkOrder={handleDeleteThirdPartyWorkOrder}
              onUpdateWorkOrderStatus={handleUpdateThirdPartyStatus}
              onUpdateWorkOrderProgress={handleUpdateThirdPartyProgress}
              onSignWorkOrder={handleSignThirdPartyWorkOrder}
              onConvertToPayable={handleConvertThirdPartyToPayable}
              onSavePartner={handleSaveThirdPartyPartner}
              onDeletePartner={handleDeleteThirdPartyPartner}
            />
          )}

        {activePage === 'maintenance' && canAccessPage(currentUser.role, 'maintenance') && (
          <MaintenanceView
            records={vault.maintenanceRecords}
            companies={vault.companies}
            entries={vault.entries}
            activeCompanyId={activeCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            canEdit={canAccessPage(currentUser.role, 'add_maintenance')}
            canCreateServiceReport={canAccessPage(currentUser.role, 'add_service_report')}
            onAddNew={() => openGlpiAddPage('add_maintenance')}
            onEdit={(record) => {
              setReturnPageAfterEdit('maintenance');
              setEditingMaintenance(record);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_maintenance');
            }}
            onDelete={handleDeleteMaintenance}
            onChangeStatus={handleChangeMaintenanceStatus}
            onViewAsset={(entry) => setDetailEntryId(entry.id)}
            onCreateServiceReport={openServiceReportFromMaintenance}
          />
        )}

        {activePage === 'projects' && canAccessPage(currentUser.role, 'projects') && (
          <ServiceProjectsView
            projects={vault.serviceProjects}
            companies={vault.companies}
            entries={vault.entries}
            thirdPartyWorkOrders={vault.thirdPartyWorkOrders}
            replacementLogs={vault.partReplacementLogs}
            activeCompanyId={activeCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            canEdit={canAccessPage(currentUser.role, 'add_project')}
            canCreateServiceReport={canAccessPage(currentUser.role, 'add_service_report')}
            onAddNew={() => openGlpiAddPage('add_project')}
            onEdit={(project) => {
              setReturnPageAfterEdit('projects');
              setEditingProject(project);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_project');
            }}
            onDelete={handleDeleteProject}
            onToggleTask={handleToggleProjectTask}
            onAddTask={handleAddProjectTask}
            onChangeStatus={handleChangeProjectStatus}
            onCreateServiceReport={openServiceReportFromProject}
          />
        )}

        {activePage === 'service_reports' && canAccessPage(currentUser.role, 'service_reports') && (
          <ServiceReportsView
            reports={vault.serviceReports}
            companies={vault.companies}
            branches={vault.clientBranches}
            entries={vault.entries}
            activeCompanyId={activeCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            canEdit={canAccessPage(currentUser.role, 'add_service_report')}
            canCreateInvoice={canAccessPage(currentUser.role, 'add_invoice')}
            currentUserName={currentUser.name}
            savedUserSignatureDataUrl={myUserSignatureDataUrl}
            onAddNew={() => openGlpiAddPage('add_service_report')}
            onEdit={(report) => {
              setReturnPageAfterEdit('service_reports');
              setEditingServiceReport(report);
              setServiceReportDraftPrefill(null);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_service_report');
            }}
            onDelete={handleDeleteServiceReport}
            onChangeStatus={handleChangeServiceReportStatus}
            onSignReport={handleSignServiceReport}
            onViewAsset={(entry) => setDetailEntryId(entry.id)}
            onCreateInvoice={handleConvertServiceReportToInvoice}
          />
        )}

        {activePage === 'device_handovers' && canAccessPage(currentUser.role, 'device_handovers') && (
          <DeviceHandoversView
            handovers={vault.deviceHandovers}
            companies={vault.companies}
            branches={vault.clientBranches}
            entries={vault.entries}
            tickets={vault.helpdeskTickets}
            maintenanceRecords={vault.maintenanceRecords}
            serviceProjects={vault.serviceProjects}
            activeCompanyId={activeCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            canEdit={canAccessPage(currentUser.role, 'add_handover')}
            canSeeSecrets={userCanSeeSecrets}
            currentUserName={currentUser.name}
            savedUserSignatureDataUrl={myUserSignatureDataUrl}
            onAddNew={() => openGlpiAddPage('add_handover')}
            onEdit={(handover) => {
              setReturnPageAfterEdit('device_handovers');
              setEditingHandover(handover);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_handover');
            }}
            onDelete={handleDeleteHandover}
            onChangeStatus={handleChangeHandoverStatus}
            onSignHandover={handleSignDeviceHandover}
            onMarkReturned={handleMarkHandoverReturned}
            onViewAsset={(entry) => setDetailEntryId(entry.id)}
            onCreateMaintenanceFromHandover={openMaintenanceFromHandover}
            onCreateReportFromHandover={openServiceReportFromHandover}
          />
        )}

        {/* Dedicated Helpdesk & SLA Sub-Menu Views */}
        {activePage === 'hd_tickets' && canAccessPage(currentUser.role, 'hd_tickets') && (
          <HelpdeskTicketsView
            key={`hd_tickets_${selectedTicketForQueue ?? 'default'}`}
            tickets={vault.helpdeskTickets}
            contracts={vault.vendorContracts}
            companies={vault.companies}
            entries={vault.entries}
            knowledgeArticles={vault.knowledgeArticles}
            activeCompanyId={activeCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            initialSelectedTicketId={selectedTicketForQueue}
            onAddNewTicket={() => openGlpiAddPage('add_ticket')}
            onEditTicket={(ticket) => {
              setReturnPageAfterEdit('hd_tickets');
              setEditingTicket(ticket);
              setDefaultTicketContractId(ticket.contractId);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_ticket');
            }}
            onDeleteTicket={handleDeleteTicket}
            onChangeTicketStatus={handleChangeTicketStatus}
            onAddTicketFollowUp={handleAddTicketFollowUp}
            onOpenKbPage={() => setActivePage('hd_kb')}
          />
        )}

        {activePage === 'hd_board' && canAccessPage(currentUser.role, 'hd_board') && (
          <HelpdeskBoardView
            tickets={vault.helpdeskTickets}
            companies={vault.companies}
            contracts={vault.vendorContracts}
            activeCompanyId={activeCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            onAddNewTicket={() => openGlpiAddPage('add_ticket')}
            onChangeTicketStatus={handleChangeTicketStatus}
            onOpenTicketInQueue={(ticketId) => {
              setSelectedTicketForQueue(ticketId);
              setActivePage('hd_tickets');
            }}
          />
        )}

        {activePage === 'hd_sla' && canAccessPage(currentUser.role, 'hd_sla') && (
          <HelpdeskSlaView
            tickets={vault.helpdeskTickets}
            contracts={vault.vendorContracts}
            companies={vault.companies}
            activeCompanyId={activeCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            onOpenTicketInQueue={(ticketId) => {
              setSelectedTicketForQueue(ticketId);
              setActivePage('hd_tickets');
            }}
            onChangeTicketStatus={handleChangeTicketStatus}
          />
        )}

        {activePage === 'hd_contracts' && canAccessPage(currentUser.role, 'hd_contracts') && (
          <VendorContractsView
            contracts={vault.vendorContracts}
            companies={vault.companies}
            tickets={vault.helpdeskTickets}
            activeCompanyId={activeCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            canEdit={canAccessPage(currentUser.role, 'add_contract')}
            canCreateTicket={canAccessPage(currentUser.role, 'add_ticket')}
            onAddNewContract={() => openGlpiAddPage('add_contract')}
            onEditContract={(contract) => {
              setReturnPageAfterEdit('hd_contracts');
              setEditingContract(contract);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_contract');
            }}
            onDeleteContract={handleDeleteContract}
            onCreateTicketForContract={(contract) => {
              if (contract.companyId) setActiveCompanyId(contract.companyId);
              openGlpiAddPage('add_ticket', { contractId: contract.id });
            }}
          />
        )}

        {activePage === 'hd_kb' && canAccessPage(currentUser.role, 'hd_kb') && (
          <HelpdeskKnowledgeView
            articles={vault.knowledgeArticles}
            onAddNewArticle={() => openGlpiAddPage('add_kb')}
            onEditArticle={(article) => {
              setReturnPageAfterEdit('hd_kb');
              setEditingKnowledgeArticle(article);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_kb');
            }}
            onDeleteArticle={handleDeleteKnowledgeArticle}
          />
        )}

        {activePage === 'hd_reports' && canAccessPage(currentUser.role, 'hd_reports') && (
          <HelpdeskReportsView
            tickets={vault.helpdeskTickets}
            companies={vault.companies}
            contracts={vault.vendorContracts}
            activeCompanyId={activeCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
          />
        )}

        {/* Dedicated Finance & BOP Sub-Menu Views */}
        {activePage === 'fin_overview' && canAccessPage(currentUser.role, 'fin_overview') && (
          <FinanceOverviewView
            transactions={vault.financeTransactions}
            companies={vault.companies}
            partInboundLogs={vault.partInboundLogs}
            replacementLogs={vault.partReplacementLogs}
            vendorContracts={vault.vendorContracts}
            serviceProjects={vault.serviceProjects}
            accounts={vault.financeAccounts}
            transfers={vault.financeTransfers}
            supplierPayables={vault.supplierPayables}
            clientInvoices={vault.clientInvoices}
            payrollSlips={vault.payrollSlips}
            thirdPartyWorkOrders={vault.thirdPartyWorkOrders}
            activeCompanyId={effectiveCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            onAddNewFinance={(financeType) =>
              openGlpiAddPage('add_finance', { financeType: financeType ?? 'BOP Kunjungan' })
            }
            onNavigateTab={(page) => {
              if (!canAccessPage(currentUser.role, page)) return;
              if (isFullFinancePage(page)) setWorkspaceContext('finance');
              setActivePage(page);
            }}
          />
        )}

        {activePage === 'fin_accounts' && canAccessPage(currentUser.role, 'fin_accounts') && (
          <FinanceAccountsView
            accounts={vault.financeAccounts}
            transactions={vault.financeTransactions}
            transfers={vault.financeTransfers}
            supplierPayables={vault.supplierPayables}
            companies={vault.companies}
            canManage={financeLevel === 'full'}
            onSaveAccount={handleSaveFinanceAccount}
            onCreateTransfer={handleCreateFinanceTransfer}
          />
        )}

        {activePage === 'fin_bop' && canAccessPage(currentUser.role, 'fin_bop') && (
          <FinanceBopView
            transactions={vault.financeTransactions}
            companies={vault.companies}
            branches={vault.clientBranches}
            projects={vault.serviceProjects}
            maintenanceRecords={vault.maintenanceRecords}
            reports={vault.serviceReports}
            activeCompanyId={effectiveCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            onAddNewBop={() =>
              openGlpiAddPage('add_finance', { financeType: 'BOP Kunjungan' })
            }
            onEdit={(tx) => {
              if (financeLevel === 'bop_only' && tx.type !== 'BOP Kunjungan') return;
              setReturnPageAfterEdit('fin_bop');
              setEditingFinance(tx);
              setDefaultFinanceType(tx.type);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_finance');
            }}
            onDelete={handleDeleteFinance}
            onChangeStatus={handleChangeFinanceStatus}
          />
        )}

        {activePage === 'fin_ledger' && canAccessPage(currentUser.role, 'fin_ledger') && (
          <FinanceLedgerView
            transactions={vault.financeTransactions}
            companies={vault.companies}
            accounts={vault.financeAccounts}
            activeCompanyId={effectiveCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            onAddNewFinance={(financeType) =>
              openGlpiAddPage('add_finance', {
                financeType: financeType ?? 'Pemasukan / Tagihan Klien',
              })
            }
            onEdit={(tx) => {
              setReturnPageAfterEdit('fin_ledger');
              setEditingFinance(tx);
              setDefaultFinanceType(tx.type);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_finance');
            }}
            onDelete={handleDeleteFinance}
            onChangeStatus={handleChangeFinanceStatus}
          />
        )}

        {activePage === 'fin_invoices' && canAccessPage(currentUser.role, 'fin_invoices') && (
          <FinanceInvoicesView
            invoices={vault.clientInvoices}
            companies={vault.companies}
            branches={vault.clientBranches}
            projects={vault.serviceProjects}
            accounts={vault.financeAccounts}
            paymentConfirmations={vault.invoicePaymentConfirmations}
            activeCompanyId={effectiveCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            canEdit={canAccessPage(currentUser.role, 'add_invoice')}
            onAddNew={() => openGlpiAddPage('add_invoice')}
            onEdit={(inv) => {
              setReturnPageAfterEdit('fin_invoices');
              setEditingInvoice(inv);
              setInvoicePrefillDraft(null);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_invoice');
            }}
            onDelete={handleDeleteInvoice}
            onChangeStatus={handleChangeInvoiceStatus}
            onRecordPayment={handleRecordInvoicePayment}
            onVerifyPaymentConfirmation={handleVerifyClientPaymentConfirmation}
            onRejectPaymentConfirmation={handleRejectClientPaymentConfirmation}
          />
        )}

        {(activePage === 'fin_payables' || activePage === 'fin_aging_ar') &&
          canAccessPage(currentUser.role, activePage) && (
            <FinancePayablesAgingView
              mode={activePage === 'fin_aging_ar' ? 'ar' : 'ap'}
              payables={vault.supplierPayables}
              suppliers={vault.suppliers}
              inboundLogs={vault.partInboundLogs}
              purchaseRequests={vault.purchaseRequests}
              invoices={vault.clientInvoices}
              companies={vault.companies}
              branches={vault.clientBranches}
              accounts={vault.financeAccounts}
              activeCompanyId={effectiveCompanyId}
              onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
              canManage={financeLevel === 'full'}
              onSavePayable={handleSaveSupplierPayable}
              onPayPayable={handlePaySupplierPayable}
              onDeletePayable={handleDeleteSupplierPayable}
              onOpenInvoicePage={() => setActivePage('fin_invoices')}
            />
          )}

        {activePage === 'fin_reports' && canAccessPage(currentUser.role, 'fin_reports') && (
          <FinanceReportsView
            currentUserName={currentUser.name}
            companies={vault.companies}
            activeCompanyId={effectiveCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            accounts={vault.financeAccounts}
            transfers={vault.financeTransfers}
            financeTransactions={vault.financeTransactions}
            clientInvoices={vault.clientInvoices}
            supplierPayables={vault.supplierPayables}
            replacementLogs={vault.partReplacementLogs}
            payrollSlips={vault.payrollSlips}
            thirdPartyWorkOrders={vault.thirdPartyWorkOrders}
          />
        )}

        {(activePage === 'fin_accounting' ||
          (activePage.startsWith('fin_acc_') &&
            activePage !== 'fin_acc_recurring' &&
            activePage !== 'fin_acc_budget' &&
            activePage !== 'fin_acc_cost_center' &&
            activePage !== 'fin_acc_currency')) &&
          canAccessPage(currentUser.role, activePage) && (() => {
            const sectionMap: Partial<Record<AppPage, AccountingTab>> = {
              fin_accounting: 'tax',
              fin_acc_tax: 'tax',
              fin_acc_journals: 'journals',
              fin_acc_ledger: 'ledger',
              fin_acc_reports: 'reports',
              fin_acc_reconciliation: 'reconciliation',
              fin_acc_fixed_assets: 'fixed_assets',
              fin_acc_closing: 'closing',
              fin_acc_mapping: 'mapping',
              fin_acc_coa: 'coa',
            };
            const targetSection: AccountingTab = sectionMap[activePage] ?? 'tax';
            return (
              <AccountingTaxView
                section={targetSection}
                onNavigateSection={(nextSec) => {
                  const pageMap: Record<AccountingTab, AppPage> = {
                    tax: 'fin_acc_tax',
                    journals: 'fin_acc_journals',
                    ledger: 'fin_acc_ledger',
                    reports: 'fin_acc_reports',
                    reconciliation: 'fin_acc_reconciliation',
                    fixed_assets: 'fin_acc_fixed_assets',
                    closing: 'fin_acc_closing',
                    mapping: 'fin_acc_mapping',
                    coa: 'fin_acc_coa',
                  };
                  setActivePage(pageMap[nextSec]);
                }}
                vault={vault}
                currentUserName={currentUser.name}
            onUpdateCoa={(nextCoa: CoaAccount[]) => {
              persistVault((prev) => ({ ...prev, chartOfAccounts: nextCoa }));
            }}
            onAddJournal={(entry: JournalEntry) => {
              persistVault((prev) => ({
                ...prev,
                journalEntries: [entry, ...(prev.journalEntries ?? [])],
              }));
            }}
            onBulkAddJournals={(entries: JournalEntry[], ensureCoa?: CoaAccount[]) => {
              persistVault((prev) => ({
                ...prev,
                chartOfAccounts: ensureCoa ?? prev.chartOfAccounts ?? [],
                journalEntries: [...entries, ...(prev.journalEntries ?? [])],
              }));
            }}
            onDeleteJournal={(journalId: string) => {
              persistVault((prev) => ({
                ...prev,
                journalEntries: (prev.journalEntries ?? []).filter((j) => j.id !== journalId),
              }));
            }}
            onUpdateJournal={(journalId: string, updater: (prev: JournalEntry) => JournalEntry) => {
              persistVault((prev) => ({
                ...prev,
                journalEntries: (prev.journalEntries ?? []).map((j) =>
                  j.id === journalId ? updater(j) : j
                ),
              }));
            }}
            onVoidJournal={(
              originalId: string,
              reversalEntry: JournalEntry,
              reason: string,
              actorName: string
            ) => {
              const now = new Date().toISOString();
              persistVault((prev) => ({
                ...prev,
                journalEntries: [
                  reversalEntry,
                  ...(prev.journalEntries ?? []).map((j) =>
                    j.id === originalId
                      ? {
                          ...j,
                          status: 'Void' as const,
                          voidedBy: actorName,
                          voidedAt: now,
                          voidReason: reason,
                          reversedByJournalId: reversalEntry.id,
                          updatedAt: now,
                        }
                      : j
                  ),
                ],
              }));
            }}
            onSaveMapping={(mapping: AccountingAccountMapping) => {
              persistVault((prev) => ({ ...prev, accountingMapping: mapping }));
            }}
            onClosePeriod={(period: AccountingPeriodLock, closingJournal: JournalEntry | null) => {
              persistVault((prev) => ({
                ...prev,
                accountingPeriods: [period, ...(prev.accountingPeriods ?? [])],
                journalEntries: closingJournal
                  ? [closingJournal, ...(prev.journalEntries ?? [])]
                  : prev.journalEntries ?? [],
              }));
            }}
            onReopenPeriod={(periodId: string, reason: string, actorName: string) => {
              const now = new Date().toISOString();
              persistVault((prev) => {
                const periods = prev.accountingPeriods ?? [];
                const target = periods.find((p) => p.id === periodId);
                const journals = prev.journalEntries ?? [];
                let nextJournals = journals;
                if (target?.closingJournalId) {
                  const origClosing = journals.find((j) => j.id === target.closingJournalId);
                  if (origClosing && origClosing.status === 'Posted') {
                    const revClosing = buildReversalJournal(
                      origClosing,
                      journals.map((j) => j.journalNumber),
                      actorName,
                      `Buka kembali periode ${target.periodMonth}: ${reason}`,
                      origClosing.entryDate
                    );
                    nextJournals = [
                      revClosing,
                      ...journals.map((j) =>
                        j.id === origClosing.id
                          ? {
                              ...j,
                              status: 'Void' as const,
                              voidedBy: actorName,
                              voidedAt: now,
                              voidReason: reason,
                              reversedByJournalId: revClosing.id,
                              updatedAt: now,
                            }
                          : j
                      ),
                    ];
                  }
                }
                return {
                  ...prev,
                  accountingPeriods: periods.map((p) =>
                    p.id === periodId
                      ? {
                          ...p,
                          status: 'Reopened' as const,
                          reopenedAt: now,
                          reopenedBy: actorName,
                          reopenReason: reason,
                        }
                      : p
                  ),
                  journalEntries: nextJournals,
                };
              });
            }}
            onSaveTaxFiling={(record: TaxFilingRecord) => {
              persistVault((prev) => {
                const list = prev.taxFilings ?? [];
                const exists = list.some((f) => f.id === record.id);
                return {
                  ...prev,
                  taxFilings: exists
                    ? list.map((f) => (f.id === record.id ? record : f))
                    : [record, ...list],
                };
              });
            }}
            onDeleteTaxFiling={(filingId: string) => {
              persistVault((prev) => ({
                ...prev,
                taxFilings: (prev.taxFilings ?? []).filter((f) => f.id !== filingId),
              }));
            }}
            onImportBankLines={(lines: BankStatementLine[]) => {
              persistVault((prev) => ({
                ...prev,
                bankStatementLines: [...lines, ...(prev.bankStatementLines ?? [])],
              }));
            }}
            onUpdateBankLine={(
              lineId: string,
              updater: (prev: BankStatementLine) => BankStatementLine
            ) => {
              persistVault((prev) => ({
                ...prev,
                bankStatementLines: (prev.bankStatementLines ?? []).map((line) =>
                  line.id === lineId ? updater(line) : line
                ),
              }));
            }}
            onDeleteBankLine={(lineId: string) => {
              persistVault((prev) => ({
                ...prev,
                bankStatementLines: (prev.bankStatementLines ?? []).filter(
                  (line) => line.id !== lineId
                ),
              }));
            }}
            onCreateBankAdjustment={(lineId: string, entry: JournalEntry) => {
              persistVault((prev) => ({
                ...prev,
                journalEntries: [entry, ...(prev.journalEntries ?? [])],
                bankStatementLines: (prev.bankStatementLines ?? []).map((line) =>
                  line.id === lineId
                    ? {
                        ...line,
                        matchStatus: 'adjusted' as const,
                        matchedJournalId: entry.id,
                      }
                    : line
                ),
              }));
            }}
            onSaveFixedAsset={(asset: FixedAssetRecord) => {
              persistVault((prev) => {
                const list = prev.fixedAssets ?? [];
                const exists = list.some((a) => a.id === asset.id);
                return {
                  ...prev,
                  fixedAssets: exists
                    ? list.map((a) => (a.id === asset.id ? asset : a))
                    : [asset, ...list],
                };
              });
            }}
            onDeleteFixedAsset={(assetId: string) => {
              persistVault((prev) => ({
                ...prev,
                fixedAssets: (prev.fixedAssets ?? []).filter((a) => a.id !== assetId),
              }));
            }}
            onUpdateInvoiceTaxMeta={(
              invoiceId: string,
              patch: { taxInvoiceNumber?: string; withholdingSlipNo?: string }
            ) => {
              const now = new Date().toISOString();
              persistVault((prev) => ({
                ...prev,
                clientInvoices: prev.clientInvoices.map((inv) =>
                  inv.id === invoiceId ? { ...inv, ...patch, updatedAt: now } : inv
                ),
              }));
            }}
            onUpdateInputTaxNsfp={(kind: 'ap' | 'pr', id: string, taxInvoiceNumber: string) => {
              const now = new Date().toISOString();
              persistVault((prev) =>
                kind === 'ap'
                  ? {
                      ...prev,
                      supplierPayables: prev.supplierPayables.map((ap) =>
                        ap.id === id ? { ...ap, taxInvoiceNumber, updatedAt: now } : ap
                      ),
                    }
                  : {
                      ...prev,
                      purchaseRequests: prev.purchaseRequests.map((pr) =>
                        pr.id === id ? { ...pr, taxInvoiceNumber, updatedAt: now } : pr
                      ),
                    }
              );
            }}
          />
            );
          })()}

        {activePage === 'fin_acc_recurring' &&
          canAccessPage(currentUser.role, 'fin_acc_recurring') && (
            <RecurringJournalsView
              templates={vault.recurringJournals ?? []}
              coa={vault.chartOfAccounts ?? []}
              companies={vault.companies}
              projects={vault.serviceProjects}
              existingJournals={vault.journalEntries ?? []}
              currentUserName={currentUser.name}
              onSaveTemplate={(tpl: RecurringJournalTemplate) => {
                persistVault((prev) => {
                  const list = prev.recurringJournals ?? [];
                  const exists = list.some((x) => x.id === tpl.id);
                  return {
                    ...prev,
                    recurringJournals: exists
                      ? list.map((x) => (x.id === tpl.id ? tpl : x))
                      : [tpl, ...list],
                  };
                });
              }}
              onDeleteTemplate={(id: string) => {
                persistVault((prev) => ({
                  ...prev,
                  recurringJournals: (prev.recurringJournals ?? []).filter((x) => x.id !== id),
                }));
              }}
              onRunDueTemplates={(
                newJournals: JournalEntry[],
                updatedTemplates: RecurringJournalTemplate[]
              ) => {
                const updatedMap = new Map(updatedTemplates.map((tItem) => [tItem.id, tItem]));
                persistVault((prev) => ({
                  ...prev,
                  journalEntries: [...newJournals, ...(prev.journalEntries ?? [])],
                  recurringJournals: (prev.recurringJournals ?? []).map(
                    (tpl) => updatedMap.get(tpl.id) ?? tpl
                  ),
                }));
              }}
              onEnsureStarterCoa={(nextCoa: CoaAccount[]) => {
                persistVault((prev) => ({ ...prev, chartOfAccounts: nextCoa }));
              }}
            />
          )}

        {activePage === 'fin_acc_budget' &&
          canAccessPage(currentUser.role, 'fin_acc_budget') && (
            <BudgetVsActualView
              coa={vault.chartOfAccounts ?? []}
              budgets={vault.accountBudgets ?? []}
              journals={vault.journalEntries ?? []}
              onSaveBudget={(item: AccountBudgetItem) => {
                persistVault((prev) => {
                  const list = prev.accountBudgets ?? [];
                  const exists = list.some(
                    (b) =>
                      b.id === item.id ||
                      (b.accountCode === item.accountCode && b.periodMonth === item.periodMonth)
                  );
                  return {
                    ...prev,
                    accountBudgets: exists
                      ? list.map((b) =>
                          b.id === item.id ||
                          (b.accountCode === item.accountCode && b.periodMonth === item.periodMonth)
                            ? item
                            : b
                        )
                      : [item, ...list],
                  };
                });
              }}
              onEnsureStarterCoa={(nextCoa: CoaAccount[]) => {
                persistVault((prev) => ({ ...prev, chartOfAccounts: nextCoa }));
              }}
            />
          )}

        {activePage === 'fin_acc_cost_center' &&
          canAccessPage(currentUser.role, 'fin_acc_cost_center') && (
            <CostCenterProfitabilityView
              companies={vault.companies}
              projects={vault.serviceProjects}
              invoices={vault.clientInvoices}
              financeTransactions={vault.financeTransactions}
              replacementLogs={vault.partReplacementLogs}
              journals={vault.journalEntries ?? []}
              activeCompanyId={effectiveCompanyId}
              onChangeActiveCompany={
                !isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined
              }
            />
          )}

        {activePage === 'fin_acc_currency' &&
          canAccessPage(currentUser.role, 'fin_acc_currency') && (
            <MultiCurrencyFxView
              rates={vault.currencyRates ?? []}
              coa={vault.chartOfAccounts ?? []}
              existingJournals={vault.journalEntries ?? []}
              currentUserName={currentUser.name}
              onSaveRate={(rate: CurrencyRateItem) => {
                persistVault((prev) => {
                  const list = prev.currencyRates ?? [];
                  const exists = list.some((r) => r.id === rate.id || r.code === rate.code);
                  return {
                    ...prev,
                    currencyRates: exists
                      ? list.map((r) => (r.id === rate.id || r.code === rate.code ? rate : r))
                      : [...list, rate].sort((a, b) => a.code.localeCompare(b.code)),
                  };
                });
              }}
              onDeleteRate={(id: string) => {
                persistVault((prev) => ({
                  ...prev,
                  currencyRates: (prev.currencyRates ?? []).filter((r) => r.id !== id),
                }));
              }}
              onBulkLoadRates={(nextRates: CurrencyRateItem[]) => {
                persistVault((prev) => ({ ...prev, currencyRates: nextRates }));
              }}
              onCreateFxDraftJournal={(entry: JournalEntry) => {
                persistVault((prev) => ({
                  ...prev,
                  journalEntries: [entry, ...(prev.journalEntries ?? [])],
                }));
              }}
            />
          )}

        {/* Master Katalog SKU (Inventory & Komersial) */}
        {activePage === 'com_catalog' && canAccessPage(currentUser.role, 'com_catalog') && (
          <ProductCatalogView
            catalog={vault.productCatalog}
            spareParts={vault.spareParts}
            canManage={canManageProductCatalog(currentUser.role)}
            canSeeCost={canSeeProductCatalogCost(currentUser.role)}
            onOpenWarehouseStock={() => setActivePage('inv_stock')}
            onSaveItem={handleSaveCatalogItem}
            onDeleteItem={handleDeleteCatalogItem}
            onToggleActive={handleToggleCatalogItemActive}
            onBulkImport={handleBulkImportCatalogItems}
          />
        )}

        {activePage === 'com_quotations' && canAccessPage(currentUser.role, 'com_quotations') && (
          <QuotationsView
            quotations={vault.clientQuotations}
            companies={vault.companies}
            branches={vault.clientBranches}
            activeCompanyId={effectiveCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            canEdit={canAccessPage(currentUser.role, 'add_quotation')}
            canConvertToInvoice={canAccessPage(currentUser.role, 'add_invoice')}
            canConvertToProject={canAccessPage(currentUser.role, 'add_project')}
            onAddNew={() => openGlpiAddPage('add_quotation')}
            onEdit={(qtn) => {
              setReturnPageAfterEdit('com_quotations');
              setEditingQuotation(qtn);
              setGlpiFormKey((k) => k + 1);
              setActivePage('add_quotation');
            }}
            onDelete={handleDeleteQuotation}
            onChangeStatus={handleChangeQuotationStatus}
            onConvertToInvoice={handleConvertQuotationToInvoice}
            onConvertToProject={handleConvertQuotationToProject}
          />
        )}

        {activePage === 'com_purchase_requests' &&
          canAccessPage(currentUser.role, 'com_purchase_requests') && (
            <PurchaseRequestsView
              purchaseRequests={vault.purchaseRequests}
              companies={vault.companies}
              projects={vault.serviceProjects}
              accounts={vault.financeAccounts}
              activeCompanyId={effectiveCompanyId}
              onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
              currentUserName={currentUser.name}
              canCreate={canAccessPage(currentUser.role, 'add_purchase_request')}
              canApproveAdmin={canApprovePrAdmin(currentUser.role)}
              canApproveFinance={canApprovePrFinance(currentUser.role)}
              onAddNew={() => openGlpiAddPage('add_purchase_request')}
              onEdit={(pr) => {
                setReturnPageAfterEdit('com_purchase_requests');
                setEditingPurchaseRequest(pr);
                setGlpiFormKey((k) => k + 1);
                setActivePage('add_purchase_request');
              }}
              onDelete={handleDeletePurchaseRequest}
              onApproveAdminStage={handleApprovePrAdminStage}
              onApproveFinanceStage={handleApprovePrFinanceStage}
              onRejectPr={handleRejectPr}
              onCompletePurchase={handleCompletePrPurchase}
              onUpdateReceipts={handleUpdatePrReceipts}
            />
          )}

        {/* Arena Misi KPI & Cashback Bonus */}
        {activePage === 'kpi_quest' && canAccessPage(currentUser.role, 'kpi_quest') && (
          <KpiQuestView
            currentUser={currentUser}
            config={vault.kpiQuestConfig}
            transactions={vault.kpiPointTransactions}
            claims={vault.kpiCashbackClaims}
            accounts={vault.financeAccounts}
            canPlay={canPlayKpiQuest(currentUser.role)}
            canConfigure={canConfigureKpiQuest(currentUser.role)}
            canApproveOwner={canApproveKpiCashbackOwner(currentUser.role)}
            canDisburseFinance={canDisburseKpiCashbackFinance(currentUser.role)}
            onRedeemCashback={handleRedeemKpiCashback}
            onOwnerReviewClaim={handleOwnerReviewKpiClaim}
            onFinanceDisburseClaim={handleFinanceDisburseKpiClaim}
            onSaveConfig={handleSaveKpiConfig}
            onToggleSound={handleToggleKpiSound}
          />
        )}

        {/* HRIS & Karyawan Views */}
        {activePage === 'hris_profile' && canAccessPage(currentUser.role, 'hris_profile') && (
          <HrisMyProfileView
            currentUser={currentUser}
            employees={vault.employeeProfiles}
            attendanceRecords={vault.attendanceRecords}
            leaveRequests={vault.leaveRequests}
            overtimeRequests={vault.overtimeRequests}
            payrollSlips={vault.payrollSlips}
            contracts={vault.employeeContracts}
            announcements={vault.hrAnnouncements}
            userSignature={myUserSignature}
            onSaveUserSignature={handleSaveUserSignature}
            onNavigateTo={(page) => {
              if (canAccessPage(currentUser.role, page)) setActivePage(page);
            }}
          />
        )}

        {activePage === 'hris_identity' && canAccessPage(currentUser.role, 'hris_identity') && (
          <HrisMyIdentityView
            currentUser={currentUser}
            employees={vault.employeeProfiles}
            contracts={vault.employeeContracts}
            onNavigateTo={(page) => {
              if (canAccessPage(currentUser.role, page)) setActivePage(page);
            }}
          />
        )}

        {activePage === 'hris_attendance' &&
          canAccessPage(currentUser.role, 'hris_attendance') && (
            <HrisAttendanceView
              currentUser={currentUser}
              activeShift={activeShift}
              attendanceRecords={vault.attendanceRecords}
              canViewAllEmployees={canViewAllAttendance(currentUser.role)}
              canCloseStaleShift={canManageHrPolicies(currentUser.role)}
              onOpenCheckInNow={() => setBypassCheckInAsSupervisor(false)}
              onRequestCheckOut={() => setCheckOutModalOpen(true)}
              onCloseStaleShift={handleCloseStaleAttendanceShift}
            />
          )}

        {activePage === 'hris_employees' &&
          canAccessPage(currentUser.role, 'hris_employees') && (
            <HrisEmployeesView
              employees={vault.employeeProfiles}
              canEditDirectory={canManageEmployeeDirectory(currentUser.role)}
              canSeePayroll={canSeePayroll(currentUser.role)}
              onSaveEmployee={handleSaveEmployee}
              onDeleteEmployee={handleDeleteEmployee}
            />
          )}

        {activePage === 'hris_leave' && canAccessPage(currentUser.role, 'hris_leave') && (
          <HrisLeaveView
            currentUser={currentUser}
            leaveRequests={vault.leaveRequests}
            canApproveLeave={canApproveLeaveRequests(currentUser.role)}
            onSubmitLeave={handleSubmitLeaveRequest}
            onReviewLeave={handleReviewLeaveRequest}
          />
        )}

        {activePage === 'hris_shifts' && canAccessPage(currentUser.role, 'hris_shifts') && (
          <HrisShiftHolidaysView
            settings={vault.hrShiftSettings}
            canEdit={canManageHrPolicies(currentUser.role)}
            onSaveSettings={handleSaveShiftSettings}
          />
        )}

        {activePage === 'hris_overtime' && canAccessPage(currentUser.role, 'hris_overtime') && (
          <HrisOvertimeCorrectionView
            currentUser={currentUser}
            overtimeRequests={vault.overtimeRequests}
            correctionRequests={vault.attendanceCorrections}
            canApprove={canManageHrPolicies(currentUser.role)}
            onSubmitOvertime={handleSubmitOvertime}
            onReviewOvertime={handleReviewOvertime}
            onSubmitCorrection={handleSubmitAttendanceCorrection}
            onReviewCorrection={handleReviewAttendanceCorrection}
          />
        )}

        {activePage === 'hris_payroll' && canAccessPage(currentUser.role, 'hris_payroll') && (
          <HrisPayrollView
            currentUser={currentUser}
            employees={vault.employeeProfiles}
            payrollSlips={vault.payrollSlips}
            kpiClaims={vault.kpiCashbackClaims}
            accounts={vault.financeAccounts}
            canManagePayroll={canManagePayroll(currentUser.role)}
            canReleasePayroll={canReleasePayroll(currentUser.role)}
            onGenerateMonthPayroll={handleGenerateMonthPayroll}
            onUpdateSlipStatus={handleUpdatePayrollStatus}
            onEditSlipDeduction={handleEditPayrollDeduction}
          />
        )}

        {activePage === 'hris_contracts' && canAccessPage(currentUser.role, 'hris_contracts') && (
          <HrisContractsDocsView
            employees={vault.employeeProfiles}
            contracts={vault.employeeContracts}
            canEdit={canManageHrPolicies(currentUser.role)}
            onSaveContract={handleSaveEmployeeContract}
            onDeleteContract={handleDeleteEmployeeContract}
          />
        )}

        {activePage === 'hris_announcements' &&
          canAccessPage(currentUser.role, 'hris_announcements') && (
            <HrisAnnouncementsView
              announcements={vault.hrAnnouncements}
              canManage={canManageHrPolicies(currentUser.role)}
              onPublishAnnouncement={handlePublishHrAnnouncement}
              onDeleteAnnouncement={handleDeleteHrAnnouncement}
            />
          )}

        {/* RDM Inventory Database Views */}
        {moduleMode && canAccessPage(currentUser.role, activePage) && (
          <DatabaseModuleView
            key={`${moduleMode}_${activeCompanyId}_${preFilterFolder}_${preFilterScope}`}
            mode={moduleMode}
            entries={companyFilteredEntries}
            folders={vault.folders}
            scopes={companyFilteredScopes}
            companies={vault.companies}
            activeCompanyId={effectiveCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            initialFolderFilter={preFilterFolder}
            initialScopeFilter={preFilterScope}
            canEditCategory={(cat) =>
              canAccessPage(currentUser.role, ADD_PAGE_BY_CATEGORY[cat])
            }
            onAddNew={(cat) => openNewEntryPage({ category: cat })}
            onEdit={openEditEntryPage}
            onViewDetail={(entry) => setDetailEntryId(entry.id)}
            onDelete={handleDeleteEntry}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activePage === 'scopes' && canAccessPage(currentUser.role, 'scopes') && (
          <ScopeExplorerView
            scopes={companyFilteredScopes}
            entries={companyFilteredEntries}
            companies={vault.companies}
            activeCompanyId={effectiveCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            onCreateScope={handleCreateScope}
            onUpdateScope={handleUpdateScope}
            onDeleteScope={handleDeleteScope}
            onViewEntry={(entry) => setDetailEntryId(entry.id)}
            onAddEntryInScope={(scopeId) => openNewEntryPage({ scopeId })}
          />
        )}

        {activePage === 'folders' && canAccessPage(currentUser.role, 'folders') && (
          <FolderManagerView
            folders={vault.folders}
            entries={companyFilteredEntries}
            companies={vault.companies}
            activeCompanyId={effectiveCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            onCreateFolder={handleCreateFolder}
            onUpdateFolder={handleUpdateFolder}
            onDeleteFolder={handleDeleteFolder}
            onMoveEntryToFolder={handleMoveEntryToFolder}
            onViewEntry={(entry) => setDetailEntryId(entry.id)}
            onAddEntryInFolder={(folderId) => openNewEntryPage({ folderId })}
          />
        )}

        {activePage === 'tags' && canAccessPage(currentUser.role, 'tags') && (
          <TagManagerView
            entries={companyFilteredEntries}
            companies={vault.companies}
            activeCompanyId={effectiveCompanyId}
            onChangeActiveCompany={!isClientUser && !isEmployeeOnlyUser ? setActiveCompanyId : undefined}
            onRenameTag={handleRenameTag}
            onDeleteTag={handleDeleteTag}
            onViewEntry={(entry) => setDetailEntryId(entry.id)}
          />
        )}

        {/* Separated RDM Entry Creation Pages */}
        {(() => {
          const sharedEditorProps: DedicatedEntryPageProps = {
            initialEntry: editingEntry,
            defaultFolderId: editorDefaultFolderId,
            defaultScopeId: editorDefaultScopeId,
            defaultCompanyId: defaultCompanyForForms,
            defaultLinkedAssetId: editorDefaultLinkedAssetId,
            defaultLinkedCredentialId: editorDefaultLinkedCredentialId,
            defaultRelatedEntryIds: editorDefaultRelatedIds,
            chainedFromName: editorChainedFromName,
            companies: vault.companies,
            folders: vault.folders,
            scopes: vault.scopes,
            existingEntries: vault.entries,
            onCreateInlineScope: handleCreateInlineScope,
            onSave: handleSaveEntry,
            onCancel: () => {
              setEditingEntry(null);
              setEditorChainedFromName(null);
              setActivePage(isAddPage(returnPageAfterEdit) ? 'data_all' : returnPageAfterEdit);
            },
          };

          if (activePage === 'add_session' && canAccessPage(currentUser.role, 'add_session')) {
            return <AddSessionPage key={editingEntry?.id ?? `new_session_${editorInstanceKey}`} {...sharedEditorProps} />;
          }
          if (activePage === 'add_asset' && canAccessPage(currentUser.role, 'add_asset')) {
            return <AddAssetPage key={editingEntry?.id ?? `new_asset_${editorInstanceKey}`} {...sharedEditorProps} />;
          }
          if (activePage === 'add_credential' && canAccessPage(currentUser.role, 'add_credential')) {
            return <AddCredentialPage key={editingEntry?.id ?? `new_cred_${editorInstanceKey}`} {...sharedEditorProps} />;
          }
          if (activePage === 'add_network' && canAccessPage(currentUser.role, 'add_network')) {
            return <AddNetworkPage key={editingEntry?.id ?? `new_net_${editorInstanceKey}`} {...sharedEditorProps} />;
          }
          if (activePage === 'add_license' && canAccessPage(currentUser.role, 'add_license')) {
            return <AddLicensePage key={editingEntry?.id ?? `new_lic_${editorInstanceKey}`} {...sharedEditorProps} />;
          }
          return null;
        })()}

        {/* Separated GLPI Module Creation / Edit Pages */}
        {activePage === 'add_company' && canAccessPage(currentUser.role, 'add_company') && (
          <AddCompanyPage
            key={editingCompany?.id ?? `new_cmp_${glpiFormKey}`}
            initialCompany={editingCompany}
            onSave={handleSaveCompany}
            onCancel={() => {
              setEditingCompany(null);
              setActivePage('cmp_directory');
            }}
          />
        )}

        {activePage === 'add_branch' && canAccessPage(currentUser.role, 'add_branch') && (
          <AddClientBranchPage
            key={editingBranch?.id ?? `new_br_${glpiFormKey}`}
            initialBranch={editingBranch}
            companies={vault.companies}
            defaultCompanyId={defaultCompanyForForms}
            onSave={handleSaveBranch}
            onCancel={() => {
              setEditingBranch(null);
              setActivePage('cmp_branches');
            }}
          />
        )}

        {activePage === 'add_contact' && canAccessPage(currentUser.role, 'add_contact') && (
          <AddClientContactPage
            key={editingContact?.id ?? `new_cnt_${glpiFormKey}`}
            initialContact={editingContact}
            companies={vault.companies}
            branches={vault.clientBranches}
            defaultCompanyId={defaultCompanyForForms}
            onSave={handleSaveContact}
            onCancel={() => {
              setEditingContact(null);
              setActivePage('cmp_contacts');
            }}
          />
        )}

        {activePage === 'add_sparepart' && canAccessPage(currentUser.role, 'add_sparepart') && (
          <AddSparePartPage
            key={editingSparePart?.id ?? `new_prt_${glpiFormKey}`}
            initialPart={editingSparePart}
            suppliers={vault.suppliers}
            onSave={handleSaveSparePart}
            onCancel={() => {
              setEditingSparePart(null);
              setActivePage(returnPageAfterEdit === 'inv_reorder' ? 'inv_reorder' : 'inv_stock');
            }}
          />
        )}

        {activePage === 'add_part_in' && canAccessPage(currentUser.role, 'add_part_in') && (
          <AddPartInboundPage
            key={`new_pin_${glpiFormKey}`}
            spareParts={vault.spareParts}
            productCatalog={vault.productCatalog}
            suppliers={vault.suppliers}
            defaultPartId={defaultPartForMovement}
            onSave={handleSavePartInbound}
            onCancel={() => {
              setDefaultPartForMovement(null);
              setActivePage(
                returnPageAfterEdit === 'inv_stock' || returnPageAfterEdit === 'inv_reorder'
                  ? returnPageAfterEdit
                  : 'inv_inbound'
              );
            }}
          />
        )}

        {activePage === 'add_part_out' && canAccessPage(currentUser.role, 'add_part_out') && (
          <AddPartOutboundPage
            key={editingPartReplacement?.id ?? `new_pout_${glpiFormKey}`}
            initialLog={editingPartReplacement}
            spareParts={vault.spareParts}
            productCatalog={vault.productCatalog}
            companies={vault.companies}
            entries={vault.entries}
            defaultCompanyId={defaultCompanyForForms}
            defaultPartId={defaultPartForMovement}
            defaultAssetId={defaultAssetForPartOut}
            onSave={handleSavePartOutbound}
            onCancel={() => {
              setEditingPartReplacement(null);
              setDefaultPartForMovement(null);
              setDefaultAssetForPartOut(null);
              setActivePage(
                returnPageAfterEdit === 'inv_stock' ||
                  returnPageAfterEdit === 'data_asset' ||
                  returnPageAfterEdit === 'data_all' ||
                  returnPageAfterEdit === 'summary'
                  ? returnPageAfterEdit
                  : 'inv_outbound'
              );
            }}
          />
        )}

        {activePage === 'add_opname' && canAccessPage(currentUser.role, 'add_opname') && (
          <AddStockOpnamePage
            key={`new_opn_${glpiFormKey}`}
            spareParts={vault.spareParts}
            onSave={handleSaveOpname}
            onCancel={() => setActivePage('inv_opname')}
          />
        )}

        {activePage === 'add_supplier' && canAccessPage(currentUser.role, 'add_supplier') && (
          <AddSupplierPage
            key={editingSupplier?.id ?? `new_sup_${glpiFormKey}`}
            initialSupplier={editingSupplier}
            onSave={handleSaveSupplier}
            onCancel={() => {
              setEditingSupplier(null);
              setActivePage('inv_suppliers');
            }}
          />
        )}

        {activePage === 'add_maintenance' && canAccessPage(currentUser.role, 'add_maintenance') && (
          <AddMaintenancePage
            key={editingMaintenance?.id ?? `new_mnt_${glpiFormKey}`}
            initialRecord={editingMaintenance}
            prefillRecord={maintenancePrefill}
            companies={vault.companies}
            entries={vault.entries}
            spareParts={vault.spareParts}
            defaultCompanyId={defaultCompanyForForms}
            onSave={handleSaveMaintenance}
            onCancel={() => {
              setEditingMaintenance(null);
              setMaintenancePrefill(null);
              setActivePage(
                returnPageAfterEdit === 'device_handovers' ||
                  returnPageAfterEdit === 'data_asset' ||
                  returnPageAfterEdit === 'data_all' ||
                  returnPageAfterEdit === 'summary'
                  ? returnPageAfterEdit
                  : 'maintenance'
              );
            }}
          />
        )}

        {activePage === 'add_managed_service' &&
          canAccessPage(currentUser.role, 'add_managed_service') && (
            <AddManagedServicePage
              key={
                editingManagedContract?.id ??
                renewingManagedContract?.id ??
                `new_msc_${glpiFormKey}`
              }
              initialContract={editingManagedContract}
              renewFromContract={renewingManagedContract}
              existingNumbers={vault.managedServiceContracts.map((m) => m.contractNumber)}
              companies={vault.companies}
              branches={vault.clientBranches}
              entries={vault.entries}
              productCatalog={vault.productCatalog}
              defaultCompanyId={defaultCompanyForForms}
              currentUserName={currentUser.name}
              onSave={handleSaveManagedService}
              onCancel={() => {
                setEditingManagedContract(null);
                setRenewingManagedContract(null);
                setActivePage('managed_services');
              }}
            />
          )}

        {activePage === 'add_project' && canAccessPage(currentUser.role, 'add_project') && (
          <AddProjectPage
            key={editingProject?.id ?? `new_prj_${glpiFormKey}`}
            initialProject={editingProject}
            companies={vault.companies}
            entries={vault.entries}
            spareParts={vault.spareParts}
            defaultCompanyId={defaultCompanyForForms}
            onSave={handleSaveProject}
            onCancel={() => {
              setEditingProject(null);
              setActivePage('projects');
            }}
          />
        )}

        {activePage === 'add_third_party_wo' &&
          canAccessPage(currentUser.role, 'add_third_party_wo') && (
            <AddThirdPartyWorkOrderPage
              key={editingThirdPartyWo?.id ?? `new_tpwo_${glpiFormKey}`}
              initialWorkOrder={editingThirdPartyWo}
              existingSpkNumbers={vault.thirdPartyWorkOrders.map((w) => w.spkNumber)}
              partners={vault.thirdPartyPartners}
              companies={vault.companies}
              branches={vault.clientBranches}
              serviceProjects={vault.serviceProjects}
              tickets={vault.helpdeskTickets}
              maintenanceRecords={vault.maintenanceRecords}
              deviceHandovers={vault.deviceHandovers}
              managedContracts={vault.managedServiceContracts}
              defaultCompanyId={defaultCompanyForForms}
              currentUserName={currentUser.name}
              savedUserSignatureDataUrl={myUserSignatureDataUrl}
              onSave={handleSaveThirdPartyWorkOrder}
              onCancel={() => {
                setEditingThirdPartyWo(null);
                setActivePage('third_party_services');
              }}
            />
          )}

        {activePage === 'add_service_report' && canAccessPage(currentUser.role, 'add_service_report') && (
          <AddServiceReportPage
            key={editingServiceReport?.id ?? `new_rpt_${glpiFormKey}`}
            initialReport={editingServiceReport}
            prefillDraft={serviceReportDraftPrefill}
            existingReportCount={vault.serviceReports.length}
            existingNumbers={vault.serviceReports.map((r) => r.reportNumber)}
            companies={vault.companies}
            branches={vault.clientBranches}
            contacts={vault.clientContacts}
            entries={vault.entries}
            spareParts={vault.spareParts}
            productCatalog={vault.productCatalog}
            serviceProjects={vault.serviceProjects}
            maintenanceRecords={vault.maintenanceRecords}
            replacementLogs={vault.partReplacementLogs}
            defaultCompanyId={defaultCompanyForForms}
            savedUserSignatureDataUrl={myUserSignatureDataUrl}
            onSave={handleSaveServiceReport}
            onCancel={() => {
              setEditingServiceReport(null);
              setServiceReportDraftPrefill(null);
              setActivePage(
                returnPageAfterEdit === 'maintenance' ||
                  returnPageAfterEdit === 'managed_services' ||
                  returnPageAfterEdit === 'projects' ||
                  returnPageAfterEdit === 'device_handovers'
                  ? returnPageAfterEdit
                  : 'service_reports'
              );
            }}
          />
        )}

        {activePage === 'add_handover' && canAccessPage(currentUser.role, 'add_handover') && (
          <AddDeviceHandoverPage
            key={editingHandover?.id ?? `new_hnd_${glpiFormKey}`}
            initialHandover={editingHandover}
            existingCount={vault.deviceHandovers.length}
            existingNumbers={vault.deviceHandovers.map((h) => h.handoverNumber)}
            companies={vault.companies}
            branches={vault.clientBranches}
            contacts={vault.clientContacts}
            entries={vault.entries}
            tickets={vault.helpdeskTickets}
            maintenanceRecords={vault.maintenanceRecords}
            serviceProjects={vault.serviceProjects}
            defaultCompanyId={defaultCompanyForForms}
            savedUserSignatureDataUrl={myUserSignatureDataUrl}
            onSave={handleSaveHandover}
            onCancel={() => {
              setEditingHandover(null);
              setActivePage('device_handovers');
            }}
          />
        )}

        {activePage === 'add_contract' && canAccessPage(currentUser.role, 'add_contract') && (
          <AddContractPage
            key={editingContract?.id ?? `new_ctr_${glpiFormKey}`}
            initialContract={editingContract}
            companies={vault.companies}
            defaultCompanyId={defaultCompanyForForms}
            onSave={handleSaveContract}
            onCancel={() => {
              setEditingContract(null);
              setActivePage('hd_contracts');
            }}
          />
        )}

        {activePage === 'add_ticket' && canAccessPage(currentUser.role, 'add_ticket') && (
          <AddTicketPage
            key={editingTicket?.id ?? `new_tkt_${glpiFormKey}`}
            initialTicket={editingTicket}
            companies={vault.companies}
            contracts={vault.vendorContracts}
            managedServiceContracts={vault.managedServiceContracts}
            entries={vault.entries}
            defaultCompanyId={defaultCompanyForForms}
            defaultContractId={defaultTicketContractId}
            defaultManagedContractId={defaultTicketManagedContractId}
            onSave={handleSaveTicket}
            onCancel={() => {
              setEditingTicket(null);
              setDefaultTicketContractId(null);
              setDefaultTicketManagedContractId(null);
              setActivePage(
                returnPageAfterEdit === 'hd_contracts'
                  ? 'hd_contracts'
                  : returnPageAfterEdit === 'managed_services'
                    ? 'managed_services'
                    : returnPageAfterEdit === 'hd_board'
                      ? 'hd_board'
                      : 'hd_tickets'
              );
            }}
          />
        )}

        {activePage === 'add_kb' && canAccessPage(currentUser.role, 'add_kb') && (
          <AddKnowledgeArticlePage
            key={editingKnowledgeArticle?.id ?? `new_kb_${glpiFormKey}`}
            initialArticle={editingKnowledgeArticle}
            onSave={handleSaveKnowledgeArticle}
            onCancel={() => {
              setEditingKnowledgeArticle(null);
              setActivePage('hd_kb');
            }}
          />
        )}

        {activePage === 'add_finance' && canAccessPage(currentUser.role, 'add_finance') && (
          <AddFinancePage
            key={editingFinance?.id ?? `new_fin_${defaultFinanceType}_${glpiFormKey}`}
            initialTransaction={editingFinance}
            defaultType={financeLevel === 'bop_only' ? 'BOP Kunjungan' : defaultFinanceType}
            existingCount={vault.financeTransactions.length}
            existingInvoiceNumbers={[
              ...vault.clientInvoices.map((i) => i.invoiceNumber),
              ...vault.financeTransactions
                .filter((f) => f.recordNumber.toUpperCase().startsWith('INV-'))
                .map((f) => f.recordNumber),
            ]}
            companies={vault.companies}
            branches={vault.clientBranches}
            projects={vault.serviceProjects}
            maintenanceRecords={vault.maintenanceRecords}
            reports={vault.serviceReports}
            accounts={vault.financeAccounts}
            defaultCompanyId={defaultCompanyForForms}
            restrictToBopOnly={financeLevel === 'bop_only'}
            onSave={handleSaveFinance}
            onCancel={() => {
              setEditingFinance(null);
              setActivePage(
                (returnPageAfterEdit === 'fin_overview' ||
                  returnPageAfterEdit === 'fin_bop' ||
                  returnPageAfterEdit === 'fin_ledger') &&
                  canAccessPage(currentUser.role, returnPageAfterEdit)
                  ? returnPageAfterEdit
                  : financeLevel === 'bop_only' || defaultFinanceType === 'BOP Kunjungan'
                    ? 'fin_bop'
                    : 'fin_ledger'
              );
            }}
          />
        )}

        {activePage === 'add_invoice' && canAccessPage(currentUser.role, 'add_invoice') && (
          <AddInvoicePage
            key={editingInvoice?.id ?? `new_inv_${glpiFormKey}`}
            initialInvoice={editingInvoice}
            prefillDraft={invoicePrefillDraft}
            existingCount={vault.clientInvoices.length}
            existingNumbers={[
              ...vault.clientInvoices.map((i) => i.invoiceNumber),
              ...vault.financeTransactions
                .filter((f) => f.recordNumber.toUpperCase().startsWith('INV-'))
                .map((f) => f.recordNumber),
            ]}
            companies={vault.companies}
            branches={vault.clientBranches}
            quotations={vault.clientQuotations}
            projects={vault.serviceProjects}
            reports={vault.serviceReports}
            accounts={vault.financeAccounts}
            productCatalog={vault.productCatalog}
            spareParts={vault.spareParts}
            defaultCompanyId={defaultCompanyForForms}
            currentUserName={currentUser.name}
            onSave={handleSaveInvoice}
            onCancel={() => {
              setEditingInvoice(null);
              setInvoicePrefillDraft(null);
              setActivePage(
                returnPageAfterEdit === 'com_quotations' ||
                  returnPageAfterEdit === 'managed_services' ||
                  returnPageAfterEdit === 'service_reports'
                  ? returnPageAfterEdit
                  : 'fin_invoices'
              );
            }}
          />
        )}

        {activePage === 'add_quotation' && canAccessPage(currentUser.role, 'add_quotation') && (
          <AddQuotationPage
            key={editingQuotation?.id ?? `new_qtn_${glpiFormKey}`}
            initialQuotation={editingQuotation}
            existingCount={vault.clientQuotations.length}
            existingNumbers={vault.clientQuotations.map((q) => q.quotationNumber)}
            companies={vault.companies}
            branches={vault.clientBranches}
            spareParts={vault.spareParts}
            productCatalog={vault.productCatalog}
            defaultCompanyId={defaultCompanyForForms}
            currentUserName={currentUser.name}
            onSave={handleSaveQuotation}
            onCancel={() => {
              setEditingQuotation(null);
              setActivePage('com_quotations');
            }}
          />
        )}

        {activePage === 'add_purchase_request' &&
          canAccessPage(currentUser.role, 'add_purchase_request') && (
            <AddPurchaseRequestPage
              key={editingPurchaseRequest?.id ?? `new_pr_${glpiFormKey}`}
              initialPr={editingPurchaseRequest}
              existingCount={vault.purchaseRequests.length}
              existingNumbers={vault.purchaseRequests.map((p) => p.prNumber)}
              companies={vault.companies}
              projects={vault.serviceProjects}
              tickets={vault.helpdeskTickets}
              suppliers={vault.suppliers}
              spareParts={vault.spareParts}
              defaultCompanyId={defaultCompanyForForms}
              currentUserId={currentUser.id}
              currentUserName={currentUser.name}
              currentUserRoleLabel={getRoleLabel(currentUser.role)}
              onSave={handleSavePurchaseRequest}
              onCancel={() => {
                setEditingPurchaseRequest(null);
                setActivePage('com_purchase_requests');
              }}
            />
          )}

        {activePage === 'cloud_files' && canAccessPage(currentUser.role, 'cloud_files') && (
          <CloudFileManagerView currentUser={currentUser} companies={vault.companies} />
        )}

        {activePage === 'backup' && canAccessPage(currentUser.role, 'backup') && (
          <BackupRestoreView
            vault={vault}
            currentUser={currentUser}
            onImportVault={handleImportVault}
            onClearAll={handleClearAll}
          />
        )}
      </div>

      {/* Check-Out & Auto-Logout Confirmation Modal */}
      {checkOutModalOpen && activeShift && (
        <CheckOutConfirmModal
          shift={activeShift}
          currentUser={currentUser}
          onConfirmCheckOut={(notes) => {
            void handleConfirmCheckOut(notes);
          }}
          onCancel={() => setCheckOutModalOpen(false)}
        />
      )}

      {/* Slide-over Detail Drawer */}
      {!isClientUser && (
        <EntryDetailDrawer
          entry={detailEntry}
          folders={vault.folders}
          allEntries={vault.entries}
          partReplacementLogs={vault.partReplacementLogs}
          maintenanceRecords={vault.maintenanceRecords}
          serviceReports={vault.serviceReports}
          deviceHandovers={vault.deviceHandovers}
          helpdeskTickets={vault.helpdeskTickets}
          onClose={() => setDetailEntryId(null)}
          onEdit={openEditEntryPage}
          onDuplicate={handleDuplicateEntry}
          onDelete={handleDeleteEntry}
          onToggleFavorite={handleToggleFavorite}
          onSelectRelatedEntry={(rel) => setDetailEntryId(rel.id)}
          onCreatePartReplacement={
            canAccessPage(currentUser.role, 'add_part_out')
              ? openPartReplacementFromAsset
              : undefined
          }
          onCreateMaintenance={
            canAccessPage(currentUser.role, 'add_maintenance')
              ? openMaintenanceFromAsset
              : undefined
          }
          onOpenRepairModule={(page) => {
            if (canAccessPage(currentUser.role, page)) {
              setActivePage(page);
            }
          }}
          hideCredentials={!userCanSeeSecrets}
        />
      )}

      {/* Account Security Modal (Screen PIN, 2FA Authenticator, Active Sessions) */}
      {pinSetupOpen && currentUser && (
        <PinSetupModal
          user={currentUser}
          onClose={() => setPinSetupOpen(false)}
          onUpdated={(updatedUser) => {
            setCurrentUser(updatedUser);
            lastActivityRef.current = Date.now();
          }}
          onSessionRevokedAll={handleLogout}
        />
      )}

      {/* Save Error / Retry Banner (shown only on failure so sync errors are never silent) */}
      {syncStatus === 'error' && (
        <div className="fixed bottom-5 left-5 z-50 flex max-w-md items-center gap-3 rounded-2xl border border-red-300 bg-white px-4 py-3 text-red-700 shadow-xl dark:border-red-900/70 dark:bg-zinc-900 dark:text-red-300">
          <ShieldAlert className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold">
              {t('Sinkronisasi data gagal', 'Data sync failed')}
            </p>
            <p className="truncate text-[11px] text-red-600/90 dark:text-red-300/80">
              {syncErrorMsg}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void performVaultSync(vault, currentUser)}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-red-600 px-2.5 text-[11px] font-semibold text-white hover:bg-red-700"
          >
            <RefreshCw className="h-3 w-3" />
            {t('Coba Lagi', 'Retry')}
          </button>
        </div>
      )}

      {/* Celebratory Toast when KPI Quest Points Are Awarded */}
      {kpiToast && (
        <div className="fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 rounded-2xl border border-brand-500/60 bg-zinc-950 px-4 py-3 text-white shadow-2xl">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-zinc-950">
            <Trophy className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-brand-400 tabular-nums">
                +{kpiToast.points} {isEn ? 'KPI POINTS' : 'POIN KPI'}
              </span>
              <span className="truncate text-[10px] text-zinc-400">{kpiToast.ref}</span>
            </div>
            <p className="truncate text-xs font-medium text-zinc-100">{kpiToast.title}</p>
          </div>
          <button
            type="button"
            onClick={() => setKpiToast(null)}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label={t('Tutup notifikasi poin', 'Close points notification')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
