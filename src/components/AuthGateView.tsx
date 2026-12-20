import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  Globe,
  Headphones,
  Layers,
  LayoutGrid,
  Lock,
  Mail,
  Moon,
  Phone,
  Settings,
  ShieldCheck,
  Sun,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import type { AuthUser } from '../types/auth';
import {
  bootstrapAdminAccount,
  fetchAuthStatus,
  loginWithPassword,
  submitPublicClientRegistration,
  verifyTwoFactorLogin,
} from '../utils/authClient';
import { LanguageSwitcher, useI18n } from '../utils/i18n';

const REMEMBER_EMAIL_KEY = 'aiva_skt_remembered_email';

interface AuthGateViewProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAuthenticated: (user: AuthUser, options?: { isFreshBootstrap?: boolean }) => void;
}

const ECOSYSTEM_NODES = [
  {
    id: 'project',
    labelId: 'Manajemen Proyek',
    labelEn: 'Project Management',
    icon: Briefcase,
    cx: 245,
    cy: 46,
    left: '50%',
    top: '13.5%',
  },
  {
    id: 'integration',
    labelId: 'Integrasi Sistem',
    labelEn: 'System Integration',
    icon: LayoutGrid,
    cx: 105,
    cy: 78,
    left: '21.4%',
    top: '22.9%',
  },
  {
    id: 'helpdesk',
    labelId: 'IT Service & Helpdesk',
    labelEn: 'IT Service & Helpdesk',
    icon: Headphones,
    cx: 385,
    cy: 78,
    left: '78.6%',
    top: '22.9%',
  },
  {
    id: 'operations',
    labelId: 'Operasional & Layanan',
    labelEn: 'Operations & Service',
    icon: Settings,
    cx: 66,
    cy: 178,
    left: '13.5%',
    top: '52.4%',
  },
  {
    id: 'assets',
    labelId: 'Aset & Inventaris',
    labelEn: 'Assets & Inventory',
    icon: Layers,
    cx: 424,
    cy: 178,
    left: '86.5%',
    top: '52.4%',
  },
  {
    id: 'finance',
    labelId: 'Finance & Billing',
    labelEn: 'Finance & Billing',
    icon: BarChart3,
    cx: 126,
    cy: 280,
    left: '25.7%',
    top: '82.4%',
  },
  {
    id: 'hris',
    labelId: 'Tim & HR',
    labelEn: 'Team & HR',
    icon: Users,
    cx: 364,
    cy: 280,
    left: '74.3%',
    top: '82.4%',
  },
] as const;

const SKY_STARS = [
  { x: 90, y: 54, r: 1.4, gold: false, delay: '0s' },
  { x: 185, y: 112, r: 1.8, gold: true, delay: '0.9s' },
  { x: 295, y: 42, r: 1.2, gold: false, delay: '1.8s' },
  { x: 420, y: 92, r: 1.9, gold: true, delay: '0.4s' },
  { x: 540, y: 60, r: 1.3, gold: false, delay: '2.3s' },
  { x: 660, y: 128, r: 1.7, gold: true, delay: '1.2s' },
  { x: 785, y: 48, r: 1.4, gold: false, delay: '2.8s' },
  { x: 910, y: 108, r: 2.0, gold: true, delay: '0.7s' },
  { x: 1045, y: 66, r: 1.3, gold: false, delay: '1.5s' },
  { x: 1170, y: 138, r: 1.8, gold: true, delay: '2.1s' },
  { x: 1295, y: 58, r: 1.5, gold: false, delay: '0.3s' },
  { x: 1385, y: 116, r: 1.7, gold: true, delay: '1.9s' },
  { x: 145, y: 210, r: 1.2, gold: false, delay: '1.1s' },
  { x: 515, y: 195, r: 1.6, gold: true, delay: '2.5s' },
  { x: 845, y: 188, r: 1.3, gold: false, delay: '0.6s' },
  { x: 1120, y: 218, r: 1.6, gold: true, delay: '1.7s' },
  { x: 1340, y: 205, r: 1.2, gold: false, delay: '2.9s' },
] as const;

const GLOBAL_HUBS = [
  { x: 185, y: 112 },
  { x: 420, y: 92 },
  { x: 660, y: 128 },
  { x: 910, y: 108 },
  { x: 1170, y: 138 },
  { x: 1385, y: 116 },
  { x: 515, y: 195 },
  { x: 845, y: 188 },
  { x: 1120, y: 218 },
] as const;

const SERVICE_INTEREST_OPTIONS_ID = [
  'Managed IT & Maintenance Perusahaan',
  'Pengadaan Hardware / Software & Lisensi',
  'Perbaikan, Upgrade & Pemeliharaan Perangkat',
  'Infrastruktur Jaringan, Server & Cloud',
  'Konsultasi & Implementasi Sistem IT',
] as const;

