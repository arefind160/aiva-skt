export type UserRole =
  | 'admin'
  | 'staff_admin'
  | 'finance'
  | 'technician'
  | 'hr'
  | 'employee'
  | 'client'
  | 'client_finance';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  companyId: string | null;
  companyName?: string | null;
  isActive: boolean;
  mustChangePassword?: boolean;
  hasPin?: boolean;
  idleTimeoutMinutes?: number;
  totpEnabled?: boolean;
  totpRecoveryCodesRemaining?: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface ActiveSessionInfo {
  id: string;
  deviceLabel: string;
  ipAddress: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export type AuditActionType =
  | 'LOGIN'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'BOOTSTRAP_ADMIN'
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'ROLE_CHANGE'
  | 'PASSWORD_RESET'
  | 'APPROVE'
  | 'EXPORT';

export type AuditModuleType =
  | 'Autentikasi'
  | 'Pengguna & Akses'
  | 'Aset & Remote'
  | 'Perusahaan Klien'
  | 'Inventory & Stok'
  | 'Helpdesk & SLA'
  | 'Operasional & Report'
  | 'Serah Terima Unit'
  | 'Finance & BOP'
  | 'Invoice & Quotation'
  | 'Master Katalog SKU'
  | 'Purchase Request'
  | 'HRIS & Absensi'
  | 'Arena Misi KPI'
  | 'Managed Service SKT'
  | 'Layanan Pihak Ketiga'
  | 'TTD Digital & Dokumen'
  | 'Cloud Dokumen'
  | 'Sistem';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorEmail: string;
  actorRole: UserRole | 'system';
  actorCompanyId: string | null;
  action: AuditActionType;
  module: AuditModuleType;
  targetLabel: string;
  detail: string;
  companyId: string | null;
}

export const ALL_USER_ROLES: UserRole[] = [
  'admin',
  'staff_admin',
  'finance',
  'technician',
  'hr',
  'employee',
  'client',
  'client_finance',
];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin / Owner',
  staff_admin: 'Staff Admin / Operasional',
  finance: 'Divisi Finance',
  technician: 'Teknisi / Staf IT',
  hr: 'Human Resource (HRD)',
  employee: 'Karyawan (Non-Operasional)',
  client: 'User Client (IT / Umum)',
  client_finance: 'User Client Finance',
};

export const USER_ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  admin:
    'Akses penuh ke seluruh modul operasional, kredensial RDM, Finance & Invoice, Quotation/PR, HRMS, Arena Misi KPI, manajemen pengguna, dan Audit Log.',
  staff_admin:
    'Mengelola klien, aset non-kredensial, stok gudang, Helpdesk, Berita Acara, pembuatan Quotation & PR (tahap Admin), HRIS, dan bermain Arena Misi KPI.',
  finance:
    'Fokus Divisi Finance: Manajemen Rekening Kas, Arus Kas & Transfer, Invoice & Verifikasi Bayar, Hutang Supplier (AP) & AR Aging, Laporan Laba Rugi, PPN, PR, BOP, Cashback KPI, dan Payroll.',
  technician:
    'Akses operasional IT, aset & remote, kredensial RDM, inventory keluar/masuk, tiket helpdesk, Berita Acara PDF, serah terima unit, PR & BOP, dan bermain Arena Misi KPI.',
  hr:
    'Fokus Divisi Human Resource: Mengelola penuh HRMS (direktori karyawan, absensi, jadwal shift & libur, persetujuan cuti/lembur/koreksi absen, kontrak & dokumen, pengumuman HR, dan rekap payroll) serta akses Portal Operasional.',
  employee:
    'Akses khusus karyawan non-operasional (Self-Service): Absensi Check-In/Out, lihat profil data pribadi, ajukan cuti/izin/lembur/koreksi absen, unduh slip gaji pribadi, dan baca pengumuman HR.',
  client:
    'Portal khusus perusahaan klien (IT/PIC): melihat aset, lisensi & riwayat perbaikan perangkat perusahaan sendiri, tiket helpdesk, dan Berita Acara PDF.',
  client_finance:
    'Portal Finance khusus perusahaan klien: meninjau & menyetujui/revisi Penawaran Harga, unduh PDF Penawaran/Invoice/Kwitansi, kirim konfirmasi pembayaran, dan pantau Progres Project.',
};
