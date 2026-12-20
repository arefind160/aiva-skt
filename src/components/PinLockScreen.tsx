import { useCallback, useEffect, useState } from 'react';
import { Delete, Lock, LogOut, ShieldCheck } from 'lucide-react';
import type { AuthUser } from '../types/auth';
import { useI18n } from '../utils/i18n';

interface PinLockScreenProps {
  user: AuthUser;
  initialRemainingAttempts?: number;
  onUnlock: (pin: string) => Promise<{ ok: boolean; error?: string; forceLogout?: boolean; remainingAttempts?: number }>;
  onForceLogout: () => void;
}

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;

export function PinLockScreen({
  user,
  initialRemainingAttempts = 5,
  onUnlock,
  onForceLogout,
}: PinLockScreenProps) {
  const { t, getRoleLabel } = useI18n();
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(initialRemainingAttempts);
  const [shake, setShake] = useState(false);

  const submitPin = useCallback(
    async (value: string) => {
      if (value.length !== 6 || busy) return;
      setBusy(true);
      setErrorMsg(null);
      const res = await onUnlock(value);
      setBusy(false);
      if (res.ok) {
        setPin('');
        return;
      }
      if (typeof res.remainingAttempts === 'number') {
        setRemaining(res.remainingAttempts);
      }
      setErrorMsg(res.error || t('PIN tidak sesuai.', 'Incorrect PIN.'));
      setShake(true);
      window.setTimeout(() => setShake(false), 380);
      setPin('');
      if (res.forceLogout) {
        window.setTimeout(() => onForceLogout(), 900);
      }
    },
    [busy, onUnlock, onForceLogout, t]
  );

  const pushDigit = useCallback(
    (d: string) => {
      if (busy) return;
      setErrorMsg(null);
      setPin((prev) => {
        if (prev.length >= 6) return prev;
        const next = prev + d;
        if (next.length === 6) {
          void submitPin(next);
        }
        return next;
      });
    },
    [busy, submitPin]
  );

  const popDigit = useCallback(() => {
    if (busy) return;
    setErrorMsg(null);
    setPin((prev) => prev.slice(0, -1));
  }, [busy]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        pushDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        popDigit();
      } else if (e.key === 'Escape') {
        setPin('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pushDigit, popDigit]);

  const initials = (user.name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      className="fixed inset-0 z-[100] flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100"
      role="dialog"
      aria-modal="true"
      aria-label={t('Layar Terkunci - Masukkan PIN', 'Screen Locked - Enter PIN')}
    >
      <div className="w-full max-w-[380px] rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col items-center text-center">
          <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-zinc-950 text-lg font-semibold text-brand-400 dark:bg-brand-500 dark:text-zinc-950">
            {initials}
            <span className="absolute -right-0.5 -bottom-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-brand-500 text-zinc-950 dark:border-zinc-900">
              <Lock className="h-2.5 w-2.5" />
            </span>
          </div>

          <h1 className="mt-4 text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            {t('Sesi Terkunci', 'Session Locked')}
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {user.name} · {getRoleLabel(user.role)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{user.email}</p>
        </div>

        {/* 6-Digit PIN Dots */}
        <div
          className={`mt-6 flex items-center justify-center gap-3 transition-transform ${
            shake ? 'translate-x-1.5' : ''
          }`}
          aria-live="polite"
        >
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const filled = idx < pin.length;
            return (
              <span
                key={idx}
                className={`flex h-11 w-10 items-center justify-center rounded-xl border text-lg font-semibold transition-colors ${
                  filled
                    ? 'border-brand-500 bg-brand-500/15 text-zinc-950 dark:text-brand-300'
                    : 'border-zinc-200 bg-zinc-50 text-transparent dark:border-zinc-700 dark:bg-zinc-950'
                }`}
              >
                {filled ? '•' : ''}
              </span>
            );
          })}
        </div>

        {/* Status / Error Message */}
        <div className="mt-3 min-h-[20px] text-center text-xs">
          {errorMsg ? (
            <span className="font-medium text-red-600 dark:text-red-400">{errorMsg}</span>
          ) : busy ? (
            <span className="text-slate-500 dark:text-slate-400">
              {t('Memverifikasi PIN...', 'Verifying PIN...')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
              {t(
                `Masukkan PIN 6 digit (${remaining} percobaan tersisa)`,
                `Enter 6-digit PIN (${remaining} attempts remaining)`
              )}
            </span>
          )}
        </div>

        {/* Touch / Mouse Numeric Keypad */}
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          {KEYPAD.map((key, idx) => {
            if (key === '') {
              return <div key={`empty-${idx}`} />;
            }
            if (key === 'del') {
              return (
                <button
                  key="del"
                  type="button"
                  disabled={busy || pin.length === 0}
                  onClick={popDigit}
                  aria-label={t('Hapus digit', 'Delete digit')}
                  className="flex h-12 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <Delete className="h-4 w-4" />
                </button>
              );
            }
            return (
              <button
                key={key}
                type="button"
                disabled={busy}
                onClick={() => pushDigit(key)}
                className="flex h-12 items-center justify-center rounded-xl border border-zinc-200 bg-white text-base font-semibold tabular-nums text-zinc-900 transition-colors hover:border-brand-500/70 hover:bg-brand-500/10 active:scale-[0.98] disabled:opacity-40 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:border-brand-500/70 dark:hover:bg-brand-500/10"
              >
                {key}
              </button>
            );
          })}
        </div>

        {/* Switch Account / Full Login */}
        <div className="mt-6 border-t border-zinc-100 pt-4 text-center dark:border-zinc-800">
          <button
            type="button"
            onClick={onForceLogout}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t('Ganti Akun / Masuk Ulang dengan Kata Sandi', 'Switch Account / Sign In with Password')}
          </button>
        </div>
      </div>
    </div>
  );
}
