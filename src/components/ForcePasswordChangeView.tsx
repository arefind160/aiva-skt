import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { AuthUser } from '../types/auth';
import { changeOwnPassword } from '../utils/authClient';
import { LanguageSwitcher, useI18n } from '../utils/i18n';

interface ForcePasswordChangeViewProps {
  user: AuthUser;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onPasswordChanged: (updatedUser: AuthUser) => void;
  onLogout: () => void;
}

export function ForcePasswordChangeView({
  user,
  theme,
  onToggleTheme,
  onPasswordChanged,
  onLogout,
}: ForcePasswordChangeViewProps) {
  const { t, getRoleLabel } = useI18n();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const hasMinLength = newPassword.length >= 8;
  const isDifferentFromCurrent =
    newPassword.length > 0 && currentPassword.length > 0 && newPassword !== currentPassword;
  const isConfirmed = confirmPassword.length > 0 && newPassword === confirmPassword;
  const canSubmit = hasMinLength && isDifferentFromCurrent && isConfirmed && currentPassword.length > 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!currentPassword) {
      setErrorMsg(
        t(
          'Masukkan kata sandi sementara yang diberikan Administrator.',
          'Enter the temporary password provided by your Administrator.'
        )
      );
      return;
    }
    if (!hasMinLength) {
      setErrorMsg(
        t(
          'Kata sandi baru minimal 8 karakter.',
          'New password must be at least 8 characters.'
        )
      );
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMsg(
        t(
          'Kata sandi baru tidak boleh sama dengan kata sandi sementara.',
          'New password must be different from the temporary password.'
        )
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg(
        t(
          'Konfirmasi kata sandi baru tidak cocok.',
          'New password confirmation does not match.'
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await changeOwnPassword({ currentPassword, newPassword });
      onPasswordChanged(res.user);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t('Gagal memperbarui kata sandi.', 'Failed to update password.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50/80 pl-4 pr-11 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100 dark:placeholder-zinc-500';

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-10 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Subtle Top Utility Bar */}
      <div className="absolute top-4 right-4 flex items-center gap-2 sm:top-6 sm:right-6">
        <LanguageSwitcher compact />
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={t('Ubah tema tampilan', 'Toggle theme')}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>
      </div>

      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-zinc-200/90 bg-white shadow-xl shadow-zinc-900/5 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/40">
        <div className="border-b border-zinc-200/80 bg-zinc-50/70 px-7 py-6 dark:border-zinc-800 dark:bg-zinc-950/40">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-700 dark:text-brand-400">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            {t('Ganti Kata Sandi Pertama Kali', 'Change Your Temporary Password')}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {t(
              'Akun Anda menggunakan data login sementara dari Administrator. Demi keamanan, silakan buat kata sandi pribadi baru sebelum masuk ke sistem.',
              'Your account is using temporary login credentials from your Administrator. For security, please set a new personal password before accessing the workspace.'
            )}
          </p>
          <div className="mt-4 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
            <div className="font-semibold text-zinc-900 dark:text-zinc-100">{user.name}</div>
            <div className="mt-0.5 text-slate-600 dark:text-slate-400">
              {user.email} · {getRoleLabel(user.role)}
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-7 py-6">
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="fpc-current"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              {t('Kata Sandi Sementara / Saat Ini', 'Temporary / Current Password')}
            </label>
            <div className="relative">
              <input
                id="fpc-current"
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={t('Masukkan kata sandi sementara', 'Enter temporary password')}
                className={inputCls}
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                aria-label={t('Tampilkan kata sandi', 'Toggle password visibility')}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="fpc-new"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              {t('Kata Sandi Baru', 'New Password')}
            </label>
            <div className="relative">
              <input
                id="fpc-new"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t('Minimal 8 karakter', 'Minimum 8 characters')}
                className={inputCls}
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                aria-label={t('Tampilkan kata sandi baru', 'Toggle new password visibility')}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="fpc-confirm"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              {t('Konfirmasi Kata Sandi Baru', 'Confirm New Password')}
            </label>
            <div className="relative">
              <input
                id="fpc-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t('Ulangi kata sandi baru', 'Re-enter new password')}
                className={inputCls}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={t('Tampilkan konfirmasi kata sandi', 'Toggle confirm password visibility')}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Checklist */}
          <div className="space-y-1.5 rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3.5 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/50">
            <div
              className={`flex items-center gap-2 ${
                hasMinLength
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{t('Minimal 8 karakter', 'At least 8 characters')}</span>
            </div>
            <div
              className={`flex items-center gap-2 ${
                isDifferentFromCurrent
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>
                {t(
                  'Berbeda dari kata sandi sementara',
                  'Different from temporary password'
                )}
              </span>
            </div>
            <div
              className={`flex items-center gap-2 ${
                isConfirmed
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{t('Konfirmasi kata sandi cocok', 'Password confirmation matches')}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !canSubmit}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-zinc-950 transition hover:bg-brand-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {submitting
              ? t('Menyimpan Kata Sandi...', 'Updating Password...')
              : t('Simpan & Masuk ke Sistem', 'Save & Continue')}
          </button>

          <button
            type="button"
            onClick={onLogout}
            disabled={submitting}
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 px-4 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t('Keluar dari Akun', 'Sign Out')}
          </button>
        </form>
      </div>
    </div>
  );
}
