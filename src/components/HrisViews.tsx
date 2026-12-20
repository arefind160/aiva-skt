import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileDown,
  LogIn,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { AuthUser } from '../types/auth';
import {
  ATTENDANCE_WORK_MODES,
  AttendanceRecord,
  AttendanceWorkMode,
  CompanyEntity,
  EMPLOYEE_DIVISIONS,
  EMPLOYEE_GENDERS,
  EMPLOYEE_MARITAL_STATUSES,
  EMPLOYEE_POSITION_LEVELS,
  EMPLOYMENT_STATUSES,
  EmployeeDivision,
  EmployeeProfile,
  EmploymentStatus,
  HrHolidayItem,
  LEAVE_REQUEST_TYPES,
  LeaveRequest,
  LeaveRequestStatus,
  LeaveRequestType,
} from '../types/vault';
import { useI18n } from '../utils/i18n';
import {
  formatCurrencyIdr,
  generateNextSequenceNumber,
  getLocalDateIso,
} from '../utils/storage';

function formatBirthPlaceAndDate(birthPlace?: string, birthDate?: string, locale = 'id-ID'): string {
  const place = (birthPlace || '').trim();
  const dateRaw = (birthDate || '').trim();
  let formattedDate = dateRaw;
  if (dateRaw) {
    const parsed = new Date(`${dateRaw}T00:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      formattedDate = parsed.toLocaleDateString(locale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    }
  }
  if (place && formattedDate) return `${place}, ${formattedDate}`;
  return place || formattedDate || '-';
}

function buildComposedBankInfo(
  bankName: string,
  accountNumber: string,
  accountName: string,
  fallback = ''
): string {
  const b = bankName.trim();
  const num = accountNumber.trim();
  const holder = accountName.trim();
  if (!b && !num && !holder) return fallback.trim();
  return `${b}${num ? ` ${num}` : ''}${holder ? ` (a.n. ${holder})` : ''}`.trim();
}

function formatClockTime(isoOrDate: string | Date, locale = 'id-ID'): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatFullDateByLocale(d: Date, locale = 'id-ID'): string {
  return d.toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatDurationMinutes(minutes: number, isEn = false): string {
  const safe = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  return isEn ? `${hrs} hr ${mins} min` : `${hrs} jam ${mins} mnt`;
}

function calcLiveElapsedMinutes(checkInIso: string, nowMs: number): number {
  const startMs = new Date(checkInIso).getTime();
  if (Number.isNaN(startMs)) return 0;
  return Math.max(0, Math.round((nowMs - startMs) / 60000));
}

function getWorkModeLabel(mode: AttendanceWorkMode, isEn: boolean): string {
  if (!isEn) return mode;
  if (mode === 'WFO (Kantor)') return 'WFO (Office)';
  if (mode === 'WFH / Remote') return 'WFH / Remote';
  return 'Client On-Site';
}

/* ============================================================================
 * 1. MANDATORY EMPLOYEE CHECK-IN GATE VIEW (Right After Employee Login)
 * ========================================================================== */
export function AttendanceCheckInGateView({
  currentUser,
  companies,
  todayCompletedRecords,
  staleOpenShifts = [],
  todayHoliday = null,
  approvedLeaveToday = null,
  onSubmitCheckIn,
  onBypassAsSupervisor,
  onLogout,
}: {
  currentUser: AuthUser;
  companies: CompanyEntity[];
  todayCompletedRecords: AttendanceRecord[];
  staleOpenShifts?: AttendanceRecord[];
  todayHoliday?: HrHolidayItem | null;
  approvedLeaveToday?: LeaveRequest | null;
  onSubmitCheckIn: (payload: {
    workMode: AttendanceWorkMode;
    clientCompanyId: string | null;
    locationNote: string;
    checkInNotes: string;
  }) => void;
  onBypassAsSupervisor?: () => void;
  onLogout: () => void;
}) {
  const { t, isEn, locale, getRoleLabel } = useI18n();
  const [now, setNow] = useState(() => new Date());
  const [workMode, setWorkMode] = useState<AttendanceWorkMode>('WFO (Kantor)');
  const [clientCompanyId, setClientCompanyId] = useState<string>('');
  const [locationNote, setLocationNote] = useState(
    t('Kantor Operasional PT. SKT Global Indonesia', 'PT. SKT Global Indonesia Operational Office')
  );
  const [checkInNotes, setCheckInNotes] = useState('');
  const [confirmExtraShift, setConfirmExtraShift] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleWorkModeChange = (mode: AttendanceWorkMode) => {
    setWorkMode(mode);
    setFormError('');
    if (mode === 'WFO (Kantor)') {
      setClientCompanyId('');
      setLocationNote(
        t('Kantor Operasional PT. SKT Global Indonesia', 'PT. SKT Global Indonesia Operational Office')
      );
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (workMode === 'On-Site Klien' && companies.length > 0 && !clientCompanyId) {
      setFormError(
        t(
          'Pilih perusahaan klien tujuan kunjungan untuk mode On-Site Klien.',
          'Select the target client company for Client On-Site mode.'
        )
      );
      return;
    }
    if (locationNote.trim().length < 3) {
      setFormError(
        t(
          'Isi lokasi kerja / pos tugas minimal 3 karakter.',
          'Work location / duty post must be at least 3 characters.'
        )
      );
      return;
    }
    if (todayCompletedRecords.length > 0 && !confirmExtraShift) {
      setFormError(
        t(
          'Centang konfirmasi terlebih dahulu untuk memulai shift lanjutan hari ini.',
          'Check the confirmation box first to start an additional shift today.'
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
  };

  const canSubmit =
    locationNote.trim().length >= 3 &&
    !(workMode === 'On-Site Klien' && companies.length > 0 && !clientCompanyId) &&
    !(todayCompletedRecords.length > 0 && !confirmExtraShift);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 py-8 dark:bg-zinc-950">
      <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        {/* Top Obsidian + Gold Brand Header */}
        <div className="border-b border-zinc-800 bg-zinc-950 px-6 py-5 text-white">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black p-1.5 ring-1 ring-brand-500/50">
                <img
                  src="/assets/aistudio/image_3bcb1cb6.png"
                  alt="Logo AIVA SKT"
                  className="h-full w-full object-contain"
                />
              </span>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-brand-400">
                  {t('PT. SKT Global Indonesia · HRIS Absensi Karyawan', 'PT. SKT Global Indonesia · HRIS Employee Attendance')}
                </div>
                <h1 className="font-display text-lg font-bold tracking-tight text-white">
                  {t('Check-In Kehadiran Shift Kerja', 'Work Shift Attendance Check-In')}
                </h1>
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-2xl font-bold tabular-nums text-brand-400">
                {now.toLocaleTimeString(locale, {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                  hour12: false,
                })}
              </div>
              <div className="text-[11px] text-zinc-400">{formatFullDateByLocale(now, locale)}</div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {/* Employee Identity */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950/60">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {t('Karyawan Terautentikasi', 'Authenticated Employee')}
              </div>
              <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {currentUser.name}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">{currentUser.email}</div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-brand-300 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-800 dark:border-brand-700/60 dark:bg-brand-500/15 dark:text-brand-300">
              <UserCheck className="h-3.5 w-3.5" />
              {getRoleLabel(currentUser.role)}
            </span>
          </div>

          {staleOpenShifts.length > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <div className="font-semibold">
                  {t('Ada Shift Hari Sebelumnya yang Belum Check-Out', 'Previous Day Shift Not Checked Out')}
                </div>
                <div className="mt-0.5 text-[11px] leading-relaxed">
                  {t('Tanggal belum ditutup:', 'Unclosed date(s):')}{' '}
                  <span className="font-mono font-semibold">
                    {staleOpenShifts.map((s) => s.date).join(', ')}
                  </span>
                  {t(
                    '. Setelah masuk, ajukan Koreksi Absensi atau minta HR/Admin menutup shift tersebut. Anda tetap dapat melakukan Check-In untuk hari ini.',
                    '. After signing in, submit an Attendance Correction or ask HR/Admin to close that shift. You can still check in for today.'
                  )}
                </div>
              </div>
            </div>
          )}

          {todayHoliday && (
            <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              <div>
                {isEn ? (
                  <>
                    Today is recorded as a <strong>Holiday ({todayHoliday.name})</strong>. Check in only if you are scheduled for standby/holiday overtime.
                  </>
                ) : (
                  <>
                    Hari ini tercatat sebagai <strong>Hari Libur ({todayHoliday.name})</strong>. Lakukan Check-In hanya jika Anda dijadwalkan piket/lembur hari libur.
                  </>
                )}
              </div>
            </div>
          )}

          {approvedLeaveToday && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                {isEn ? (
                  <>
                    You have an approved <strong>{approvedLeaveToday.leaveType}</strong> request for{' '}
                    <span className="font-mono">
                      {approvedLeaveToday.startDate} to {approvedLeaveToday.endDate}
                    </span>
                    . Ensure you are actually on duty before checking in.
                  </>
                ) : (
                  <>
                    Anda memiliki pengajuan <strong>{approvedLeaveToday.leaveType}</strong> yang disetujui untuk{' '}
                    <span className="font-mono">
                      {approvedLeaveToday.startDate} s/d {approvedLeaveToday.endDate}
                    </span>
                    . Pastikan Anda memang bertugas sebelum Check-In.
                  </>
                )}
              </div>
            </div>
          )}

          {todayCompletedRecords.length > 0 && (
            <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-200">
              <div>
                {t(
                  `Anda tercatat sudah menyelesaikan Check-Out hari ini (${todayCompletedRecords.length} shift). Centang konfirmasi di bawah jika memang perlu memulai sesi shift lanjutan (bukan dobel absen).`,
                  `You have already completed Check-Out today (${todayCompletedRecords.length} shift). Check the confirmation below if you need to start an additional shift session.`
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
                {t(
                  'Saya sadar sudah Check-Out hari ini dan ingin memulai shift tambahan',
                  'I understand I already checked out today and want to start an extra shift'
                )}
              </label>
            </div>
          )}

          {/* Work Mode Selection */}
          <div>
            <label className="mb-2 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {t('Pilih Mode Kehadiran Kerja *', 'Select Work Attendance Mode *')}
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {ATTENDANCE_WORK_MODES.map((mode) => {
                const active = workMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleWorkModeChange(mode)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-zinc-950 bg-zinc-950 text-white dark:border-brand-500 dark:bg-brand-500 dark:text-zinc-950'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-300'
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    {getWorkModeLabel(mode, isEn)}
                  </button>
                );
              })}
            </div>
          </div>

          {workMode === 'On-Site Klien' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t('Perusahaan Klien Tujuan Kunjungan', 'Target Client Company')}{' '}
                {companies.length > 0 ? '*' : ''}
              </label>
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
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              >
                <option value="">
                  {companies.length > 0
                    ? t('-- Pilih Perusahaan Klien (Wajib) --', '-- Select Client Company (Required) --')
                    : t('-- Belum ada data perusahaan klien --', '-- No client company data yet --')}
                </option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code ? `[${c.code}] ` : ''}{c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Lokasi Kerja / Pos Tugas *', 'Work Location / Duty Post *')}
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={locationNote}
              onChange={(e) => {
                setLocationNote(e.target.value);
                setFormError('');
              }}
              placeholder={t(
                'Misal: Kantor Operasional PT. SKT Global Indonesia / Site Klien',
                'e.g., PT. SKT Global Indonesia Office / Client Site'
              )}
              className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Rencana / Catatan Awal Shift (Opsional)', 'Shift Plan / Opening Note (Optional)')}
            </label>
            <textarea
              rows={2}
              value={checkInNotes}
              onChange={(e) => setCheckInNotes(e.target.value)}
              placeholder={t(
                'Misal: Penanganan tiket SLA, penagihan invoice, atau visit maintenance...',
                'e.g., SLA ticket handling, invoice follow-up, or maintenance visit...'
              )}
              className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
            />
          </div>

          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
              {formError}
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              {t('Absen Check-In & Masuk Dashboard Sistem', 'Check In & Enter System Dashboard')}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                {t('Keluar / Ganti Akun', 'Sign Out / Switch Account')}
              </button>

              {onBypassAsSupervisor && (
                <button
                  type="button"
                  onClick={onBypassAsSupervisor}
                  className="text-xs font-medium text-slate-500 underline-offset-2 hover:text-zinc-800 hover:underline dark:text-slate-400 dark:hover:text-zinc-200"
                >
                  {t('Masuk Tanpa Absensi (Mode Supervisor)', 'Enter Without Attendance (Supervisor Mode)')}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. CHECK-OUT & AUTO LOGOUT CONFIRMATION MODAL
 * ========================================================================== */
export function CheckOutConfirmModal({
  shift,
  currentUser,
  onConfirmCheckOut,
  onCancel,
}: {
  shift: AttendanceRecord;
  currentUser: AuthUser;
  onConfirmCheckOut: (checkOutNotes: string) => void;
  onCancel: () => void;
}) {
  const { t, isEn, locale } = useI18n();
  const [notes, setNotes] = useState('');
  const [confirmShortShift, setConfirmShortShift] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const elapsedMins = calcLiveElapsedMinutes(shift.checkInAt, nowMs);
  const isShortShift = elapsedMins < 15;
  const canSubmit = notes.trim().length >= 5 && (!isShortShift || confirmShortShift);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/65 p-4 backdrop-blur-[1px]">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setErrorMsg('');
          if (notes.trim().length < 5) {
            setErrorMsg(
              t(
                'Ringkasan pekerjaan wajib diisi minimal 5 karakter sebelum Check-Out.',
                'Work summary must be at least 5 characters before checking out.'
              )
            );
            return;
          }
          if (isShortShift && !confirmShortShift) {
            setErrorMsg(
              t(
                'Centang konfirmasi durasi shift singkat atau gunakan tombol Keluar di sidebar.',
                'Confirm the short shift duration or use the Sign Out button in the sidebar.'
              )
            );
            return;
          }
          onConfirmCheckOut(notes.trim());
        }}
        className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-start justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-400">
              {t('Absensi Selesai Kerja (Check-Out)', 'End of Shift Attendance (Check-Out)')}
            </div>
            <h3 className="mt-0.5 text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {t('Konfirmasi Check-Out & Logout', 'Confirm Check-Out & Logout')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
          <div>
            <div className="text-slate-500">{t('Karyawan', 'Employee')}</div>
            <div className="font-semibold text-zinc-900 dark:text-zinc-100">{currentUser.name}</div>
          </div>
          <div>
            <div className="text-slate-500">{t('Mode Kerja', 'Work Mode')}</div>
            <div className="font-semibold text-zinc-900 dark:text-zinc-100">
              {getWorkModeLabel(shift.workMode, isEn)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">{t('Jam Check-In', 'Check-In Time')}</div>
            <div className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
              {formatClockTime(shift.checkInAt, locale)} WIB
            </div>
          </div>
          <div>
            <div className="text-slate-500">{t('Durasi Shift Aktif', 'Active Shift Duration')}</div>
            <div className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatDurationMinutes(elapsedMins, isEn)}
            </div>
          </div>
        </div>

        {isShortShift && (
          <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                {isEn ? (
                  <>
                    <strong>Short Duration Notice ({elapsedMins} min):</strong> If you only want to log out or close the browser temporarily (keeping Check-In active), click <strong>Cancel</strong> and use the <strong>Sign Out</strong> button.
                  </>
                ) : (
                  <>
                    <strong>Perhatian Durasi Singkat ({elapsedMins} menit):</strong> Jika Anda hanya ingin keluar akun atau menutup browser sementara (status absensi tetap Check-In), klik <strong>Batal</strong> lalu gunakan tombol <strong>Keluar</strong> di sidebar kiri bawah.
                  </>
                )}
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={confirmShortShift}
                onChange={(e) => {
                  setConfirmShortShift(e.target.checked);
                  setErrorMsg('');
                }}
                className="h-4 w-4 rounded border-amber-400 text-red-600 focus:ring-red-500"
              />
              {t('Saya yakin ingin menyelesaikan shift kerja sekarang', 'I confirm I want to end my work shift now')}
            </label>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
            {t('Ringkasan Pekerjaan / Catatan Check-Out * (min. 5 karakter)', 'Work Summary / Check-Out Notes * (min. 5 chars)')}
          </label>
          <textarea
            rows={3}
            required
            minLength={5}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              setErrorMsg('');
            }}
            placeholder={t(
              'Catat ringkasan pekerjaan yang telah diselesaikan hari ini...',
              'Summarize the work completed today...'
            )}
            className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
          />
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300">
          {isEn ? (
            <>
              After confirming Check-Out, today's attendance session will close and your account will be signed out. To leave temporarily without ending your shift, close the tab or use <strong>Sign Out</strong>.
            </>
          ) : (
            <>
              Setelah Anda mengonfirmasi Check-Out, sesi kehadiran hari ini ditutup dan sistem akan mengeluarkan akun Anda. Jika hanya ingin menutup web sementara, langsung tutup tab atau gunakan tombol <strong>Keluar</strong> di sidebar — status Check-In tetap aktif saat login kembali.
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
          >
            {t('Batal', 'Cancel')}
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t('Check-Out & Logout Sistem', 'Check Out & Sign Out')}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
 * 3. HRIS ATTENDANCE TRACKING VIEW (hris_attendance)
 * ========================================================================== */
export function HrisAttendanceView({
  currentUser,
  activeShift,
  attendanceRecords,
  canViewAllEmployees,
  canCloseStaleShift = false,
  onOpenCheckInNow,
  onRequestCheckOut,
  onCloseStaleShift,
}: {
  currentUser: AuthUser;
  activeShift: AttendanceRecord | null;
  attendanceRecords: AttendanceRecord[];
  canViewAllEmployees: boolean;
  canCloseStaleShift?: boolean;
  onOpenCheckInNow: () => void;
  onRequestCheckOut: () => void;
  onCloseStaleShift?: (recordId: string, checkOutTimeHHmm: string, reason: string) => void;
}) {
  const { t, isEn, locale, getStatusLabel } = useI18n();
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [closingShift, setClosingShift] = useState<AttendanceRecord | null>(null);
  const [closeTimeHHmm, setCloseTimeHHmm] = useState('17:30');
  const [closeReason, setCloseReason] = useState(
    'Penutupan shift oleh HR/Admin (karyawan lupa Check-Out)'
  );

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const todayStr = getLocalDateIso();

  const visibleRecords = useMemo(() => {
    const base = canViewAllEmployees
      ? attendanceRecords
      : attendanceRecords.filter((r) => r.userId === currentUser.id);
    const q = search.trim().toLowerCase();
    return base.filter((r) => {
      if (dateFilter && r.date !== dateFilter) return false;
      if (!q) return true;
      return (
        r.employeeName.toLowerCase().includes(q) ||
        r.locationNote.toLowerCase().includes(q) ||
        r.workMode.toLowerCase().includes(q)
      );
    });
  }, [attendanceRecords, canViewAllEmployees, currentUser.id, search, dateFilter]);

  const myStaleOpenShifts = useMemo(
    () =>
      attendanceRecords.filter(
        (r) => r.userId === currentUser.id && !r.checkOutAt && r.date < todayStr
      ),
    [attendanceRecords, currentUser.id, todayStr]
  );

  const teamStaleOpenCount = useMemo(
    () => attendanceRecords.filter((r) => !r.checkOutAt && r.date < todayStr).length,
    [attendanceRecords, todayStr]
  );

  const kpi = useMemo(() => {
    const todayRows = attendanceRecords.filter((r) => r.date === todayStr);
    const activeOnline = todayRows.filter((r) => !r.checkOutAt).length;
    const onSiteCount = todayRows.filter((r) => r.workMode === 'On-Site Klien').length;
    const myMonthMins = attendanceRecords
      .filter((r) => r.userId === currentUser.id && r.date.slice(0, 7) === todayStr.slice(0, 7))
      .reduce((s, r) => {
        if (r.checkOutAt) return s + r.durationMinutes;
        if (r.date === todayStr) return s + calcLiveElapsedMinutes(r.checkInAt, nowMs);
        return s;
      }, 0);
    return {
      todayTotal: todayRows.length,
      activeOnline,
      onSiteCount,
      myMonthMins,
    };
  }, [attendanceRecords, todayStr, currentUser.id, nowMs]);

  const exportCsv = () => {
    const header = isEn
      ? [
          'Date',
          'Employee Name',
          'Role',
          'Work Mode',
          'Location',
          'Check-In',
          'Check-Out',
          'Duration (Minutes)',
          'Status',
          'Late',
          'Late Minutes',
          'Notes',
        ]
      : [
          'Tanggal',
          'Nama Karyawan',
          'Role',
          'Mode Kerja',
          'Lokasi',
          'Jam Masuk',
          'Jam Pulang',
          'Durasi (Menit)',
          'Status',
          'Terlambat',
          'Menit Telat',
          'Catatan',
        ];
    const rows = visibleRecords.map((r) => {
      const isLateRec = Boolean(r.isLate || r.status === 'Terlambat');
      const isStaleOpen = !r.checkOutAt && r.date < todayStr;
      return [
        r.date,
        r.employeeName,
        r.employeeRole,
        getWorkModeLabel(r.workMode, isEn),
        r.locationNote,
        formatClockTime(r.checkInAt, locale),
        r.checkOutAt
          ? formatClockTime(r.checkOutAt, locale)
          : isStaleOpen
            ? t('Lupa Check-Out', 'Missed Check-Out')
            : '-',
        isStaleOpen ? '0' : String(r.durationMinutes),
        isStaleOpen ? t('Lupa Check-Out', 'Missed Check-Out') : getStatusLabel(r.status),
        isLateRec ? t('Ya', 'Yes') : t('Tidak', 'No'),
        String(r.lateMinutes ?? 0),
        [r.checkOutNotes || r.checkInNotes || '-', r.closedByNote].filter(Boolean).join(' · '),
      ];
    });
    const csv = [header, ...rows]
      .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `absensi-hris-${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('HRIS · Absensi & Rekap Kehadiran Tim', 'HRIS · Team Attendance & Time Log')}
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {t(
                'Pantau status Check-In / Check-Out karyawan PT. SKT Global Indonesia, penugasan on-site klien, dan durasi shift kerja harian.',
                'Monitor PT. SKT Global Indonesia employee Check-In / Check-Out status, client on-site deployments, and daily shift durations.'
              )}
            </p>
          </div>
          {canViewAllEmployees && (
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <FileDown className="h-3.5 w-3.5" />
              {t('Ekspor Rekap CSV', 'Export CSV Summary')}
            </button>
          )}
        </div>

        {/* Active Shift Personal Banner */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-900 bg-zinc-950 p-5 text-white sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-400">
              {t('Status Kehadiran Anda Hari Ini', 'Your Attendance Status Today')}
            </div>
            {activeShift ? (
              <>
                <div className="text-base font-semibold">
                  {t('Sedang Bertugas', 'On Duty')} · Check-In {formatClockTime(activeShift.checkInAt, locale)} WIB ({getWorkModeLabel(activeShift.workMode, isEn)})
                </div>
                <div className="text-xs text-zinc-300">
                  {t('Lokasi:', 'Location:')} {activeShift.locationNote} · {t('Durasi berjalan:', 'Elapsed:')}{' '}
                  <span className="font-mono font-semibold text-brand-400">
                    {formatDurationMinutes(calcLiveElapsedMinutes(activeShift.checkInAt, nowMs), isEn)}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="text-base font-semibold">
                  {t('Masuk dalam Mode Supervisor (Belum Check-In Shift Aktif)', 'Supervisor Mode (No Active Check-In Shift)')}
                </div>
                <div className="text-xs text-zinc-400">
                  {t(
                    'Klik tombol di samping jika ingin mencatat Check-In kehadiran Anda hari ini.',
                    'Click the button on the right to record your Check-In attendance for today.'
                  )}
                </div>
              </>
            )}
          </div>
          {activeShift ? (
            <button
              type="button"
              onClick={onRequestCheckOut}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
            >
              <LogOut className="h-4 w-4" />
              {t('Absen Check-Out (Auto-Logout)', 'Check Out (Auto-Logout)')}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCheckInNow}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
            >
              <LogIn className="h-4 w-4" />
              {t('Check-In Sekarang', 'Check In Now')}
            </button>
          )}
        </div>

        {/* Stale Open Shifts Warning Banner */}
        {(myStaleOpenShifts.length > 0 || (canCloseStaleShift && teamStaleOpenCount > 0)) && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-0.5">
              {myStaleOpenShifts.length > 0 && (
                <div>
                  {isEn ? (
                    <>
                      You have {myStaleOpenShifts.length} previous day shift(s) without Check-Out (
                      <span className="font-mono font-semibold">
                        {myStaleOpenShifts.map((s) => s.date).join(', ')}
                      </span>
                      ). Submit an Attendance Correction in Overtime &amp; Corrections or contact HR/Admin.
                    </>
                  ) : (
                    <>
                      Anda memiliki {myStaleOpenShifts.length} shift hari sebelumnya yang belum di-Check-Out (
                      <span className="font-mono font-semibold">
                        {myStaleOpenShifts.map((s) => s.date).join(', ')}
                      </span>
                      ). Ajukan Koreksi Absensi di menu Lembur &amp; Koreksi atau hubungi HR/Admin.
                    </>
                  )}
                </div>
              )}
              {canCloseStaleShift && teamStaleOpenCount > 0 && (
                <div>
                  {isEn ? (
                    <>
                      <strong>HR / Admin Notice:</strong> There are {teamStaleOpenCount} previous shift record(s) without Check-Out. Use <strong>Close Shift</strong> in the Actions column to close them administratively.
                    </>
                  ) : (
                    <>
                      <strong>Info HR / Admin:</strong> Terdapat {teamStaleOpenCount} catatan shift hari lalu yang belum Check-Out. Gunakan tombol <strong>Tutup Shift</strong> pada kolom Aksi untuk menutupnya secara administratif.
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* KPI Row */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Absensi Tercatat Hari Ini', 'Attendance Recorded Today')}
            </div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {kpi.todayTotal}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Sedang Bertugas (Online)', 'Currently On Duty (Online)')}
            </div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {kpi.activeOnline}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Penugasan On-Site Klien', 'Client On-Site Assignments')}
            </div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {kpi.onSiteCount}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Jam Kerja Anda Bulan Ini', 'Your Work Hours This Month')}
            </div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatDurationMinutes(kpi.myMonthMins, isEn)}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(
                'Cari nama karyawan, lokasi kerja, atau mode...',
                'Search employee name, work location, or mode...'
              )}
              className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="h-10 rounded-xl border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-600 hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
            >
              {t('Semua Tanggal', 'All Dates')}
            </button>
          )}
        </div>

        {/* Attendance Log Table */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">{t('Tanggal', 'Date')}</th>
                  <th className="px-4 py-3 font-medium">{t('Karyawan', 'Employee')}</th>
                  <th className="px-4 py-3 font-medium">{t('Mode & Lokasi', 'Mode & Location')}</th>
                  <th className="px-4 py-3 font-medium">Check-In</th>
                  <th className="px-4 py-3 font-medium">Check-Out</th>
                  <th className="px-4 py-3 font-medium">{t('Durasi', 'Duration')}</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  {canCloseStaleShift && onCloseStaleShift && (
                    <th className="px-4 py-3 text-right font-medium">{t('Aksi', 'Action')}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {visibleRecords.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canCloseStaleShift && onCloseStaleShift ? 8 : 7}
                      className="px-4 py-10 text-center text-xs text-slate-500"
                    >
                      {t('Belum ada riwayat absensi yang sesuai filter.', 'No attendance records match the current filter.')}
                    </td>
                  </tr>
                ) : (
                  visibleRecords.map((rec) => {
                    const isStaleOpen = !rec.checkOutAt && rec.date < todayStr;
                    const isLateRec = Boolean(rec.isLate || rec.status === 'Terlambat');
                    const mins = rec.checkOutAt
                      ? rec.durationMinutes
                      : isStaleOpen
                        ? 0
                        : calcLiveElapsedMinutes(rec.checkInAt, nowMs);
                    const statusLabel = isStaleOpen
                      ? t('Lupa Check-Out', 'Missed Check-Out')
                      : getStatusLabel(rec.status);
                    const badgeClass =
                      isStaleOpen || rec.status === 'Lupa Check-Out'
                        ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300'
                        : rec.checkOutAt
                          ? 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300';
                    return (
                      <tr key={rec.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                        <td className="px-4 py-3 font-mono text-zinc-700 dark:text-zinc-300">
                          {rec.date}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {rec.employeeName}
                          </div>
                          <div className="text-[11px] text-slate-500">{rec.employeeRole}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-zinc-800 dark:text-zinc-200">
                            {getWorkModeLabel(rec.workMode, isEn)}
                          </div>
                          <div className="text-[11px] text-slate-500">{rec.locationNote}</div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {formatClockTime(rec.checkInAt, locale)}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                          {rec.checkOutAt ? (
                            formatClockTime(rec.checkOutAt, locale)
                          ) : isStaleOpen ? (
                            <span className="font-sans text-[11px] font-medium text-amber-700 dark:text-amber-400">
                              {t('Belum Check-Out', 'Not Checked Out')}
                            </span>
                          ) : (
                            t('Aktif', 'Active')
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
                          {isStaleOpen ? '--' : formatDurationMinutes(mins, isEn)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1">
                            <span
                              className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-medium ${badgeClass}`}
                            >
                              {statusLabel}
                            </span>
                            {isLateRec && rec.status !== 'Terlambat' && (
                              <span className="inline-flex rounded-lg border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
                                {t('Telat', 'Late')}{rec.lateMinutes ? ` ${rec.lateMinutes}m` : ''}
                              </span>
                            )}
                          </div>
                          {rec.closedByNote && (
                            <div className="mt-0.5 text-[10px] text-slate-500">
                              {rec.closedByNote}
                            </div>
                          )}
                        </td>
                        {canCloseStaleShift && onCloseStaleShift && (
                          <td className="px-4 py-3 text-right">
                            {!rec.checkOutAt && (
                              <button
                                type="button"
                                onClick={() => {
                                  setClosingShift(rec);
                                  setCloseTimeHHmm('17:30');
                                  setCloseReason(
                                    isStaleOpen
                                      ? t(
                                          'Penutupan shift hari sebelumnya (karyawan lupa Check-Out)',
                                          'Previous day shift closure (employee missed Check-Out)'
                                        )
                                      : t(
                                          'Penutupan shift manual oleh HR/Admin',
                                          'Manual shift closure by HR/Admin'
                                        )
                                  );
                                }}
                                className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300"
                              >
                                {t('Tutup Shift', 'Close Shift')}
                              </button>
                            )}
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

      {closingShift && onCloseStaleShift && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (closeReason.trim().length < 5) return;
              onCloseStaleShift(closingShift.id, closeTimeHHmm, closeReason.trim());
              setClosingShift(null);
            }}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-start justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {t('Tutup Shift Absensi (HR / Admin)', 'Close Attendance Shift (HR / Admin)')}
                </h3>
                <p className="text-xs text-slate-500">
                  {closingShift.employeeName} · {t('Tanggal', 'Date')} {closingShift.date} ({t('Masuk', 'In')}{' '}
                  {formatClockTime(closingShift.checkInAt, locale)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClosingShift(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t('Jam Check-Out Ditetapkan (WIB)', 'Assigned Check-Out Time (WIB)')}
              </label>
              <input
                type="time"
                required
                value={closeTimeHHmm}
                onChange={(e) => setCloseTimeHHmm(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                {t('Alasan / Catatan Penutupan Shift *', 'Shift Closure Reason / Note *')}
              </label>
              <textarea
                rows={2}
                required
                minLength={5}
                value={closeReason}
                onChange={(e) => setCloseReason(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClosingShift(null)}
                className="h-9 rounded-xl border border-zinc-200 px-3 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
              >
                {t('Batal', 'Cancel')}
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                {t('Simpan & Tutup Shift', 'Save & Close Shift')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 4. HRIS EMPLOYEE DIRECTORY & PAYROLL VIEW (hris_employees)
 * ========================================================================== */
export function HrisEmployeesView({
  employees,
  canEditDirectory,
  canSeePayroll,
  onSaveEmployee,
  onDeleteEmployee,
}: {
  employees: EmployeeProfile[];
  canEditDirectory: boolean;
  canSeePayroll: boolean;
  onSaveEmployee: (
    data: Omit<EmployeeProfile, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => void;
  onDeleteEmployee: (employeeId: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [divisionFilter, setDivisionFilter] = useState<'all' | EmployeeDivision>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [viewingEmp, setViewingEmp] = useState<EmployeeProfile | null>(null);
  const [editingEmp, setEditingEmp] = useState<EmployeeProfile | null>(null);

  const [nip, setNip] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [division, setDivision] = useState<EmployeeDivision>('Operasional IT');
  const [positionLevel, setPositionLevel] = useState<string>('Staff');
  const [supervisor, setSupervisor] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState<EmploymentStatus>('Tetap');
  const [joinDate, setJoinDate] = useState(getLocalDateIso());
  const [phone, setPhone] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [ktpNumber, setKtpNumber] = useState('');
  const [education, setEducation] = useState('');
  const [maritalStatus, setMaritalStatus] = useState<string>('Belum Menikah');
  const [gender, setGender] = useState<string>('Laki-laki');
  const [birthPlace, setBirthPlace] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [address, setAddress] = useState('');
  const [npwp, setNpwp] = useState('');
  const [baseSalary, setBaseSalary] = useState(0);
  const [allowance, setAllowance] = useState(0);
  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankInfo, setBankInfo] = useState('');
  const [annualLeaveQuota, setAnnualLeaveQuota] = useState(12);
  const [isActive, setIsActive] = useState(true);

  const openModal = (emp: EmployeeProfile | null) => {
    setEditingEmp(emp);
    if (emp) {
      setNip(emp.nip);
      setFullName(emp.fullName);
      setEmail(emp.email);
      setRoleTitle(emp.roleTitle);
      setDivision(emp.division);
      setPositionLevel(emp.positionLevel || 'Staff');
      setSupervisor(emp.supervisor || '');
      setEmploymentStatus(emp.employmentStatus);
      setJoinDate(emp.joinDate);
      setPhone(emp.phone);
      setEmergencyContact(emp.emergencyContact);
      setKtpNumber(emp.ktpNumber || '');
      setEducation(emp.education || '');
      setMaritalStatus(emp.maritalStatus || 'Belum Menikah');
      setGender(emp.gender || 'Laki-laki');
      setBirthPlace(emp.birthPlace || '');
      setBirthDate(emp.birthDate || '');
      setAddress(emp.address || '');
      setNpwp(emp.npwp || '');
      setBaseSalary(emp.baseSalary);
      setAllowance(emp.allowance);
      setBankName(emp.bankName || '');
      setBankAccountNumber(emp.bankAccountNumber || '');
      setBankAccountName(emp.bankAccountName || emp.fullName || '');
      setBankInfo(emp.bankInfo || '');
      setAnnualLeaveQuota(emp.annualLeaveQuota);
      setIsActive(emp.isActive);
    } else {
      setNip(
        generateNextSequenceNumber('SKT-', employees.map((e) => e.nip), 3)
      );
      setFullName('');
      setEmail('');
      setRoleTitle('');
      setDivision('Operasional IT');
      setPositionLevel('Staff');
      setSupervisor('');
      setEmploymentStatus('Tetap');
      setJoinDate(getLocalDateIso());
      setPhone('');
      setEmergencyContact('');
      setKtpNumber('');
      setEducation('');
      setMaritalStatus('Belum Menikah');
      setGender('Laki-laki');
      setBirthPlace('');
      setBirthDate('');
      setAddress('');
      setNpwp('');
      setBaseSalary(0);
      setAllowance(0);
      setBankName('');
      setBankAccountNumber('');
      setBankAccountName('');
      setBankInfo('');
      setAnnualLeaveQuota(12);
      setIsActive(true);
    }
    setModalOpen(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (divisionFilter !== 'all' && e.division !== divisionFilter) return false;
      if (!q) return true;
      return (
        e.fullName.toLowerCase().includes(q) ||
        e.nip.toLowerCase().includes(q) ||
        e.roleTitle.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        (e.positionLevel || '').toLowerCase().includes(q) ||
        (e.supervisor || '').toLowerCase().includes(q) ||
        (e.ktpNumber || '').toLowerCase().includes(q) ||
        (e.npwp || '').toLowerCase().includes(q) ||
        (e.bankName || '').toLowerCase().includes(q) ||
        (e.bankAccountNumber || '').toLowerCase().includes(q)
      );
    });
  }, [employees, divisionFilter, search]);

  const totalPayrollMonthly = useMemo(
    () =>
      employees
        .filter((e) => e.isActive)
        .reduce((s, e) => s + e.baseSalary + e.allowance, 0),
    [employees]
  );

  const exportEmployeesCsv = () => {
    const header = [
      'Employee ID',
      'Nama Lengkap',
      'Phone Number',
      'Join Date',
      'Job Department',
      'Position Level',
      'Job Title',
      'Supervisor',
      'Company Email',
      'Status Kerja',
      'ID KTP',
      'Education',
      'Marital Status',
      'Gender',
      'Place of Birth',
      'Date of Birth',
      'Address',
      'NPWP',
      'BANK',
      'Account Bank',
      'Account Name',
      'Kontak Darurat',
    ];
    const rows = filtered.map((e) => [
      e.nip,
      e.fullName,
      e.phone || '',
      e.joinDate || '',
      e.division,
      e.positionLevel || '',
      e.roleTitle,
      e.supervisor || '',
      e.email || '',
      e.employmentStatus,
      e.ktpNumber || '',
      e.education || '',
      e.maritalStatus || '',
      e.gender || '',
      e.birthPlace || '',
      e.birthDate || '',
      e.address || '',
      e.npwp || '',
      e.bankName || '',
      e.bankAccountNumber || '',
      e.bankAccountName || '',
      e.emergencyContact || '',
    ]);
    const csv = [header, ...rows]
      .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `data-karyawan-skt-${getLocalDateIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              HRIS · Direktori Karyawan{canSeePayroll ? ' & Rekap Gaji' : ''}
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Kelola data lengkap kepegawaian, jabatan, supervisor, identitas KTP/NPWP, rekening bank, dan jatah cuti tahunan{canSeePayroll ? ' beserta komponen gaji bulanan' : ''}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={exportEmployeesCsv}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 whitespace-nowrap"
            >
              <FileDown className="h-4 w-4" />
              Ekspor CSV
            </button>
            {canEditDirectory && (
              <button
                type="button"
                onClick={() => openModal(null)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Tambah Karyawan
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total Karyawan Aktif</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {employees.filter((e) => e.isActive).length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Karyawan Tetap</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {employees.filter((e) => e.isActive && e.employmentStatus === 'Tetap').length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {canSeePayroll ? 'Estimasi Payroll Bulanan' : 'Akses Data Payroll'}
            </div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {canSeePayroll ? formatCurrencyIdr(totalPayrollMonthly) : 'Terkunci (Divisi Finance)'}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, Employee ID, jabatan, supervisor, email, KTP, NPWP, atau rekening..."
              className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>
          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value as 'all' | EmployeeDivision)}
            className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="all">Semua Job Department</option>
            {EMPLOYEE_DIVISIONS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Employee ID &amp; Karyawan</th>
                  <th className="px-4 py-3 font-medium">Department, Level &amp; Jabatan</th>
                  <th className="px-4 py-3 font-medium">Status &amp; Join Date</th>
                  <th className="px-4 py-3 font-medium">Sisa Cuti</th>
                  <th className="px-4 py-3 text-right font-medium">
                    {canSeePayroll ? 'Gaji & Rekening Bank' : 'Rekening Bank'}
                  </th>
                  <th className="px-4 py-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-500">
                      Belum ada data karyawan yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((emp) => (
                    <tr key={emp.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                            {emp.nip}
                          </span>
                          {!emp.isActive && (
                            <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                              Nonaktif
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setViewingEmp(emp)}
                          className="text-left font-semibold text-zinc-900 hover:text-brand-700 hover:underline dark:text-zinc-100 dark:hover:text-brand-400"
                        >
                          {emp.fullName}
                        </button>
                        <div className="text-[11px] text-slate-500">
                          {emp.email || '-'} · {emp.phone || '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-800 dark:text-zinc-200">
                          {emp.roleTitle}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {emp.division}
                          {emp.positionLevel ? ` · ${emp.positionLevel}` : ''}
                        </div>
                        {emp.supervisor && (
                          <div className="text-[11px] text-slate-500">
                            Supervisor: {emp.supervisor}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-800 dark:text-zinc-200">
                          {emp.employmentStatus}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          Join: {emp.joinDate || '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-zinc-800 dark:text-zinc-200">
                        {Math.max(0, emp.annualLeaveQuota - emp.usedLeaveDays)} / {emp.annualLeaveQuota} hari
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {canSeePayroll && (
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {formatCurrencyIdr(emp.baseSalary + emp.allowance)}
                          </div>
                        )}
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">
                          {emp.bankName || emp.bankAccountNumber
                            ? `${emp.bankName || '-'} · ${emp.bankAccountNumber || '-'}`
                            : emp.bankInfo || '-'}
                        </div>
                        {emp.bankAccountName && (
                          <div className="text-[10px] text-slate-500">
                            a.n. {emp.bankAccountName}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Lihat Detail Lengkap Karyawan"
                            onClick={() => setViewingEmp(emp)}
                            className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {canEditDirectory && (
                            <>
                              <button
                                type="button"
                                title="Edit Data Karyawan"
                                onClick={() => openModal(emp)}
                                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Hapus Data Karyawan"
                                onClick={() => onDeleteEmployee(emp.id)}
                                className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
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

      {/* Employee Detail Modal */}
      {viewingEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-zinc-200/80 bg-white px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg border border-brand-300 bg-brand-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-brand-800 dark:border-brand-700/60 dark:bg-brand-500/15 dark:text-brand-300">
                    {viewingEmp.nip}
                  </span>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-medium ${
                      viewingEmp.isActive
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {viewingEmp.isActive ? 'Aktif' : 'Nonaktif'} · {viewingEmp.employmentStatus}
                  </span>
                </div>
                <h3 className="mt-1.5 text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  {viewingEmp.fullName}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {viewingEmp.roleTitle} · {viewingEmp.positionLevel || 'Staff'} · {viewingEmp.division}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingEmp(null)}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* Section 1: Employment */}
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
                <div className="mb-3.5 border-b border-zinc-200/70 pb-2 text-[11px] font-semibold uppercase tracking-wider text-brand-700 dark:border-zinc-800 dark:text-brand-400">
                  1. Data Kepegawaian &amp; Organisasi
                </div>
                <div className="grid grid-cols-1 gap-x-4 gap-y-3 text-xs sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <div className="text-[11px] text-slate-500">Employee ID</div>
                    <div className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.nip || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-4">
                    <div className="text-[11px] text-slate-500">Join Date</div>
                    <div className="mt-0.5 font-mono font-medium text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.joinDate || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-4">
                    <div className="text-[11px] text-slate-500">Job Department</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.division || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-4">
                    <div className="text-[11px] text-slate-500">Position Level</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.positionLevel || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-4">
                    <div className="text-[11px] text-slate-500">Job Title</div>
                    <div className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.roleTitle || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-4">
                    <div className="text-[11px] text-slate-500">Supervisor</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.supervisor || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-8">
                    <div className="text-[11px] text-slate-500">Company Email</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.email || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-4">
                    <div className="text-[11px] text-slate-500">Kuota &amp; Sisa Cuti</div>
                    <div className="mt-0.5 font-mono font-medium text-zinc-900 dark:text-zinc-100">
                      {Math.max(0, viewingEmp.annualLeaveQuota - viewingEmp.usedLeaveDays)} /{' '}
                      {viewingEmp.annualLeaveQuota} hari
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2: Personal Identity */}
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
                <div className="mb-3.5 border-b border-zinc-200/70 pb-2 text-[11px] font-semibold uppercase tracking-wider text-brand-700 dark:border-zinc-800 dark:text-brand-400">
                  2. Kontak, Identitas Pribadi &amp; Domisili
                </div>
                <div className="grid grid-cols-1 gap-x-4 gap-y-3 text-xs sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <div className="text-[11px] text-slate-500">Phone Number</div>
                    <div className="mt-0.5 font-mono font-medium text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.phone || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-4">
                    <div className="text-[11px] text-slate-500">Emergency Contact</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.emergencyContact || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-4">
                    <div className="text-[11px] text-slate-500">Education</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.education || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-6">
                    <div className="text-[11px] text-slate-500">ID KTP (NIK)</div>
                    <div className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.ktpNumber || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-6">
                    <div className="text-[11px] text-slate-500">NPWP</div>
                    <div className="mt-0.5 font-mono font-medium text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.npwp || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-3">
                    <div className="text-[11px] text-slate-500">Gender</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.gender || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-3">
                    <div className="text-[11px] text-slate-500">Marital Status</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.maritalStatus || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-6">
                    <div className="text-[11px] text-slate-500">Place and Date of Birth</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {formatBirthPlaceAndDate(viewingEmp.birthPlace, viewingEmp.birthDate)}
                    </div>
                  </div>
                  <div className="sm:col-span-12">
                    <div className="text-[11px] text-slate-500">Address</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.address || '-'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: Bank & Payroll */}
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
                <div className="mb-3.5 border-b border-zinc-200/70 pb-2 text-[11px] font-semibold uppercase tracking-wider text-brand-700 dark:border-zinc-800 dark:text-brand-400">
                  3. Rekening Bank{canSeePayroll ? ' & Komponen Payroll' : ''}
                </div>
                <div className="grid grid-cols-1 gap-x-4 gap-y-3 text-xs sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <div className="text-[11px] text-slate-500">BANK</div>
                    <div className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.bankName || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-4">
                    <div className="text-[11px] text-slate-500">Account Bank (No. Rekening)</div>
                    <div className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.bankAccountNumber || '-'}
                    </div>
                  </div>
                  <div className="sm:col-span-4">
                    <div className="text-[11px] text-slate-500">Account Name</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {viewingEmp.bankAccountName || '-'}
                    </div>
                  </div>
                  {canSeePayroll && (
                    <>
                      <div className="sm:col-span-4">
                        <div className="text-[11px] text-slate-500">Gaji Pokok</div>
                        <div className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                          {formatCurrencyIdr(viewingEmp.baseSalary)}
                        </div>
                      </div>
                      <div className="sm:col-span-4">
                        <div className="text-[11px] text-slate-500">Tunjangan Tetap</div>
                        <div className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                          {formatCurrencyIdr(viewingEmp.allowance)}
                        </div>
                      </div>
                      <div className="sm:col-span-4">
                        <div className="text-[11px] text-slate-500">Total Gaji + Tunjangan</div>
                        <div className="mt-0.5 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                          {formatCurrencyIdr(viewingEmp.baseSalary + viewingEmp.allowance)}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-zinc-200/80 bg-zinc-50/80 px-6 py-3.5 dark:border-zinc-800 dark:bg-zinc-950/70">
              <button
                type="button"
                onClick={() => setViewingEmp(null)}
                className="h-9 rounded-lg border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Tutup
              </button>
              {canEditDirectory && (
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingEmp;
                    setViewingEmp(null);
                    openModal(target);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition hover:bg-brand-600"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Data Karyawan
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Employee Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!fullName.trim()) return;
              const normalizedBankInfo = buildComposedBankInfo(
                bankName,
                bankAccountNumber,
                bankAccountName,
                bankInfo
              );
              onSaveEmployee(
                {
                  authUserId: editingEmp?.authUserId ?? null,
                  nip: nip.trim(),
                  fullName: fullName.trim(),
                  email: email.trim(),
                  roleTitle: roleTitle.trim(),
                  division,
                  positionLevel: positionLevel.trim() || 'Staff',
                  supervisor: supervisor.trim(),
                  employmentStatus,
                  joinDate,
                  phone: phone.trim(),
                  emergencyContact: emergencyContact.trim(),
                  ktpNumber: ktpNumber.trim(),
                  education: education.trim(),
                  maritalStatus,
                  gender,
                  birthPlace: birthPlace.trim(),
                  birthDate,
                  address: address.trim(),
                  npwp: npwp.trim(),
                  baseSalary: canSeePayroll ? baseSalary : editingEmp?.baseSalary ?? 0,
                  allowance: canSeePayroll ? allowance : editingEmp?.allowance ?? 0,
                  bankName: bankName.trim(),
                  bankAccountNumber: bankAccountNumber.trim(),
                  bankAccountName: bankAccountName.trim(),
                  bankInfo: normalizedBankInfo,
                  annualLeaveQuota: Math.max(0, annualLeaveQuota),
                  usedLeaveDays: editingEmp?.usedLeaveDays ?? 0,
                  isActive,
                },
                editingEmp?.id
              );
              setModalOpen(false);
            }}
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            {/* Sticky Modal Header */}
            <div className="flex shrink-0 items-center justify-between gap-4 border-b border-zinc-200/80 bg-white px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {editingEmp ? `Edit Data Karyawan · ${editingEmp.nip}` : 'Tambah Karyawan Baru'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Lengkapi data kepegawaian, identitas pribadi (KTP/NPWP/TTL), dan rekening payroll karyawan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* Section 1: Employment & Org */}
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
                <div className="mb-3.5 flex items-center justify-between border-b border-zinc-200/70 pb-2 dark:border-zinc-800">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                    1. Data Kepegawaian &amp; Organisasi
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Employee ID (NIP) *
                    </label>
                    <input
                      type="text"
                      required
                      value={nip}
                      onChange={(e) => setNip(e.target.value)}
                      placeholder="SKT-2026-001"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-8">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Nama Lengkap *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nama lengkap sesuai KTP"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Job Department *
                    </label>
                    <select
                      value={division}
                      onChange={(e) => setDivision(e.target.value as EmployeeDivision)}
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      {EMPLOYEE_DIVISIONS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Position Level
                    </label>
                    <select
                      value={positionLevel}
                      onChange={(e) => setPositionLevel(e.target.value)}
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      {EMPLOYEE_POSITION_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Job Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={roleTitle}
                      onChange={(e) => setRoleTitle(e.target.value)}
                      placeholder="Misal: IT Support Engineer"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Supervisor
                    </label>
                    <input
                      type="text"
                      list="hris-supervisor-list"
                      value={supervisor}
                      onChange={(e) => setSupervisor(e.target.value)}
                      placeholder="Nama atasan langsung"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                    <datalist id="hris-supervisor-list">
                      <option value="A. Haris Nasution" />
                      {employees.map((e) => (
                        <option key={e.id} value={e.fullName} />
                      ))}
                    </datalist>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Company Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@skt-global.co.id"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Join Date
                    </label>
                    <input
                      type="date"
                      value={joinDate}
                      onChange={(e) => setJoinDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Status Kerja
                    </label>
                    <select
                      value={employmentStatus}
                      onChange={(e) => setEmploymentStatus(e.target.value as EmploymentStatus)}
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      {EMPLOYMENT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Kuota Cuti / Tahun (Hari)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={annualLeaveQuota}
                      onChange={(e) => setAnnualLeaveQuota(Number(e.target.value) || 0)}
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Status Keaktifan
                    </label>
                    <label className="flex h-9 w-full cursor-pointer items-center justify-between rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                      <span>{isActive ? 'Karyawan Aktif' : 'Nonaktif'}</span>
                      <input
                        type="checkbox"
                        checked={isActive}
                        onChange={(e) => setIsActive(e.target.checked)}
                        className="h-4 w-4 rounded border-zinc-300 text-brand-600 focus:ring-brand-500"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Section 2: Personal Identity, KTP, Tax & Address */}
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
                <div className="mb-3.5 flex items-center justify-between border-b border-zinc-200/70 pb-2 dark:border-zinc-800">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                    2. Kontak, Identitas Pribadi &amp; Domisili
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Phone Number
                    </label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="08xx-xxxx-xxxx"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Kontak Darurat
                    </label>
                    <input
                      type="text"
                      value={emergencyContact}
                      onChange={(e) => setEmergencyContact(e.target.value)}
                      placeholder="Nama &amp; nomor keluarga"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Education
                    </label>
                    <input
                      type="text"
                      value={education}
                      onChange={(e) => setEducation(e.target.value)}
                      placeholder="Misal: S1 Teknik Informatika"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div className="sm:col-span-6">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      ID KTP (NIK)
                    </label>
                    <input
                      type="text"
                      value={ktpNumber}
                      onChange={(e) => setKtpNumber(e.target.value)}
                      placeholder="16 digit NIK KTP"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      NPWP
                    </label>
                    <input
                      type="text"
                      value={npwp}
                      onChange={(e) => setNpwp(e.target.value)}
                      placeholder="xx.xxx.xxx.x-xxx.xxx"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Gender
                    </label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      {EMPLOYEE_GENDERS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Marital Status
                    </label>
                    <select
                      value={maritalStatus}
                      onChange={(e) => setMaritalStatus(e.target.value)}
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      {EMPLOYEE_MARITAL_STATUSES.map((ms) => (
                        <option key={ms} value={ms}>
                          {ms}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Place of Birth
                    </label>
                    <input
                      type="text"
                      value={birthPlace}
                      onChange={(e) => setBirthPlace(e.target.value)}
                      placeholder="Kota lahir"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 font-mono text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div className="sm:col-span-12">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Address (Alamat Lengkap)
                    </label>
                    <textarea
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Alamat domisili / sesuai KTP..."
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Bank & Payroll */}
              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
                <div className="mb-3.5 flex items-center justify-between border-b border-zinc-200/70 pb-2 dark:border-zinc-800">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-400">
                    3. Informasi Rekening Bank{canSeePayroll ? ' & Komponen Gaji' : ''}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      BANK
                    </label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="BCA / Mandiri / BNI / BRI"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Account Bank (No. Rekening)
                    </label>
                    <input
                      type="text"
                      value={bankAccountNumber}
                      onChange={(e) => setBankAccountNumber(e.target.value)}
                      placeholder="Nomor rekening payroll"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Account Name (Nama Pemilik)
                    </label>
                    <input
                      type="text"
                      value={bankAccountName}
                      onChange={(e) => setBankAccountName(e.target.value)}
                      placeholder="Nama pemilik rekening"
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  {canSeePayroll && (
                    <>
                      <div className="sm:col-span-6">
                        <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                          Gaji Pokok (Rp)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={baseSalary}
                          onChange={(e) => setBaseSalary(Math.max(0, Number(e.target.value) || 0))}
                          className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                        />
                      </div>
                      <div className="sm:col-span-6">
                        <label className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                          Tunjangan (Rp)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={allowance}
                          onChange={(e) => setAllowance(Math.max(0, Number(e.target.value) || 0))}
                          className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Sticky Modal Footer */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-zinc-200/80 bg-zinc-50/80 px-6 py-3.5 dark:border-zinc-800 dark:bg-zinc-950/70">
              <span className="text-[11px] text-slate-500">
                Kolom bertanda <span className="font-semibold text-zinc-700 dark:text-zinc-300">*</span> wajib diisi.
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-lg border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-brand-500 px-5 text-xs font-semibold text-zinc-950 transition hover:bg-brand-600"
                >
                  Simpan Data Karyawan
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 5. HRIS LEAVE / CUTI & IZIN VIEW (hris_leave)
 * ========================================================================== */
export function HrisLeaveView({
  currentUser,
  leaveRequests,
  canApproveLeave,
  onSubmitLeave,
  onReviewLeave,
}: {
  currentUser: AuthUser;
  leaveRequests: LeaveRequest[];
  canApproveLeave: boolean;
  onSubmitLeave: (payload: {
    leaveType: LeaveRequestType;
    startDate: string;
    endDate: string;
    totalDays: number;
    reason: string;
  }) => void;
  onReviewLeave: (requestId: string, status: 'Disetujui' | 'Ditolak', reviewNote: string) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [leaveType, setLeaveType] = useState<LeaveRequestType>('Cuti Tahunan');
  const [startDate, setStartDate] = useState(getLocalDateIso());
  const [endDate, setEndDate] = useState(getLocalDateIso());
  const [reason, setReason] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LeaveRequestStatus>('all');

  const computedDays = useMemo(() => {
    const s = new Date(`${startDate}T00:00:00`).getTime();
    const e = new Date(`${endDate}T00:00:00`).getTime();
    if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 1;
    return Math.round((e - s) / 86400000) + 1;
  }, [startDate, endDate]);

  const visibleRequests = useMemo(() => {
    const base = canApproveLeave
      ? leaveRequests
      : leaveRequests.filter((l) => l.userId === currentUser.id);
    if (statusFilter === 'all') return base;
    return base.filter((l) => l.status === statusFilter);
  }, [leaveRequests, canApproveLeave, currentUser.id, statusFilter]);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              HRIS · Pengajuan Cuti, Izin &amp; Dinas
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Ajukan cuti atau izin karyawan serta proses persetujuan oleh Staff Admin / Owner.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Ajukan Cuti / Izin
          </button>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="text-xs text-slate-600 dark:text-slate-400">
            Menampilkan {visibleRequests.length} pengajuan cuti/izin
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | LeaveRequestStatus)}
            className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="all">Semua Status</option>
            <option value="Diajukan">Diajukan (Menunggu)</option>
            <option value="Disetujui">Disetujui</option>
            <option value="Ditolak">Ditolak</option>
          </select>
        </div>

        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">No. Pengajuan &amp; Karyawan</th>
                  <th className="px-4 py-3 font-medium">Jenis &amp; Tanggal</th>
                  <th className="px-4 py-3 font-medium">Alasan</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  {canApproveLeave && <th className="px-4 py-3 text-right font-medium">Keputusan</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {visibleRequests.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canApproveLeave ? 5 : 4}
                      className="px-4 py-10 text-center text-xs text-slate-500"
                    >
                      Belum ada pengajuan cuti atau izin.
                    </td>
                  </tr>
                ) : (
                  visibleRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="px-4 py-3">
                        <div className="font-mono text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                          {req.requestNumber}
                        </div>
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {req.employeeName}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-800 dark:text-zinc-200">
                          {req.leaveType} ({req.totalDays} hari)
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {req.startDate} s/d {req.endDate}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-zinc-700 dark:text-zinc-300">
                        <div>{req.reason}</div>
                        {req.reviewNote && (
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            Catatan Reviewer: {req.reviewNote}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                            req.status === 'Disetujui'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : req.status === 'Ditolak'
                                ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300'
                                : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300'
                          }`}
                        >
                          {req.status}
                        </span>
                      </td>
                      {canApproveLeave && (
                        <td className="px-4 py-3 text-right">
                          {req.status === 'Diajukan' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onReviewLeave(req.id, 'Disetujui', 'Disetujui sesuai jadwal operasional')
                                }
                                className="inline-flex h-7 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Setujui
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onReviewLeave(req.id, 'Ditolak', 'Jadwal padat, mohon dijadwalkan ulang')
                                }
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-[11px] font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/40"
                              >
                                <XCircle className="h-3 w-3" />
                                Tolak
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-500">
                              Oleh {req.reviewedBy || '-'}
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
      </div>

      {/* Submit Leave Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!reason.trim()) return;
              onSubmitLeave({
                leaveType,
                startDate,
                endDate,
                totalDays: computedDays,
                reason: reason.trim(),
              });
              setReason('');
              setModalOpen(false);
            }}
            className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Ajukan Cuti / Izin Karyawan
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Jenis Pengajuan
              </label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveRequestType)}
                className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
              >
                {LEAVE_REQUEST_TYPES.map((lt) => (
                  <option key={lt} value={lt}>
                    {lt}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Tanggal Selesai
                </label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-2.5 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
            </div>

            <div className="text-xs font-medium text-brand-700 dark:text-brand-400">
              Estimasi Durasi: {computedDays} hari kerja
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Alasan &amp; Catatan Pengganti Tugas *
              </label>
              <textarea
                rows={3}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Tuliskan alasan cuti/izin dan PIC backup jika ada..."
                className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                Kirim Pengajuan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
