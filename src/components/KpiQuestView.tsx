import { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  History,
  Settings2,
  ShieldCheck,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Wallet,
  XCircle,
} from 'lucide-react';
import { AuthUser, USER_ROLE_LABELS } from '../types/auth';
import {
  FinanceAccount,
  KpiCashbackClaim,
  KpiPointTransaction,
  KpiQuestConfig,
} from '../types/vault';
import { useI18n } from '../utils/i18n';
import { formatCurrencyIdr } from '../utils/storage';

export function playKpiChimeSound(kind: 'earn' | 'claim' = 'earn'): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = kind === 'earn' ? [587.33, 880] : [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.08);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.08 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.08);
      osc.stop(ctx.currentTime + i * 0.08 + 0.24);
    });
  } catch {
    // ignore browser audio restriction
  }
}

function getRankTier(lifetimePoints: number): {
  name: string;
  nextAt: number | null;
  progressPct: number;
} {
  if (lifetimePoints >= 250) {
    return { name: 'Grandmaster KPI', nextAt: null, progressPct: 100 };
  }
  if (lifetimePoints >= 120) {
    return {
      name: 'Gold Strategist',
      nextAt: 250,
      progressPct: Math.min(100, Math.round(((lifetimePoints - 120) / 130) * 100)),
    };
  }
  if (lifetimePoints >= 45) {
    return {
      name: 'Silver Achiever',
      nextAt: 120,
      progressPct: Math.min(100, Math.round(((lifetimePoints - 45) / 75) * 100)),
    };
  }
  return {
    name: 'Bronze Starter',
    nextAt: 45,
    progressPct: Math.min(100, Math.round((lifetimePoints / 45) * 100)),
  };
}

