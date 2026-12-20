import { useEffect, useRef, useState } from 'react';
import { ChevronDown, KeyRound, Lock, LogOut, Moon, Sun, UserCircle2 } from 'lucide-react';
import { AuthUser } from '../types/auth';
import { AttendanceRecord } from '../types/vault';
import { LanguageSwitcher, useI18n } from '../utils/i18n';

function getInitials(name: string): string {
  const parts = (name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface TopBarProfileMenuProps {
  currentUser: AuthUser;
  avatarUrl?: string | null;
  isClient: boolean;
  activeShift: AttendanceRecord | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onRequestCheckOut?: () => void;
  onOpenProfile?: () => void;
  onLockScreen?: () => void;
  onOpenPinSettings?: () => void;
  onLogout: () => void;
}

export function TopBarProfileMenu({
  currentUser,
  avatarUrl,
  isClient,
  activeShift,
  theme,
  onToggleTheme,
  onRequestCheckOut,
  onOpenProfile,
  onLockScreen,
  onOpenPinSettings,
  onLogout,
}: TopBarProfileMenuProps) {
  const { t, locale, getRoleLabel } = useI18n();
  const [open, setOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const initials = getInitials(currentUser.name);
  const showImage = Boolean(avatarUrl) && !imgFailed;

  const shiftTimeStr = activeShift
    ? new Date(activeShift.checkInAt).toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
    : null;

  const renderAvatar = (sizeClass: string, textClass: string) =>
    showImage ? (
      <img
        src={avatarUrl ?? ''}
        alt={currentUser.name}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full object-cover ring-1 ring-zinc-200 dark:ring-zinc-700`}
      />
    ) : (
      <span
        className={`${sizeClass} ${textClass} flex shrink-0 items-center justify-center rounded-full bg-zinc-950 font-semibold text-brand-400 ring-1 ring-zinc-200 dark:bg-brand-500 dark:text-zinc-950 dark:ring-zinc-700`}
      >
        {initials}
      </span>
    );

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t('Buka menu profil & pengaturan akun', 'Open profile & account settings')}
        title={currentUser.name}
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-zinc-200 bg-white pl-0.5 pr-2 text-zinc-700 transition-colors hover:border-brand-500/70 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:bg-zinc-800"
      >
        {renderAvatar('h-8 w-8', 'text-xs')}
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-500 transition-transform dark:text-slate-400 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            role="menu"
            className="absolute right-0 z-40 mt-2 w-72 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900"
          >
            {/* User Identity Header */}
            <div className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3.5 dark:border-zinc-800">
              {renderAvatar('h-10 w-10', 'text-sm')}
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  {currentUser.name}
                </div>
                <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {currentUser.email}
                </div>
                <div className="mt-0.5 truncate text-[11px] font-medium text-brand-700 dark:text-brand-400">
                  {getRoleLabel(currentUser.role)}
                </div>
              </div>
            </div>

            {/* Active Shift Info & Check-Out */}
            {!isClient && activeShift && onRequestCheckOut && (
              <div className="flex items-center justify-between gap-2 border-b border-zinc-100 bg-emerald-50/50 px-4 py-2.5 dark:border-zinc-800 dark:bg-emerald-950/20">
                <div className="min-w-0 text-[11px]">
                  <div className="truncate font-semibold text-emerald-700 dark:text-emerald-400">
                    {t(`Masuk ${shiftTimeStr} WIB`, `In ${shiftTimeStr} WIB`)}
                  </div>
                  <div className="truncate text-slate-600 dark:text-slate-400">
                    {activeShift.workMode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onRequestCheckOut();
                  }}
                  title={t(
                    'Akhiri shift kerja hari ini (Absen Check-Out & Logout)',
                    'End today work shift (Clock-Out & Sign Out)'
                  )}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-red-600 px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap"
                >
                  <LogOut className="h-3 w-3" />
                  Check-Out
                </button>
              </div>
            )}

            {/* Profile & Security Shortcuts */}
            {(onOpenProfile || onOpenPinSettings || onLockScreen) && (
              <div className="space-y-0.5 border-b border-zinc-100 p-2 dark:border-zinc-800">
                {onOpenProfile && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      onOpenProfile();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <UserCircle2 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                    {t('Profil Saya (ESS)', 'My Profile (ESS)')}
                  </button>
                )}
                {onOpenPinSettings && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      onOpenPinSettings();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <KeyRound className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                    {currentUser.hasPin
                      ? t('Ubah PIN & Auto-Lock', 'Change PIN & Auto-Lock')
                      : t('Aktifkan PIN Kunci Layar', 'Enable Screen Lock PIN')}
                  </button>
                )}
                {onLockScreen && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      onLockScreen();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Lock className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                    {t('Kunci Layar Sekarang', 'Lock Screen Now')}
                  </button>
                )}
              </div>
            )}

            {/* Preferences: Dual Language & Theme */}
            <div className="space-y-1.5 border-b border-zinc-100 p-2.5 dark:border-zinc-800">
              <div className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('Bahasa', 'Language')}
                </span>
                <LanguageSwitcher variant="surface" compact />
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl px-2 py-1">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t('Tema Tampilan', 'Display Theme')}
                </span>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 transition-colors hover:border-brand-500/70 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 whitespace-nowrap"
                >
                  {theme === 'light' ? (
                    <>
                      <Moon className="h-3.5 w-3.5" />
                      {t('Gelap', 'Dark')}
                    </>
                  ) : (
                    <>
                      <Sun className="h-3.5 w-3.5" />
                      {t('Terang', 'Light')}
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Sign Out */}
            <div className="p-2">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onLogout();
                }}
                title={
                  !isClient && activeShift
                    ? t(
                        'Keluar dari sesi web sementara (status absensi tetap Check-In)',
                        'Sign out of web session temporarily (attendance remains Clocked In)'
                      )
                    : t('Keluar dari akun', 'Sign out of account')
                }
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <LogOut className="h-4 w-4" />
                {t('Keluar dari Akun', 'Sign Out')}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