const SERVICE_INTEREST_OPTIONS_EN = [
  'Enterprise Managed IT & Maintenance',
  'Hardware / Software & License Procurement',
  'Device Repair, Upgrade & Maintenance',
  'Network, Server & Cloud Infrastructure',
  'IT Consulting & System Implementation',
] as const;

export function AuthGateView({
  theme,
  onToggleTheme,
  onAuthenticated,
}: AuthGateViewProps) {
  const { isEn, t } = useI18n();
  const serviceOptions = isEn ? SERVICE_INTEREST_OPTIONS_EN : SERVICE_INTEREST_OPTIONS_ID;

  const [loadingStatus, setLoadingStatus] = useState(true);
  const [initialized, setInitialized] = useState(true);
  const [adminPasscodeRequired, setAdminPasscodeRequired] = useState(false);
  const [cardMode, setCardMode] = useState<'login' | 'register'>('login');

  // Login / Admin Bootstrap State
  const [name, setName] = useState('');
  const [email, setEmail] = useState(() => {
    try {
      return window.localStorage.getItem(REMEMBER_EMAIL_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem(REMEMBER_EMAIL_KEY));
    } catch {
      return false;
    }
  });
  const [password, setPassword] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<{
    token: string;
    email: string;
    name: string;
  } | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [useRecoveryMode, setUseRecoveryMode] = useState(false);

  // Public Customer Registration Form State
  const [regCustomerType, setRegCustomerType] = useState<'Perusahaan' | 'Individu'>('Perusahaan');
  const [regEntityName, setRegEntityName] = useState('');
  const [regIndustry, setRegIndustry] = useState('');
  const [regPicName, setRegPicName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regService, setRegService] = useState<string>(SERVICE_INTEREST_OPTIONS_ID[0]);
  const [regNotes, setRegNotes] = useState('');
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState<{
    registrationNumber: string;
    customerType: 'Perusahaan' | 'Individu';
    entityName: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetchAuthStatus()
      .then((res) => {
        if (!active) return;
        setInitialized(res.initialized);
        setAdminPasscodeRequired(res.adminPasscodeConfigured);
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg(
          t(
            'Gagal menghubungi server autentikasi. Pastikan server berjalan.',
            'Failed to reach authentication server. Please verify the server is running.'
          )
        );
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    const normalizedEmail = email.trim();
    try {
      if (rememberMe && normalizedEmail) {
        window.localStorage.setItem(REMEMBER_EMAIL_KEY, normalizedEmail);
      } else {
        window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
    } catch {
      // Ignore storage failures in restricted iframe contexts
    }

    try {
      if (!initialized) {
        const res = await bootstrapAdminAccount({
          name: name.trim(),
          email: normalizedEmail,
          password,
          adminPasscode: adminPasscodeRequired ? adminPasscode : undefined,
        });
        try {
          window.localStorage.removeItem('vaultaset_rdm_data_v1');
        } catch {
          // Ignore storage failures
        }
        onAuthenticated(res.user, { isFreshBootstrap: true });
      } else {
        const res = await loginWithPassword({
          email: normalizedEmail,
          password,
        });
        if (res.requiresTwoFactor && res.challengeToken) {
          setTwoFactorChallenge({
            token: res.challengeToken,
            email: res.challengeUser?.email || normalizedEmail,
            name: res.challengeUser?.name || normalizedEmail,
          });
          setTwoFactorCode('');
          setUseRecoveryMode(false);
          return;
        }
        if (res.user) {
          onAuthenticated(res.user);
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t('Gagal masuk ke sistem.', 'Failed to sign in.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleTwoFactorSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!twoFactorChallenge) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await verifyTwoFactorLogin({
        challengeToken: twoFactorChallenge.token,
        code: twoFactorCode.trim(),
      });
      setTwoFactorChallenge(null);
      setTwoFactorCode('');
      onAuthenticated(res.user);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : t('Kode verifikasi 2FA tidak valid.', 'Invalid 2FA verification code.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSubmitting(true);

    try {
      const result = await submitPublicClientRegistration({
        customerType: regCustomerType,
        entityName: regEntityName.trim(),
        industryOrSector: regIndustry.trim(),
        picName: regCustomerType === 'Individu' ? regEntityName.trim() : regPicName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        city: regCity.trim(),
        address: regAddress.trim(),
        serviceInterest: regService,
        notes: regNotes.trim(),
      });
      setRegSuccess({
        registrationNumber: result.registrationNumber,
        customerType: result.customerType,
        entityName: result.entityName,
      });
    } catch (err) {
      setRegError(
        err instanceof Error
          ? err.message
          : t('Gagal mengirim pendaftaran pelanggan.', 'Failed to submit customer registration.')
      );
    } finally {
      setRegSubmitting(false);
    }
  };

  const resetPublicForm = () => {
    setRegSuccess(null);
    setRegError(null);
    setRegEntityName('');
    setRegIndustry('');
    setRegPicName('');
    setRegEmail('');
    setRegPhone('');
    setRegCity('');
    setRegAddress('');
    setRegNotes('');
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-black text-white">
      {/* Reference Background Artwork + Upper Global Connection Lines & Stars Overlay */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src="/assets/aistudio/image_25c532c0.png"
          alt=""
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/20 to-transparent" />

        {/* Upper Dark Sky: Stars & Global Network Connection Lines */}
        <svg
          viewBox="0 0 1440 420"
          preserveAspectRatio="xMidYMin slice"
          className="absolute inset-x-0 top-0 h-[55%] w-full"
        >
          <defs>
            <linearGradient id="globalArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#e8c21b" stopOpacity="0.08" />
              <stop offset="50%" stopColor="#e8c21b" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#e8c21b" stopOpacity="0.1" />
            </linearGradient>
          </defs>

          {/* Subtle Global Latitude / Longitude Curves */}
          <path
            d="M -60,210 Q 360,40 760,150 T 1500,110"
            fill="none"
            stroke="url(#globalArcGrad)"
            strokeWidth="1.2"
          />
          <path
            d="M 40,110 Q 480,220 910,108 T 1480,170"
            fill="none"
            stroke="#e8c21b"
            strokeOpacity="0.18"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
          <path
            d="M 185,112 Q 420,25 660,128 Q 910,205 1170,138"
            fill="none"
            stroke="#e8c21b"
            strokeOpacity="0.24"
            strokeWidth="1.1"
          />
          <path
            d="M 420,92 L 515,195 L 845,188 L 910,108 L 1120,218 L 1170,138 L 1385,116"
            fill="none"
            stroke="#e8c21b"
            strokeOpacity="0.2"
            strokeWidth="0.9"
            strokeDasharray="2 4"
          />
          <path
            d="M 185,112 L 420,92 L 660,128 L 845,188 L 1120,218"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.1"
            strokeWidth="0.8"
          />

          {/* Twinkling Stars */}
          {SKY_STARS.map((star, idx) => (
            <circle
              key={idx}
              cx={star.x}
              cy={star.y}
              r={star.r}
              fill={star.gold ? '#e8c21b' : '#ffffff'}
              className="animate-aiva-twinkle"
              style={{ animationDelay: star.delay, transformOrigin: `${star.x}px ${star.y}px` }}
            />
          ))}

          {/* Global Network Hub Nodes */}
          {GLOBAL_HUBS.map((hub, idx) => (
            <g key={idx}>
              <circle cx={hub.x} cy={hub.y} r="6.5" fill="none" stroke="#e8c21b" strokeOpacity="0.28" strokeWidth="1" />
              <circle cx={hub.x} cy={hub.y} r="2.3" fill="#e8c21b" fillOpacity="0.8" />
            </g>
          ))}
        </svg>
      </div>

      {/* Top Bar — Full-width alignment */}
      <div className="relative z-10 flex w-full items-center justify-end gap-2.5 px-5 pt-5 sm:px-10 lg:px-14 xl:px-20">
        <LanguageSwitcher variant="dark" />
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/85 px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-brand-500/60 hover:bg-zinc-900 whitespace-nowrap shrink-0"
        >
          {theme === 'light' ? (
            <Moon className="h-3.5 w-3.5 text-brand-500" />
          ) : (
            <Sun className="h-3.5 w-3.5 text-brand-500" />
          )}
          {theme === 'light' ? t('Mode Gelap', 'Dark Mode') : t('Mode Terang', 'Light Mode')}
        </button>
      </div>

      {/* Full-width Split Layout — Balanced 6/6 so Right Card is Centered in Its Half */}
      <div className="relative z-10 my-auto grid w-full grid-cols-1 items-center gap-10 px-5 py-6 sm:px-10 lg:grid-cols-12 lg:gap-10 lg:px-14 xl:px-20">
        {/* Left Column: Brand Hero, Neon-Glow Ecosystem & Contact Info */}
        <div className="flex flex-col justify-between lg:col-span-6">
          <div>
            {/* Brand Lockup — No yellow line below logo */}
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-black p-1.5 shadow-sm">
                <img
                  src="/assets/aistudio/image_3bcb1cb6.png"
                  alt="Logo AIVA SKT"
                  className="h-full w-full object-contain"
                />
              </span>
              <div className="leading-tight">
                <div className="font-display text-2xl font-bold tracking-tight text-white sm:text-[26px]">
                  AIVA <span className="text-brand-500">SKT</span>
                </div>
                <div className="mt-0.5 text-xs font-medium text-zinc-300">
                  PT. SKT Global Indonesia
                </div>
              </div>
            </div>

            <h1
              className="mt-5 max-w-2xl font-display text-3xl font-bold leading-[1.14] tracking-tight text-white sm:text-4xl xl:text-[40px]"
              style={{ textWrap: 'balance' }}
            >
              {!initialized ? (
                isEn ? (
                  <>
                    System <span className="text-brand-500">Administrator Activation</span>
                  </>
                ) : (
                  <>
                    Aktivasi <span className="text-brand-500">Administrator Sistem</span>
                  </>
                )
              ) : (
                <>
                  Integrated Business{' '}
                  <span className="text-brand-500">Operation System</span>
                </>
              )}
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-[15px]">
              {!initialized
                ? t(
                    'Buat akun Administrator utama terlebih dahulu untuk mengelola operasional IT, aset perangkat, helpdesk, finance, dan kehadiran karyawan PT. SKT Global Indonesia.',
                    'Create the primary Administrator account first to manage IT operations, device assets, helpdesk, finance, and employee attendance for PT. SKT Global Indonesia.'
                  )
                : t(
                    'AIVA SKT adalah sistem terintegrasi untuk mengelola operasional, layanan IT, proyek, keuangan, aset, dan tim perusahaan secara lebih efisien.',
                    'AIVA SKT is an integrated enterprise platform to streamline IT operations, projects, finance, assets, and workforce management.'
                  )}
            </p>

            {/* Desktop / Tablet Connected Ecosystem Map with Neon #E8C21B Card Shadows */}
            <div className="relative mt-6 hidden h-[335px] w-full max-w-[520px] sm:block">
              <svg
                viewBox="0 0 490 340"
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                <defs>
                  <filter id="goldNeonGlow" x="-25%" y="-25%" width="150%" height="150%">
                    <feGaussianBlur stdDeviation="2.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Glowing Golden Orbital Ring */}
                <ellipse
                  cx="245"
                  cy="170"
                  rx="176"
                  ry="118"
                  fill="none"
                  stroke="#e8c21b"
                  strokeOpacity="0.65"
                  strokeWidth="2"
                  filter="url(#goldNeonGlow)"
                />

                {/* Beaded Golden Spoke Lines */}
                {ECOSYSTEM_NODES.map((node) => (
                  <line
                    key={node.id}
                    x1="245"
                    y1="175"
                    x2={node.cx}
                    y2={node.cy}
                    stroke="#e8c21b"
                    strokeOpacity="0.82"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeDasharray="1 7"
                    filter="url(#goldNeonGlow)"
                  />
                ))}
              </svg>

              {/* Central AIVA SKT Glowing Diamond Hub */}
              <div
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: '50%', top: '51.5%' }}
              >
                <div className="relative flex h-[106px] w-[114px] flex-col items-center justify-center rounded-2xl border-2 border-brand-500 bg-zinc-950 px-3 py-2.5 text-center shadow-[0_0_32px_rgba(232,194,27,0.55),0_10px_25px_rgba(0,0,0,0.85)]">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-black p-1.5 ring-1 ring-brand-500/40">
                    <img
                      src="/assets/aistudio/image_3bcb1cb6.png"
                      alt="Hub AIVA SKT"
                      className="h-full w-full object-contain"
                    />
                  </span>
                  <span className="mt-1.5 font-display text-xs font-bold tracking-tight text-white">
                    AIVA <span className="text-brand-500">SKT</span>
                  </span>
                </div>
              </div>

              {/* 7 Surrounding Module Cards with Golden Shadow Glow */}
              {ECOSYSTEM_NODES.map((node) => {
                const Icon = node.icon;
                return (
                  <div
                    key={node.id}
                    className="absolute -translate-x-1/2 -translate-y-1/2"
                    style={{ left: node.left, top: node.top }}
                  >
                    <div className="flex w-[110px] flex-col items-center justify-center rounded-2xl border border-brand-500/90 bg-zinc-950/95 px-2.5 py-2.5 text-center shadow-[0_0_22px_rgba(232,194,27,0.42),0_10px_18px_rgba(0,0,0,0.7)] transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_28px_rgba(232,194,27,0.62)]">
                      <Icon className="h-4.5 w-4.5 text-brand-500" strokeWidth={2} />
                      <span className="mt-1.5 text-[11px] font-semibold leading-tight text-white">
                        {isEn ? node.labelEn : node.labelId}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Compact Module Summary on Small Mobile Viewports */}
            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:hidden">
              {ECOSYSTEM_NODES.slice(0, 6).map((node) => {
                const Icon = node.icon;
                return (
                  <div
                    key={node.id}
                    className="flex items-center gap-2 rounded-xl border border-brand-500/70 bg-zinc-950/90 px-3 py-2 text-xs font-medium text-zinc-100 shadow-[0_0_16px_rgba(232,194,27,0.3)]"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-brand-500" />
                    <span className="truncate">{isEn ? node.labelEn : node.labelId}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Contact Info Under Left Column Layout */}
          <div className="mt-7 w-full max-w-3xl">
            <div className="flex items-center gap-4">
              <span className="inline-flex shrink-0 items-center rounded-full bg-brand-500 px-3.5 py-1 text-xs font-bold tracking-tight text-zinc-950">
                Contact Info
              </span>
              <div className="h-px flex-1 bg-gradient-to-r from-brand-500/85 via-brand-500/35 to-transparent" />
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 xl:gap-0">
              <a
                href="https://wa.me/6285891332179"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-2.5 xl:pr-4"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-500/50 bg-black/85 text-brand-500 shadow-[0_0_12px_rgba(232,194,27,0.2)] transition-colors group-hover:border-brand-400">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
                    <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
                  </svg>
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] font-semibold text-white">WhatsApp</div>
                  <div className="mt-0.5 truncate text-[11px] text-zinc-300 group-hover:text-brand-300">
                    +62 858 9133 2179
                  </div>
                </div>
              </a>

              <a
                href="mailto:cs.admin@skt-global.co.id"
                className="group flex items-center gap-2.5 xl:border-l xl:border-zinc-800/90 xl:px-4"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-500/50 bg-black/85 text-brand-500 shadow-[0_0_12px_rgba(232,194,27,0.2)] transition-colors group-hover:border-brand-400">
                  <Mail className="h-4 w-4" strokeWidth={1.9} />
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] font-semibold text-white">Email</div>
                  <div className="mt-0.5 truncate text-[11px] text-zinc-300 group-hover:text-brand-300">
                    cs.admin@skt-global.co.id
                  </div>
                </div>
              </a>

              <a
                href="https://www.sktgi.com"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-2.5 xl:border-l xl:border-zinc-800/90 xl:px-4"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-500/50 bg-black/85 text-brand-500 shadow-[0_0_12px_rgba(232,194,27,0.2)] transition-colors group-hover:border-brand-400">
                  <Globe className="h-4 w-4" strokeWidth={1.9} />
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] font-semibold text-white">Website</div>
                  <div className="mt-0.5 truncate text-[11px] text-zinc-300 group-hover:text-brand-300">
                    www.sktgi.com
                  </div>
                </div>
              </a>

              <a
                href="https://www.instagram.com/sktglobalindonesia/"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-2.5 xl:border-l xl:border-zinc-800/90 xl:pl-4"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-500/50 bg-black/85 text-brand-500 shadow-[0_0_12px_rgba(232,194,27,0.2)] transition-colors group-hover:border-brand-400">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] font-semibold text-white">Instagram</div>
                  <div className="mt-0.5 truncate text-[11px] text-zinc-300 group-hover:text-brand-300">
                    @sktglobalindonesia
                  </div>
                </div>
              </a>
            </div>
          </div>
        </div>

        {/* Right Column: Centered Card Zone (Not Pinned to Far Right) */}
        <div className="flex items-center justify-center lg:col-span-6">
          {cardMode === 'register' && initialized ? (
            /* Public New Customer Registration Form (Perusahaan / Individu) */
            <div className="w-full max-w-[500px] rounded-3xl border border-zinc-200/90 bg-white p-6 text-zinc-900 shadow-[0_24px_60px_rgba(0,0,0,0.5)] sm:p-8 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCardMode('login');
                    setRegError(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-slate-300 dark:hover:bg-zinc-800"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {t('Kembali ke Login', 'Back to Login')}
                </button>
                <span className="text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                  {t('Formulir Publik', 'Public Form')}
                </span>
              </div>

              {regSuccess ? (
                <div className="mt-5 space-y-4 py-4 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-600 dark:text-brand-400">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold text-zinc-950 dark:text-white">
                      {t('Pendaftaran Pelanggan Terkirim', 'Customer Registration Submitted')}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {isEn ? (
                        <>
                          Thank you, registration data for{' '}
                          <strong className="text-zinc-900 dark:text-zinc-100">{regSuccess.entityName}</strong> (
                          {regSuccess.customerType === 'Perusahaan' ? 'Company' : 'Individual'}) has been received by{' '}
                          <strong className="text-zinc-900 dark:text-zinc-100">PT. SKT Global Indonesia</strong>.
                        </>
                      ) : (
                        <>
                          Terima kasih, data pendaftaran{' '}
                          <strong className="text-zinc-900 dark:text-zinc-100">{regSuccess.entityName}</strong> ({regSuccess.customerType}) telah diterima oleh tim{' '}
                          <strong className="text-zinc-900 dark:text-zinc-100">PT. SKT Global Indonesia</strong>.
                        </>
                      )}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-brand-300/70 bg-brand-50 px-4 py-3 text-xs dark:border-brand-800/60 dark:bg-brand-950/40">
                    <div className="text-slate-600 dark:text-slate-400">
                      {t('Nomor Referensi Pendaftaran', 'Registration Reference Number')}
                    </div>
                    <div className="mt-0.5 font-mono text-base font-bold text-zinc-950 dark:text-brand-300">
                      {regSuccess.registrationNumber}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => {
                        resetPublicForm();
                        setCardMode('login');
                      }}
                      className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600"
                    >
                      {t('Kembali ke Halaman Login', 'Back to Login Page')}
                    </button>
                    <button
                      type="button"
                      onClick={resetPublicForm}
                      className="inline-flex h-10 items-center justify-center rounded-xl border border-zinc-200 px-4 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      {t('Daftar Lagi', 'Register Another')}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRegisterSubmit} className="mt-4 space-y-3.5">
                  <div className="flex flex-col items-center text-center">
                    <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-black p-2 shadow-sm">
                      <img
                        src="/assets/aistudio/image_3bcb1cb6.png"
                        alt="Logo AIVA SKT"
                        className="h-full w-full object-contain"
                      />
                    </span>
                    <h2 className="mt-2.5 font-display text-xl font-bold tracking-tight text-zinc-950 dark:text-white">
                      {t('Pendaftaran Pelanggan Baru', 'New Customer Registration')}
                    </h2>
                    <p className="mt-0.5 max-w-[360px] text-xs text-slate-600 dark:text-slate-400">
                      {t(
                        'Lengkapi data perusahaan atau individu untuk aktivasi layanan & pembuatan akun Portal Klien.',
                        'Complete company or individual details to activate services & provision your Client Portal account.'
                      )}
                    </p>
                  </div>

                  {/* Customer Type Toggle */}
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800/80">
                    <button
                      type="button"
                      onClick={() => setRegCustomerType('Perusahaan')}
                      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        regCustomerType === 'Perusahaan'
                          ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-900 dark:text-brand-400'
                          : 'text-slate-600 hover:text-zinc-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      <Building2 className="h-3.5 w-3.5" />
                      {t('Perusahaan', 'Company')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegCustomerType('Individu')}
                      className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        regCustomerType === 'Individu'
                          ? 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-900 dark:text-brand-400'
                          : 'text-slate-600 hover:text-zinc-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      <User className="h-3.5 w-3.5" />
                      {t('Individu', 'Individual')}
                    </button>
                  </div>

                  {regError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                    >
                      {regError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className={regCustomerType === 'Perusahaan' ? '' : 'sm:col-span-2'}>
                      <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        {regCustomerType === 'Perusahaan'
                          ? t('Nama Perusahaan *', 'Company Name *')
                          : t('Nama Lengkap *', 'Full Name *')}
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={regEntityName}
                        onChange={(e) => setRegEntityName(e.target.value)}
                        placeholder={
                          regCustomerType === 'Perusahaan'
                            ? t('Contoh: PT. Maju Bersama', 'e.g. Acme Technologies Ltd.')
                            : t('Contoh: Budi Santoso', 'e.g. John Doe')
                        }
                        className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                    </div>

                    {regCustomerType === 'Perusahaan' && (
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          {t('Bidang Usaha', 'Industry / Sector')}
                        </label>
                        <input
                          type="text"
                          value={regIndustry}
                          onChange={(e) => setRegIndustry(e.target.value)}
                          placeholder={t('Manufaktur / Retail / Klinik', 'Manufacturing / Retail / Healthcare')}
                          className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                        />
                      </div>
                    )}

                    {regCustomerType === 'Perusahaan' && (
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          {t('Nama Penanggung Jawab (PIC) *', 'Person in Charge (PIC) Name *')}
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={regPicName}
                          onChange={(e) => setRegPicName(e.target.value)}
                          placeholder={t(
                            'Nama kontak / manajer IT / operasional',
                            'Contact / IT manager / operations lead name'
                          )}
                          className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                        />
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        {t('Alamat Email *', 'Email Address *')}
                      </label>
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder={t('email@perusahaan.co.id', 'email@company.com')}
                        className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        {t('No. WhatsApp / Telepon *', 'WhatsApp / Phone Number *')}
                      </label>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                        <input
                          type="tel"
                          required
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="0812-xxxx-xxxx"
                          className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-8.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        {t('Kota / Wilayah', 'City / Region')}
                      </label>
                      <input
                        type="text"
                        value={regCity}
                        onChange={(e) => setRegCity(e.target.value)}
                        placeholder="Jakarta / Bandung / Surabaya"
                        className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        {t('Kebutuhan Layanan', 'Service Interest')}
                      </label>
                      <select
                        value={regService}
                        onChange={(e) => setRegService(e.target.value)}
                        className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-2.5 text-xs font-medium text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      >
                        {serviceOptions.map((opt, idx) => (
                          <option key={SERVICE_INTEREST_OPTIONS_ID[idx]} value={SERVICE_INTEREST_OPTIONS_ID[idx]}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        {t('Alamat Lengkap & Catatan Kebutuhan', 'Full Address & Requirement Notes')}
                      </label>
                      <textarea
                        rows={2}
                        value={regAddress ? (regNotes ? `${regAddress} — ${regNotes}` : regAddress) : regNotes}
                        onChange={(e) => {
                          setRegAddress('');
                          setRegNotes(e.target.value);
                        }}
                        placeholder={t(
                          'Tuliskan alamat kantor/lokasi dan ringkasan kebutuhan Anda...',
                          'Enter office/site address and a summary of your needs...'
                        )}
                        className="w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={regSubmitting}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-zinc-950 shadow-sm transition-colors hover:bg-brand-600 disabled:opacity-60"
                  >
                    <span>
                      {regSubmitting
                        ? t('Mengirim Data...', 'Submitting Data...')
                        : t('Kirim Data Pendaftaran', 'Submit Registration')}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}
            </div>
          ) : (
            /* Main Login Card — Centered in Right Column Zone */
            <div className="w-full max-w-[440px] rounded-3xl border border-zinc-200/90 bg-white p-7 text-zinc-900 shadow-[0_24px_60px_rgba(0,0,0,0.5)] sm:p-9 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
              {loadingStatus ? (
                <div className="flex h-72 items-center justify-center text-sm text-slate-600 dark:text-slate-400">
                  {t('Menyiapkan layanan autentikasi...', 'Preparing authentication service...')}
                </div>
              ) : twoFactorChallenge ? (
                <form onSubmit={handleTwoFactorSubmit} className="space-y-4">
                  <div className="flex flex-col items-center text-center">
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-700 dark:text-brand-400">
                      <ShieldCheck className="h-7 w-7" />
                    </span>
                    <h2 className="mt-4 font-display text-xl font-bold tracking-tight text-zinc-950 dark:text-white">
                      {t('Verifikasi Dua Faktor (2FA)', 'Two-Factor Verification')}
                    </h2>
                    <p className="mt-1.5 max-w-[330px] text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {useRecoveryMode
                        ? t(
                            `Masukkan salah satu kode cadangan 8 karakter untuk akun ${twoFactorChallenge.email}.`,
                            `Enter one of your 8-character recovery codes for ${twoFactorChallenge.email}.`
                          )
                        : t(
                            `Masukkan kode 6 digit dari aplikasi Authenticator untuk ${twoFactorChallenge.email}.`,
                            `Enter the 6-digit code from your Authenticator app for ${twoFactorChallenge.email}.`
                          )}
                    </p>
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                    >
                      {errorMsg}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-2fa-code"
                      className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                    >
                      {useRecoveryMode
                        ? t('Kode Cadangan (XXXX-XXXX)', 'Recovery Code (XXXX-XXXX)')
                        : t('Kode Authenticator (6 digit)', 'Authenticator Code (6 digits)')}
                    </label>
                    <input
                      id="auth-2fa-code"
                      type="text"
                      autoFocus
                      required
                      inputMode={useRecoveryMode ? 'text' : 'numeric'}
                      autoComplete="one-time-code"
                      maxLength={useRecoveryMode ? 9 : 6}
                      value={twoFactorCode}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (useRecoveryMode) {
                          setTwoFactorCode(raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 9));
                        } else {
                          setTwoFactorCode(raw.replace(/\D/g, '').slice(0, 6));
                        }
                      }}
                      placeholder={useRecoveryMode ? 'XXXX-XXXX' : '123456'}
                      className="h-12 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 text-center font-mono text-lg font-bold tracking-[0.28em] text-zinc-900 placeholder-zinc-400 transition-colors focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-zinc-950 shadow-sm transition-colors hover:bg-brand-600 disabled:opacity-60"
                  >
                    <span>{submitting ? t('Memverifikasi...', 'Verifying...') : t('Verifikasi & Masuk', 'Verify & Sign In')}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <div className="flex items-center justify-between pt-1 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setTwoFactorChallenge(null);
                        setTwoFactorCode('');
                      }}
                      className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-zinc-900 dark:text-slate-400 dark:hover:text-zinc-100"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      {t('Kembali', 'Back')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setTwoFactorCode('');
                        setUseRecoveryMode((v) => !v);
                      }}
                      className="font-semibold text-brand-700 hover:underline dark:text-brand-400"
                    >
                      {useRecoveryMode
                        ? t('Gunakan Aplikasi Authenticator', 'Use Authenticator App')
                        : t('Gunakan Kode Cadangan', 'Use Recovery Code')}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Stacked Centered Logo (Enlarged) + AIVA SKT + Business Enterprise Platform + Description */}
                  <div className="flex flex-col items-center text-center">
                    <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-black p-2.5 shadow-md ring-1 ring-brand-500/40">
                      <img
                        src="/assets/aistudio/image_3bcb1cb6.png"
                        alt="Logo AIVA SKT"
                        className="h-full w-full object-contain"
                      />
                    </span>

                    <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
                      {!initialized ? (
                        t('Aktivasi Admin Sistem', 'System Admin Activation')
                      ) : (
                        <>
                          AIVA <span className="text-brand-500">SKT</span>
                        </>
                      )}
                    </h2>

                    <div className="mt-0.5 text-xs font-semibold tracking-wide text-zinc-700 dark:text-zinc-300">
                      Business Enterprise Platform
                    </div>

                    <p className="mt-2 max-w-[330px] text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {!initialized
                        ? t(
                            'Buat akun Administrator pertama untuk mengaktifkan sistem dan akses tim.',
                            'Create the first Administrator account to activate the platform and team access.'
                          )
                        : t(
                            'Masuk menggunakan akun terdaftar untuk mengakses layanan dan ruang kerja perusahaan.',
                            'Sign in with your registered account to access enterprise services and workspaces.'
                          )}
                    </p>
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                    >
                      {errorMsg}
                    </div>
                  )}

                  {!initialized && (
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                      >
                        {t('Nama Lengkap Administrator', 'Administrator Full Name')}
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        required
                        minLength={2}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={t('Contoh: Arifin Hidayat', 'e.g. Arifin Hidayat')}
                        className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 dark:focus:bg-zinc-950"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                    >
                      {t('Alamat Email', 'Email Address')}
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                      <input
                        id="auth-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={
                          !initialized
                            ? t('admin@perusahaan.co.id', 'admin@company.com')
                            : t('nama@perusahaan.co.id', 'name@company.com')
                        }
                        className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3.5 pl-10 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 dark:focus:bg-zinc-950"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password"
                      className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                    >
                      {t('Kata Sandi', 'Password')}
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete={!initialized ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t('Minimal 8 karakter', 'Minimum 8 characters')}
                        className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-24 pl-10 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100 dark:focus:bg-zinc-950"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md px-1.5 py-1 text-xs font-medium text-slate-500 transition-colors hover:text-zinc-900 dark:text-slate-400 dark:hover:text-zinc-100"
                      >
                        {showPassword ? t('Sembunyikan', 'Hide') : t('Tampilkan', 'Show')}
                      </button>
                    </div>
                  </div>

                  {initialized && (
                    <div className="flex items-center justify-between pt-0.5 text-xs">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-zinc-700 select-none dark:text-zinc-300">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="h-4 w-4 rounded border-zinc-300 accent-brand-500 dark:border-zinc-700"
                        />
                        {t('Ingat Saya', 'Remember Me')}
                      </label>

                      <button
                        type="button"
                        onClick={() => setShowForgotHelp((v) => !v)}
                        className="font-semibold text-brand-700 hover:underline dark:text-brand-400"
                      >
                        {t('Lupa Kata Sandi?', 'Forgot Password?')}
                      </button>
                    </div>
                  )}

                  {showForgotHelp && initialized && (
                    <div
                      role="status"
                      className="rounded-xl border border-brand-300/70 bg-brand-50 px-3.5 py-2.5 text-xs text-brand-900 dark:border-brand-800/60 dark:bg-brand-950/40 dark:text-brand-200"
                    >
                      {isEn ? (
                        <>
                          To reset your password, please contact the IT Administrator of{' '}
                          <strong className="font-semibold">PT. SKT Global Indonesia</strong> to update your account access.
                        </>
                      ) : (
                        <>
                          Untuk reset kata sandi, silakan hubungi Administrator IT{' '}
                          <strong className="font-semibold">PT. SKT Global Indonesia</strong> agar akses akun Anda diperbarui.
                        </>
                      )}
                    </div>
                  )}

                  {!initialized && adminPasscodeRequired && (
                    <div>
                      <label
                        htmlFor="auth-passcode"
                        className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                      >
                        {t('Passcode Aktivasi Server', 'Server Activation Passcode')}
                      </label>
                      <input
                        id="auth-passcode"
                        type="password"
                        required
                        value={adminPasscode}
                        onChange={(e) => setAdminPasscode(e.target.value)}
                        placeholder={t(
                          'Masukkan ADMIN_PASSCODE dari pengaturan server',
                          'Enter ADMIN_PASSCODE from server settings'
                        )}
                        className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3.5 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                    </div>
                  )}

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 text-sm font-semibold text-zinc-950 shadow-sm transition-colors hover:bg-brand-600 disabled:opacity-60"
                    >
                      <span>
                        {submitting
                          ? t('Memproses...', 'Processing...')
                          : !initialized
                          ? t('Aktifkan & Masuk sebagai Admin', 'Activate & Sign In as Admin')
                          : t('Masuk ke Sistem', 'Sign In')}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </button>

                    {initialized && (
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setCardMode('register');
                        }}
                        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-zinc-50 px-4 text-xs font-semibold text-zinc-800 transition-colors hover:border-brand-500 hover:bg-brand-50/70 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-100 dark:hover:border-brand-500"
                      >
                        <UserPlus className="h-4 w-4 text-brand-700 dark:text-brand-400" />
                        <span>
                          {t(
                            'Daftar Pelanggan Baru (Perusahaan / Individu)',
                            'New Customer Registration (Company / Individual)'
                          )}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Security Assurance Note */}
                  <div className="pt-2 text-center">
                    <div className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-brand-400">
                      <ShieldCheck className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                      <span>{t('Aman & Terpercaya', 'Secure & Trusted')}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {t(
                        'Data Anda terlindungi dengan enkripsi dan kontrol akses terverifikasi.',
                        'Your data is protected with encryption and verified access control.'
                      )}
                    </p>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Full-width Bottom Footer */}
      <div className="relative z-10 w-full px-5 pb-4 text-center text-xs text-zinc-400 sm:px-10 lg:px-14 xl:px-20">
        PT. SKT Global Indonesia · AIVA SKT — Business Enterprise Platform
      </div>
    </div>
  );
}
