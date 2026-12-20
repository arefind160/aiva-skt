import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileDown,
  FileText,
  IdCard,
  Megaphone,
  Pin,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCircle2,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { AuthUser, USER_ROLE_LABELS } from '../types/auth';
import {
  ATTENDANCE_WORK_MODES,
  AttendanceCorrectionRequest,
  AttendanceRecord,
  AttendanceWorkMode,
  EMPLOYEE_DOC_TYPES,
  EmployeeContractDoc,
  EmployeeDocType,
  EmployeeProfile,
  FinanceAccount,
  HR_ANNOUNCEMENT_CATEGORIES,
  HrAnnouncement,
  HrAnnouncementCategory,
  HrShiftSettings,
  KpiCashbackClaim,
  LeaveRequest,
  OvertimeRequest,
  PayrollSlip,
  UserSignatureProfile,
} from '../types/vault';
import { exportPayrollSlipPdf } from '../utils/payrollPdf';
import {
  formatCurrencyIdr,
  generateNextSequenceNumber,
  getLocalDateIso,
  getLocalMonthIso,
} from '../utils/storage';
import { SignatureCaptureField } from './SignaturePadModal';

function findMyEmployeeProfile(
  user: AuthUser,
  employees: EmployeeProfile[]
): EmployeeProfile | null {
  return (
    employees.find((e) => e.authUserId && e.authUserId === user.id) ??
    employees.find(
      (e) => e.email && e.email.trim().toLowerCase() === user.email.trim().toLowerCase()
    ) ??
    employees.find(
      (e) => e.fullName.trim().toLowerCase() === user.name.trim().toLowerCase()
    ) ??
    null
  );
}

