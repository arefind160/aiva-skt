export type EntryCategory = 'session' | 'asset' | 'credential' | 'network' | 'license';

export type AssetStatus = 'Aktif' | 'Maintenance' | 'Cadangan' | 'Nonaktif';

export type CompanyStatus = 'Aktif' | 'Onboarding' | 'Nonaktif';

export interface CompanyEntity {
  id: string;
  code: string;
  name: string;
  industry: string;
  address: string;
  picName: string;
  picContact: string;
  status?: CompanyStatus;
  accountManager?: string;
  taxId?: string;
  notes: string;
  createdAt: string;
}

export type BranchSiteType =
  | 'Kantor Pusat'
  | 'Kantor Cabang'
  | 'Gudang / Pabrik'
  | 'Data Center / Server'
  | 'Outlet / Gerai';

export interface ClientBranch {
  id: string;
  companyId: string;
  branchCode: string;
  name: string;
  siteType: BranchSiteType;
  city: string;
  address: string;
  subnetCidr: string;
  picName: string;
  picPhone: string;
  isPrimary: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type ContactEscalationLevel =
  | 'Utama (PIC)'
  | 'Teknis / IT'
  | 'Approver / Finance'
  | 'Darurat / 24x7';

export interface ClientContact {
  id: string;
  companyId: string;
  branchId: string | null;
  name: string;
  roleTitle: string;
  department: string;
  phone: string;
  email: string;
  escalationLevel: ContactEscalationLevel;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type SparePartCategory =
  | 'Komputer & Server'
  | 'Laptop'
  | 'Printer & Scanner'
  | 'Jaringan'
  | 'Lainnya';

export interface SparePartItem {
  id: string;
  partCode: string;
  name: string;
  category: SparePartCategory;
  brandModel: string;
  unit: string;
  stockQty: number;
  minStock: number;
  location: string;
  unitPrice: number;
  supplierName: string;
  supplierContact: string;
  supplierInvoice: string;
  purchaseDate: string;
  supplierWarrantyMonths: number;
  supplierWarrantyExpiry: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PartInboundLog {
  id: string;
  catalogItemId?: string | null;
  sku?: string;
  partId: string;
  partCode: string;
  partName: string;
  qty: number;
  unitPrice: number;
  supplierName: string;
  supplierContact: string;
  invoiceNo: string;
  purchaseDate: string;
  supplierWarrantyMonths: number;
  supplierWarrantyExpiry: string;
  notes: string;
  createdAt: string;
}

export interface PartReplacementLog {
  id: string;
  catalogItemId?: string | null;
  sku?: string;
  partId: string;
  partCode: string;
  partName: string;
  qty: number;
  costPrice?: number;
  sellingPrice?: number;
  partSerialNumber: string;
  companyId: string | null;
  assetEntryId: string | null;
  assetLabel: string;
  replacementDate: string;
  partWarrantyMonths: number;
  partWarrantyExpiry: string;
  installedBy: string;
  installationDate: string;
  installWarrantyMonths: number;
  installWarrantyExpiry: string;
  installationNotes: string;
  maintenanceId?: string | null;
  projectId?: string | null;
  reportId?: string | null;
  invoiceId?: string | null;
  invoiceNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierEntity {
  id: string;
  code: string;
  name: string;
  categoryFocus: string;
  picName: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  createdAt: string;
}

export interface StockOpnameRecord {
  id: string;
  opnameDate: string;
  partId: string;
  partCode: string;
  partName: string;
  systemQty: number;
  physicalQty: number;
  difference: number;
  auditor: string;
  reason: string;
  createdAt: string;
}

export interface PartUsageItem {
  id?: string;
  partId: string;
  partName: string;
  qty: number;
  assetEntryId?: string | null;
  assetLabel?: string;
}

export type MaintenanceType = 'Preventif' | 'Korektif / Perbaikan' | 'Upgrade Komponen' | 'Kalibrasi';
export type MaintenanceStatus = 'Terjadwal' | 'Proses' | 'Selesai' | 'Dibatalkan';

export interface MaintenanceRecord {
  id: string;
  companyId: string | null;
  assetEntryId: string | null;
  managedContractId?: string | null;
  managedVisitId?: string | null;
  title: string;
  maintenanceType: MaintenanceType;
  status: MaintenanceStatus;
  scheduledDate: string;
  completedDate: string;
  technician: string;
  vendorOrInternal: 'Tim Internal' | 'Vendor Eksternal';
  cost: number;
  usedParts: PartUsageItem[];
  diagnosis: string;
  resolutionNotes: string;
  createdAt: string;
  updatedAt: string;
}

export type ProjectStatus = 'Perencanaan' | 'Berjalan' | 'UAT / Serah Terima' | 'Selesai' | 'Ditunda';

export interface ProjectTaskItem {
  id: string;
  title: string;
  done: boolean;
  assignee: string;
}

export interface ServiceProject {
  id: string;
  companyId: string | null;
  projectCode: string;
  title: string;
  clientPic: string;
  status: ProjectStatus;
  startDate: string;
  dueDate: string;
  leadTechnician: string;
  budgetEstimate: number;
  scopeOfWork: string;
  tasks: ProjectTaskItem[];
  linkedAssetIds: string[];
  usedParts: PartUsageItem[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type ServiceReportSourceType =
  | 'Project Base'
  | 'Maintenance'
  | 'Layanan Reguler / On-Site';

export type ServiceReportStatus = 'Draft' | 'Final / Siap Kirim' | 'Disetujui Klien';

export type ReportPhotoStage = 'Sebelum' | 'Proses' | 'Sesudah' | 'Bukti Part / S/N';

export interface ServiceReportActivityItem {
  id: string;
  title: string;
  detail: string;
  done: boolean;
  assetEntryId?: string | null;
  assetLabel?: string;
}

export interface ServiceReportPartItem {
  id: string;
  partId: string | null;
  partCode: string;
  partName: string;
  qty: number;
  serialNumber: string;
  partWarrantyMonths: number;
  partWarrantyExpiry: string;
  installWarrantyMonths: number;
  installWarrantyExpiry: string;
  assetEntryId?: string | null;
  assetLabel?: string;
  replacementLogId?: string | null;
  syncToReplacementLog?: boolean;
}

export interface ServiceReportServiceItem {
  id: string;
  catalogItemId: string | null;
  sku: string;
  serviceName: string;
  category: Exclude<ProductCatalogCategory, 'Penjualan Hardware Tanpa Pasang'>;
  qty: number;
  unit: string;
  unitPrice: number;
  notes: string;
}

export interface ServiceReportPhoto {
  id: string;
  dataUrl: string;
  stage: ReportPhotoStage;
  caption: string;
  assetEntryId?: string | null;
  assetLabel?: string;
  uploadedAt: string;
}

export const SERVICE_DEVICE_STATUSES = [
  'Selesai',
  'Dalam Proses',
  'Menunggu Spare Part',
  'Perlu Tindak Lanjut',
  'Normal / Baik',
] as const;

export type ServiceDeviceStatus = (typeof SERVICE_DEVICE_STATUSES)[number];

export interface ServiceReportDeviceItem {
  id: string;
  assetEntryId?: string | null;
  deviceName: string;
  userName: string;
  deviceType: string;
  specsSummary: string;
  serviceStatus: string;
  activityDescription: string;
}

export interface ServiceReport {
  id: string;
  reportNumber: string;
  title: string;
  sourceType: ServiceReportSourceType;
  linkedProjectId: string | null;
  linkedMaintenanceId: string | null;
  linkedManagedContractId?: string | null;
  linkedManagedVisitId?: string | null;
  companyId: string | null;
  branchId: string | null;
  clientPic: string;
  technician: string;
  status: ServiceReportStatus;
  workStartDate: string;
  workEndDate: string;
  serviceWarrantyMonths: number;
  serviceWarrantyExpiry: string;
  warrantyTerms: string;
  assetEntryIds: string[];
  manualAssetLabels: string[];
  deviceItems?: ServiceReportDeviceItem[];
  workSummary: string;
  activities: ServiceReportActivityItem[];
  serviceCatalogItems?: ServiceReportServiceItem[];
  usedParts: ServiceReportPartItem[];
  photos: ServiceReportPhoto[];
  notes: string;
  sktSignature?: DigitalSignatureStamp | null;
  clientSignature?: DigitalSignatureStamp | null;
  createdAt: string;
  updatedAt: string;
}

export type DeviceHandoverType =
  | 'Pengambilan Unit Servis'
  | 'Peminjaman Unit Cadangan'
  | 'Serah Terima Unit Baru';

export type DeviceHandoverStatus =
  | 'Dibawa Teknisi (Workshop)'
  | 'Dalam Pengerjaan'
  | 'Siap Dikembalikan'
  | 'Dikembalikan ke Klien';

export type HandoverDeviceCategory =
  | 'Laptop'
  | 'Komputer / PC'
  | 'Mini PC / Workstation'
  | 'Server / NAS'
  | 'Printer / Scanner'
  | 'Perangkat Jaringan'
  | 'Lainnya';

export interface DeviceHandoverChecklist {
  chargerAdapter: boolean;
  powerCable: boolean;
  bagOrSleeve: boolean;
  mouseOrDongle: boolean;
  batteryAttached: boolean;
  externalStorage: boolean;
  otherAccessories: string;
}

export interface DeviceHandover {
  id: string;
  handoverNumber: string;
  identityCode: string;
  handoverType: DeviceHandoverType;
  status: DeviceHandoverStatus;
  companyId: string | null;
  branchId: string | null;
  assetEntryId: string | null;
  linkedTicketId: string | null;
  linkedMaintenanceId: string | null;
  linkedProjectId: string | null;
  deviceCategory: HandoverDeviceCategory;
  deviceName: string;
  brandModel: string;
  assetTag: string;
  serialNumber: string;
  hostnameOrMac: string;
  specsSummary: string;
  unitHolderName: string;
  unitHolderDepartment: string;
  tempAccessPinOrPassword: string;
  checklist: DeviceHandoverChecklist;
  physicalConditionIn: string;
  issueOrPurpose: string;
  handoverDate: string;
  handoverTime: string;
  expectedReturnDate: string;
  clientHandedBy: string;
  clientHandedPhone: string;
  technicianName: string;
  returnedDate: string;
  returnedTime: string;
  returnedByTechnician: string;
  receivedBackByClient: string;
  returnConditionNotes: string;
  returnChecklistVerified: boolean;
  photos: ServiceReportPhoto[];
  notes: string;
  pickupClientSignature?: DigitalSignatureStamp | null;
  pickupTechSignature?: DigitalSignatureStamp | null;
  returnTechSignature?: DigitalSignatureStamp | null;
  returnClientSignature?: DigitalSignatureStamp | null;
  createdAt: string;
  updatedAt: string;
}

export type FinanceTransactionType =
  | 'BOP Kunjungan'
  | 'Operasional Umum'
  | 'Pemasukan / Tagihan Klien';

export type FinanceBopCategory =
  | 'Transport & BBM'
  | 'Tol & Parkir'
  | 'Uang Makan & Harian'
  | 'Akomodasi / Penginapan'
  | 'Material Habis Pakai'
  | 'Ekspedisi & Kurir'
  | 'Jasa Subkontraktor'
  | 'Langganan Tool & Sistem'
  | 'Tagihan Jasa / Project'
  | 'Tagihan Kontrak MSP'
  | 'Lainnya';

export type FinancePaymentStatus =
  | 'Diajukan'
  | 'Disetujui'
  | 'Menunggu Pembayaran'
  | 'Dibayar / Reimbursed'
  | 'Lunas';

export type FinancePaymentMethod =
  | 'Kas Kecil / Tunai'
  | 'Transfer Bank'
  | 'Kartu Operasional'
  | 'Reimburse Teknisi';

export interface FinanceLineItem {
  id: string;
  description: string;
  qty: number;
  unitAmount: number;
}

export interface FinanceTransaction {
  id: string;
  recordNumber: string;
  transactionDate: string;
  type: FinanceTransactionType;
  category: FinanceBopCategory;
  title: string;
  companyId: string | null;
  branchId: string | null;
  linkedProjectId: string | null;
  linkedMaintenanceId: string | null;
  linkedReportId: string | null;
  picOrTechnician: string;
  isBillableToClient: boolean;
  paymentStatus: FinancePaymentStatus;
  paymentMethod: FinancePaymentMethod;
  bankAccountId?: string | null;
  items: FinanceLineItem[];
  totalAmount: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type FinanceAccountType =
  | 'Bank Perusahaan'
  | 'Kas Tunai / Petty Cash'
  | 'E-Wallet / Virtual Account';

export interface FinanceAccount {
  id: string;
  code: string;
  name: string;
  accountType: FinanceAccountType;
  bankName: string;
  accountNumber: string;
  holderName: string;
  openingBalance: number;
  isDefault: boolean;
  isActive: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface FinanceTransfer {
  id: string;
  transferNumber: string;
  transferDate: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  adminFee: number;
  referenceNo: string;
  createdBy: string;
  notes: string;
  createdAt: string;
}

export type SupplierPayableStatus = 'Belum Lunas' | 'Dibayar Sebagian' | 'Lunas' | 'Jatuh Tempo';

export interface SupplierPaymentRecord {
  id: string;
  paidAt: string;
  amount: number;
  method: FinancePaymentMethod;
  bankAccountId?: string | null;
  referenceNo: string;
  recordedBy: string;
  notes: string;
}

export interface SupplierPayable {
  id: string;
  payableNumber: string;
  supplierId: string | null;
  supplierName: string;
  supplierInvoiceNo: string;
  taxInvoiceNumber?: string;
  withholdingSlipNo?: string;
  billDate: string;
  dueDate: string;
  category?: string;
  description: string;
  linkedInboundId?: string | null;
  linkedPrId?: string | null;
  linkedWorkOrderId?: string | null;
  linkedSpkNumber?: string;
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  status: SupplierPayableStatus;
  payments: SupplierPaymentRecord[];
  notes: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentConfirmationStatus = 'Menunggu Verifikasi' | 'Diverifikasi' | 'Ditolak';

export interface InvoicePaymentConfirmation {
  id: string;
  confirmationNumber: string;
  invoiceId: string;
  invoiceNumber: string;
  companyId: string | null;
  submittedByUserId: string;
  submittedByName: string;
  transferDate: string;
  amount: number;
  method: FinancePaymentMethod;
  senderBankOrNote: string;
  targetBankAccountInfo: string;
  referenceNo: string;
  notes: string;
  status: PaymentConfirmationStatus;
  reviewedBy: string;
  reviewedAt: string;
  reviewNote: string;
  verifiedBankAccountId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ClientInvoiceStatus =
  | 'Draft'
  | 'Terkirim / Menunggu Bayar'
  | 'Sebagian Dibayar'
  | 'Lunas'
  | 'Jatuh Tempo'
  | 'Dibatalkan';

export interface InvoicePaymentRecord {
  id: string;
  paidAt: string;
  amount: number;
  method: FinancePaymentMethod;
  bankAccountId?: string | null;
  referenceNo: string;
  recordedBy: string;
  notes: string;
}

export type ProductCatalogCategory =
  | 'Jasa Software'
  | 'Jasa Hardware'
  | 'Jasa Service'
  | 'Penjualan Hardware Tanpa Pasang';

export const PRODUCT_CATALOG_CATEGORIES: ProductCatalogCategory[] = [
  'Jasa Software',
  'Jasa Hardware',
  'Jasa Service',
  'Penjualan Hardware Tanpa Pasang',
];

export const SKU_PREFIX_BY_CATEGORY: Record<ProductCatalogCategory, string> = {
  'Jasa Software': 'SKT-SW-',
  'Jasa Hardware': 'SKT-HW-',
  'Jasa Service': 'SKT-SVC-',
  'Penjualan Hardware Tanpa Pasang': 'SKT-SALE-',
};

export const PRODUCT_CATALOG_UNITS = [
  'Paket',
  'Unit',
  'Pcs',
  'Box',
  'Keping',
  'Jam',
  'Hari',
  'Bulan',
  'Lisensi',
  'Titik',
  'Meter',
] as const;

export interface ProductCatalogItem {
  id: string;
  sku: string;
  name: string;
  category: ProductCatalogCategory;
  unit: string;
  costPrice: number;
  sellingPrice: number;
  defaultTaxPercent: number;
  warrantyMonths: number;
  trackStock?: boolean;
  partCategory?: SparePartCategory;
  brandModel?: string;
  minStock?: number;
  location?: string;
  linkedSparePartId: string | null;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CommercialLineItemType =
  | 'Jasa / Layanan'
  | 'Spare Part / Hardware'
  | 'Lisensi'
  | 'BOP / Reimburse'
  | 'Lainnya';

export interface ClientInvoiceLineItem {
  id: string;
  catalogItemId?: string | null;
  linkedSparePartId?: string | null;
  itemType: CommercialLineItemType;
  itemCode?: string;
  productName?: string;
  description: string;
  qty: number;
  unit: string;
  unitPrice: number;
}

export interface ClientInvoice {
  id: string;
  invoiceNumber: string;
  companyId: string | null;
  branchId: string | null;
  clientPic: string;
  clientPhone?: string;
  quotationId: string | null;
  linkedProjectId: string | null;
  linkedReportId: string | null;
  linkedManagedContractId?: string | null;
  linkedBillingPeriodId?: string | null;
  title: string;
  issueDate: string;
  dueDate: string;
  paymentTerms: string;
  terminLabel?: string;
  status: ClientInvoiceStatus;
  items: ClientInvoiceLineItem[];
  discountAmount: number;
  handlingFee?: number;
  taxPercent: number;
  taxAmount: number;
  pphPercent?: number;
  pphAmount?: number;
  taxInvoiceNumber?: string;
  withholdingSlipNo?: string;
  subtotal: number;
  totalAmount: number;
  paidAmount: number;
  payments: InvoicePaymentRecord[];
  bankAccountInfo: string;
  termsAndConditions?: string;
  notes: string;
  signerName?: string;
  sktSignature?: DigitalSignatureStamp | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type QuotationStatus =
  | 'Draft'
  | 'Dikirim ke Klien'
  | 'Disetujui Klien'
  | 'Ditolak / Revisi'
  | 'Kedaluwarsa'
  | 'Dikonversi ke Invoice';

export interface QuotationLineItem {
  id: string;
  catalogItemId?: string | null;
  linkedSparePartId?: string | null;
  itemCode?: string;
  productName?: string;
  itemType: CommercialLineItemType;
  description: string;
  specOrNote: string;
  qty: number;
  unit: string;
  unitPrice: number;
}

export interface ClientQuotation {
  id: string;
  quotationNumber: string;
  companyId: string | null;
  branchId: string | null;
  clientPic: string;
  salesOrAdminName: string;
  title: string;
  quoteDate: string;
  validUntil: string;
  status: QuotationStatus;
  items: QuotationLineItem[];
  discountAmount: number;
  taxPercent: number;
  taxAmount: number;
  subtotal: number;
  totalAmount: number;
  termsAndConditions: string;
  notes: string;
  clientDecisionNote?: string;
  clientDecidedBy?: string;
  clientDecidedAt?: string;
  convertedInvoiceId: string | null;
  convertedProjectId: string | null;
  sktSignature?: DigitalSignatureStamp | null;
  clientSignature?: DigitalSignatureStamp | null;
  createdAt: string;
  updatedAt: string;
}

export type PurchaseRequestStatus =
  | 'Draft'
  | 'Menunggu Approval Admin'
  | 'Menunggu Approval Finance'
  | 'Disetujui / Siap Beli'
  | 'Ditolak'
  | 'Sudah Dibeli';

export type PurchaseRequestUrgency = 'Normal' | 'Urgent / Segera' | 'Kritis';

export interface PurchaseRequestItem {
  id: string;
  partId: string | null;
  partCode: string;
  itemName: string;
  spec: string;
  qty: number;
  unit: string;
  estimatedUnitPrice: number;
}

export interface PurchaseReceiptAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  storageFileId?: string;
  uploadedAt: string;
  uploadedBy: string;
  note?: string;
}

export interface PurchaseRequest {
  id: string;
  prNumber: string;
  requestDate: string;
  neededByDate: string;
  requesterUserId: string;
  requesterName: string;
  requesterRole: string;
  departmentOrScope: string;
  companyId: string | null;
  linkedProjectId: string | null;
  linkedTicketId: string | null;
  supplierId: string | null;
  preferredSupplierName: string;
  urgency: PurchaseRequestUrgency;
  status: PurchaseRequestStatus;
  purpose: string;
  items: PurchaseRequestItem[];
  totalEstimate: number;
  adminApprovedBy: string;
  adminApprovedAt: string;
  financeApprovedBy: string;
  financeApprovedAt: string;
  rejectionReason: string;
  convertedTransactionId: string | null;
  actualPurchaseAmount?: number | null;
  purchaseTaxAmount?: number | null;
  purchaseInvoiceNumber?: string;
  taxInvoiceNumber?: string;
  purchaseCompletedAt?: string;
  purchaseCompletedBy?: string;
  purchaseBankAccountId?: string | null;
  receiptAttachments?: PurchaseReceiptAttachment[];
  notes: string;
  requesterSignature?: DigitalSignatureStamp | null;
  adminSignature?: DigitalSignatureStamp | null;
  financeSignature?: DigitalSignatureStamp | null;
  createdAt: string;
  updatedAt: string;
}

export type EmployeeDivision =
  | 'Operasional IT'
  | 'Staff Admin'
  | 'Divisi Finance'
  | 'Human Resource (HR)'
  | 'Umum & Support'
  | 'Marketing & Sales'
  | 'Manajemen';

export type EmploymentStatus = 'Tetap' | 'Kontrak' | 'Probation' | 'Magang';

export type EmployeePositionLevel =
  | 'Intern / Magang'
  | 'Junior Staff'
  | 'Staff'
  | 'Senior Staff'
  | 'Supervisor'
  | 'Team Lead'
  | 'Manager'
  | 'Head / VP'
  | 'Direktur';

export type EmployeeGender = 'Laki-laki' | 'Perempuan';

export type EmployeeMaritalStatus =
  | 'Belum Menikah'
  | 'Menikah'
  | 'Cerai Hidup'
  | 'Cerai Mati';

export interface EmployeeProfile {
  id: string;
  authUserId: string | null;
  nip: string; // Employee ID
  fullName: string;
  email: string; // Company Email
  roleTitle: string; // Job Title
  division: EmployeeDivision; // Job Department
  positionLevel: EmployeePositionLevel | string;
  supervisor: string;
  employmentStatus: EmploymentStatus;
  joinDate: string;
  phone: string; // Phone Number
  emergencyContact: string;
  ktpNumber: string; // ID KTP
  education: string;
  maritalStatus: EmployeeMaritalStatus | string;
  gender: EmployeeGender | string;
  birthPlace: string;
  birthDate: string;
  address: string;
  npwp: string;
  baseSalary: number;
  allowance: number;
  bankName: string; // BANK
  bankAccountNumber: string; // Account Bank
  bankAccountName: string; // Account Name
  bankInfo: string; // Gabungan otomatis untuk kompatibilitas slip gaji
  annualLeaveQuota: number;
  usedLeaveDays: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AttendanceWorkMode = 'WFO (Kantor)' | 'On-Site Klien' | 'WFH / Remote';
export type AttendanceStatus =
  | 'Hadir'
  | 'Terlambat'
  | 'Selesai (Check-Out)'
  | 'Lupa Check-Out';

export interface AttendanceRecord {
  id: string;
  userId: string;
  employeeName: string;
  employeeRole: string;
  date: string;
  workMode: AttendanceWorkMode;
  locationNote: string;
  clientCompanyId: string | null;
  checkInAt: string;
  checkOutAt: string | null;
  durationMinutes: number;
  checkInNotes: string;
  checkOutNotes: string;
  status: AttendanceStatus;
  isLate?: boolean;
  lateMinutes?: number;
  closedByNote?: string;
}

export type LeaveRequestType = 'Cuti Tahunan' | 'Izin' | 'Sakit' | 'Dinas Luar';
export type LeaveRequestStatus = 'Diajukan' | 'Disetujui' | 'Ditolak';

export interface LeaveRequest {
  id: string;
  requestNumber: string;
  userId: string;
  employeeName: string;
  leaveType: LeaveRequestType;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: LeaveRequestStatus;
  reviewedBy: string;
  reviewedAt: string;
  reviewNote: string;
  createdAt: string;
}

export interface HrHolidayItem {
  id: string;
  date: string;
  name: string;
}

export interface HrShiftSettings {
  workStartTime: string; // e.g. '08:30'
  workEndTime: string; // e.g. '17:30'
  lateToleranceMinutes: number; // e.g. 15
  overtimeHourlyRate: number; // e.g. 35000
  holidays: HrHolidayItem[];
}

export type HrApprovalStatus = 'Diajukan' | 'Disetujui' | 'Ditolak';

export interface AttendanceCorrectionRequest {
  id: string;
  requestNumber: string;
  userId: string;
  employeeName: string;
  date: string;
  requestedCheckIn: string; // HH:mm
  requestedCheckOut: string; // HH:mm
  workMode: AttendanceWorkMode;
  reason: string;
  status: HrApprovalStatus;
  reviewedBy: string;
  reviewedAt: string;
  reviewNote: string;
  createdAt: string;
}

export interface OvertimeRequest {
  id: string;
  requestNumber: string;
  userId: string;
  employeeName: string;
  date: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  taskDescription: string;
  status: HrApprovalStatus;
  reviewedBy: string;
  reviewedAt: string;
  reviewNote: string;
  createdAt: string;
}

export type EmployeeDocType =
  | 'Kontrak PKWT'
  | 'Kontrak PKWTT'
  | 'Evaluasi Probation'
  | 'KTP / NPWP'
  | 'Surat Peringatan'
  | 'Dokumen Lainnya';

export interface EmployeeContractDoc {
  id: string;
  employeeId: string;
  employeeName: string;
  docType: EmployeeDocType;
  docNumber: string;
  title: string;
  startDate: string;
  endDate: string;
  reminderDaysBefore: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type PayrollSlipStatus = 'Draft' | 'Siap Bayar (HR)' | 'Dirilis (Lunas)';

export interface PayrollSlip {
  id: string;
  slipNumber: string;
  periodMonth: string; // YYYY-MM
  employeeId: string;
  authUserId: string | null;
  nip: string;
  employeeName: string;
  division: string;
  roleTitle: string;
  bankInfo: string;
  presentDays: number;
  lateCount: number;
  overtimeHours: number;
  baseSalary: number;
  allowance: number;
  overtimePay: number;
  kpiCashbackBonus: number;
  deductions: number;
  netSalary: number;
  status: PayrollSlipStatus;
  notes: string;
  releasedAt: string;
  releasedBy: string;
  sktSignature?: DigitalSignatureStamp | null;
  createdAt: string;
  updatedAt: string;
}

export type HrAnnouncementCategory = 'Kebijakan' | 'Libur & Shift' | 'Pengumuman Umum' | 'SOP HR';

export interface HrAnnouncement {
  id: string;
  title: string;
  category: HrAnnouncementCategory;
  content: string;
  publishDate: string;
  authorName: string;
  isPinned: boolean;
  createdAt: string;
}

export type KpiMissionRuleKey = 'create_quotation' | 'create_invoice' | 'resolve_ticket';

export interface KpiMissionRule {
  key: KpiMissionRuleKey;
  title: string;
  description: string;
  points: number;
  isActive: boolean;
  eligibleRoles: ('staff_admin' | 'technician')[];
}

export interface KpiQuestConfig {
  rupiahPerPoint: number;
  minRedeemPoints: number;
  isEnabled: boolean;
  soundEnabled: boolean;
  rules: KpiMissionRule[];
}

export type KpiPointTxRuleKey = KpiMissionRuleKey | 'cashback_lock' | 'cashback_refund';

export interface KpiPointTransaction {
  id: string;
  userId: string;
  userName: string;
  userRole: 'staff_admin' | 'technician';
  ruleKey: KpiPointTxRuleKey;
  sourceEntityId: string;
  referenceNumber: string;
  title: string;
  pointsDelta: number;
  createdAt: string;
}

export type KpiCashbackStatus =
  | 'Menunggu Owner'
  | 'Disetujui Owner'
  | 'Dicairkan Finance'
  | 'Ditolak';

export interface KpiCashbackClaim {
  id: string;
  claimNumber: string;
  userId: string;
  userName: string;
  userRole: 'staff_admin' | 'technician';
  pointsRedeemed: number;
  rupiahPerPoint: number;
  totalRupiah: number;
  status: KpiCashbackStatus;
  note: string;
  ownerReviewedBy: string;
  ownerReviewedAt: string;
  ownerNote: string;
  financeDisbursedBy: string;
  financeDisbursedAt: string;
  financeNote: string;
  financeTransactionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ContractType =
  | 'Managed Service (MSP)'
  | 'SLA Hardware'
  | 'Sewa & Maintenance'
  | 'Support Aplikasi';

export type ContractStatus = 'Aktif' | 'Akan Berakhir' | 'Berakhir';

export interface VendorContract {
  id: string;
  companyId: string | null;
  contractCode: string;
  vendorName: string;
  serviceTitle: string;
  contractType: ContractType;
  status: ContractStatus;
  startDate: string;
  endDate: string;
  slaResponseHours: number;
  slaResolutionHours: number;
  monthlyFee: number;
  picVendor: string;
  contactPhone: string;
  contactEmail: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type TicketPriority = 'Rendah' | 'Normal' | 'Tinggi' | 'Kritis';
export type TicketStatus = 'Baru' | 'Diproses' | 'Menunggu Vendor' | 'Selesai' | 'Ditutup';
export type TicketCategory =
  | 'Insiden Hardware'
  | 'Jaringan & VPN'
  | 'Software & Lisensi'
  | 'Permintaan Layanan';

export interface TicketFollowUp {
  id: string;
  author: string;
  message: string;
  timestamp: string;
}

export interface HelpdeskTicket {
  id: string;
  ticketNumber: string;
  companyId: string | null;
  contractId: string | null;
  managedContractId?: string | null;
  assetEntryId: string | null;
  requesterName: string;
  title: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  assignedAgent: string;
  slaDueDate: string;
  description: string;
  solutionNote?: string;
  resolvedAt?: string;
  updates: TicketFollowUp[];
  createdAt: string;
  updatedAt: string;
}

export type ManagedServiceCategory =
  | 'IT Maintenance & Support'
  | 'Email Server Bisnis'
  | 'Website & Enterprise Web'
  | 'Custom Sistem & ERP'
  | 'Cloud & Infrastruktur Server'
  | 'Jaringan & Keamanan Siber';

export type ManagedServiceMode =
  | 'On-Site & Remote'
  | 'Remote Monitoring & Support'
  | 'Maintenance & Retainer';

export type ManagedServiceContractStatus =
  | 'Draft'
  | 'Aktif'
  | 'Akan Berakhir'
  | 'Berakhir'
  | 'Diperpanjang';

export type ManagedServiceBillingCycle =
  | 'Bulanan'
  | 'Triwulan'
  | 'Semester'
  | 'Tahunan'
  | 'Termin Project + Retainer';

export type ManagedServiceMaintenanceFrequency =
  | 'Bulanan'
  | 'Triwulan'
  | 'Semester'
  | 'Tahunan'
  | 'Remote / On-Demand';

export type ManagedServiceVisitType =
  | 'Preventive Maintenance On-Site'
  | 'Cek Server, Backup & SSL'
  | 'Audit & Update Website/Sistem'
  | 'Audit Email Server & Keamanan';

export interface ManagedServiceTechnicalSpecs {
  domainOrUrl: string;
  serverOrHostingInfo: string;
  emailAccountQuota: string;
  storageQuota: string;
  sslOrDomainExpiry: string;
  applicationModules: string;
  backupSchedule: string;
  managedAssetIds: string[];
}

export interface ManagedServiceCatalogItem {
  id: string;
  catalogItemId: string | null;
  sku: string;
  name: string;
  qty: number;
  unit: string;
  unitPrice: number;
  notes: string;
}

export type ManagedServiceBillingStatus =
  | 'Menunggu Penagihan'
  | 'Invoice Terbit'
  | 'Lunas';

export interface ManagedServiceBillingPeriod {
  id: string;
  periodIndex: number;
  periodLabel: string;
  billingDate: string;
  dueDate: string;
  amount: number;
  status: ManagedServiceBillingStatus;
  invoiceId: string | null;
  invoiceNumber: string;
}

export type ManagedServiceVisitStatus =
  | 'Terjadwal'
  | 'Selesai'
  | 'Dijadwalkan Ulang';

export interface ManagedServiceVisitSchedule {
  id: string;
  visitNumber: string;
  scheduledDate: string;
  visitType: ManagedServiceVisitType;
  deliveryMode: 'On-Site' | 'Remote';
  assignedTechnician: string;
  status: ManagedServiceVisitStatus;
  linkedMaintenanceId: string | null;
  linkedReportId: string | null;
  completedAt?: string;
  notes: string;
}

export type DigitalServiceAssetType =
  | 'Domain'
  | 'Hosting / VPS'
  | 'SSL Certificate'
  | 'Website'
  | 'Email Server'
  | 'DNS / CDN';

export const DIGITAL_SERVICE_ASSET_TYPES: DigitalServiceAssetType[] = [
  'Domain',
  'Hosting / VPS',
  'SSL Certificate',
  'Website',
  'Email Server',
  'DNS / CDN',
];

export type DigitalAssetSecurityStatus =
  | 'Belum Dicek'
  | 'Lengkap (Valid)'
  | 'Perlu Perbaikan';

export type DigitalAssetBillingCycle = 'Bulanan' | 'Tahunan' | 'Sekali Bayar';

export interface DigitalServiceAsset {
  id: string;
  assetType: DigitalServiceAssetType;
  label: string;
  provider: string;
  registrarOrPanelUrl: string;
  expiryDate: string;
  autoRenew: boolean;
  dnsNameservers: string;
  emailQuotaUsed?: number;
  emailQuotaTotal?: number;
  spfDkimDmarcStatus?: DigitalAssetSecurityStatus;
  vendorCost: number;
  billingCycle: DigitalAssetBillingCycle;
  status: 'Aktif' | 'Akan Berakhir' | 'Kedaluwarsa' | 'Dibatalkan';
  notes: string;
}

export type DigitalProvisioningPhase =
  | 'Setup & Infrastruktur'
  | 'DNS & Email Security'
  | 'Website & SSL'
  | 'Backup & Monitoring'
  | 'Serah Terima Klien';

export interface DigitalProvisioningItem {
  id: string;
  phase: DigitalProvisioningPhase;
  task: string;
  completed: boolean;
  completedAt?: string;
  completedBy?: string;
  notes?: string;
}

export const DIGITAL_PROVISIONING_TEMPLATES: Record<
  'IT Maintenance & Support' | 'Email Server Bisnis' | 'Website & Enterprise Web',
  { phase: DigitalProvisioningPhase; task: string }[]
> = {
  'IT Maintenance & Support': [
    { phase: 'Setup & Infrastruktur', task: 'Inventarisasi seluruh PC, laptop, printer, router & server klien' },
    { phase: 'Setup & Infrastruktur', task: 'Registrasi perangkat & akses remote RDM terenkripsi di Vault' },
    { phase: 'Backup & Monitoring', task: 'Konfigurasi jadwal backup router/server & pengecekan antivirus' },
    { phase: 'Backup & Monitoring', task: 'Penjadwalan kunjungan Preventive Maintenance (PM) rutin' },
    { phase: 'Serah Terima Klien', task: 'Aktivasi akun Portal Klien & panduan pelaporan tiket Helpdesk' },
  ],
  'Email Server Bisnis': [
    { phase: 'Setup & Infrastruktur', task: 'Provisioning server/mailbox & kuota storage sesuai kontrak' },
    { phase: 'DNS & Email Security', task: 'Konfigurasi record MX, A, dan PTR (rDNS) pada domain klien' },
    { phase: 'DNS & Email Security', task: 'Aktivasi & verifikasi validitas SPF, DKIM, dan DMARC' },
    { phase: 'Website & SSL', task: 'Instalasi sertifikat SSL SMTP/IMAP/Webmail & uji kirim-terima' },
    { phase: 'Backup & Monitoring', task: 'Aktifkan backup mailbox otomatis & monitoring anti-spam/blacklist' },
    { phase: 'Serah Terima Klien', task: 'Migrasi akun email, uji Outlook/Webmail & serah terima panduan user' },
  ],
  'Website & Enterprise Web': [
    { phase: 'Setup & Infrastruktur', task: 'Pembelian/transfer domain & setup hosting/VPS produksi' },
    { phase: 'DNS & Email Security', task: 'Arahkan Nameserver / DNS A & CNAME ke server produksi' },
    { phase: 'Website & SSL', task: 'Deploy website, hardening keamanan CMS/server & optimasi kecepatan' },
    { phase: 'Website & SSL', task: 'Aktivasi SSL HTTPS otomatis (force redirect HTTP -> HTTPS)' },
    { phase: 'Backup & Monitoring', task: 'Konfigurasi backup file + database terjadwal & uptime monitor 24x7' },
    { phase: 'Serah Terima Klien', task: 'UAT bersama klien, serah terima akses admin & berita acara Go-Live' },
  ],
};

export interface ManagedServiceContract {
  id: string;
  contractNumber: string;
  title: string;
  serviceCategory: ManagedServiceCategory;
  serviceMode: ManagedServiceMode;
  companyId: string | null;
  branchId: string | null;
  clientPic: string;
  clientPhone: string;
  assignedLead: string;
  startDate: string;
  endDate: string;
  status: ManagedServiceContractStatus;
  reminderDaysBeforeExpiry: number;
  renewedFromContractId?: string | null;
  technicalSpecs: ManagedServiceTechnicalSpecs;
  digitalAssets?: DigitalServiceAsset[];
  provisioningChecklist?: DigitalProvisioningItem[];
  vendorCostEstimate?: number;
  slaResponseHours: number;
  slaResolutionHours: number;
  supportWindow: string;
  monthlyTicketQuota: number;
  monthlyVisitQuota: number;
  overageNote: string;
  billingCycle: ManagedServiceBillingCycle;
  maintenanceFrequency: ManagedServiceMaintenanceFrequency;
  recurringFee: number;
  taxPercent: number;
  catalogLineItems: ManagedServiceCatalogItem[];
  billingSchedules: ManagedServiceBillingPeriod[];
  visitSchedules: ManagedServiceVisitSchedule[];
  termsAndConditions: string;
  notes: string;
  sktSignature?: DigitalSignatureStamp | null;
  clientSignature?: DigitalSignatureStamp | null;
  createdAt: string;
  updatedAt: string;
}

export type SignatureMethod = 'png' | 'canvas' | 'qr';
export type SignatureRenderMode = 'png_stamp' | 'qr_only' | 'both';

export interface DigitalSignatureStamp {
  signerName: string;
  signerRole: string;
  signedAt: string;
  method: SignatureMethod;
  signatureDataUrl: string;
  verificationCode: string;
}

export interface UserSignatureProfile {
  userId: string;
  employeeId?: string | null;
  signerName: string;
  signerTitle: string;
  signatureDataUrl: string;
  updatedAt: string;
}

export interface CompanySignatureConfig {
  directorName: string;
  directorTitle: string;
  directorSignatureDataUrl: string;
  companyStampDataUrl: string;
  useCustomStamp: boolean;
  renderMode: SignatureRenderMode;
  defaultSigners: {
    INV: string;
    QTN: string;
    PR: string;
    BAST: string;
    BAIT: string;
    MSP: string;
    SPK: string;
    SLIP: string;
  };
  updatedAt: string;
}

export type ThirdPartyCategory =
  | 'Instalasi Kabel & Jaringan'
  | 'Perbaikan Printer & Hardware Khusus'
  | 'Subkon Pengembangan Web & Sistem'
  | 'Sewa Perangkat & Event IT'
  | 'Maintenance AC Server, UPS & Kelistrikan'
  | 'Layanan Cloud, ISP & Keamanan';

export type ThirdPartyWorkOrderStatus =
  | 'Draft'
  | 'Diterbitkan ke Mitra'
  | 'Dalam Pengerjaan'
  | 'UAT / Verifikasi SKT'
  | 'Selesai'
  | 'Dibatalkan';

export interface ThirdPartyPartner {
  id: string;
  partnerCode: string;
  name: string;
  category: ThirdPartyCategory;
  picName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  npwp: string;
  bankAccountInfo: string;
  defaultWarrantyMonths: number;
  defaultSlaHours: number;
  rating: number;
  isActive: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ThirdPartyWorkOrderCostItem {
  id: string;
  description: string;
  qty: number;
  unit: string;
  unitCost: number;
}

export interface ThirdPartyWorkOrder {
  id: string;
  spkNumber: string;
  title: string;
  category: ThirdPartyCategory;
  partnerId: string | null;
  partnerName: string;
  partnerPic: string;
  partnerPhone: string;
  companyId: string | null;
  branchId: string | null;
  linkedProjectId: string | null;
  linkedTicketId: string | null;
  linkedMaintenanceId: string | null;
  linkedHandoverId: string | null;
  linkedManagedContractId: string | null;
  sktSupervisor: string;
  issueDate: string;
  targetCompletionDate: string;
  actualCompletionDate: string;
  status: ThirdPartyWorkOrderStatus;
  progressPercent: number;
  scopeOfWork: string;
  deliverables: string;
  costItems: ThirdPartyWorkOrderCostItem[];
  subtotalCost: number;
  taxPercent: number;
  taxAmount: number;
  pphNote: string;
  totalCost: number;
  warrantyMonths: number;
  warrantyExpiry: string;
  linkedPayableId: string | null;
  linkedPayableNumber: string;
  completionNotes: string;
  notes: string;
  sktSignature?: DigitalSignatureStamp | null;
  partnerSignature?: DigitalSignatureStamp | null;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeArticle {
  id: string;
  articleCode: string;
  title: string;
  category: TicketCategory;
  symptoms: string;
  solutionSteps: string;
  tags: string[];
  author: string;
  createdAt: string;
  updatedAt: string;
}

export interface VaultScope {
  id: string;
  companyId?: string | null;
  name: string;
  description?: string;
  owner?: string;
  createdAt: string;
}

export interface VaultFolder {
  id: string;
  name: string;
  parentId: string | null;
  description?: string;
  createdAt: string;
}

export interface CustomField {
  id: string;
  label: string;
  value: string;
  isSecret?: boolean;
}

export interface VaultEntry {
  id: string;
  companyId: string | null;
  folderId: string | null;
  name: string;
  category: EntryCategory;
  subType: string;
  status: AssetStatus;
  favorite: boolean;

  // Relasi Database & Ruang Lingkup
  scopeId: string | null;
  scope: string;
  linkedCredentialId: string | null;
  linkedAssetId: string | null;
  relatedEntryIds: string[];

  // Koneksi & Jaringan
  host: string;
  port: string;
  protocol: string;
  domain: string;
  macAddress: string;
  gateway: string;

  // Kredensial & Akses
  username: string;
  password: string;
  privateKeyOrToken: string;
  mfaNote: string;

  // Data Aset & Inventaris
  assetTag: string;
  serialNumber: string;
  manufacturer: string;
  model: string;
  osVersion: string;
  cpu: string;
  ram: string;
  storage: string;
  location: string;
  rackUnit: string;
  assignedTo: string;
  purchaseDate: string;
  warrantyExpiry: string;
  licenseKey: string;
  seatCount: string;

  // Catatan & Atribut Kustom
  tags: string[];
  notes: string;
  customFields: CustomField[];
  createdAt: string;
  updatedAt: string;
}

export interface VaultData {
  version: number;
  companies: CompanyEntity[];
  clientBranches: ClientBranch[];
  clientContacts: ClientContact[];
  suppliers: SupplierEntity[];
  scopes: VaultScope[];
  folders: VaultFolder[];
  entries: VaultEntry[];
  spareParts: SparePartItem[];
  partInboundLogs: PartInboundLog[];
  partReplacementLogs: PartReplacementLog[];
  stockOpnames: StockOpnameRecord[];
  maintenanceRecords: MaintenanceRecord[];
  serviceProjects: ServiceProject[];
  serviceReports: ServiceReport[];
  deviceHandovers: DeviceHandover[];
  financeTransactions: FinanceTransaction[];
  financeAccounts: FinanceAccount[];
  financeTransfers: FinanceTransfer[];
  supplierPayables: SupplierPayable[];
  invoicePaymentConfirmations: InvoicePaymentConfirmation[];
  clientInvoices: ClientInvoice[];
  clientQuotations: ClientQuotation[];
  purchaseRequests: PurchaseRequest[];
  productCatalog: ProductCatalogItem[];
  employeeProfiles: EmployeeProfile[];
  attendanceRecords: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  hrShiftSettings: HrShiftSettings;
  attendanceCorrections: AttendanceCorrectionRequest[];
  overtimeRequests: OvertimeRequest[];
  employeeContracts: EmployeeContractDoc[];
  payrollSlips: PayrollSlip[];
  hrAnnouncements: HrAnnouncement[];
  kpiQuestConfig: KpiQuestConfig;
  kpiPointTransactions: KpiPointTransaction[];
  kpiCashbackClaims: KpiCashbackClaim[];
  vendorContracts: VendorContract[];
  managedServiceContracts: ManagedServiceContract[];
  thirdPartyPartners: ThirdPartyPartner[];
  thirdPartyWorkOrders: ThirdPartyWorkOrder[];
  userSignatures: UserSignatureProfile[];
  companySignatureConfig: CompanySignatureConfig;
  helpdeskTickets: HelpdeskTicket[];
  knowledgeArticles: KnowledgeArticle[];
  chartOfAccounts?: CoaAccount[];
  journalEntries?: JournalEntry[];
  taxFilings?: TaxFilingRecord[];
  accountingPeriods?: AccountingPeriodLock[];
  accountingMapping?: AccountingAccountMapping;
  bankStatementLines?: BankStatementLine[];
  fixedAssets?: FixedAssetRecord[];
  recurringJournals?: RecurringJournalTemplate[];
  accountBudgets?: AccountBudgetItem[];
  currencyRates?: CurrencyRateItem[];
  updatedAt: string;
}

export type CoaAccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
export type NormalBalance = 'debit' | 'credit';

export interface CoaAccount {
  id: string;
  code: string;
  name: string;
  type: CoaAccountType;
  normalBalance: NormalBalance;
  groupLabel: string;
  isSystem: boolean;
  isActive: boolean;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export type JournalSourceType =
  | 'manual'
  | 'invoice'
  | 'invoice_payment'
  | 'payable'
  | 'payable_payment'
  | 'finance_tx'
  | 'purchase_request'
  | 'payroll'
  | 'inventory_inbound'
  | 'inventory_cogs'
  | 'opening_balance'
  | 'closing'
  | 'reversal'
  | 'depreciation'
  | 'bank_adjustment'
  | 'recurring'
  | 'fx_revaluation';

export type JournalEntryStatus = 'Draft' | 'Menunggu Review' | 'Posted' | 'Void';

export interface JournalEntryLine {
  id: string;
  accountId: string;
  accountCode: string;
  accountName: string;
  description: string;
  debit: number;
  credit: number;
}

export interface JournalEntry {
  id: string;
  journalNumber: string;
  entryDate: string; // YYYY-MM-DD
  description: string;
  sourceType: JournalSourceType;
  sourceId: string | null;
  sourceRef: string;
  lines: JournalEntryLine[];
  totalDebit: number;
  totalCredit: number;
  status: JournalEntryStatus;
  createdBy: string;
  approvedBy?: string;
  approvedAt?: string;
  voidedBy?: string;
  voidedAt?: string;
  voidReason?: string;
  reversalOfJournalId?: string | null;
  reversedByJournalId?: string | null;
  companyId?: string | null;
  projectId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AccountingAccountMapping {
  cashBankCode: string;
  arCode: string;
  inputVatCode: string;
  inventoryCode: string;
  prepaidPph23Code: string;
  apCode: string;
  outputVatCode: string;
  retainedEarningsCode: string;
  revenueServiceCode: string;
  revenueProductCode: string;
  cogsCode: string;
  salaryExpenseCode: string;
  bopExpenseCode: string;
  opsExpenseCode: string;
  cashAccountMap: Record<string, string>; // financeAccountId -> COA code
  updatedAt?: string;
}

export interface AccountingPeriodLock {
  id: string;
  periodMonth: string; // YYYY-MM
  status: 'Closed' | 'Reopened';
  closedAt: string;
  closedBy: string;
  closingJournalId: string | null;
  netIncomeClosed: number;
  notes: string;
  reopenedAt?: string;
  reopenedBy?: string;
  reopenReason?: string;
}

export type TaxFilingType = 'PPN' | 'PPh 21' | 'PPh 23' | 'PPh 4(2)' | 'PPh Badan';
export type TaxFilingStatus = 'Draft' | 'Siap Lapor' | 'Sudah Lapor';

export interface TaxFilingRecord {
  id: string;
  periodMonth: string; // YYYY-MM
  taxType: TaxFilingType;
  taxBase: number;
  taxAmount: number;
  inputVatCredit: number;
  netPayable: number;
  status: TaxFilingStatus;
  filingDate: string;
  ntpnOrBpe: string;
  notes: string;
  attachments?: PurchaseReceiptAttachment[];
  updatedBy: string;
  updatedAt: string;
}

export interface BankStatementLine {
  id: string;
  financeAccountId: string;
  transactionDate: string; // YYYY-MM-DD
  description: string;
  referenceNo: string;
  amount: number; // + inflow (credit bank), - outflow (debit bank)
  runningBalance: number | null;
  matchStatus: 'unmatched' | 'matched' | 'adjusted';
  matchedJournalId: string | null;
  importedAt: string;
  importedBy: string;
}

export type DepreciationMethod = 'straight_line' | 'double_declining';
export type FixedAssetStatus = 'Aktif' | 'Dilepas' | 'Habis Disusutkan';

export interface FixedAssetRecord {
  id: string;
  assetCode: string;
  name: string;
  category: string;
  acquisitionDate: string; // YYYY-MM-DD
  acquisitionCost: number;
  salvageValue: number;
  usefulLifeMonths: number;
  method: DepreciationMethod;
  assetAccountCode: string;
  accumulatedAccountCode: string;
  expenseAccountCode: string;
  status: FixedAssetStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type RecurringJournalFrequency = 'Bulanan' | 'Triwulan' | 'Tahunan';

export interface RecurringJournalLineTemplate {
  id: string;
  accountId: string;
  accountCode: string;
  accountName: string;
  description: string;
  debit: number;
  credit: number;
}

export interface RecurringJournalTemplate {
  id: string;
  name: string;
  description: string;
  frequency: RecurringJournalFrequency;
  nextRunDate: string; // YYYY-MM-DD
  isActive: boolean;
  companyId?: string | null;
  projectId?: string | null;
  lines: RecurringJournalLineTemplate[];
  autoPost: boolean;
  lastRunAt?: string | null;
  lastJournalId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AccountBudgetItem {
  id: string;
  accountId: string;
  accountCode: string;
  periodMonth: string; // YYYY-MM
  budgetAmount: number;
  notes?: string;
  updatedAt: string;
}

export interface CurrencyRateItem {
  id: string;
  code: string; // USD, SGD, EUR, JPY, AUD, MYR, etc.
  name: string;
  rateToIdr: number;
  notes?: string;
  updatedAt: string;
}

export const CATEGORY_LABELS: Record<EntryCategory, string> = {
  session: 'Sesi Remote',
  asset: 'Aset Hardware',
  credential: 'Kredensial',
  network: 'Jaringan & VPN',
  license: 'Lisensi Software',
};

export const CATEGORY_DESCRIPTIONS: Record<EntryCategory, string> = {
  session: 'Kelola daftar akses RDP, SSH, VNC, WinBox, dan konsol web beserta perintah koneksi cepat.',
  asset: 'Catat inventaris perangkat keras, spesifikasi CPU/RAM/Storage, serial number, lokasi rak, dan masa garansi.',
  credential: 'Simpan akun administrator, kata sandi, kunci SSH, token API, dan catatan MFA secara terstruktur.',
  network: 'Kelola endpoint VPN, tunnel site-to-site, subnet, gateway, dan perangkat jaringan.',
  license: 'Pantau product key, kuota pengguna/seat, tanggal pembelian, dan jadwal perpanjangan lisensi.',
};

export const SUBTYPE_OPTIONS: Record<EntryCategory, string[]> = {
  session: [
    'RDP (Remote Desktop)',
    'SSH Terminal',
    'VNC Viewer',
    'HTTPS / Web Console',
    'MikroTik WinBox',
    'AnyDesk / TeamViewer',
  ],
  asset: [
    'Server Fisik',
    'Virtual Machine',
    'Workstation / PC',
    'Laptop Inventaris',
    'Router / Switch',
    'Firewall / Gateway',
    'Printer / Scanner',
    'UPS / Rack',
  ],
  credential: [
    'Akun Administrator',
    'Kunci SSH / Sertifikat',
    'Token API / Secret',
    'Akun Database',
  ],
  network: ['VPN Tunnel', 'Subnet / VLAN', 'Wi-Fi / Access Point', 'DNS / Proxy'],
  license: [
    'Lisensi OS / Server',
    'Lisensi Produktivitas',
    'Langganan SaaS',
    'Sertifikat SSL / Domain',
  ],
};

export const STATUS_OPTIONS: AssetStatus[] = ['Aktif', 'Maintenance', 'Cadangan', 'Nonaktif'];

export const SPARE_PART_CATEGORIES: SparePartCategory[] = [
  'Komputer & Server',
  'Laptop',
  'Printer & Scanner',
  'Jaringan',
  'Lainnya',
];

export const MAINTENANCE_TYPES: MaintenanceType[] = [
  'Preventif',
  'Korektif / Perbaikan',
  'Upgrade Komponen',
  'Kalibrasi',
];

export const MAINTENANCE_STATUSES: MaintenanceStatus[] = [
  'Terjadwal',
  'Proses',
  'Selesai',
  'Dibatalkan',
];

export const PROJECT_STATUSES: ProjectStatus[] = [
  'Perencanaan',
  'Berjalan',
  'UAT / Serah Terima',
  'Selesai',
  'Ditunda',
];

export const CONTRACT_TYPES: ContractType[] = [
  'Managed Service (MSP)',
  'SLA Hardware',
  'Sewa & Maintenance',
  'Support Aplikasi',
];

export const CONTRACT_STATUSES: ContractStatus[] = ['Aktif', 'Akan Berakhir', 'Berakhir'];

export const TICKET_CATEGORIES: TicketCategory[] = [
  'Insiden Hardware',
  'Jaringan & VPN',
  'Software & Lisensi',
  'Permintaan Layanan',
];

export const TICKET_PRIORITIES: TicketPriority[] = ['Rendah', 'Normal', 'Tinggi', 'Kritis'];

export const TICKET_STATUSES: TicketStatus[] = [
  'Baru',
  'Diproses',
  'Menunggu Vendor',
  'Selesai',
  'Ditutup',
];

export const COMPANY_STATUSES: CompanyStatus[] = ['Aktif', 'Onboarding', 'Nonaktif'];

export const BRANCH_SITE_TYPES: BranchSiteType[] = [
  'Kantor Pusat',
  'Kantor Cabang',
  'Gudang / Pabrik',
  'Data Center / Server',
  'Outlet / Gerai',
];

export const CONTACT_ESCALATION_LEVELS: ContactEscalationLevel[] = [
  'Utama (PIC)',
  'Teknis / IT',
  'Approver / Finance',
  'Darurat / 24x7',
];

export const SERVICE_REPORT_SOURCE_TYPES: ServiceReportSourceType[] = [
  'Project Base',
  'Maintenance',
  'Layanan Reguler / On-Site',
];

export const SERVICE_REPORT_STATUSES: ServiceReportStatus[] = [
  'Draft',
  'Final / Siap Kirim',
  'Disetujui Klien',
];

export const REPORT_PHOTO_STAGES: ReportPhotoStage[] = [
  'Sebelum',
  'Proses',
  'Sesudah',
  'Bukti Part / S/N',
];

export const FINANCE_TRANSACTION_TYPES: FinanceTransactionType[] = [
  'BOP Kunjungan',
  'Operasional Umum',
  'Pemasukan / Tagihan Klien',
];

export const FINANCE_BOP_CATEGORIES: FinanceBopCategory[] = [
  'Transport & BBM',
  'Tol & Parkir',
  'Uang Makan & Harian',
  'Akomodasi / Penginapan',
  'Material Habis Pakai',
  'Ekspedisi & Kurir',
  'Jasa Subkontraktor',
  'Langganan Tool & Sistem',
  'Tagihan Jasa / Project',
  'Tagihan Kontrak MSP',
  'Lainnya',
];

export const FINANCE_PAYMENT_STATUSES: FinancePaymentStatus[] = [
  'Diajukan',
  'Disetujui',
  'Menunggu Pembayaran',
  'Dibayar / Reimbursed',
  'Lunas',
];

export const FINANCE_PAYMENT_METHODS: FinancePaymentMethod[] = [
  'Kas Kecil / Tunai',
  'Transfer Bank',
  'Kartu Operasional',
  'Reimburse Teknisi',
];

export const DEVICE_HANDOVER_TYPES: DeviceHandoverType[] = [
  'Pengambilan Unit Servis',
  'Peminjaman Unit Cadangan',
  'Serah Terima Unit Baru',
];

export const DEVICE_HANDOVER_STATUSES: DeviceHandoverStatus[] = [
  'Dibawa Teknisi (Workshop)',
  'Dalam Pengerjaan',
  'Siap Dikembalikan',
  'Dikembalikan ke Klien',
];

export const HANDOVER_DEVICE_CATEGORIES: HandoverDeviceCategory[] = [
  'Laptop',
  'Komputer / PC',
  'Mini PC / Workstation',
  'Server / NAS',
  'Printer / Scanner',
  'Perangkat Jaringan',
  'Lainnya',
];

export const CLIENT_INVOICE_STATUSES: ClientInvoiceStatus[] = [
  'Draft',
  'Terkirim / Menunggu Bayar',
  'Sebagian Dibayar',
  'Lunas',
  'Jatuh Tempo',
  'Dibatalkan',
];

export const COMMERCIAL_LINE_ITEM_TYPES: CommercialLineItemType[] = [
  'Jasa / Layanan',
  'Spare Part / Hardware',
  'Lisensi',
  'BOP / Reimburse',
  'Lainnya',
];

export const QUOTATION_STATUSES: QuotationStatus[] = [
  'Draft',
  'Dikirim ke Klien',
  'Disetujui Klien',
  'Ditolak / Revisi',
  'Kedaluwarsa',
  'Dikonversi ke Invoice',
];

export const PURCHASE_REQUEST_STATUSES: PurchaseRequestStatus[] = [
  'Draft',
  'Menunggu Approval Admin',
  'Menunggu Approval Finance',
  'Disetujui / Siap Beli',
  'Ditolak',
  'Sudah Dibeli',
];

export const PURCHASE_REQUEST_URGENCIES: PurchaseRequestUrgency[] = [
  'Normal',
  'Urgent / Segera',
  'Kritis',
];

export const EMPLOYEE_DIVISIONS: EmployeeDivision[] = [
  'Operasional IT',
  'Staff Admin',
  'Divisi Finance',
  'Human Resource (HR)',
  'Umum & Support',
  'Marketing & Sales',
  'Manajemen',
];

export const EMPLOYMENT_STATUSES: EmploymentStatus[] = [
  'Tetap',
  'Kontrak',
  'Probation',
  'Magang',
];

export const EMPLOYEE_POSITION_LEVELS: EmployeePositionLevel[] = [
  'Intern / Magang',
  'Junior Staff',
  'Staff',
  'Senior Staff',
  'Supervisor',
  'Team Lead',
  'Manager',
  'Head / VP',
  'Direktur',
];

export const EMPLOYEE_GENDERS: EmployeeGender[] = ['Laki-laki', 'Perempuan'];

export const EMPLOYEE_MARITAL_STATUSES: EmployeeMaritalStatus[] = [
  'Belum Menikah',
  'Menikah',
  'Cerai Hidup',
  'Cerai Mati',
];

export const ATTENDANCE_WORK_MODES: AttendanceWorkMode[] = [
  'WFO (Kantor)',
  'On-Site Klien',
  'WFH / Remote',
];

export const LEAVE_REQUEST_TYPES: LeaveRequestType[] = [
  'Cuti Tahunan',
  'Izin',
  'Sakit',
  'Dinas Luar',
];

export const LEAVE_REQUEST_STATUSES: LeaveRequestStatus[] = [
  'Diajukan',
  'Disetujui',
  'Ditolak',
];

export const EMPLOYEE_DOC_TYPES: EmployeeDocType[] = [
  'Kontrak PKWT',
  'Kontrak PKWTT',
  'Evaluasi Probation',
  'KTP / NPWP',
  'Surat Peringatan',
  'Dokumen Lainnya',
];

export const HR_ANNOUNCEMENT_CATEGORIES: HrAnnouncementCategory[] = [
  'Kebijakan',
  'Libur & Shift',
  'Pengumuman Umum',
  'SOP HR',
];

export const FINANCE_ACCOUNT_TYPES: FinanceAccountType[] = [
  'Bank Perusahaan',
  'Kas Tunai / Petty Cash',
  'E-Wallet / Virtual Account',
];

export const SUPPLIER_PAYABLE_STATUSES: SupplierPayableStatus[] = [
  'Belum Lunas',
  'Dibayar Sebagian',
  'Lunas',
  'Jatuh Tempo',
];

export const MANAGED_SERVICE_CATEGORIES: ManagedServiceCategory[] = [
  'IT Maintenance & Support',
  'Email Server Bisnis',
  'Website & Enterprise Web',
  'Custom Sistem & ERP',
  'Cloud & Infrastruktur Server',
  'Jaringan & Keamanan Siber',
];

export const MANAGED_SERVICE_MODES: ManagedServiceMode[] = [
  'On-Site & Remote',
  'Remote Monitoring & Support',
  'Maintenance & Retainer',
];

export const MANAGED_SERVICE_CONTRACT_STATUSES: ManagedServiceContractStatus[] = [
  'Draft',
  'Aktif',
  'Akan Berakhir',
  'Berakhir',
  'Diperpanjang',
];

export const MANAGED_SERVICE_BILLING_CYCLES: ManagedServiceBillingCycle[] = [
  'Bulanan',
  'Triwulan',
  'Semester',
  'Tahunan',
  'Termin Project + Retainer',
];

export const MANAGED_SERVICE_FREQUENCIES: ManagedServiceMaintenanceFrequency[] = [
  'Bulanan',
  'Triwulan',
  'Semester',
  'Tahunan',
  'Remote / On-Demand',
];

export const MANAGED_SERVICE_VISIT_TYPES: ManagedServiceVisitType[] = [
  'Preventive Maintenance On-Site',
  'Cek Server, Backup & SSL',
  'Audit & Update Website/Sistem',
  'Audit Email Server & Keamanan',
];

export interface ManagedServicePreset {
  id: string;
  label: string;
  category: ManagedServiceCategory;
  mode: ManagedServiceMode;
  defaultTitle: string;
  billingCycle: ManagedServiceBillingCycle;
  maintenanceFrequency: ManagedServiceMaintenanceFrequency;
  defaultVisitType: ManagedServiceVisitType;
  defaultDeliveryMode: 'On-Site' | 'Remote';
  slaResponseHours: number;
  slaResolutionHours: number;
  supportWindow: string;
  monthlyTicketQuota: number;
  monthlyVisitQuota: number;
  suggestedFee: number;
  overageNote: string;
  defaultSpecs: Partial<ManagedServiceTechnicalSpecs>;
  termsTemplate: string;
}

export const MANAGED_SERVICE_PRESETS: ManagedServicePreset[] = [
  {
    id: 'preset_it_maint',
    label: 'IT Infrastructure & Maintenance',
    category: 'IT Maintenance & Support',
    mode: 'On-Site & Remote',
    defaultTitle: 'Kontrak Managed IT Support & Pemeliharaan Infrastruktur',
    billingCycle: 'Bulanan',
    maintenanceFrequency: 'Bulanan',
    defaultVisitType: 'Preventive Maintenance On-Site',
    defaultDeliveryMode: 'On-Site',
    slaResponseHours: 2,
    slaResolutionHours: 8,
    supportWindow: 'Senin–Sabtu (08:30–17:30 WIB) + Darurat 24x7',
    monthlyTicketQuota: 15,
    monthlyVisitQuota: 2,
    suggestedFee: 6500000,
    overageNote: 'Kunjungan darurat tambahan di luar kuota ditagihkan Rp 450.000/kunjungan.',
    defaultSpecs: {
      backupSchedule: 'Backup konfigurasi router & server mingguan + laporan PM bulanan',
    },
    termsTemplate:
      '1. Mencakup preventive maintenance berkala, troubleshooting PC/workstation, jaringan lokal, dan server terdaftar.\n2. Penggantian spare part hardware ditagihkan terpisah sesuai persetujuan penawaran/PO klien.\n3. Laporan Berita Acara (BAIT) diterbitkan setiap selesai kunjungan rutin.',
  },
  {
    id: 'preset_email_server',
    label: 'Email Server Bisnis (Dedicated / Cloud)',
    category: 'Email Server Bisnis',
    mode: 'Remote Monitoring & Support',
    defaultTitle: 'Langganan & Pengelolaan Email Server Bisnis',
    billingCycle: 'Tahunan',
    maintenanceFrequency: 'Triwulan',
    defaultVisitType: 'Audit Email Server & Keamanan',
    defaultDeliveryMode: 'Remote',
    slaResponseHours: 1,
    slaResolutionHours: 4,
    supportWindow: 'Monitoring Uptime 24x7 · Support Tim Teknis Senin–Sabtu',
    monthlyTicketQuota: 10,
    monthlyVisitQuota: 0,
    suggestedFee: 8500000,
    overageNote: 'Penambahan akun mailbox baru di luar paket dikenakan biaya pro-rata per akun.',
    defaultSpecs: {
      serverOrHostingInfo: 'Dedicated Mail Server / Zimbra / Carbonio / Microsoft 365',
      emailAccountQuota: '50 Akun Mailbox',
      storageQuota: '500 GB Total Storage (10 GB / Akun)',
      backupSchedule: 'Backup harian otomatis (retensi 14 hari) + monitoring SPF/DKIM/DMARC',
    },
    termsTemplate:
      '1. Layanan mencakup pengelolaan SMTP/IMAP, proteksi anti-spam/antivirus, serta konfigurasi SPF, DKIM, dan DMARC.\n2. Termasuk migrasi akun, reset password, dan troubleshooting Outlook/Webmail.\n3. Perpanjangan domain & SSL mail server dipantau H-30 sebelum jatuh tempo.',
  },
  {
    id: 'preset_website',
    label: 'Website & Enterprise Web Retainer',
    category: 'Website & Enterprise Web',
    mode: 'Maintenance & Retainer',
    defaultTitle: 'Pengelolaan, Hosting & Maintenance Website Perusahaan',
    billingCycle: 'Tahunan',
    maintenanceFrequency: 'Triwulan',
    defaultVisitType: 'Audit & Update Website/Sistem',
    defaultDeliveryMode: 'Remote',
    slaResponseHours: 2,
    slaResolutionHours: 12,
    supportWindow: 'Monitoring 24x7 · Jam Kerja Senin–Jumat',
    monthlyTicketQuota: 8,
    monthlyVisitQuota: 0,
    suggestedFee: 5500000,
    overageNote: 'Pengembangan fitur mayor di luar update konten/keamanan diestimasi via Quotation terpisah.',
    defaultSpecs: {
      serverOrHostingInfo: 'Cloud VPS Managed + SSL Let’s Encrypt / Commercial',
      storageQuota: '80 GB NVMe SSD',
      applicationModules: 'Company Profile, CMS Berita/Artikel, Formulir Kontak, SEO Teknis',
      backupSchedule: 'Backup file & database mingguan + update patch CMS/plugin bulanan',
    },
    termsTemplate:
      '1. Mencakup uptime monitoring, pembaruan patch keamanan, perpanjangan SSL, dan backup rutin website.\n2. Termasuk perubahan konten teks/banner minor sesuai kuota tiket bulanan.\n3. Pengubahan arsitektur halaman besar ditangani melalui Service Project terpisah.',
  },
  {
    id: 'preset_custom_system',
    label: 'Custom Sistem / Aplikasi ERP Retainer',
    category: 'Custom Sistem & ERP',
    mode: 'Maintenance & Retainer',
    defaultTitle: 'Kontrak Maintenance & Dukungan Sistem Aplikasi / ERP',
    billingCycle: 'Triwulan',
    maintenanceFrequency: 'Bulanan',
    defaultVisitType: 'Audit & Update Website/Sistem',
    defaultDeliveryMode: 'Remote',
    slaResponseHours: 1,
    slaResolutionHours: 6,
    supportWindow: 'Senin–Sabtu (08:30–17:30 WIB) + Hotline Bug Kritis',
    monthlyTicketQuota: 20,
    monthlyVisitQuota: 1,
    suggestedFee: 12000000,
    overageNote: 'Permintaan modul/fitur kustom baru diestimasi man-days melalui Quotation.',
    defaultSpecs: {
      serverOrHostingInfo: 'Dedicated Cloud Server / Docker Container + PostgreSQL',
      applicationModules: 'Inventory, Sales/Invoice, Finance Ledger, Reporting & User RBAC',
      backupSchedule: 'Snapshot database harian pukul 01:00 WIB + uji restore berkala',
    },
    termsTemplate:
      '1. Mencakup bug fixing, optimasi query database, backup harian, dan dukungan operasional pengguna sistem.\n2. Patch keamanan dan pemantauan resource server dijalankan secara berkala setiap bulan.\n3. Dokumentasi perubahan versi diserahkan pada laporan audit bulanan.',
  },
  {
    id: 'preset_cloud_infra',
    label: 'Cloud & Infrastruktur Server Managed',
    category: 'Cloud & Infrastruktur Server',
    mode: 'Remote Monitoring & Support',
    defaultTitle: 'Managed Cloud Server, Virtualisasi & Backup Infrastruktur',
    billingCycle: 'Bulanan',
    maintenanceFrequency: 'Bulanan',
    defaultVisitType: 'Cek Server, Backup & SSL',
    defaultDeliveryMode: 'Remote',
    slaResponseHours: 1,
    slaResolutionHours: 4,
    supportWindow: '24x7 Alert Monitoring · Respon Cepat NOC SKT',
    monthlyTicketQuota: 12,
    monthlyVisitQuota: 1,
    suggestedFee: 9500000,
    overageNote: 'Penambahan vCPU/RAM/Storage cloud mengikuti tarif resource aktual.',
    defaultSpecs: {
      serverOrHostingInfo: 'Proxmox / VPS Cluster / Colocation Cyber 1',
      storageQuota: '2 TB RAID-10 + Off-site Backup 1 TB',
      backupSchedule: 'Incremental backup harian + replikasi off-site mingguan',
    },
    termsTemplate:
      '1. Pemantauan resource CPU, RAM, disk I/O, dan status layanan container/VM selama kontrak berlangsung.\n2. Patch OS keamanan dan audit log akses dilaksanakan terjadwal setiap bulan.\n3. Uji pemulihan backup (DR drill) dijadwalkan setiap 6 bulan sekali.',
  },
  {
    id: 'preset_network_security',
    label: 'Jaringan & Keamanan Siber (Firewall / VPN)',
    category: 'Jaringan & Keamanan Siber',
    mode: 'On-Site & Remote',
    defaultTitle: 'Managed Network, Firewall & VPN Keamanan Siber',
    billingCycle: 'Triwulan',
    maintenanceFrequency: 'Bulanan',
    defaultVisitType: 'Preventive Maintenance On-Site',
    defaultDeliveryMode: 'On-Site',
    slaResponseHours: 1,
    slaResolutionHours: 4,
    supportWindow: '24x7 Failover Monitoring · Kunjungan On-Site Terjadwal',
    monthlyTicketQuota: 10,
    monthlyVisitQuota: 2,
    suggestedFee: 7500000,
    overageNote: 'Penambahan perangkat AP/Switch atau penarikan kabel baru ditagihkan terpisah.',
    defaultSpecs: {
      serverOrHostingInfo: 'MikroTik CCR / FortiGate / WireGuard Site-to-Site',
      backupSchedule: 'Backup config otomatis harian + audit firewall rule bulanan',
    },
    termsTemplate:
      '1. Pengelolaan router gateway, failover dual-ISP, VPN antar cabang, dan segmentasi VLAN.\n2. Audit kebijakan firewall dan pembaruan firmware perangkat jaringan dilakukan berkala.\n3. Laporan kesehatan jaringan disampaikan setiap selesai pemeliharaan.',
  },
];

export const THIRD_PARTY_CATEGORIES: ThirdPartyCategory[] = [
  'Instalasi Kabel & Jaringan',
  'Perbaikan Printer & Hardware Khusus',
  'Subkon Pengembangan Web & Sistem',
  'Sewa Perangkat & Event IT',
  'Maintenance AC Server, UPS & Kelistrikan',
  'Layanan Cloud, ISP & Keamanan',
];

export const THIRD_PARTY_WO_STATUSES: ThirdPartyWorkOrderStatus[] = [
  'Draft',
  'Diterbitkan ke Mitra',
  'Dalam Pengerjaan',
  'UAT / Verifikasi SKT',
  'Selesai',
  'Dibatalkan',
];


