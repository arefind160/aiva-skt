import { FormEvent, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  LogOut,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { ActiveSessionInfo, AuthUser } from '../types/auth';
import {
  disableTwoFactor,
  enableTwoFactor,
  fetchActiveSessions,
  regenerateTwoFactorRecoveryCodes,
  revokeAllSessions,
  revokeOtherSessions,
  revokeSessionById,
  setupTwoFactor,
  setupUserPin,
  updateIdleTimeoutPreference,
} from '../utils/authClient';
import { useI18n } from '../utils/i18n';

interface PinSetupModalProps {
  user: AuthUser;
  onClose: () => void;
  onUpdated: (user: AuthUser) => void;
  onSessionRevokedAll?: () => void;
}

const TIMEOUT_OPTIONS = [5, 10, 15, 30] as const;

type SecurityTab = 'pin' | '2fa' | 'sessions';

export function PinSetupModal({
  user,
  onClose,
  onUpdated,
  onSessionRevokedAll,
}: PinSetupModalProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<SecurityTab>('pin');

  // --- Tab 1: PIN & Auto-Lock ---
  const hasExistingPin = Boolean(user.hasPin);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [idleMinutes, setIdleMinutes] = useState<number>(user.idleTimeoutMinutes ?? 10);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSuccess, setPinSuccess] = useState<string | null>(null);

  // --- Tab 2: 2FA Authenticator ---
  const [totpBusy, setTotpBusy] = useState(false);
  const [totpError, setTotpError] = useState<string | null>(null);
  const [totpSuccess, setTotpSuccess] = useState<string | null>(null);
  const [pendingSetup, setPendingSetup] = useState<{
    secret: string;
    qrDataUrl: string;
    issuer: string;
  } | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [manageMode, setManageMode] = useState<'none' | 'disable' | 'regen'>('none');
  const [managePassword, setManagePassword] = useState('');
  const [manageCode, setManageCode] = useState('');

  // --- Tab 3: Active Sessions ---
  const [sessions, setSessions] = useState<ActiveSessionInfo[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [sessionsNotice, setSessionsNotice] = useState<string | null>(null);
  const [sessionsBusyId, setSessionsBusyId] = useState<string | null>(null);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);

  const loadSessions = async () => {
    setSessionsLoading(true);
    setSessionsError(null);
    try {
      const list = await fetchActiveSessions();
      setSessions(list);
    } catch (err) {
      setSessionsError(
        err instanceof Error ? err.message : t('Gagal memuat daftar sesi aktif.', 'Failed to load active sessions.')
      );
    } finally {
      setSessionsLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'sessions') {
      void loadSessions();
    }
  }, [tab]);

  const handlePinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setPinSuccess(null);

    if (hasExistingPin && !newPin && !confirmPin) {
      setPinBusy(true);
      try {
        const res = await updateIdleTimeoutPreference(idleMinutes);
        onUpdated(res.user);
        setPinSuccess(
          t('Durasi kunci otomatis berhasil diperbarui.', 'Auto-lock timeout updated successfully.')
        );
      } catch (err) {
        setPinError(err instanceof Error ? err.message : t('Gagal menyimpan.', 'Failed to save.'));
      } finally {
        setPinBusy(false);
      }
      return;
    }

    if (!/^\d{6}$/.test(newPin)) {
      setPinError(t('PIN harus tepat 6 digit angka.', 'PIN must be exactly 6 digits.'));
      return;
    }
    if (newPin !== confirmPin) {
      setPinError(t('Konfirmasi PIN tidak cocok.', 'PIN confirmation does not match.'));
      return;
    }

    setPinBusy(true);
    try {
      const res = await setupUserPin({
        currentPin: hasExistingPin ? currentPin : undefined,
        newPin,
        idleTimeoutMinutes: idleMinutes,
      });
      onUpdated(res.user);
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setPinSuccess(
        t(
          'PIN 6 digit berhasil disimpan. Halaman akan terkunci otomatis saat refresh atau idle.',
          '6-digit PIN saved. Screen will automatically lock on refresh or inactivity.'
        )
      );
    } catch (err) {
      setPinError(err instanceof Error ? err.message : t('Gagal menyimpan PIN.', 'Failed to save PIN.'));
    } finally {
      setPinBusy(false);
    }
  };

  const handleStart2faSetup = async () => {
    setTotpError(null);
    setTotpSuccess(null);
    setRecoveryCodes(null);
    setTotpBusy(true);
    try {
      const data = await setupTwoFactor();
      setPendingSetup(data);
      setVerifyCode('');
    } catch (err) {
      setTotpError(err instanceof Error ? err.message : t('Gagal menyiapkan 2FA.', 'Failed to set up 2FA.'));
    } finally {
      setTotpBusy(false);
    }
  };

  const handleEnable2fa = async (e: FormEvent) => {
    e.preventDefault();
    setTotpError(null);
    setTotpSuccess(null);
    setTotpBusy(true);
    try {
      const res = await enableTwoFactor(verifyCode.trim());
      onUpdated(res.user);
      setPendingSetup(null);
      setVerifyCode('');
      setRecoveryCodes(res.recoveryCodes);
      setTotpSuccess(
        t(
          '2FA Authenticator berhasil diaktifkan. Simpan kode cadangan di tempat aman sekarang.',
          '2FA Authenticator enabled. Save your recovery codes somewhere safe now.'
        )
      );
    } catch (err) {
      setTotpError(err instanceof Error ? err.message : t('Kode verifikasi tidak valid.', 'Invalid verification code.'));
    } finally {
      setTotpBusy(false);
    }
  };

  const handleManage2faSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTotpError(null);
    setTotpSuccess(null);
    setTotpBusy(true);
    try {
      if (manageMode === 'disable') {
        const res = await disableTwoFactor({
          currentPassword: managePassword,
          code: manageCode.trim(),
        });
        onUpdated(res.user);
        setRecoveryCodes(null);
        setTotpSuccess(t('2FA berhasil dinonaktifkan.', '2FA disabled successfully.'));
      } else if (manageMode === 'regen') {
        const res = await regenerateTwoFactorRecoveryCodes({
          currentPassword: managePassword,
          code: manageCode.trim(),
        });
        onUpdated(res.user);
        setRecoveryCodes(res.recoveryCodes);
        setTotpSuccess(
          t('Kode cadangan baru berhasil dibuat. Kode lama sudah tidak berlaku.', 'New recovery codes generated. Old codes are invalidated.')
        );
      }
      setManageMode('none');
      setManagePassword('');
      setManageCode('');
    } catch (err) {
      setTotpError(err instanceof Error ? err.message : t('Verifikasi gagal.', 'Verification failed.'));
    } finally {
      setTotpBusy(false);
    }
  };

  const copyText = async (text: string, which: 'secret' | 'codes') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'secret') {
        setCopiedSecret(true);
        window.setTimeout(() => setCopiedSecret(false), 1800);
      } else {
        setCopiedCodes(true);
        window.setTimeout(() => setCopiedCodes(false), 1800);
      }
    } catch {
      // Ignore clipboard failures in restricted browser frames
    }
  };

  const handleRevokeOne = async (session: ActiveSessionInfo) => {
    setSessionsBusyId(session.id);
    setSessionsError(null);
    setSessionsNotice(null);
    try {
      const res = await revokeSessionById(session.id);
      if (res.revokedCurrent) {
        onSessionRevokedAll?.();
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== session.id));
      setSessionsNotice(t(`Sesi pada ${session.deviceLabel} dicabut.`, `Session on ${session.deviceLabel} revoked.`));
    } catch (err) {
      setSessionsError(err instanceof Error ? err.message : t('Gagal mencabut sesi.', 'Failed to revoke session.'));
    } finally {
      setSessionsBusyId(null);
    }
  };

  const handleRevokeOthers = async () => {
    setSessionsBusyId('others');
    setSessionsError(null);
    setSessionsNotice(null);
    try {
      const res = await revokeOtherSessions();
      await loadSessions();
      setSessionsNotice(
        t(
          `${res.revokedCount} sesi di perangkat lain berhasil dikeluarkan.`,
          `${res.revokedCount} session(s) on other devices signed out.`
        )
      );
    } catch (err) {
      setSessionsError(err instanceof Error ? err.message : t('Gagal mencabut sesi lain.', 'Failed to revoke other sessions.'));
    } finally {
      setSessionsBusyId(null);
    }
  };

  const handleRevokeAll = async () => {
    setSessionsBusyId('all');
    setSessionsError(null);
    try {
      await revokeAllSessions();
      onSessionRevokedAll?.();
    } catch (err) {
      setSessionsError(err instanceof Error ? err.message : t('Gagal mencabut semua sesi.', 'Failed to revoke all sessions.'));
      setSessionsBusyId(null);
    }
  };

  const formatSessionTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t('Pengaturan Keamanan Akun', 'Account Security Settings')}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/15 text-brand-700 dark:text-brand-400">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                {t('Keamanan Akun', 'Account Security')}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Tutup', 'Close')}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-zinc-200 bg-zinc-50/70 px-6 py-2 dark:border-zinc-800 dark:bg-zinc-950/40">
          {[
            { id: 'pin' as const, label: t('PIN Layar', 'Screen PIN'), icon: Lock },
            {
              id: '2fa' as const,
              label: user.totpEnabled ? t('2FA (Aktif)', '2FA (On)') : t('2FA Authenticator', '2FA App'),
              icon: KeyRound,
            },
            { id: 'sessions' as const, label: t('Sesi Aktif', 'Active Sessions'), icon: MonitorSmartphone },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-zinc-900 text-white dark:bg-brand-500/20 dark:text-brand-300'
                    : 'text-slate-600 hover:bg-zinc-200/60 dark:text-slate-400 dark:hover:bg-zinc-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {/* TAB 1: PIN & AUTO-LOCK */}
          {tab === 'pin' && (
            <form onSubmit={handlePinSubmit} className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t(
                  'PIN 6 digit mengunci sesi Anda otomatis saat refresh halaman (F5) atau tanpa aktivitas. Salah PIN 5 kali berturut-turut akan mencabut sesi secara otomatis.',
                  'A 6-digit PIN automatically locks your session on refresh (F5) or inactivity. 5 consecutive failures revoke the session.'
                )}
              </p>

              {hasExistingPin && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    {t('PIN Saat Ini (opsional jika hanya ubah waktu)', 'Current PIN (optional for timeout only)')}
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={currentPin}
                    onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 font-mono text-sm tracking-[0.4em] text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    {t('PIN Baru (6 digit)', 'New PIN (6 digits)')}
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 font-mono text-sm tracking-[0.4em] text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    {t('Ulangi PIN Baru', 'Confirm PIN')}
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 font-mono text-sm tracking-[0.4em] text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {t('Kunci otomatis jika tidak ada aktivitas selama', 'Auto-lock after inactivity for')}
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {TIMEOUT_OPTIONS.map((min) => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => setIdleMinutes(min)}
                      className={`h-9 rounded-xl border text-xs font-semibold tabular-nums transition-colors ${
                        idleMinutes === min
                          ? 'border-brand-500 bg-brand-500 text-zinc-950'
                          : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {min} {t('mnt', 'min')}
                    </button>
                  ))}
                </div>
              </div>

              {pinError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {pinError}
                </div>
              )}
              {pinSuccess && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {pinSuccess}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  {t('Tutup', 'Close')}
                </button>
                <button
                  type="submit"
                  disabled={pinBusy}
                  className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 disabled:opacity-50"
                >
                  {pinBusy ? t('Menyimpan...', 'Saving...') : t('Simpan PIN', 'Save PIN')}
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: 2FA AUTHENTICATOR */}
          {tab === '2fa' && (
            <div className="space-y-4">
              {totpError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {totpError}
                </div>
              )}
              {totpSuccess && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {totpSuccess}
                </div>
              )}

              {recoveryCodes && recoveryCodes.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-800/60 dark:bg-amber-950/40">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                      {t('Kode Cadangan Sekali Pakai (Simpan Sekarang!)', 'One-Time Recovery Codes (Save Now!)')}
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText(recoveryCodes.join('\n'), 'codes')}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 text-[11px] font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-200"
                    >
                      {copiedCodes ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedCodes ? t('Tersalin', 'Copied') : t('Salin Semua', 'Copy All')}
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-amber-800/90 dark:text-amber-300/90">
                    {t(
                      'Kode ini hanya ditampilkan satu kali. Gunakan salah satu jika ponsel Authenticator Anda hilang.',
                      'These codes are shown only once. Use one if you lose your Authenticator device.'
                    )}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {recoveryCodes.map((rc) => (
                      <div
                        key={rc}
                        className="rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-center font-mono text-xs font-semibold tracking-wider text-zinc-900 dark:border-amber-900/50 dark:bg-zinc-900 dark:text-zinc-100"
                      >
                        {rc}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!user.totpEnabled ? (
                pendingSetup ? (
                  <form onSubmit={handleEnable2fa} className="space-y-4">
                    <div className="flex flex-col items-center rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-center dark:border-zinc-800 dark:bg-zinc-950/40">
                      <img
                        src={pendingSetup.qrDataUrl}
                        alt="QR Code 2FA Authenticator"
                        className="h-44 w-44 rounded-xl border border-zinc-200 bg-white p-2 dark:border-zinc-700"
                      />
                      <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                        {t(
                          'Pindai QR dengan Google Authenticator, Microsoft Authenticator, atau Authy.',
                          'Scan this QR with Google Authenticator, Microsoft Authenticator, or Authy.'
                        )}
                      </p>
                      <div className="mt-2 flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 dark:border-zinc-700 dark:bg-zinc-900">
                        <span className="font-mono text-[11px] font-semibold tracking-wider text-zinc-800 dark:text-zinc-200">
                          {pendingSetup.secret}
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyText(pendingSetup.secret, 'secret')}
                          className="text-brand-700 hover:text-brand-800 dark:text-brand-400"
                          aria-label={t('Salin kunci manual', 'Copy manual key')}
                        >
                          {copiedSecret ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        {t('Masukkan Kode 6 Digit dari Aplikasi Authenticator', 'Enter 6-Digit Code from Authenticator App')}
                      </label>
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        maxLength={6}
                        value={verifyCode}
                        onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="123456"
                        className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-center font-mono text-base font-bold tracking-[0.35em] text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPendingSetup(null);
                          setVerifyCode('');
                        }}
                        className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300"
                      >
                        {t('Batal', 'Cancel')}
                      </button>
                      <button
                        type="submit"
                        disabled={totpBusy || verifyCode.length !== 6}
                        className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 disabled:opacity-50"
                      >
                        {totpBusy ? t('Memverifikasi...', 'Verifying...') : t('Aktifkan 2FA Sekarang', 'Enable 2FA Now')}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/40">
                      <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {t('Status: 2FA Belum Aktif', 'Status: 2FA Disabled')}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {t(
                          'Sangat disarankan untuk akun Admin, Staff Admin, dan Finance sebelum sistem dibuka ke internet publik. Setiap login akan meminta kode 6 digit yang berubah setiap 30 detik.',
                          'Strongly recommended for Admin, Staff Admin, and Finance before public exposure. Every sign-in will require a rotating 6-digit code.'
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={totpBusy}
                      onClick={() => void handleStart2faSetup()}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 disabled:opacity-50"
                    >
                      <KeyRound className="h-4 w-4" />
                      {totpBusy ? t('Menyiapkan QR...', 'Preparing QR...') : t('Mulai Aktifkan 2FA Authenticator', 'Set Up 2FA Authenticator')}
                    </button>
                  </div>
                )
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                    <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                      <ShieldCheck className="h-4 w-4" />
                      {t('2FA Authenticator Aktif', '2FA Authenticator Active')}
                    </div>
                    <p className="mt-1 text-xs text-emerald-800/90 dark:text-emerald-300/90">
                      {t(
                        `Sisa kode cadangan sekali pakai: ${user.totpRecoveryCodesRemaining ?? 0} kode.`,
                        `Remaining one-time recovery codes: ${user.totpRecoveryCodesRemaining ?? 0}.`
                      )}
                    </p>
                  </div>

                  {manageMode === 'none' ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setTotpError(null);
                          setTotpSuccess(null);
                          setManageMode('regen');
                        }}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        {t('Buat Ulang Kode Cadangan', 'Regenerate Recovery Codes')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTotpError(null);
                          setTotpSuccess(null);
                          setManageMode('disable');
                        }}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                      >
                        {t('Nonaktifkan 2FA', 'Disable 2FA')}
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleManage2faSubmit}
                      className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/40"
                    >
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {manageMode === 'disable'
                          ? t('Konfirmasi Nonaktifkan 2FA', 'Confirm Disable 2FA')
                          : t('Konfirmasi Pembuatan Kode Cadangan Baru', 'Confirm Regenerate Recovery Codes')}
                      </div>
                      <input
                        type="password"
                        required
                        value={managePassword}
                        onChange={(e) => setManagePassword(e.target.value)}
                        placeholder={t('Kata sandi akun saat ini', 'Current account password')}
                        className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      />
                      <input
                        type="text"
                        required
                        value={manageCode}
                        onChange={(e) => setManageCode(e.target.value.toUpperCase().slice(0, 9))}
                        placeholder={
                          manageMode === 'disable'
                            ? t('Kode Authenticator 6 digit atau kode cadangan', '6-digit code or recovery code')
                            : t('Kode Authenticator 6 digit saat ini', 'Current 6-digit Authenticator code')
                        }
                        className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setManageMode('none');
                            setManagePassword('');
                            setManageCode('');
                          }}
                          className="h-8 rounded-lg border border-zinc-200 px-3 text-xs text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
                        >
                          {t('Batal', 'Cancel')}
                        </button>
                        <button
                          type="submit"
                          disabled={totpBusy}
                          className={`h-8 rounded-lg px-3 text-xs font-semibold disabled:opacity-50 ${
                            manageMode === 'disable'
                              ? 'bg-red-600 text-white hover:bg-red-700'
                              : 'bg-brand-500 text-zinc-950 hover:bg-brand-600'
                          }`}
                        >
                          {totpBusy ? t('Memproses...', 'Processing...') : t('Konfirmasi', 'Confirm')}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: ACTIVE SESSIONS */}
          {tab === 'sessions' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {t(
                    'Kelola perangkat yang sedang login menggunakan akun Anda.',
                    'Manage devices currently signed in to your account.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => void loadSessions()}
                  disabled={sessionsLoading}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <RefreshCw className={`h-3 w-3 ${sessionsLoading ? 'animate-spin' : ''}`} />
                  {t('Muat Ulang', 'Refresh')}
                </button>
              </div>

              {sessionsError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {sessionsError}
                </div>
              )}
              {sessionsNotice && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {sessionsNotice}
                </div>
              )}

              {sessionsLoading && sessions.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  {t('Memuat daftar sesi...', 'Loading sessions...')}
                </div>
              ) : sessions.length === 0 ? (
                <div className="rounded-xl border border-zinc-200 py-8 text-center text-xs text-slate-500 dark:border-zinc-800">
                  {t('Tidak ada sesi aktif lainnya.', 'No other active sessions.')}
                </div>
              ) : (
                <div className="space-y-2">
                  {sessions.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 py-3 dark:border-zinc-800 dark:bg-zinc-950/40"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          <span className="truncate">{s.deviceLabel}</span>
                          {s.isCurrent && (
                            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                              {t('Perangkat Ini', 'This Device')}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          IP: {s.ipAddress} · {t('Aktif', 'Active')} {formatSessionTime(s.lastSeenAt)}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={sessionsBusyId === s.id}
                        onClick={() => void handleRevokeOne(s)}
                        aria-label={t('Cabut sesi', 'Revoke session')}
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[11px] font-medium text-red-600 hover:border-red-300 hover:bg-red-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-3 w-3" />
                        {t('Cabut', 'Revoke')}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                <button
                  type="button"
                  disabled={sessionsBusyId !== null || sessions.filter((s) => !s.isCurrent).length === 0}
                  onClick={() => void handleRevokeOthers()}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {t('Keluarkan Semua Perangkat Lain', 'Sign Out All Other Devices')}
                </button>

                {confirmRevokeAll ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={sessionsBusyId === 'all'}
                      onClick={() => void handleRevokeAll()}
                      className="inline-flex h-9 flex-1 items-center justify-center rounded-xl bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      {sessionsBusyId === 'all'
                        ? t('Mengeluarkan...', 'Signing out...')
                        : t('Ya, Logout Semua Perangkat', 'Yes, Sign Out Everywhere')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRevokeAll(false)}
                      className="inline-flex h-9 items-center rounded-xl border border-zinc-200 px-3 text-xs text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
                    >
                      {t('Batal', 'Cancel')}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmRevokeAll(true)}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    {t('Cabut Semua Sesi (Termasuk Perangkat Ini)', 'Revoke All Sessions (Including This Device)')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