function calcDaysUntil(dateStr: string): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`).getTime();
  if (Number.isNaN(target)) return null;
  const today = new Date(`${getLocalDateIso()}T00:00:00`).getTime();
  return Math.round((target - today) / 86400000);
}

/* ============================================================================
 * 1. PROFIL SAYA / EMPLOYEE SELF-SERVICE (hris_profile)
 * ========================================================================== */
export function HrisMyProfileView({
  currentUser,
  employees,
  attendanceRecords,
  leaveRequests,
  overtimeRequests,
  payrollSlips,
  contracts,
  announcements,
  userSignature,
  onSaveUserSignature,
  onNavigateTo,
}: {
  currentUser: AuthUser;
  employees: EmployeeProfile[];
  attendanceRecords: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  overtimeRequests: OvertimeRequest[];
  payrollSlips: PayrollSlip[];
  contracts: EmployeeContractDoc[];
  announcements: HrAnnouncement[];
  userSignature?: UserSignatureProfile | null;
  onSaveUserSignature?: (sig: UserSignatureProfile | null) => void;
  onNavigateTo: (
    page:
      | 'hris_identity'
      | 'hris_attendance'
      | 'hris_leave'
      | 'hris_overtime'
      | 'hris_payroll'
      | 'hris_announcements'
  ) => void;
}) {
  const myProfile = useMemo(
    () => findMyEmployeeProfile(currentUser, employees),
    [currentUser, employees]
  );
  const currentMonth = getLocalMonthIso();

  const myMonthAttendance = useMemo(
    () =>
      attendanceRecords.filter(
        (r) => r.userId === currentUser.id && r.date.slice(0, 7) === currentMonth
      ),
    [attendanceRecords, currentUser.id, currentMonth]
  );

  const myLateCount = useMemo(
    () => myMonthAttendance.filter((r) => Boolean(r.isLate || r.status === 'Terlambat')).length,
    [myMonthAttendance]
  );

  const myApprovedOvertimeHours = useMemo(
    () =>
      overtimeRequests
        .filter(
          (o) =>
            o.userId === currentUser.id &&
            o.status === 'Disetujui' &&
            o.date.slice(0, 7) === currentMonth
        )
        .reduce((s, o) => s + o.durationHours, 0),
    [overtimeRequests, currentUser.id, currentMonth]
  );

  const myPendingLeaves = useMemo(
    () =>
      leaveRequests.filter(
        (l) => l.userId === currentUser.id && l.status === 'Diajukan'
      ).length,
    [leaveRequests, currentUser.id]
  );

  const myContracts = useMemo(() => {
    if (!myProfile) return [];
    return contracts.filter((c) => c.employeeId === myProfile.id);
  }, [contracts, myProfile]);

  const myLatestSlip = useMemo(() => {
    return payrollSlips.find(
      (s) =>
        s.status === 'Dirilis (Lunas)' &&
        (s.authUserId === currentUser.id ||
          (myProfile && s.employeeId === myProfile.id) ||
          s.employeeName.toLowerCase() === currentUser.name.toLowerCase())
    );
  }, [payrollSlips, currentUser, myProfile]);

  const pinnedAnnouncements = useMemo(
    () => announcements.filter((a) => a.isPinned).slice(0, 2),
    [announcements]
  );

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-6xl space-y-5 p-5 sm:p-6">
        {/* Header Card */}
        <div className="rounded-2xl border border-zinc-900 bg-zinc-950 p-5 text-white sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-400 ring-1 ring-brand-500/40">
                <UserCircle2 className="h-8 w-8" />
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-brand-400">
                  Portal Data Karyawan · PT. SKT Global Indonesia
                </div>
                <h1 className="font-display text-xl font-bold tracking-tight text-white">
                  {myProfile?.fullName ?? currentUser.name}
                </h1>
                <div className="mt-0.5 text-xs text-zinc-300">
                  {myProfile ? `${myProfile.nip} · ${myProfile.roleTitle} · ${myProfile.division}` : `${currentUser.email} · ${USER_ROLE_LABELS[currentUser.role]}`}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigateTo('hris_identity')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 text-xs font-medium text-zinc-200 hover:border-brand-500/60 whitespace-nowrap"
              >
                <IdCard className="h-3.5 w-3.5 text-brand-400" />
                Identitas Saya
              </button>
              <button
                type="button"
                onClick={() => onNavigateTo('hris_attendance')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
              >
                <Clock className="h-3.5 w-3.5" />
                Absensi Saya
              </button>
              <button
                type="button"
                onClick={() => onNavigateTo('hris_leave')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 text-xs font-medium text-zinc-200 hover:border-brand-500/60 whitespace-nowrap"
              >
                Ajukan Cuti / Izin
              </button>
            </div>
          </div>
        </div>

        {/* KPI Personal Row */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Kehadiran Bulan Ini</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {myMonthAttendance.length} hari
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              Terlambat: {myLateCount}x
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Sisa Jatah Cuti</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {myProfile
                ? `${Math.max(0, myProfile.annualLeaveQuota - myProfile.usedLeaveDays)} hari`
                : 'Belum tertaut'}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              Menunggu approval: {myPendingLeaves}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Lembur Disetujui</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {myApprovedOvertimeHours} jam
            </div>
            <button
              type="button"
              onClick={() => onNavigateTo('hris_overtime')}
              className="mt-0.5 text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
            >
              Ajukan / koreksi absen →
            </button>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Slip Gaji Terakhir</div>
            <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {myLatestSlip ? myLatestSlip.periodMonth : 'Belum dirilis'}
            </div>
            <button
              type="button"
              onClick={() => onNavigateTo('hris_payroll')}
              className="mt-0.5 text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
            >
              Lihat &amp; unduh slip →
            </button>
          </div>
        </div>

        {/* Biodata Pribadi + Pengumuman */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="border-b border-zinc-100 pb-3 text-sm font-semibold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
              Data Kepegawaian Pribadi Anda
            </h2>
            {myProfile ? (
              <div className="mt-4 space-y-4 text-xs">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <div className="text-slate-500">Employee ID (NIP)</div>
                    <div className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                      {myProfile.nip}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Join Date &amp; Status Kerja</div>
                    <div className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
                      {myProfile.joinDate || '-'} · {myProfile.employmentStatus}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Job Department &amp; Position Level</div>
                    <div className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
                      {myProfile.division} · {myProfile.positionLevel || 'Staff'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Job Title</div>
                    <div className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
                      {myProfile.roleTitle}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Supervisor</div>
                    <div className="mt-0.5 font-medium text-zinc-800 dark:text-zinc-200">
                      {myProfile.supervisor || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Company Email</div>
                    <div className="mt-0.5 font-medium text-zinc-800 dark:text-zinc-200">
                      {myProfile.email || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Phone Number</div>
                    <div className="mt-0.5 font-mono font-medium text-zinc-800 dark:text-zinc-200">
                      {myProfile.phone || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Kontak Darurat</div>
                    <div className="mt-0.5 font-medium text-zinc-800 dark:text-zinc-200">
                      {myProfile.emergencyContact || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">ID KTP (NIK)</div>
                    <div className="mt-0.5 font-mono font-medium text-zinc-800 dark:text-zinc-200">
                      {myProfile.ktpNumber || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">NPWP</div>
                    <div className="mt-0.5 font-mono font-medium text-zinc-800 dark:text-zinc-200">
                      {myProfile.npwp || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Gender &amp; Marital Status</div>
                    <div className="mt-0.5 font-medium text-zinc-800 dark:text-zinc-200">
                      {[myProfile.gender, myProfile.maritalStatus].filter(Boolean).join(' · ') || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Place &amp; Date of Birth</div>
                    <div className="mt-0.5 font-medium text-zinc-800 dark:text-zinc-200">
                      {[myProfile.birthPlace, myProfile.birthDate].filter(Boolean).join(', ') || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Education</div>
                    <div className="mt-0.5 font-medium text-zinc-800 dark:text-zinc-200">
                      {myProfile.education || '-'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">BANK &amp; Account Bank</div>
                    <div className="mt-0.5 font-mono font-medium text-zinc-800 dark:text-zinc-200">
                      {myProfile.bankName || myProfile.bankAccountNumber
                        ? `${myProfile.bankName || '-'} · ${myProfile.bankAccountNumber || '-'}`
                        : myProfile.bankInfo || '-'}
                    </div>
                    {myProfile.bankAccountName && (
                      <div className="text-[11px] text-slate-500">
                        Account Name: {myProfile.bankAccountName}
                      </div>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <div className="text-slate-500">Address (Alamat Domisili)</div>
                    <div className="mt-0.5 font-medium text-zinc-800 dark:text-zinc-200">
                      {myProfile.address || '-'}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300">
                Profil HRIS Anda belum ditautkan oleh HRD / Admin. Hubungi Divisi HR agar email{' '}
                <strong>{currentUser.email}</strong> didaftarkan ke Direktori Karyawan.
              </div>
            )}

            {myContracts.length > 0 && (
              <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                <div className="mb-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Dokumen &amp; Kontrak Terkait Akun Anda
                </div>
                <div className="space-y-2">
                  {myContracts.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-xl border border-zinc-200/80 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/50"
                    >
                      <div>
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100">{c.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {c.docType} · {c.docNumber}
                        </div>
                      </div>
                      <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {c.endDate ? `s/d ${c.endDate}` : 'Tetap'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {onSaveUserSignature && (
              <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                <div className="mb-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Tanda Tangan Digital Pribadi (Untuk BAST, BAIT, PR &amp; Dokumen Operasional)
                </div>
                <SignatureCaptureField
                  label="TTD Profil Saya (PNG Transparan / Gambar Kanvas)"
                  signerNameHint={myProfile?.fullName ?? currentUser.name}
                  signerRoleHint={myProfile?.roleTitle ?? USER_ROLE_LABELS[currentUser.role]}
                  value={
                    userSignature?.signatureDataUrl
                      ? {
                          signerName: userSignature.signerName,
                          signerRole: userSignature.signerTitle,
                          signedAt: userSignature.updatedAt,
                          method: 'png',
                          signatureDataUrl: userSignature.signatureDataUrl,
                          verificationCode: 'SKT-ESS-PROFILE',
                        }
                      : null
                  }
                  onChange={(stamp) => {
                    if (!stamp) {
                      onSaveUserSignature(null);
                    } else {
                      onSaveUserSignature({
                        userId: currentUser.id,
                        employeeId: myProfile?.id ?? null,
                        signerName: stamp.signerName,
                        signerTitle: stamp.signerRole,
                        signatureDataUrl: stamp.signatureDataUrl,
                        updatedAt: new Date().toISOString(),
                      });
                    }
                  }}
                />
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Pengumuman Penting HR
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTo('hris_announcements')}
                className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
              >
                Lihat semua
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {pinnedAnnouncements.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada pengumuman HR yang disematkan.</p>
              ) : (
                pinnedAnnouncements.map((ann) => (
                  <div
                    key={ann.id}
                    className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/50"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                      <Pin className="h-3 w-3" />
                      {ann.category} · {ann.publishDate}
                    </div>
                    <div className="mt-1 font-semibold text-zinc-900 dark:text-zinc-100">
                      {ann.title}
                    </div>
                    <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-400">
                      {ann.content}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 1B. IDENTITAS KARYAWAN PRIBADI / MY EMPLOYEE IDENTITY (hris_identity)
 * ========================================================================== */
function formatMyBirthPlaceAndDate(birthPlace?: string, birthDate?: string): string {
  const place = (birthPlace || '').trim();
  const date = (birthDate || '').trim();
  if (place && date) return `${place}, ${date}`;
  return place || date || '-';
}

export function HrisMyIdentityView({
  currentUser,
  employees,
  contracts,
  onNavigateTo,
}: {
  currentUser: AuthUser;
  employees: EmployeeProfile[];
  contracts: EmployeeContractDoc[];
  onNavigateTo: (page: 'hris_profile' | 'hris_payroll' | 'hris_leave') => void;
}) {
  const myProfile = useMemo(
    () => findMyEmployeeProfile(currentUser, employees),
    [currentUser, employees]
  );

  const myContracts = useMemo(() => {
    if (!myProfile) return [];
    return contracts.filter((c) => c.employeeId === myProfile.id);
  }, [contracts, myProfile]);

  const initials = useMemo(() => {
    const source = (myProfile?.fullName || currentUser.name || 'SKT').trim();
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }, [myProfile, currentUser.name]);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-5xl space-y-5 p-5 sm:p-6">
        {/* Page Heading */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Identitas Karyawan Saya
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Data identitas kepegawaian pribadi Anda di PT. SKT Global Indonesia. Halaman ini hanya menampilkan data milik akun Anda sendiri.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateTo('hris_profile')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Ringkasan ESS
            </button>
            <button
              type="button"
              onClick={() => onNavigateTo('hris_payroll')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
            >
              <Wallet className="h-3.5 w-3.5" />
              Slip Gaji Saya
            </button>
          </div>
        </div>

        {/* Digital ID Card Header */}
        <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 p-5 text-white shadow-lg sm:p-6">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-brand-500/15 font-display text-xl font-bold tracking-wider text-brand-400 ring-1 ring-brand-500/40">
                {initials}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-brand-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-brand-300 ring-1 ring-brand-500/30">
                    <IdCard className="h-3 w-3" />
                    {myProfile?.nip || 'Belum Ada NIP'}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                      myProfile
                        ? myProfile.isActive
                          ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                          : 'bg-zinc-800 text-zinc-300'
                        : 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
                    }`}
                  >
                    {myProfile
                      ? `${myProfile.isActive ? 'Karyawan Aktif' : 'Nonaktif'} · ${myProfile.employmentStatus}`
                      : 'Menunggu Penautan HRD'}
                  </span>
                </div>
                <h2 className="mt-1.5 font-display text-xl font-bold tracking-tight text-white">
                  {myProfile?.fullName ?? currentUser.name}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-300">
                  {myProfile
                    ? `${myProfile.roleTitle} · ${myProfile.positionLevel || 'Staff'} · ${myProfile.division}`
                    : `${currentUser.email} · ${USER_ROLE_LABELS[currentUser.role]}`}
                </p>
              </div>
            </div>

            <div className="flex flex-col items-start gap-1 rounded-xl border border-zinc-800 bg-zinc-900/80 px-4 py-3 text-xs sm:items-end">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                <Building2 className="h-3.5 w-3.5 text-brand-400" />
                PT. SKT Global Indonesia
              </div>
              <div className="font-mono text-xs font-semibold text-white">
                {myProfile?.joinDate ? `Join: ${myProfile.joinDate}` : `Role: ${USER_ROLE_LABELS[currentUser.role]}`}
              </div>
              <div className="text-[11px] text-zinc-400">
                {myProfile?.email || currentUser.email}
              </div>
            </div>
          </div>
        </div>

        {myProfile ? (
          <>
            {/* Section 1: Kepegawaian & Organisasi */}
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="mb-4 border-b border-zinc-100 pb-2.5 text-xs font-semibold uppercase tracking-wider text-brand-700 dark:border-zinc-800 dark:text-brand-400">
                1. Data Kepegawaian &amp; Organisasi
              </div>
              <div className="grid grid-cols-1 gap-x-4 gap-y-4 text-xs sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">Employee ID (NIP)</div>
                  <div className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                    {myProfile.nip || '-'}
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">Join Date</div>
                  <div className="mt-0.5 font-mono font-medium text-zinc-900 dark:text-zinc-100">
                    {myProfile.joinDate || '-'}
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">Status Kerja</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {myProfile.employmentStatus || '-'}
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">Job Department</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {myProfile.division || '-'}
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">Position Level</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {myProfile.positionLevel || '-'}
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">Job Title</div>
                  <div className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
                    {myProfile.roleTitle || '-'}
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">Supervisor</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {myProfile.supervisor || '-'}
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">Company Email</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {myProfile.email || '-'}
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">Kuota &amp; Sisa Cuti Tahunan</div>
                  <div className="mt-0.5 flex items-center gap-2">
                    <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      {Math.max(0, myProfile.annualLeaveQuota - myProfile.usedLeaveDays)} /{' '}
                      {myProfile.annualLeaveQuota} hari
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigateTo('hris_leave')}
                      className="text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
                    >
                      Ajukan cuti →
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Kontak, Identitas Pribadi & Domisili */}
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="mb-4 border-b border-zinc-100 pb-2.5 text-xs font-semibold uppercase tracking-wider text-brand-700 dark:border-zinc-800 dark:text-brand-400">
                2. Kontak, Identitas Pribadi &amp; Domisili
              </div>
              <div className="grid grid-cols-1 gap-x-4 gap-y-4 text-xs sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">Phone Number</div>
                  <div className="mt-0.5 font-mono font-medium text-zinc-900 dark:text-zinc-100">
                    {myProfile.phone || '-'}
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">Kontak Darurat</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {myProfile.emergencyContact || '-'}
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">Education</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {myProfile.education || '-'}
                  </div>
                </div>
                <div className="sm:col-span-6">
                  <div className="text-[11px] text-slate-500">ID KTP (NIK)</div>
                  <div className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                    {myProfile.ktpNumber || '-'}
                  </div>
                </div>
                <div className="sm:col-span-6">
                  <div className="text-[11px] text-slate-500">NPWP</div>
                  <div className="mt-0.5 font-mono font-medium text-zinc-900 dark:text-zinc-100">
                    {myProfile.npwp || '-'}
                  </div>
                </div>
                <div className="sm:col-span-3">
                  <div className="text-[11px] text-slate-500">Gender</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {myProfile.gender || '-'}
                  </div>
                </div>
                <div className="sm:col-span-3">
                  <div className="text-[11px] text-slate-500">Marital Status</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {myProfile.maritalStatus || '-'}
                  </div>
                </div>
                <div className="sm:col-span-6">
                  <div className="text-[11px] text-slate-500">Place and Date of Birth</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {formatMyBirthPlaceAndDate(myProfile.birthPlace, myProfile.birthDate)}
                  </div>
                </div>
                <div className="sm:col-span-12">
                  <div className="text-[11px] text-slate-500">Address (Alamat Lengkap)</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {myProfile.address || '-'}
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Rekening Bank & Dokumen Kontrak */}
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="mb-4 border-b border-zinc-100 pb-2.5 text-xs font-semibold uppercase tracking-wider text-brand-700 dark:border-zinc-800 dark:text-brand-400">
                3. Rekening Bank Payroll &amp; Dokumen Kontrak Terkait
              </div>
              <div className="grid grid-cols-1 gap-x-4 gap-y-4 text-xs sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">BANK</div>
                  <div className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
                    {myProfile.bankName || '-'}
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">Account Bank (No. Rekening)</div>
                  <div className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                    {myProfile.bankAccountNumber || '-'}
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <div className="text-[11px] text-slate-500">Account Name</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {myProfile.bankAccountName || '-'}
                  </div>
                </div>
              </div>

              {myContracts.length > 0 && (
                <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <div className="mb-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    Dokumen &amp; Kontrak Kepegawaian Anda
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {myContracts.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between rounded-xl border border-zinc-200/80 bg-zinc-50 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/50"
                      >
                        <div className="min-w-0 pr-3">
                          <div className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                            {c.title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {c.docType} · {c.docNumber}
                          </div>
                        </div>
                        <div className="shrink-0 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                          {c.endDate ? `s/d ${c.endDate}` : 'Tetap'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
            <div className="font-semibold text-sm">
              Data Identitas Karyawan Belum Ditautkan ke Akun Anda
            </div>
            <p className="mt-1.5 leading-relaxed">
              Divisi HR atau Owner belum mendaftarkan / menautkan data biodata kepegawaian (NIP, KTP, NPWP, TTL, Alamat, dan Rekening Payroll) untuk email{' '}
              <strong className="font-mono">{currentUser.email}</strong>.
            </p>
            <p className="mt-1.5 text-amber-900/90 dark:text-amber-300/90">
              Silakan hubungi Divisi HRD atau Owner agar data Anda didaftarkan pada menu Direktori Karyawan dengan Company Email{' '}
              <span className="font-mono font-semibold">{currentUser.email}</span>.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. JADWAL SHIFT, JAM KERJA & KALENDER LIBUR (hris_shifts)
 * ========================================================================== */
export function HrisShiftHolidaysView({
  settings,
  canEdit,
  onSaveSettings,
}: {
  settings: HrShiftSettings;
  canEdit: boolean;
  onSaveSettings: (next: HrShiftSettings) => void;
}) {
  const [workStartTime, setWorkStartTime] = useState(settings.workStartTime);
  const [workEndTime, setWorkEndTime] = useState(settings.workEndTime);
  const [lateToleranceMinutes, setLateToleranceMinutes] = useState(settings.lateToleranceMinutes);
  const [overtimeHourlyRate, setOvertimeHourlyRate] = useState(settings.overtimeHourlyRate);
  const [holidays, setHolidays] = useState(settings.holidays);
  const [newHolDate, setNewHolDate] = useState('');
  const [newHolName, setNewHolName] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const cutoffPreview = useMemo(() => {
    const [hh, mm] = workStartTime.split(':').map((n) => Number(n) || 0);
    const total = hh * 60 + mm + lateToleranceMinutes;
    const ch = String(Math.floor(total / 60) % 24).padStart(2, '0');
    const cm = String(total % 60).padStart(2, '0');
    return `${ch}:${cm} WIB`;
  }, [workStartTime, lateToleranceMinutes]);

  const handleAddHoliday = () => {
    if (!newHolDate || !newHolName.trim()) return;
    setHolidays((prev) => [
      ...prev,
      { id: `hol_${Date.now()}`, date: newHolDate, name: newHolName.trim() },
    ]);
    setNewHolDate('');
    setNewHolName('');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-5xl space-y-5 p-5 sm:p-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            HRMS · Jadwal Shift, Jam Kerja &amp; Hari Libur
          </h1>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Atur jam masuk standar, toleransi keterlambatan otomatis saat Check-In, tarif lembur per jam, dan daftar tanggal merah perusahaan.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!canEdit) return;
            onSaveSettings({
              workStartTime,
              workEndTime,
              lateToleranceMinutes: Math.max(0, lateToleranceMinutes),
              overtimeHourlyRate: Math.max(0, overtimeHourlyRate),
              holidays,
            });
            setSavedNotice(true);
          }}
          className="space-y-5 rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Jam Masuk Standar
              </label>
              <input
                type="time"
                disabled={!canEdit}
                value={workStartTime}
                onChange={(e) => setWorkStartTime(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Jam Pulang Standar
              </label>
              <input
                type="time"
                disabled={!canEdit}
                value={workEndTime}
                onChange={(e) => setWorkEndTime(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Toleransi Telat (Menit)
              </label>
              <input
                type="number"
                min={0}
                max={120}
                disabled={!canEdit}
                value={lateToleranceMinutes}
                onChange={(e) => setLateToleranceMinutes(Math.max(0, Number(e.target.value) || 0))}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Tarif Lembur Default (Rp/Jam)
              </label>
              <input
                type="number"
                min={0}
                step={5000}
                disabled={!canEdit}
                value={overtimeHourlyRate}
                onChange={(e) => setOvertimeHourlyRate(Math.max(0, Number(e.target.value) || 0))}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>
          </div>

          <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-xs text-zinc-900 dark:border-brand-700/50 dark:bg-brand-500/10 dark:text-brand-200">
            Batas waktu Check-In tepat waktu aktif: <strong className="font-mono">{cutoffPreview}</strong>. Karyawan yang Check-In melewati batas tersebut otomatis tercatat berstatus <strong>Terlambat</strong>.
          </div>

          {/* Holidays List */}
          <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Kalender Libur Nasional &amp; Cuti Bersama
            </h2>
            {canEdit && (
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="date"
                  value={newHolDate}
                  onChange={(e) => setNewHolDate(e.target.value)}
                  className="h-9 rounded-xl border border-zinc-200 bg-white px-3 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
                <input
                  type="text"
                  value={newHolName}
                  onChange={(e) => setNewHolName(e.target.value)}
                  placeholder="Nama hari libur / cuti bersama..."
                  className="h-9 flex-1 rounded-xl border border-zinc-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
                <button
                  type="button"
                  onClick={handleAddHoliday}
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Tanggal
                </button>
              </div>
            )}

            <div className="mt-3 divide-y divide-zinc-100 rounded-xl border border-zinc-200/80 dark:divide-zinc-800 dark:border-zinc-800">
              {holidays.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-slate-500">
                  Belum ada hari libur terdaftar.
                </div>
              ) : (
                holidays.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between px-4 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                        {h.date}
                      </span>
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">{h.name}</span>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => setHolidays((prev) => prev.filter((x) => x.id !== h.id))}
                        className="rounded-lg p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {savedNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-300">
              Pengaturan jadwal shift dan kalender libur berhasil disimpan.
            </div>
          )}

          {canEdit && (
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-5 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                Simpan Pengaturan Shift
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. KOREKSI ABSENSI & PENGAJUAN LEMBUR (hris_overtime)
 * ========================================================================== */
export function HrisOvertimeCorrectionView({
  currentUser,
  overtimeRequests,
  correctionRequests,
  canApprove,
  onSubmitOvertime,
  onReviewOvertime,
  onSubmitCorrection,
  onReviewCorrection,
}: {
  currentUser: AuthUser;
  overtimeRequests: OvertimeRequest[];
  correctionRequests: AttendanceCorrectionRequest[];
  canApprove: boolean;
  onSubmitOvertime: (payload: {
    date: string;
    startTime: string;
    endTime: string;
    durationHours: number;
    taskDescription: string;
  }) => void;
  onReviewOvertime: (id: string, status: 'Disetujui' | 'Ditolak', reviewNote: string) => void;
  onSubmitCorrection: (payload: {
    date: string;
    requestedCheckIn: string;
    requestedCheckOut: string;
    workMode: AttendanceWorkMode;
    reason: string;
  }) => void;
  onReviewCorrection: (id: string, status: 'Disetujui' | 'Ditolak', reviewNote: string) => void;
}) {
  const [tab, setTab] = useState<'overtime' | 'correction'>('overtime');
  const [otModal, setOtModal] = useState(false);
  const [corrModal, setCorrModal] = useState(false);

  // Overtime Form
  const [otDate, setOtDate] = useState(getLocalDateIso());
  const [otStart, setOtStart] = useState('17:30');
  const [otEnd, setOtEnd] = useState('20:00');
  const [otDesc, setOtDesc] = useState('');

  // Correction Form
  const [corrDate, setCorrDate] = useState(getLocalDateIso());
  const [corrIn, setCorrIn] = useState('08:30');
  const [corrOut, setCorrOut] = useState('17:30');
  const [corrMode, setCorrMode] = useState<AttendanceWorkMode>('WFO (Kantor)');
  const [corrReason, setCorrReason] = useState('');

  const computedOtHours = useMemo(() => {
    const [sh, sm] = otStart.split(':').map((n) => Number(n) || 0);
    const [eh, em] = otEnd.split(':').map((n) => Number(n) || 0);
    const diff = eh * 60 + em - (sh * 60 + sm);
    if (diff <= 0) return 1;
    return Math.round((diff / 60) * 10) / 10;
  }, [otStart, otEnd]);

  const visibleOvertimes = useMemo(
    () =>
      canApprove
        ? overtimeRequests
        : overtimeRequests.filter((o) => o.userId === currentUser.id),
    [overtimeRequests, canApprove, currentUser.id]
  );

  const visibleCorrections = useMemo(
    () =>
      canApprove
        ? correctionRequests
        : correctionRequests.filter((c) => c.userId === currentUser.id),
    [correctionRequests, canApprove, currentUser.id]
  );

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              HRMS · Lembur (Overtime) &amp; Koreksi Absensi
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Ajukan catatan lembur kerja untuk dihitung ke Slip Gaji atau ajukan perbaikan jam Check-In/Out.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setOtModal(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Ajukan Lembur
            </button>
            <button
              type="button"
              onClick={() => setCorrModal(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 whitespace-nowrap"
            >
              <CalendarClock className="h-4 w-4" />
              Ajukan Koreksi Absen
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => setTab('overtime')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'overtime'
                ? 'bg-zinc-950 text-white dark:bg-brand-500 dark:text-zinc-950'
                : 'text-slate-600 hover:text-zinc-900 dark:text-slate-300'
            }`}
          >
            Pengajuan Lembur ({visibleOvertimes.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('correction')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'correction'
                ? 'bg-zinc-950 text-white dark:bg-brand-500 dark:text-zinc-950'
                : 'text-slate-600 hover:text-zinc-900 dark:text-slate-300'
            }`}
          >
            Koreksi Absensi ({visibleCorrections.length})
          </button>
        </div>

        {/* Tables */}
        {tab === 'overtime' ? (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">No. &amp; Karyawan</th>
                    <th className="px-4 py-3 font-medium">Tanggal &amp; Jam</th>
                    <th className="px-4 py-3 font-medium">Pekerjaan Lembur</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    {canApprove && <th className="px-4 py-3 text-right font-medium">Keputusan</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {visibleOvertimes.length === 0 ? (
                    <tr>
                      <td colSpan={canApprove ? 5 : 4} className="px-4 py-10 text-center text-xs text-slate-500">
                        Belum ada pengajuan lembur.
                      </td>
                    </tr>
                  ) : (
                    visibleOvertimes.map((ot) => (
                      <tr key={ot.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                        <td className="px-4 py-3">
                          <div className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                            {ot.requestNumber}
                          </div>
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {ot.employeeName}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">
                          <div>{ot.date}</div>
                          <div className="text-[11px] text-slate-500">
                            {ot.startTime}–{ot.endTime} ({ot.durationHours} jam)
                          </div>
                        </td>
                        <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                          {ot.taskDescription}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                              ot.status === 'Disetujui'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : ot.status === 'Ditolak'
                                  ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300'
                                  : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300'
                            }`}
                          >
                            {ot.status}
                          </span>
                        </td>
                        {canApprove && (
                          <td className="px-4 py-3 text-right">
                            {ot.status === 'Diajukan' ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onReviewOvertime(ot.id, 'Disetujui', 'Lembur disetujui HR')}
                                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  Setujui
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onReviewOvertime(ot.id, 'Ditolak', 'Ditolak HR')}
                                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-[11px] font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50"
                                >
                                  <XCircle className="h-3 w-3" />
                                  Tolak
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-500">
                                Oleh {ot.reviewedBy || '-'}
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">No. &amp; Karyawan</th>
                    <th className="px-4 py-3 font-medium">Tanggal &amp; Jam Koreksi</th>
                    <th className="px-4 py-3 font-medium">Alasan</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    {canApprove && <th className="px-4 py-3 text-right font-medium">Keputusan</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {visibleCorrections.length === 0 ? (
                    <tr>
                      <td colSpan={canApprove ? 5 : 4} className="px-4 py-10 text-center text-xs text-slate-500">
                        Belum ada pengajuan koreksi absensi.
                      </td>
                    </tr>
                  ) : (
                    visibleCorrections.map((c) => (
                      <tr key={c.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                        <td className="px-4 py-3">
                          <div className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                            {c.requestNumber}
                          </div>
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {c.employeeName}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">
                          <div>{c.date} · {c.workMode}</div>
                          <div className="text-[11px] text-slate-500">
                            Masuk {c.requestedCheckIn} · Pulang {c.requestedCheckOut}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">{c.reason}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                              c.status === 'Disetujui'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : c.status === 'Ditolak'
                                  ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300'
                                  : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300'
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                        {canApprove && (
                          <td className="px-4 py-3 text-right">
                            {c.status === 'Diajukan' ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onReviewCorrection(c.id, 'Disetujui', 'Koreksi absensi disetujui')
                                  }
                                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                >
                                  <CheckCircle2 className="h-3 w-3" />
                                  Setujui &amp; Catat
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onReviewCorrection(c.id, 'Ditolak', 'Koreksi ditolak HR')
                                  }
                                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-[11px] font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50"
                                >
                                  <XCircle className="h-3 w-3" />
                                  Tolak
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-500">
                                Oleh {c.reviewedBy || '-'}
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal Ajukan Lembur */}
      {otModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!otDesc.trim()) return;
              onSubmitOvertime({
                date: otDate,
                startTime: otStart,
                endTime: otEnd,
                durationHours: computedOtHours,
                taskDescription: otDesc.trim(),
              });
              setOtDesc('');
              setOtModal(false);
            }}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-semibold">Ajukan Lembur Karyawan</h3>
              <button type="button" onClick={() => setOtModal(false)} className="rounded-lg p-1 text-slate-500">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-3">
                <label className="mb-1 block text-xs font-medium text-slate-600">Tanggal Lembur</label>
                <input
                  type="date"
                  required
                  value={otDate}
                  onChange={(e) => setOtDate(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Mulai</label>
                <input
                  type="time"
                  required
                  value={otStart}
                  onChange={(e) => setOtStart(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Selesai</label>
                <input
                  type="time"
                  required
                  value={otEnd}
                  onChange={(e) => setOtEnd(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Durasi</label>
                <div className="flex h-9 items-center rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 font-mono text-xs font-semibold dark:border-zinc-700 dark:bg-zinc-950/60">
                  {computedOtHours} jam
                </div>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Uraian Tugas Lembur *</label>
              <textarea
                rows={3}
                required
                value={otDesc}
                onChange={(e) => setOtDesc(e.target.value)}
                placeholder="Misal: Maintenance server klien di luar jam kerja..."
                className="w-full rounded-xl border border-zinc-200 p-3 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOtModal(false)} className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs">
                Batal
              </button>
              <button type="submit" className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950">
                Kirim Pengajuan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Koreksi Absensi */}
      {corrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!corrReason.trim()) return;
              onSubmitCorrection({
                date: corrDate,
                requestedCheckIn: corrIn,
                requestedCheckOut: corrOut,
                workMode: corrMode,
                reason: corrReason.trim(),
              });
              setCorrReason('');
              setCorrModal(false);
            }}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-semibold">Ajukan Koreksi Absensi</h3>
              <button type="button" onClick={() => setCorrModal(false)} className="rounded-lg p-1 text-slate-500">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Tanggal</label>
                <input
                  type="date"
                  required
                  value={corrDate}
                  onChange={(e) => setCorrDate(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Mode Kerja</label>
                <select
                  value={corrMode}
                  onChange={(e) => setCorrMode(e.target.value as AttendanceWorkMode)}
                  className="h-9 w-full rounded-xl border border-zinc-200 px-2 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                >
                  {ATTENDANCE_WORK_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Jam Masuk Seharusnya</label>
                <input
                  type="time"
                  required
                  value={corrIn}
                  onChange={(e) => setCorrIn(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Jam Pulang Seharusnya</label>
                <input
                  type="time"
                  required
                  value={corrOut}
                  onChange={(e) => setCorrOut(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Alasan Koreksi *</label>
              <textarea
                rows={3}
                required
                value={corrReason}
                onChange={(e) => setCorrReason(e.target.value)}
                placeholder="Misal: Lupa Check-Out karena langsung kunjungan mendadak ke site klien..."
                className="w-full rounded-xl border border-zinc-200 p-3 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCorrModal(false)} className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs">
                Batal
              </button>
              <button type="submit" className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950">
                Kirim Koreksi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 4. PENGGAJIAN (PAYROLL) & SLIP GAJI PDF (hris_payroll)
 * ========================================================================== */
export function HrisPayrollView({
  currentUser,
  employees,
  payrollSlips,
  kpiClaims,
  accounts = [],
  canManagePayroll,
  canReleasePayroll,
  onGenerateMonthPayroll,
  onUpdateSlipStatus,
  onEditSlipDeduction,
}: {
  currentUser: AuthUser;
  employees: EmployeeProfile[];
  payrollSlips: PayrollSlip[];
  kpiClaims: KpiCashbackClaim[];
  accounts?: FinanceAccount[];
  canManagePayroll: boolean;
  canReleasePayroll: boolean;
  onGenerateMonthPayroll: (periodMonth: string) => void;
  onUpdateSlipStatus: (
    slipId: string,
    status: PayrollSlip['status'],
    bankAccountId?: string | null
  ) => void;
  onEditSlipDeduction: (slipId: string, deductions: number, notes: string) => void;
}) {
  const [periodMonth, setPeriodMonth] = useState(new Date().toISOString().slice(0, 7));
  const [editingSlip, setEditingSlip] = useState<PayrollSlip | null>(null);
  const [deductionInput, setDeductionInput] = useState(0);
  const [notesInput, setNotesInput] = useState('');
  const defaultReleaseAccountId =
    accounts.find((a) => a.isActive && a.isDefault)?.id ??
    accounts.find((a) => a.isActive)?.id ??
    '';
  const [releaseAccountId, setReleaseAccountId] = useState<string>(defaultReleaseAccountId);

  const myProfile = useMemo(
    () => findMyEmployeeProfile(currentUser, employees),
    [currentUser, employees]
  );

  const visibleSlips = useMemo(() => {
    if (canManagePayroll) {
      return payrollSlips.filter((s) => s.periodMonth === periodMonth);
    }
    // Non-payroll roles ONLY see their own released slips
    return payrollSlips.filter(
      (s) =>
        s.status === 'Dirilis (Lunas)' &&
        (s.authUserId === currentUser.id ||
          (myProfile && s.employeeId === myProfile.id) ||
          s.employeeName.toLowerCase() === currentUser.name.toLowerCase())
    );
  }, [payrollSlips, canManagePayroll, periodMonth, currentUser, myProfile]);

  const disbursedKpiMonthTotal = useMemo(
    () =>
      kpiClaims
        .filter(
          (c) =>
            c.status === 'Dicairkan Finance' &&
            (c.financeDisbursedAt || c.createdAt).slice(0, 7) === periodMonth
        )
        .reduce((s, c) => s + c.totalRupiah, 0),
    [kpiClaims, periodMonth]
  );

  const totalNetPayroll = useMemo(
    () => visibleSlips.reduce((s, x) => s + x.netSalary, 0),
    [visibleSlips]
  );

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {canManagePayroll
                ? 'HRMS · Penggajian (Payroll) & Slip Gaji Resmi'
                : 'Slip Gaji Pribadi Saya · PT. SKT Global Indonesia'}
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {canManagePayroll
                ? 'Generate slip gaji bulanan dari rekap hadir, lembur disetujui, dan Bonus Cashback KPI yang telah dicairkan Finance.'
                : 'Unduh Slip Gaji PDF resmi Anda yang telah dirilis oleh Divisi Finance & HRD.'}
            </p>
          </div>
          {canManagePayroll && (
            <div className="flex flex-wrap items-center gap-2">
              {canReleasePayroll && accounts.some((a) => a.isActive) && (
                <select
                  value={releaseAccountId || defaultReleaseAccountId}
                  onChange={(e) => setReleaseAccountId(e.target.value)}
                  title="Rekening kas/bank sumber pencairan gaji"
                  className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                >
                  {accounts
                    .filter((a) => a.isActive)
                    .map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        Kas Gaji: {acc.name}
                      </option>
                    ))}
                </select>
              )}
              <input
                type="month"
                value={periodMonth}
                onChange={(e) => setPeriodMonth(e.target.value)}
                className="h-10 rounded-xl border border-zinc-200 bg-white px-3 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
              />
              <button
                type="button"
                onClick={() => onGenerateMonthPayroll(periodMonth)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
              >
                <Wallet className="h-4 w-4" />
                Generate / Sinkronisasi Slip Bulan Ini
              </button>
            </div>
          )}
        </div>

        {canManagePayroll && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="text-xs text-slate-600 dark:text-slate-400">Slip Periode {periodMonth}</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
                {visibleSlips.length} karyawan
              </div>
            </div>
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="text-xs text-slate-600 dark:text-slate-400">Bonus KPI Cair Bulan Ini</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
                {formatCurrencyIdr(disbursedKpiMonthTotal)}
              </div>
            </div>
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="text-xs text-slate-600 dark:text-slate-400">Total Take-Home Pay Periode Ini</div>
              <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatCurrencyIdr(totalNetPayroll)}
              </div>
            </div>
          </div>
        )}

        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">No. Slip &amp; Karyawan</th>
                  <th className="px-4 py-3 font-medium">Hadir &amp; Lembur</th>
                  <th className="px-4 py-3 text-right font-medium">Gaji + Tunjangan</th>
                  <th className="px-4 py-3 text-right font-medium">Lembur + KPI</th>
                  <th className="px-4 py-3 text-right font-medium">Potongan</th>
                  <th className="px-4 py-3 text-right font-medium">Gaji Bersih</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Aksi &amp; PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {visibleSlips.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-xs text-slate-500">
                      {canManagePayroll
                        ? `Belum ada slip gaji untuk periode ${periodMonth}. Klik tombol Generate / Sinkronisasi Slip Bulan Ini.`
                        : 'Belum ada Slip Gaji yang dirilis untuk akun Anda.'}
                    </td>
                  </tr>
                ) : (
                  visibleSlips.map((slip) => (
                    <tr key={slip.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                          {slip.slipNumber}
                        </div>
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {slip.employeeName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {slip.periodMonth} · {slip.division}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                        <div>{slip.presentDays} hr hadir ({slip.lateCount} telat)</div>
                        <div className="text-[11px] text-slate-500">{slip.overtimeHours} jam lembur</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatCurrencyIdr(slip.baseSalary + slip.allowance)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-brand-700 dark:text-brand-400">
                        <div>{formatCurrencyIdr(slip.overtimePay + slip.kpiCashbackBonus)}</div>
                        {slip.kpiCashbackBonus > 0 && (
                          <div className="text-[10.5px] text-emerald-700 dark:text-emerald-400">
                            incl. KPI {formatCurrencyIdr(slip.kpiCashbackBonus)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-red-600">
                        -{formatCurrencyIdr(slip.deductions)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatCurrencyIdr(slip.netSalary)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                            slip.status === 'Dirilis (Lunas)'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : slip.status === 'Siap Bayar (HR)'
                                ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-300'
                                : 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                          }`}
                        >
                          {slip.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => exportPayrollSlipPdf(slip)}
                            className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 px-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200"
                          >
                            <FileDown className="h-3 w-3" />
                            PDF
                          </button>
                          {canManagePayroll && slip.status !== 'Dirilis (Lunas)' && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSlip(slip);
                                setDeductionInput(slip.deductions);
                                setNotesInput(slip.notes);
                              }}
                              className="inline-flex h-7 items-center rounded-lg border border-zinc-200 px-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200"
                            >
                              Potongan
                            </button>
                          )}
                          {canManagePayroll && slip.status === 'Draft' && (
                            <button
                              type="button"
                              onClick={() => onUpdateSlipStatus(slip.id, 'Siap Bayar (HR)')}
                              className="inline-flex h-7 items-center rounded-lg bg-sky-600 px-2 text-[11px] font-semibold text-white hover:bg-sky-700"
                            >
                              Ajukan Finance
                            </button>
                          )}
                          {canReleasePayroll && slip.status !== 'Dirilis (Lunas)' && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSlipStatus(
                                  slip.id,
                                  'Dirilis (Lunas)',
                                  (releaseAccountId || defaultReleaseAccountId) || null
                                )
                              }
                              className="inline-flex h-7 items-center gap-1 rounded-lg bg-emerald-600 px-2 text-[11px] font-semibold text-white hover:bg-emerald-700"
                            >
                              <ShieldCheck className="h-3 w-3" />
                              Rilis Slip
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Edit Deduction Modal */}
      {editingSlip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onEditSlipDeduction(editingSlip.id, Math.max(0, deductionInput), notesInput.trim());
              setEditingSlip(null);
            }}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-semibold">Atur Potongan · {editingSlip.employeeName}</h3>
              <button type="button" onClick={() => setEditingSlip(null)} className="rounded-lg p-1 text-slate-500">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Total Potongan (BPJS / PPh 21 / Kasbon / Keterlambatan) (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={deductionInput}
                onChange={(e) => setDeductionInput(Math.max(0, Number(e.target.value) || 0))}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Catatan Slip Gaji</label>
              <textarea
                rows={2}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 p-3 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingSlip(null)} className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs">
                Batal
              </button>
              <button type="submit" className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950">
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 5. KONTRAK KERJA, PROBATION & ARSIP DOKUMEN KARYAWAN (hris_contracts)
 * ========================================================================== */
export function HrisContractsDocsView({
  employees,
  contracts,
  canEdit,
  onSaveContract,
  onDeleteContract,
}: {
  employees: EmployeeProfile[];
  contracts: EmployeeContractDoc[];
  canEdit: boolean;
  onSaveContract: (
    data: Omit<EmployeeContractDoc, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onDeleteContract: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [employeeId, setEmployeeId] = useState(employees[0]?.id ?? '');
  const [docType, setDocType] = useState<EmployeeDocType>('Kontrak PKWT');
  const [docNumber, setDocNumber] = useState('');
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(getLocalDateIso());
  const [endDate, setEndDate] = useState('');
  const [reminderDaysBefore, setReminderDaysBefore] = useState(30);
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contracts.filter((c) => {
      if (!q) return true;
      return (
        c.employeeName.toLowerCase().includes(q) ||
        c.docNumber.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.docType.toLowerCase().includes(q)
      );
    });
  }, [contracts, search]);

  const expiringAlerts = useMemo(
    () =>
      contracts.filter((c) => {
        const d = calcDaysUntil(c.endDate);
        return d !== null && d <= c.reminderDaysBefore;
      }).length,
    [contracts]
  );

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              HRMS · Kontrak Kerja, Probation &amp; Dokumen Karyawan
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Kelola masa berlaku PKWT/PKWTT, evaluasi probation, dan arsip dokumen resmi karyawan PT. SKT Global Indonesia.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setEmployeeId(employees[0]?.id ?? '');
                setDocNumber(
                  generateNextSequenceNumber(
                    `DOC/SKT/${new Date().getFullYear()}/`,
                    contracts.map((c) => c.docNumber),
                    3
                  )
                );
                setTitle('');
                setEndDate('');
                setNotes('');
                setModalOpen(true);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Tambah Kontrak / Dokumen
            </button>
          )}
        </div>

        {expiringAlerts > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Terdapat {expiringAlerts} dokumen kontrak / masa probation yang sudah mendekati atau melewati batas tanggal berakhir.
          </div>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama karyawan, nomor kontrak, atau jenis dokumen..."
            className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm dark:border-zinc-800 dark:bg-zinc-900"
          />
        </div>

        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">No. &amp; Jenis Dokumen</th>
                  <th className="px-4 py-3 font-medium">Karyawan</th>
                  <th className="px-4 py-3 font-medium">Masa Berlaku</th>
                  <th className="px-4 py-3 font-medium">Status Peringatan</th>
                  {canEdit && <th className="px-4 py-3 text-right font-medium">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={canEdit ? 5 : 4} className="px-4 py-10 text-center text-xs text-slate-500">
                      Belum ada kontrak atau arsip dokumen karyawan.
                    </td>
                  </tr>
                ) : (
                  filtered.map((doc) => {
                    const daysLeft = calcDaysUntil(doc.endDate);
                    const isAlert = daysLeft !== null && daysLeft <= doc.reminderDaysBefore;
                    return (
                      <tr key={doc.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                            <FileText className="h-3.5 w-3.5" />
                            {doc.docNumber} · {doc.docType}
                          </div>
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {doc.title}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium text-zinc-800 dark:text-zinc-200">
                          {doc.employeeName}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {doc.startDate} s/d {doc.endDate || 'Permanen'}
                        </td>
                        <td className="px-4 py-3">
                          {daysLeft === null ? (
                            <span className="text-slate-500">Tidak kedaluwarsa</span>
                          ) : daysLeft < 0 ? (
                            <span className="font-semibold text-red-600">
                              Berakhir {Math.abs(daysLeft)} hari lalu
                            </span>
                          ) : isAlert ? (
                            <span className="font-semibold text-amber-700 dark:text-amber-400">
                              Berakhir dalam {daysLeft} hari
                            </span>
                          ) : (
                            <span className="text-emerald-700 dark:text-emerald-400">
                              Aktif ({daysLeft} hari lagi)
                            </span>
                          )}
                        </td>
                        {canEdit && (
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteContract(doc.id)}
                              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-red-900/50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const emp = employees.find((x) => x.id === employeeId);
              if (!emp || !title.trim()) return;
              onSaveContract({
                employeeId: emp.id,
                employeeName: emp.fullName,
                docType,
                docNumber: docNumber.trim(),
                title: title.trim(),
                startDate,
                endDate,
                reminderDaysBefore,
                notes: notes.trim(),
              });
              setModalOpen(false);
            }}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-semibold">Tambah Kontrak / Dokumen Karyawan</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-slate-500">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Karyawan</label>
                <select
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.nip} · {emp.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Jenis Dokumen</label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as EmployeeDocType)}
                  className="h-9 w-full rounded-xl border border-zinc-200 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                >
                  {EMPLOYEE_DOC_TYPES.map((dt) => (
                    <option key={dt} value={dt}>
                      {dt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Nomor Dokumen</label>
                <input
                  type="text"
                  required
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Judul Dokumen *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Misal: PKWT Staff Operasional 2027"
                  className="h-9 w-full rounded-xl border border-zinc-200 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Tanggal Mulai</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Tanggal Berakhir (Opsional)</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Pengingat Sebelum Berakhir (Hari)</label>
              <input
                type="number"
                min={7}
                value={reminderDaysBefore}
                onChange={(e) => setReminderDaysBefore(Math.max(1, Number(e.target.value) || 30))}
                className="h-9 w-32 rounded-xl border border-zinc-200 px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs">
                Batal
              </button>
              <button type="submit" className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950">
                Simpan Dokumen
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 6. PENGUMUMAN & KEBIJAKAN PERUSAHAAN (hris_announcements)
 * ========================================================================== */
export function HrisAnnouncementsView({
  announcements,
  canManage,
  onPublishAnnouncement,
  onDeleteAnnouncement,
}: {
  announcements: HrAnnouncement[];
  canManage: boolean;
  onPublishAnnouncement: (payload: {
    title: string;
    category: HrAnnouncementCategory;
    content: string;
    isPinned: boolean;
  }) => void;
  onDeleteAnnouncement: (id: string) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<HrAnnouncementCategory>('Pengumuman Umum');
  const [content, setContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);

  const sorted = useMemo(
    () =>
      [...announcements].sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      }),
    [announcements]
  );

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-5xl space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              HRMS · Pengumuman &amp; Kebijakan Perusahaan
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Informasi resmi, memo HR, jadwal libur, dan SOP internal PT. SKT Global Indonesia untuk seluruh karyawan.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
            >
              <Megaphone className="h-4 w-4" />
              Terbitkan Pengumuman
            </button>
          )}
        </div>

        <div className="space-y-3">
          {sorted.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-10 text-center text-xs text-slate-500 dark:border-zinc-800 dark:bg-zinc-900">
              Belum ada pengumuman perusahaan.
            </div>
          ) : (
            sorted.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      {item.isPinned && (
                        <span className="inline-flex items-center gap-1 font-semibold text-brand-700 dark:text-brand-400">
                          <Pin className="h-3.5 w-3.5" />
                          Disematkan ·
                        </span>
                      )}
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.publishDate}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.authorName}</span>
                    </div>
                    <h2 className="mt-1.5 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                      {item.title}
                    </h2>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => onDeleteAnnouncement(item.id)}
                      className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-red-900/50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {item.content}
                </p>
              </article>
            ))
          )}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim() || !content.trim()) return;
              onPublishAnnouncement({
                title: title.trim(),
                category,
                content: content.trim(),
                isPinned,
              });
              setTitle('');
              setContent('');
              setIsPinned(false);
              setModalOpen(false);
            }}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-semibold">Terbitkan Pengumuman HR</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-slate-500">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Judul Pengumuman *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-9 w-full rounded-xl border border-zinc-200 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <div className="flex-1">
                <label className="mb-1 block text-xs font-medium text-slate-600">Kategori</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as HrAnnouncementCategory)}
                  className="h-9 w-full rounded-xl border border-zinc-200 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                >
                  {HR_ANNOUNCEMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <label className="mt-5 inline-flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="h-4 w-4 rounded accent-brand-500"
                />
                Sematkan di Profil Karyawan
              </label>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Isi Pengumuman *</label>
              <textarea
                rows={4}
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 p-3 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs">
                Batal
              </button>
              <button type="submit" className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950">
                Terbitkan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
