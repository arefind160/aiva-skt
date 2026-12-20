import { useEffect, useState } from 'react';
import { Check, ChevronDown, LayoutGrid, Lock } from 'lucide-react';
import type { AppPage } from './SystemSidebar';
import type { AuthUser } from '../types/auth';
import { useI18n } from '../utils/i18n';
import {
  getAccessiblePortals,
  PORTAL_BY_ID,
  PORTAL_CLUSTERS,
  PortalId,
} from '../utils/portalConfig';

interface PortalSwitcherMenuProps {
  currentUser: AuthUser;
  activePortal: PortalId;
  isAttendanceSatisfied: boolean;
  onSelectPortal: (portalId: PortalId, targetPage: AppPage, requiresCheckIn: boolean) => void;
  onOpenPortalHub: () => void;
}

export function PortalSwitcherMenu({
  currentUser,
  activePortal,
  isAttendanceSatisfied,
  onSelectPortal,
  onOpenPortalHub,
}: PortalSwitcherMenuProps) {
  const { isEn, t } = useI18n();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const accessible = getAccessiblePortals(currentUser);
  const currentMeta = PORTAL_BY_ID[activePortal];
  const CurrentIcon = currentMeta.icon;

  const grouped = PORTAL_CLUSTERS.map((cluster) => ({
    cluster,
    items: accessible.filter((a) => a.portal.cluster === cluster.id),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t('Ganti portal aktif', 'Switch active portal')}
        className="inline-flex h-9 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs font-semibold text-zinc-800 transition-colors hover:border-brand-500/70 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-100 dark:hover:border-brand-500/70 dark:hover:bg-zinc-800"
      >
        <CurrentIcon className="h-3.5 w-3.5 shrink-0 text-brand-700 dark:text-brand-400" />
        <span className="hidden max-w-[140px] truncate sm:inline">
          {isEn ? currentMeta.shortLabelEn : currentMeta.shortLabelId}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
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
            className="absolute right-0 z-40 mt-2 w-[310px] overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl sm:w-[340px] dark:border-zinc-700 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 px-3.5 py-2.5 dark:border-zinc-800">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('Pindah Portal', 'Switch Portal')}
              </span>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenPortalHub();
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline dark:text-brand-400"
              >
                <LayoutGrid className="h-3 w-3" />
                {t('Semua Portal', 'All Portals')}
              </button>
            </div>

            <div className="max-h-[420px] space-y-3 overflow-y-auto p-2.5">
              {grouped.map(({ cluster, items }) => (
                <div key={cluster.id}>
                  <div className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    {isEn ? cluster.labelEn : cluster.labelId}
                  </div>
                  <div className="space-y-0.5">
                    {items.map(({ portal, targetPage }) => {
                      const Icon = portal.icon;
                      const isCurrent = portal.id === activePortal;
                      const locked = portal.requiresCheckIn && !isAttendanceSatisfied;
                      return (
                        <button
                          key={portal.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpen(false);
                            onSelectPortal(portal.id, targetPage, portal.requiresCheckIn);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                            isCurrent
                              ? 'bg-zinc-950 font-semibold text-white dark:bg-brand-500/15 dark:text-brand-300'
                              : 'text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                isCurrent
                                  ? 'text-brand-400'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            />
                            <span className="truncate">
                              {isEn ? portal.shortLabelEn : portal.shortLabelId}
                            </span>
                          </span>
                          {isCurrent ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-brand-400" />
                          ) : locked ? (
                            <Lock className="h-3 w-3 shrink-0 text-amber-500" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