function formatDateTimeShort(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function KpiQuestView({
  currentUser,
  config,
  transactions,
  claims,
  accounts = [],
  canPlay,
  canConfigure,
  canApproveOwner,
  canDisburseFinance,
  onRedeemCashback,
  onOwnerReviewClaim,
  onFinanceDisburseClaim,
  onSaveConfig,
  onToggleSound,
}: {
  currentUser: AuthUser;
  config: KpiQuestConfig;
  transactions: KpiPointTransaction[];
  claims: KpiCashbackClaim[];
  accounts?: FinanceAccount[];
  canPlay: boolean;
  canConfigure: boolean;
  canApproveOwner: boolean;
  canDisburseFinance: boolean;
  onRedeemCashback: (points: number, note: string) => void;
  onOwnerReviewClaim: (claimId: string, decision: 'approve' | 'reject', note: string) => void;
  onFinanceDisburseClaim: (
    claimId: string,
    decision: 'disburse' | 'reject',
    note: string,
    bankAccountId?: string | null
  ) => void;
  onSaveConfig: (next: KpiQuestConfig) => void;
  onToggleSound: () => void;
}) {
  const { t } = useI18n();
  const defaultTab = canPlay ? 'missions' : canApproveOwner || canDisburseFinance ? 'approvals' : 'leaderboard';
  const [activeTab, setActiveTab] = useState<'missions' | 'cashback' | 'leaderboard' | 'approvals' | 'settings'>(
    defaultTab
  );

  // Redeem Cashback form state
  const [redeemPoints, setRedeemPoints] = useState<number>(config.minRedeemPoints);
  const [redeemNote, setRedeemNote] = useState('');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const defaultDisburseAccountId =
    accounts.find((a) => a.isActive && a.isDefault)?.id ??
    accounts.find((a) => a.isActive)?.id ??
    '';
  const [disburseAccountIds, setDisburseAccountIds] = useState<Record<string, string>>({});

  // Config editing state (Admin only)
  const [draftConfig, setDraftConfig] = useState<KpiQuestConfig>(config);
  const [configSavedNotice, setConfigSavedNotice] = useState(false);

  const currentMonth = new Date().toISOString().slice(0, 7);
  const todayStr = new Date().toISOString().slice(0, 10);

  // Compute user balance & stats
  const userWallet = useMemo(() => {
    const myTxs = transactions.filter((t) => t.userId === currentUser.id);
    const availablePoints = myTxs.reduce((s, t) => s + t.pointsDelta, 0);
    const lifetimeEarned = myTxs
      .filter((t) => t.pointsDelta > 0)
      .reduce((s, t) => s + t.pointsDelta, 0);
    const monthEarned = myTxs
      .filter((t) => t.pointsDelta > 0 && t.createdAt.slice(0, 7) === currentMonth)
      .reduce((s, t) => s + t.pointsDelta, 0);
    const lockedPoints = claims
      .filter(
        (c) =>
          c.userId === currentUser.id &&
          (c.status === 'Menunggu Owner' || c.status === 'Disetujui Owner')
      )
      .reduce((s, c) => s + c.pointsRedeemed, 0);
    const disbursedRupiah = claims
      .filter((c) => c.userId === currentUser.id && c.status === 'Dicairkan Finance')
      .reduce((s, c) => s + c.totalRupiah, 0);

    return {
      availablePoints: Math.max(0, availablePoints),
      lifetimeEarned,
      monthEarned,
      lockedPoints,
      disbursedRupiah,
      myTxs,
    };
  }, [transactions, claims, currentUser.id, currentMonth]);

  const rankTier = useMemo(() => getRankTier(userWallet.lifetimeEarned), [userWallet.lifetimeEarned]);

  // Mission completion counts for current user (or team-wide for non-player supervisors)
  const missionCounts = useMemo(() => {
    const scopeTxs = canPlay
      ? transactions.filter((t) => t.userId === currentUser.id)
      : transactions;
    const byRule = new Map<string, { today: number; month: number; totalPoints: number }>();
    for (const tx of scopeTxs) {
      if (tx.pointsDelta <= 0) continue;
      const cur = byRule.get(tx.ruleKey) ?? { today: 0, month: 0, totalPoints: 0 };
      if (tx.createdAt.slice(0, 10) === todayStr) cur.today += 1;
      if (tx.createdAt.slice(0, 7) === currentMonth) cur.month += 1;
      cur.totalPoints += tx.pointsDelta;
      byRule.set(tx.ruleKey, cur);
    }
    return byRule;
  }, [transactions, canPlay, currentUser.id, todayStr, currentMonth]);

  // Leaderboard across all players
  const leaderboard = useMemo(() => {
    const map = new Map<
      string,
      {
        userId: string;
        userName: string;
        userRole: 'staff_admin' | 'technician';
        monthPoints: number;
        totalPoints: number;
        availableBalance: number;
        qtnCount: number;
        invCount: number;
        tktCount: number;
      }
    >();

    for (const tx of transactions) {
      const existing = map.get(tx.userId) ?? {
        userId: tx.userId,
        userName: tx.userName,
        userRole: tx.userRole,
        monthPoints: 0,
        totalPoints: 0,
        availableBalance: 0,
        qtnCount: 0,
        invCount: 0,
        tktCount: 0,
      };
      existing.availableBalance += tx.pointsDelta;
      if (tx.pointsDelta > 0) {
        existing.totalPoints += tx.pointsDelta;
        if (tx.createdAt.slice(0, 7) === currentMonth) {
          existing.monthPoints += tx.pointsDelta;
        }
        if (tx.ruleKey === 'create_quotation') existing.qtnCount += 1;
        if (tx.ruleKey === 'create_invoice') existing.invCount += 1;
        if (tx.ruleKey === 'resolve_ticket') existing.tktCount += 1;
      }
      map.set(tx.userId, existing);
    }

    return Array.from(map.values()).sort(
      (a, b) => b.monthPoints - a.monthPoints || b.totalPoints - a.totalPoints
    );
  }, [transactions, currentMonth]);

  const myLeaderboardPos = useMemo(() => {
    const idx = leaderboard.findIndex((r) => r.userId === currentUser.id);
    return idx >= 0 ? idx + 1 : null;
  }, [leaderboard, currentUser.id]);

  const pendingOwnerClaims = useMemo(
    () => claims.filter((c) => c.status === 'Menunggu Owner'),
    [claims]
  );
  const pendingFinanceClaims = useMemo(
    () => claims.filter((c) => c.status === 'Disetujui Owner'),
    [claims]
  );

  const visibleClaims = useMemo(() => {
    if (canApproveOwner || canDisburseFinance) return claims;
    return claims.filter((c) => c.userId === currentUser.id);
  }, [claims, canApproveOwner, canDisburseFinance, currentUser.id]);

  const effectiveRedeemPoints = Math.min(
    Math.max(config.minRedeemPoints, redeemPoints || config.minRedeemPoints),
    Math.max(config.minRedeemPoints, userWallet.availablePoints)
  );
  const canSubmitRedeem =
    canPlay &&
    config.isEnabled &&
    userWallet.availablePoints >= config.minRedeemPoints &&
    effectiveRedeemPoints >= config.minRedeemPoints &&
    effectiveRedeemPoints <= userWallet.availablePoints;

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-7xl space-y-5 p-5 sm:p-6">
        {/* Header Arena Banner */}
        <div className="overflow-hidden rounded-2xl border border-zinc-900 bg-zinc-950 p-5 text-white sm:p-6">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-400">
                <Trophy className="h-4 w-4" />
                {t('Arena Misi KPI', 'KPI Quest Arena')} · PT. SKT Global Indonesia
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                {canPlay
                  ? `${t('Papan Misi & Cashback KPI', 'KPI Missions & Cashback')} · ${currentUser.name}`
                  : t('Kendali Arena Misi KPI & Cashback', 'KPI Quest & Cashback Control Center')}
              </h1>
              <p className="max-w-2xl text-xs leading-relaxed text-zinc-300">
                {canPlay
                  ? t(
                      'Selesaikan pekerjaan nyata Anda—membuat Quotation (QTN), menerbitkan Invoice, atau menuntaskan Tiket Helpdesk—untuk mengumpulkan poin otomatis dan menukarkannya menjadi Cashback Bonus KPI.',
                      'Complete real operational work—creating Quotations, issuing Invoices, or resolving Helpdesk tickets—to earn points automatically and redeem them as KPI cashback bonuses.'
                    )
                  : t(
                      'Pantau leaderboard produktivitas Staff Admin & Teknisi, atur bobot poin tugas, serta proses persetujuan pencairan Cashback Bonus KPI.',
                      'Monitor Staff Admin & Technician productivity leaderboards, configure mission point weights, and approve KPI cashback bonus payouts.'
                    )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {canPlay && (
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/90 px-4 py-2.5 text-right">
                  <div className="text-[11px] text-zinc-400">{t('Pangkat & Posisi', 'Rank & Tier')}</div>
                  <div className="mt-0.5 flex items-center justify-end gap-1.5 text-sm font-semibold text-brand-400">
                    <Crown className="h-4 w-4" />
                    {rankTier.name}
                    {myLeaderboardPos ? ` · #${myLeaderboardPos}` : ''}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={onToggleSound}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 text-xs font-medium text-zinc-200 transition-colors hover:border-brand-500/60"
              >
                {config.soundEnabled ? (
                  <>
                    <Volume2 className="h-4 w-4 text-brand-400" />
                    Efek Suara Aktif
                  </>
                ) : (
                  <>
                    <VolumeX className="h-4 w-4 text-zinc-400" />
                    Efek Suara Bisu
                  </>
                )}
              </button>
            </div>
          </div>

          {/* KPI Stat Strip */}
          {canPlay ? (
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-zinc-800/90 pt-4 sm:grid-cols-4">
              <div>
                <div className="text-xs text-zinc-400">Saldo Poin Tersedia</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-brand-400">
                  {userWallet.availablePoints} pts
                </div>
                <div className="text-[11px] text-zinc-400 tabular-nums">
                  ≈ {formatCurrencyIdr(userWallet.availablePoints * config.rupiahPerPoint)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-400">Poin Terkunci (Klaim)</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                  {userWallet.lockedPoints} pts
                </div>
                <div className="text-[11px] text-zinc-400">Menunggu approval</div>
              </div>
              <div>
                <div className="text-xs text-zinc-400">Perolehan Bulan Ini</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
                  +{userWallet.monthEarned} pts
                </div>
                <div className="text-[11px] text-zinc-400 tabular-nums">
                  Total sepanjang masa: {userWallet.lifetimeEarned} pts
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-400">Total Cashback Dicairkan</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                  {formatCurrencyIdr(userWallet.disbursedRupiah)}
                </div>
                {rankTier.nextAt && (
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full bg-brand-500 transition-all"
                      style={{ width: `${rankTier.progressPct}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-zinc-800/90 pt-4 sm:grid-cols-4">
              <div>
                <div className="text-xs text-zinc-400">Nilai Kurs Cashback</div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-brand-400">
                  {formatCurrencyIdr(config.rupiahPerPoint)} / poin
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-400">Menunggu Approval Owner</div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-400">
                  {pendingOwnerClaims.length} klaim
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-400">Siap Cair Finance</div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-sky-400">
                  {pendingFinanceClaims.length} klaim
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-400">Total Bonus Dicairkan</div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-400">
                  {formatCurrencyIdr(
                    claims
                      .filter((c) => c.status === 'Dicairkan Finance')
                      .reduce((s, c) => s + c.totalRupiah, 0)
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Segmented Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-zinc-200 bg-white p-1.5 dark:border-zinc-800 dark:bg-zinc-900">
          {canPlay && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('missions')}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'missions'
                    ? 'bg-zinc-950 text-white dark:bg-brand-500 dark:text-zinc-950'
                    : 'text-slate-600 hover:bg-zinc-100 dark:text-slate-300 dark:hover:bg-zinc-800'
                }`}
              >
                <Target className="h-3.5 w-3.5" />
                Misi Otomatis &amp; Riwayat Poin
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('cashback')}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'cashback'
                    ? 'bg-zinc-950 text-white dark:bg-brand-500 dark:text-zinc-950'
                    : 'text-slate-600 hover:bg-zinc-100 dark:text-slate-300 dark:hover:bg-zinc-800'
                }`}
              >
                <Coins className="h-3.5 w-3.5" />
                Tukar Cashback KPI
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('leaderboard')}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'leaderboard'
                ? 'bg-zinc-950 text-white dark:bg-brand-500 dark:text-zinc-950'
                : 'text-slate-600 hover:bg-zinc-100 dark:text-slate-300 dark:hover:bg-zinc-800'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            Papan Peringkat Tim
          </button>

          {(canApproveOwner || canDisburseFinance) && (
            <button
              type="button"
              onClick={() => setActiveTab('approvals')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'approvals'
                  ? 'bg-zinc-950 text-white dark:bg-brand-500 dark:text-zinc-950'
                  : 'text-slate-600 hover:bg-zinc-100 dark:text-slate-300 dark:hover:bg-zinc-800'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Persetujuan &amp; Pencairan Cashback (
              {pendingOwnerClaims.length + pendingFinanceClaims.length})
            </button>
          )}

          {canConfigure && (
            <button
              type="button"
              onClick={() => {
                setDraftConfig(config);
                setConfigSavedNotice(false);
                setActiveTab('settings');
              }}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'settings'
                  ? 'bg-zinc-950 text-white dark:bg-brand-500 dark:text-zinc-950'
                  : 'text-slate-600 hover:bg-zinc-100 dark:text-slate-300 dark:hover:bg-zinc-800'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" />
              Pengaturan Misi &amp; Kurs
            </button>
          )}
        </div>

        {/* TAB 1: MISI OTOMATIS & RIWAYAT POIN */}
        {activeTab === 'missions' && (
          <div className="space-y-5">
            {!config.isEnabled && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300">
                Program Arena Misi KPI sedang dijeda sementara oleh Admin / Owner.
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {config.rules.map((rule) => {
                const stats = missionCounts.get(rule.key) ?? { today: 0, month: 0, totalPoints: 0 };
                const eligible = rule.eligibleRoles.includes(
                  currentUser.role as 'staff_admin' | 'technician'
                );
                return (
                  <div
                    key={rule.key}
                    className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>Misi Otomatis · {rule.isActive && eligible ? 'Aktif' : 'Nonaktif'}</span>
                        <span className="font-mono font-bold tabular-nums text-brand-700 dark:text-brand-400">
                          +{rule.points} Poin
                        </span>
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                        {rule.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {rule.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
                      <span className="text-slate-500 dark:text-slate-400">
                        Hari ini: <strong className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">{stats.today}</strong> · Bulan ini:{' '}
                        <strong className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">{stats.month}</strong>
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatCurrencyIdr(rule.points * config.rupiahPerPoint)}/tugas
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Point Ledger */}
            <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  <History className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  Buku Besar Perolehan &amp; Penukaran Poin Saya
                </div>
                <span className="text-xs text-slate-500 tabular-nums">
                  {userWallet.myTxs.length} mutasi poin
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-medium">Waktu</th>
                      <th className="px-4 py-3 font-medium">Referensi Dokumen</th>
                      <th className="px-4 py-3 font-medium">Aktivitas Misi</th>
                      <th className="px-4 py-3 text-right font-medium">Mutasi Poin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {userWallet.myTxs.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-10 text-center text-xs text-slate-500">
                          Belum ada mutasi poin. Buat Quotation (QTN), Invoice, atau tuntaskan Tiket Helpdesk untuk mendapatkan poin pertama Anda!
                        </td>
                      </tr>
                    ) : (
                      userWallet.myTxs.map((tx) => (
                        <tr key={tx.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                          <td className="px-4 py-3 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {formatDateTimeShort(tx.createdAt)}
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold text-brand-700 dark:text-brand-400">
                            {tx.referenceNumber}
                          </td>
                          <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                            {tx.title}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-mono font-bold tabular-nums ${
                              tx.pointsDelta >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {tx.pointsDelta >= 0 ? `+${tx.pointsDelta}` : tx.pointsDelta} pts
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: LOKET TUKAR CASHBACK KPI (PLAYER) */}
        {activeTab === 'cashback' && canPlay && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!canSubmitRedeem) return;
                onRedeemCashback(effectiveRedeemPoints, redeemNote.trim());
                setRedeemNote('');
              }}
              className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-5 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Loket Penukaran Cashback KPI
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Kurs aktif: <strong>1 Poin = {formatCurrencyIdr(config.rupiahPerPoint)}</strong> · Minimum penukaran{' '}
                  <strong className="font-mono tabular-nums">{config.minRedeemPoints} poin</strong>.
                </p>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
                <div className="text-xs text-slate-500 dark:text-slate-400">Saldo Siap Tukar</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-brand-700 dark:text-brand-400">
                  {userWallet.availablePoints} Poin
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                  Setara {formatCurrencyIdr(userWallet.availablePoints * config.rupiahPerPoint)}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Jumlah Poin yang Ditukar *
                </label>
                <input
                  type="number"
                  min={config.minRedeemPoints}
                  max={Math.max(config.minRedeemPoints, userWallet.availablePoints)}
                  step={1}
                  value={effectiveRedeemPoints}
                  onChange={(e) => setRedeemPoints(Number(e.target.value) || config.minRedeemPoints)}
                  disabled={userWallet.availablePoints < config.minRedeemPoints}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm font-semibold text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs dark:border-emerald-800/60 dark:bg-emerald-950/30">
                <span className="font-medium text-emerald-900 dark:text-emerald-200">
                  Estimasi Bonus KPI Diterima
                </span>
                <span className="font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {formatCurrencyIdr(effectiveRedeemPoints * config.rupiahPerPoint)}
                </span>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Catatan Klaim (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={redeemNote}
                  onChange={(e) => setRedeemNote(e.target.value)}
                  placeholder="Misal: Klaim bonus QTN & tiket periode bulan ini..."
                  className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                />
              </div>

              <button
                type="submit"
                disabled={!canSubmitRedeem}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Wallet className="h-4 w-4" />
                {userWallet.availablePoints < config.minRedeemPoints
                  ? `Butuh Minimal ${config.minRedeemPoints} Poin untuk Klaim`
                  : 'Ajukan Cashback Bonus KPI'}
              </button>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Klaim diproses 2 tahap: Persetujuan Owner lalu Pencairan oleh Divisi Finance.
              </p>
            </form>

            {/* Player Claim History */}
            <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Riwayat Pengajuan Cashback Saya
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-medium">No. Klaim &amp; Tgl</th>
                      <th className="px-4 py-3 font-medium">Poin</th>
                      <th className="px-4 py-3 font-medium">Nominal Bonus</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {visibleClaims.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-10 text-center text-xs text-slate-500">
                          Belum ada pengajuan cashback KPI.
                        </td>
                      </tr>
                    ) : (
                      visibleClaims.map((c) => (
                        <tr key={c.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                          <td className="px-4 py-3">
                            <div className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                              {c.claimNumber}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {formatDateTimeShort(c.createdAt)}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {c.pointsRedeemed} pts
                          </td>
                          <td className="px-4 py-3 font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {formatCurrencyIdr(c.totalRupiah)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                                c.status === 'Dicairkan Finance'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : c.status === 'Disetujui Owner'
                                    ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-300'
                                    : c.status === 'Ditolak'
                                      ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300'
                                      : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300'
                              }`}
                            >
                              {c.status}
                            </span>
                            {(c.ownerNote || c.financeNote) && (
                              <div className="mt-1 text-[11px] text-slate-500">
                                {c.financeNote || c.ownerNote}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: LEADERBOARD TIM */}
        {activeTab === 'leaderboard' && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Papan Peringkat Produktivitas Tim (Staff Admin &amp; Teknisi) · Bulan {currentMonth}
                </h2>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Peringkat</th>
                    <th className="px-4 py-3 font-medium">Pemain &amp; Role</th>
                    <th className="px-4 py-3 text-center font-medium">QTN</th>
                    <th className="px-4 py-3 text-center font-medium">Invoice</th>
                    <th className="px-4 py-3 text-center font-medium">Tiket Selesai</th>
                    <th className="px-4 py-3 text-right font-medium">Poin Bulan Ini</th>
                    <th className="px-4 py-3 text-right font-medium">Total Nilai KPI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {leaderboard.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-xs text-slate-500">
                        Belum ada perolehan poin bulan ini. Poin akan otomatis masuk saat Staff Admin atau Teknisi membuat QTN, Invoice, atau menyelesaikan Tiket.
                      </td>
                    </tr>
                  ) : (
                    leaderboard.map((row, idx) => {
                      const tier = getRankTier(row.totalPoints);
                      return (
                        <tr
                          key={row.userId}
                          className={`${
                            row.userId === currentUser.id
                              ? 'bg-brand-50/60 dark:bg-brand-500/10'
                              : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                          }`}
                        >
                          <td className="px-4 py-3 font-mono font-bold text-zinc-900 dark:text-zinc-100">
                            <span className="inline-flex items-center gap-1.5">
                              {idx === 0 && <Award className="h-4 w-4 text-brand-500" />}
                              #{idx + 1}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {row.userName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {USER_ROLE_LABELS[row.userRole]} · {tier.name}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center font-mono tabular-nums">{row.qtnCount}</td>
                          <td className="px-4 py-3 text-center font-mono tabular-nums">{row.invCount}</td>
                          <td className="px-4 py-3 text-center font-mono tabular-nums">{row.tktCount}</td>
                          <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-brand-700 dark:text-brand-400">
                            +{row.monthPoints} pts
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {formatCurrencyIdr(row.totalPoints * config.rupiahPerPoint)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: PERSETUJUAN & PENCAIRAN CASHBACK (OWNER & FINANCE) */}
        {activeTab === 'approvals' && (canApproveOwner || canDisburseFinance) && (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-col gap-1 border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Antrean Persetujuan &amp; Pencairan Cashback Bonus KPI
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Tahap 1: Verifikasi &amp; Persetujuan Owner · Tahap 2: Pencairan oleh Divisi Finance (otomatis tercatat di Kas Keluar Finance &amp; Slip Gaji).
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">No. Klaim &amp; Karyawan</th>
                    <th className="px-4 py-3 font-medium">Poin &amp; Nilai</th>
                    <th className="px-4 py-3 font-medium">Catatan</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">Aksi Persetujuan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {visibleClaims.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center text-xs text-slate-500">
                        Belum ada klaim cashback bonus KPI yang masuk.
                      </td>
                    </tr>
                  ) : (
                    visibleClaims.map((claim) => {
                      const noteVal = reviewNotes[claim.id] ?? '';
                      return (
                        <tr key={claim.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                          <td className="px-4 py-3">
                            <div className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                              {claim.claimNumber}
                            </div>
                            <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {claim.userName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {USER_ROLE_LABELS[claim.userRole]} · {formatDateTimeShort(claim.createdAt)}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-mono font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                              {claim.pointsRedeemed} poin
                            </div>
                            <div className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                              {formatCurrencyIdr(claim.totalRupiah)}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            <div>{claim.note || '-'}</div>
                            {claim.ownerReviewedBy && (
                              <div className="mt-1 text-[11px] text-slate-500">
                                Owner: {claim.ownerReviewedBy} ({claim.ownerNote || 'OK'})
                              </div>
                            )}
                            {claim.financeDisbursedBy && (
                              <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                                Finance: {claim.financeDisbursedBy} ({claim.financeNote || 'Cair'})
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                                claim.status === 'Dicairkan Finance'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : claim.status === 'Disetujui Owner'
                                    ? 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-300'
                                    : claim.status === 'Ditolak'
                                      ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300'
                                      : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300'
                              }`}
                            >
                              {claim.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {claim.status === 'Menunggu Owner' && canApproveOwner ? (
                              <div className="flex flex-col items-end gap-1.5">
                                <input
                                  type="text"
                                  value={noteVal}
                                  onChange={(e) =>
                                    setReviewNotes((prev) => ({ ...prev, [claim.id]: e.target.value }))
                                  }
                                  placeholder="Catatan review (opsional)..."
                                  className="h-7 w-44 rounded-lg border border-zinc-200 bg-white px-2 text-[11px] dark:border-zinc-700 dark:bg-zinc-950"
                                />
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOwnerReviewClaim(claim.id, 'approve', noteVal || 'Disetujui Owner')
                                    }
                                    className="inline-flex h-7 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                  >
                                    <CheckCircle2 className="h-3 w-3" />
                                    Setujui Owner
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOwnerReviewClaim(
                                        claim.id,
                                        'reject',
                                        noteVal || 'Ditolak oleh Owner'
                                      )
                                    }
                                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-[11px] font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/40"
                                  >
                                    <XCircle className="h-3 w-3" />
                                    Tolak
                                  </button>
                                </div>
                              </div>
                            ) : claim.status === 'Disetujui Owner' && canDisburseFinance ? (
                              <div className="flex flex-col items-end gap-1.5">
                                {accounts.some((a) => a.isActive) && (
                                  <select
                                    value={disburseAccountIds[claim.id] ?? defaultDisburseAccountId}
                                    onChange={(e) =>
                                      setDisburseAccountIds((prev) => ({
                                        ...prev,
                                        [claim.id]: e.target.value,
                                      }))
                                    }
                                    className="h-7 w-44 rounded-lg border border-zinc-200 bg-white px-2 text-[11px] dark:border-zinc-700 dark:bg-zinc-950"
                                  >
                                    {accounts
                                      .filter((a) => a.isActive)
                                      .map((acc) => (
                                        <option key={acc.id} value={acc.id}>
                                          {acc.name}
                                        </option>
                                      ))}
                                  </select>
                                )}
                                <input
                                  type="text"
                                  value={noteVal}
                                  onChange={(e) =>
                                    setReviewNotes((prev) => ({ ...prev, [claim.id]: e.target.value }))
                                  }
                                  placeholder="Ref transfer / catatan..."
                                  className="h-7 w-44 rounded-lg border border-zinc-200 bg-white px-2 text-[11px] dark:border-zinc-700 dark:bg-zinc-950"
                                />
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onFinanceDisburseClaim(
                                        claim.id,
                                        'disburse',
                                        noteVal || 'Dicairkan Finance ke Bonus KPI',
                                        (disburseAccountIds[claim.id] ?? defaultDisburseAccountId) || null
                                      )
                                    }
                                    className="inline-flex h-7 items-center gap-1 rounded-lg bg-brand-500 px-2.5 text-[11px] font-semibold text-zinc-950 hover:bg-brand-600"
                                  >
                                    <Wallet className="h-3 w-3" />
                                    Cairkan Bonus
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onFinanceDisburseClaim(
                                        claim.id,
                                        'reject',
                                        noteVal || 'Ditolak oleh Finance'
                                      )
                                    }
                                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-[11px] font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/40"
                                  >
                                    <XCircle className="h-3 w-3" />
                                    Tolak
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-500">
                                {claim.status === 'Menunggu Owner'
                                  ? 'Menunggu review Owner'
                                  : claim.status === 'Disetujui Owner'
                                    ? 'Menunggu pencairan Finance'
                                    : 'Selesai diproses'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: PENGATURAN MISI & KURS (ADMIN ONLY) */}
        {activeTab === 'settings' && canConfigure && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSaveConfig(draftConfig);
              setConfigSavedNotice(true);
            }}
            className="space-y-5 rounded-2xl border border-zinc-200/90 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Konfigurasi Misi Otomatis &amp; Nilai Cashback KPI
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Atur nilai konversi poin ke Rupiah serta poin otomatis per jenis tugas.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={draftConfig.isEnabled}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, isEnabled: e.target.checked }))
                  }
                  className="h-4 w-4 rounded accent-brand-500"
                />
                Program Game KPI Aktif
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Nilai Cashback per 1 Poin (Rp)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={draftConfig.rupiahPerPoint}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      rupiahPerPoint: Math.max(1000, Number(e.target.value) || 1000),
                    }))
                  }
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Batas Minimal Tukar Poin
                </label>
                <input
                  type="number"
                  min={1}
                  value={draftConfig.minRedeemPoints}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      minRedeemPoints: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-950/60"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Daftar Aturan Tugas Otomatis
              </div>
              {draftConfig.rules.map((rule, idx) => (
                <div
                  key={rule.key}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-950/50"
                >
                  <div>
                    <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {rule.title}
                    </div>
                    <div className="text-xs text-slate-500">{rule.description}</div>
                  </div>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <span>Poin:</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={rule.points}
                        onChange={(e) => {
                          const val = Math.max(1, Number(e.target.value) || 1);
                          setDraftConfig((prev) => ({
                            ...prev,
                            rules: prev.rules.map((r, i) => (i === idx ? { ...r, points: val } : r)),
                          }));
                        }}
                        className="h-9 w-20 rounded-lg border border-zinc-200 bg-white px-2.5 font-mono text-xs font-semibold dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium">
                      <input
                        type="checkbox"
                        checked={rule.isActive}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setDraftConfig((prev) => ({
                            ...prev,
                            rules: prev.rules.map((r, i) =>
                              i === idx ? { ...r, isActive: checked } : r
                            ),
                          }));
                        }}
                        className="h-4 w-4 rounded accent-brand-500"
                      />
                      Aktif
                    </label>
                  </div>
                </div>
              ))}
            </div>

            {configSavedNotice && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-300">
                Pengaturan Arena Misi KPI berhasil disimpan.
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-500 px-5 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                Simpan Pengaturan Misi
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
