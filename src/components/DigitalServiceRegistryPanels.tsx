import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  HardDrive,
  ListChecks,
  Lock,
  Mail,
  Pencil,
  Plus,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  CompanyEntity,
  DIGITAL_PROVISIONING_TEMPLATES,
  DIGITAL_SERVICE_ASSET_TYPES,
  DigitalAssetBillingCycle,
  DigitalAssetSecurityStatus,
  DigitalProvisioningItem,
  DigitalProvisioningPhase,
  DigitalServiceAsset,
  DigitalServiceAssetType,
  ManagedServiceContract,
} from '../types/vault';
import { useI18n } from '../utils/i18n';
import { formatCurrencyIdr } from '../utils/storage';

const ASSET_STATUS_STYLES: Record<DigitalServiceAsset['status'], string> = {
  Aktif:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  'Akan Berakhir':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
  Kedaluwarsa:
    'border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300',
  Dibatalkan:
    'border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-400',
};

const PROVISIONING_PHASES: DigitalProvisioningPhase[] = [
  'Setup & Infrastruktur',
  'DNS & Email Security',
  'Website & SSL',
  'Backup & Monitoring',
  'Serah Terima Klien',
];

function getDaysUntil(dateStr: string): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T23:59:59`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.ceil((target.getTime() - Date.now()) / 86400000);
}

function getSafeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getAnnualizedContractRevenue(contract: ManagedServiceContract): number {
  const fee = Math.max(0, contract.recurringFee || 0);
  switch (contract.billingCycle) {
    case 'Bulanan':
      return fee * 12;
    case 'Triwulan':
      return fee * 4;
    case 'Semester':
      return fee * 2;
    case 'Tahunan':
      return fee;
    case 'Termin Project + Retainer':
      return fee * 12;
  }
}

export function getAnnualizedVendorCost(contract: ManagedServiceContract): number {
  const assetTotal = (contract.digitalAssets || []).reduce((sum, a) => {
    if (a.status === 'Dibatalkan') return sum;
    const cost = Math.max(0, Number(a.vendorCost) || 0);
    if (a.billingCycle === 'Bulanan') return sum + cost * 12;
    if (a.billingCycle === 'Tahunan') return sum + cost;
    return sum; // Sekali Bayar does not inflate recurring annual HPP
  }, 0);
  const manualBase = Math.max(0, Number(contract.vendorCostEstimate) || 0);
  return assetTotal + manualBase;
}

function getAssetTypeIcon(type: DigitalServiceAssetType) {
  switch (type) {
    case 'Domain':
    case 'Website':
    case 'DNS / CDN':
      return Globe;
    case 'Email Server':
      return Mail;
    case 'SSL Certificate':
      return Lock;
    default:
      return Server;
  }
}

/* -------------------------------------------------------------------------- */
/* 1. CONTRACT MARGIN & HPP VENDOR CARD (RBAC: admin / staff_admin / finance) */
/* -------------------------------------------------------------------------- */

interface ContractVendorMarginCardProps {
  contract: ManagedServiceContract;
  canManage: boolean;
  onSaveBaseCost: (annualBaseVendorCost: number) => void;
}

export function ContractVendorMarginCard({
  contract,
  canManage,
  onSaveBaseCost,
}: ContractVendorMarginCardProps) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [draftCost, setDraftCost] = useState(String(contract.vendorCostEstimate ?? 0));

  const annualRevenue = getAnnualizedContractRevenue(contract);
  const annualAssetCost = (contract.digitalAssets || []).reduce((sum, a) => {
    if (a.status === 'Dibatalkan') return sum;
    const c = Math.max(0, Number(a.vendorCost) || 0);
    if (a.billingCycle === 'Bulanan') return sum + c * 12;
    if (a.billingCycle === 'Tahunan') return sum + c;
    return sum;
  }, 0);
  const manualBase = Math.max(0, Number(contract.vendorCostEstimate) || 0);
  const totalAnnualCost = annualAssetCost + manualBase;
  const grossProfit = annualRevenue - totalAnnualCost;
  const marginPct = annualRevenue > 0 ? Math.round((grossProfit / annualRevenue) * 1000) / 10 : 0;

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
          <TrendingUp className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" />
          {t('Estimasi Margin & HPP Provider (Tahunan)', 'Estimated Annual Margin & Vendor Cost')}
        </div>
        {canManage && !editing && (
          <button
            type="button"
            onClick={() => {
              setDraftCost(String(manualBase));
              setEditing(true);
            }}
            className="text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
          >
            {t('Atur HPP Dasar / Tahun', 'Set Base Annual Cost')}
          </button>
        )}
      </div>

      {editing && (
        <form
          className="mt-3 flex flex-wrap items-end gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800"
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = Math.max(0, Number(draftCost) || 0);
            onSaveBaseCost(parsed);
            setEditing(false);
          }}
        >
          <div className="min-w-[200px] flex-1">
            <label className="mb-1 block text-[11px] text-slate-500">
              {t('HPP Dasar Tahunan (di luar item domain/hosting/SSL)', 'Base Annual Vendor Cost (excluding registry items)')}
            </label>
            <input
              type="number"
              min={0}
              step={10000}
              value={draftCost}
              onChange={(e) => setDraftCost(e.target.value)}
              className="h-8 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-mono text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>
          <button
            type="submit"
            className="h-8 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
          >
            {t('Simpan', 'Save')}
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="h-8 rounded-lg border border-zinc-200 px-2.5 text-xs text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300"
          >
            {t('Batal', 'Cancel')}
          </button>
        </form>
      )}

      <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        <div>
          <div className="text-slate-500 dark:text-slate-400">{t('Nilai Kontrak / Thn', 'Annual Revenue')}</div>
          <div className="mt-0.5 font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
            {formatCurrencyIdr(annualRevenue)}
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">{t('Total HPP Vendor / Thn', 'Annual Vendor Cost')}</div>
          <div className="mt-0.5 font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
            {formatCurrencyIdr(totalAnnualCost)}
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">{t('Estimasi Laba Bersih', 'Estimated Profit')}</div>
          <div
            className={`mt-0.5 font-mono font-semibold tabular-nums ${
              grossProfit >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatCurrencyIdr(grossProfit)}
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">Margin</div>
          <div
            className={`mt-0.5 font-mono font-semibold tabular-nums ${
              marginPct >= 30
                ? 'text-emerald-700 dark:text-emerald-400'
                : marginPct >= 0
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {marginPct}%
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. PER-CONTRACT MULTI-ITEM DOMAIN, HOSTING, SSL & EMAIL REGISTRY           */
/* -------------------------------------------------------------------------- */

interface ContractDigitalAssetsPanelProps {
  contract: ManagedServiceContract;
  canEdit: boolean;
  canSeeMargin: boolean;
  onUpdateAssets: (nextAssets: DigitalServiceAsset[]) => void;
}

const EMPTY_FORM: Omit<DigitalServiceAsset, 'id'> = {
  assetType: 'Domain',
  label: '',
  provider: '',
  registrarOrPanelUrl: '',
  expiryDate: '',
  autoRenew: false,
  dnsNameservers: '',
  emailQuotaUsed: undefined,
  emailQuotaTotal: undefined,
  spfDkimDmarcStatus: 'Belum Dicek',
  vendorCost: 0,
  billingCycle: 'Tahunan',
  status: 'Aktif',
  notes: '',
};

export function ContractDigitalAssetsPanel({
  contract,
  canEdit,
  canSeeMargin,
  onUpdateAssets,
}: ContractDigitalAssetsPanelProps) {
  const { t } = useI18n();
  const assets = contract.digitalAssets || [];

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<DigitalServiceAsset, 'id'>>(EMPTY_FORM);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      assetType:
        contract.serviceCategory === 'Email Server Bisnis'
          ? 'Email Server'
          : contract.serviceCategory === 'Website & Enterprise Web'
          ? 'Domain'
          : 'Hosting / VPS',
      expiryDate: contract.endDate || '',
    });
    setFormOpen(true);
  };

  const openEdit = (item: DigitalServiceAsset) => {
    setEditingId(item.id);
    setForm({
      assetType: item.assetType,
      label: item.label,
      provider: item.provider,
      registrarOrPanelUrl: item.registrarOrPanelUrl,
      expiryDate: item.expiryDate,
      autoRenew: item.autoRenew,
      dnsNameservers: item.dnsNameservers,
      emailQuotaUsed: item.emailQuotaUsed,
      emailQuotaTotal: item.emailQuotaTotal,
      spfDkimDmarcStatus: item.spfDkimDmarcStatus || 'Belum Dicek',
      vendorCost: item.vendorCost || 0,
      billingCycle: item.billingCycle,
      status: item.status,
      notes: item.notes,
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.label.trim()) return;

    const days = getDaysUntil(form.expiryDate);
    const derivedStatus: DigitalServiceAsset['status'] =
      form.status === 'Dibatalkan'
        ? 'Dibatalkan'
        : days !== null && days < 0
        ? 'Kedaluwarsa'
        : days !== null && days <= 30
        ? 'Akan Berakhir'
        : 'Aktif';

    const record: DigitalServiceAsset = {
      id: editingId ?? `dig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      assetType: form.assetType,
      label: form.label.trim(),
      provider: form.provider.trim(),
      registrarOrPanelUrl: form.registrarOrPanelUrl.trim(),
      expiryDate: form.expiryDate,
      autoRenew: Boolean(form.autoRenew),
      dnsNameservers: form.dnsNameservers.trim(),
      emailQuotaUsed:
        form.assetType === 'Email Server'
          ? Math.max(0, Number(form.emailQuotaUsed) || 0)
          : undefined,
      emailQuotaTotal:
        form.assetType === 'Email Server'
          ? Math.max(0, Number(form.emailQuotaTotal) || 0)
          : undefined,
      spfDkimDmarcStatus:
        form.assetType === 'Email Server' || form.assetType === 'Domain'
          ? form.spfDkimDmarcStatus || 'Belum Dicek'
          : undefined,
      vendorCost: Math.max(0, Number(form.vendorCost) || 0),
      billingCycle: form.billingCycle,
      status: derivedStatus,
      notes: form.notes.trim(),
    };

    const next = editingId
      ? assets.map((a) => (a.id === editingId ? record : a))
      : [record, ...assets];
    onUpdateAssets(next);
    setFormOpen(false);
    setEditingId(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {t('Registry Domain, Hosting, SSL & Email Server', 'Domain, Hosting, SSL & Email Registry')}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t(
              'Catat seluruh domain, subdomain, VPS, SSL, dan akun email server milik kontrak ini beserta tanggal jatuh tempo & registrar.',
              'Track every domain, VPS, SSL, and email server tied to this contract with expiry dates and registrar details.'
            )}
          </p>
        </div>
        {canEdit && !formOpen && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
          >
            <Plus className="h-3.5 w-3.5" />
            {t('Tambah Item Digital', 'Add Digital Asset')}
          </button>
        )}
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-xl border border-brand-400/50 bg-zinc-50/70 p-4 dark:border-brand-500/40 dark:bg-zinc-950/60"
        >
          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            {editingId
              ? t('Ubah Item Layanan Digital', 'Edit Digital Service Asset')
              : t('Tambah Item Layanan Digital Baru', 'New Digital Service Asset')}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {t('Jenis Layanan', 'Asset Type')}
              </label>
              <select
                value={form.assetType}
                onChange={(e) =>
                  setForm((p) => ({ ...p, assetType: e.target.value as DigitalServiceAssetType }))
                }
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                {DIGITAL_SERVICE_ASSET_TYPES.map((tp) => (
                  <option key={tp} value={tp}>
                    {tp}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {t('Nama Domain / Host / Layanan *', 'Domain / Host / Label *')}
              </label>
              <input
                type="text"
                required
                value={form.label}
                onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
                placeholder="majujaya.co.id / mail.majujaya.co.id"
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {t('Provider / Registrar', 'Provider / Registrar')}
              </label>
              <input
                type="text"
                value={form.provider}
                onChange={(e) => setForm((p) => ({ ...p, provider: e.target.value }))}
                placeholder="Cloudflare / PANDI / IDCloudHost"
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {t('Tanggal Jatuh Tempo', 'Expiry Date')}
              </label>
              <input
                type="date"
                value={form.expiryDate}
                onChange={(e) => setForm((p) => ({ ...p, expiryDate: e.target.value }))}
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs font-mono text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {t('Siklus Biaya Provider', 'Provider Cycle')}
              </label>
              <select
                value={form.billingCycle}
                onChange={(e) =>
                  setForm((p) => ({ ...p, billingCycle: e.target.value as DigitalAssetBillingCycle }))
                }
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="Tahunan">Tahunan</option>
                <option value="Bulanan">Bulanan</option>
                <option value="Sekali Bayar">Sekali Bayar</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {t('Nameserver / DNS / IP Server', 'Nameserver / DNS / Server IP')}
              </label>
              <input
                type="text"
                value={form.dnsNameservers}
                onChange={(e) => setForm((p) => ({ ...p, dnsNameservers: e.target.value }))}
                placeholder="ns1.cloudflare.com, ns2.cloudflare.com / 103.x.x.x"
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs font-mono text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            {canSeeMargin && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  {t('HPP Vendor (Rp)', 'Vendor Cost (Rp)')}
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={form.vendorCost}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, vendorCost: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs font-mono text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
            )}

            {(form.assetType === 'Email Server' || form.assetType === 'Domain') && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  SPF / DKIM / DMARC
                </label>
                <select
                  value={form.spfDkimDmarcStatus || 'Belum Dicek'}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      spfDkimDmarcStatus: e.target.value as DigitalAssetSecurityStatus,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <option value="Belum Dicek">Belum Dicek</option>
                  <option value="Lengkap (Valid)">Lengkap (Valid)</option>
                  <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                </select>
              </div>
            )}

            {form.assetType === 'Email Server' && (
              <>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {t('Mailbox Terpakai', 'Used Mailboxes')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.emailQuotaUsed ?? 0}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, emailQuotaUsed: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs font-mono text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {t('Total Kuota Mailbox', 'Total Mailbox Quota')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.emailQuotaTotal ?? 0}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, emailQuotaTotal: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs font-mono text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {t('URL Panel / Registrar (https://...)', 'Panel / Registrar URL (https://...)')}
              </label>
              <input
                type="url"
                value={form.registrarOrPanelUrl}
                onChange={(e) => setForm((p) => ({ ...p, registrarOrPanelUrl: e.target.value }))}
                placeholder="https://dash.cloudflare.com"
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="flex items-end pb-1">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={form.autoRenew}
                  onChange={(e) => setForm((p) => ({ ...p, autoRenew: e.target.checked }))}
                />
                {t('Perpanjangan Otomatis (Auto-Renew)', 'Auto-Renew Active')}
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
              {t('Catatan Teknis', 'Technical Notes')}
            </label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder={t('Contoh: Registrasi domain atas nama PT SKT, EPP di brankas Vault', 'e.g. Registered under SKT, EPP stored in Vault')}
              className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300"
            >
              {t('Batal', 'Cancel')}
            </button>
            <button
              type="submit"
              className="h-9 rounded-xl bg-zinc-950 px-4 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-brand-500 dark:text-zinc-950 dark:hover:bg-brand-600"
            >
              {editingId ? t('Simpan Perubahan', 'Save Changes') : t('Tambahkan', 'Add Item')}
            </button>
          </div>
        </form>
      )}

      {assets.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 p-6 text-center text-xs text-slate-500 dark:border-zinc-800 dark:text-slate-400">
          {t(
            'Belum ada item Domain, Hosting, SSL, Website, atau Email Server yang didaftarkan pada kontrak ini.',
            'No Domain, Hosting, SSL, Website, or Email Server items registered on this contract yet.'
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {assets.map((item) => {
            const Icon = getAssetTypeIcon(item.assetType);
            const days = getDaysUntil(item.expiryDate);
            const safeUrl = getSafeExternalUrl(item.registrarOrPanelUrl);
            const hasQuota =
              item.assetType === 'Email Server' && (item.emailQuotaTotal ?? 0) > 0;
            const quotaPct = hasQuota
              ? Math.min(
                  100,
                  Math.round(((item.emailQuotaUsed ?? 0) / (item.emailQuotaTotal || 1)) * 100)
                )
              : 0;

            return (
              <div
                key={item.id}
                className="rounded-xl border border-zinc-200 bg-white p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/40"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-brand-400">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {item.label}
                        </span>
                        <span className="rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {item.assetType}
                        </span>
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${ASSET_STATUS_STYLES[item.status]}`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {item.provider || t('Provider belum diisi', 'Provider not set')}
                        {item.autoRenew ? ' · Auto-Renew' : ''}
                        {item.spfDkimDmarcStatus && (
                          <span>
                            {' '}
                            · SPF/DKIM/DMARC:{' '}
                            <span
                              className={
                                item.spfDkimDmarcStatus === 'Lengkap (Valid)'
                                  ? 'font-medium text-emerald-700 dark:text-emerald-400'
                                  : item.spfDkimDmarcStatus === 'Perlu Perbaikan'
                                  ? 'font-medium text-red-600 dark:text-red-400'
                                  : ''
                              }
                            >
                              {item.spfDkimDmarcStatus}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 px-2 text-[11px] text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        Panel
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={t('Edit item', 'Edit item')}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {confirmDeleteId === item.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateAssets(assets.filter((a) => a.id !== item.id));
                                setConfirmDeleteId(null);
                              }}
                              className="h-7 rounded-lg bg-red-600 px-2 text-[11px] font-semibold text-white"
                            >
                              {t('Hapus', 'Delete')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-7 rounded-lg border border-zinc-200 px-2 text-[11px] text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                            >
                              {t('Batal', 'Cancel')}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={t('Hapus item', 'Delete item')}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-200 text-slate-400 hover:border-red-300 hover:text-red-600 dark:border-zinc-700 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-zinc-100 pt-2.5 text-[11px] text-slate-600 tabular-nums dark:border-zinc-800 dark:text-slate-400">
                  <span>
                    {t('Jatuh Tempo:', 'Expiry:')}{' '}
                    <span
                      className={`font-mono font-semibold ${
                        days !== null && days < 0
                          ? 'text-red-600 dark:text-red-400'
                          : days !== null && days <= 30
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {item.expiryDate || '—'}
                    </span>
                    {days !== null && (
                      <span className="ml-1">
                        ({days < 0 ? `lewat ${Math.abs(days)} hr` : `${days} hr lagi`})
                      </span>
                    )}
                  </span>

                  {item.dnsNameservers && (
                    <span className="truncate font-mono">DNS: {item.dnsNameservers}</span>
                  )}

                  {canSeeMargin && item.vendorCost > 0 && (
                    <span className="font-mono">
                      HPP: <strong className="text-zinc-900 dark:text-zinc-100">{formatCurrencyIdr(item.vendorCost)}</strong> / {item.billingCycle}
                    </span>
                  )}
                </div>

                {hasQuota && (
                  <div className="mt-2.5 space-y-1">
                    <div className="flex items-center justify-between text-[11px] tabular-nums">
                      <span className="text-slate-500">{t('Pemakaian Mailbox', 'Mailbox Usage')}</span>
                      <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                        {item.emailQuotaUsed ?? 0} / {item.emailQuotaTotal} ({quotaPct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                      <div
                        className={`h-full rounded-full transition-all ${
                          quotaPct >= 90
                            ? 'bg-red-500'
                            : quotaPct >= 75
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${quotaPct}%` }}
                      />
                    </div>
                  </div>
                )}

                {item.notes && (
                  <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">{item.notes}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. PROVISIONING & GO-LIVE CHECKLIST PANEL                                  */
/* -------------------------------------------------------------------------- */

interface ContractProvisioningChecklistPanelProps {
  contract: ManagedServiceContract;
  canUpdateOps: boolean;
  actorName: string;
  onUpdateChecklist: (nextList: DigitalProvisioningItem[]) => void;
}

export function ContractProvisioningChecklistPanel({
  contract,
  canUpdateOps,
  actorName,
  onUpdateChecklist,
}: ContractProvisioningChecklistPanelProps) {
  const { t } = useI18n();
  const list = contract.provisioningChecklist || [];
  const [newTask, setNewTask] = useState('');
  const [newPhase, setNewPhase] = useState<DigitalProvisioningPhase>('Setup & Infrastruktur');

  const doneCount = list.filter((i) => i.completed).length;
  const pct = list.length > 0 ? Math.round((doneCount / list.length) * 100) : 0;

  const templateKey: keyof typeof DIGITAL_PROVISIONING_TEMPLATES =
    contract.serviceCategory === 'Email Server Bisnis'
      ? 'Email Server Bisnis'
      : contract.serviceCategory === 'Website & Enterprise Web'
      ? 'Website & Enterprise Web'
      : 'IT Maintenance & Support';

  const handleLoadTemplate = () => {
    const templateItems = DIGITAL_PROVISIONING_TEMPLATES[templateKey].map((tpl, idx) => ({
      id: `prv_${Date.now()}_${idx}`,
      phase: tpl.phase,
      task: tpl.task,
      completed: false,
    }));
    onUpdateChecklist([...list, ...templateItems]);
  };

  const handleToggle = (id: string) => {
    const now = new Date().toISOString();
    onUpdateChecklist(
      list.map((it) =>
        it.id === id
          ? {
              ...it,
              completed: !it.completed,
              completedAt: !it.completed ? now : undefined,
              completedBy: !it.completed ? actorName : undefined,
            }
          : it
      )
    );
  };

  const handleAddTask = (e: FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    onUpdateChecklist([
      ...list,
      {
        id: `prv_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        phase: newPhase,
        task: newTask.trim(),
        completed: false,
      },
    ]);
    setNewTask('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {t('Checklist Provisioning & Serah Terima Go-Live', 'Provisioning & Go-Live Checklist')}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t(
              'Pastikan seluruh tahap teknis DNS, email security (SPF/DKIM/DMARC), SSL, dan backup selesai sebelum serah terima.',
              'Ensure DNS, email security (SPF/DKIM/DMARC), SSL, and backup tasks are completed before client handover.'
            )}
          </p>
        </div>
        {canUpdateOps && (
          <button
            type="button"
            onClick={handleLoadTemplate}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <ListChecks className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" />
            {t(`Muat Template ${templateKey}`, `Load ${templateKey} Template`)}
          </button>
        )}
      </div>

      {list.length > 0 && (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              {t('Progres Kesiapan Go-Live', 'Go-Live Readiness')}
            </span>
            <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
              {doneCount} / {list.length} ({pct}%)
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div
              className={`h-full rounded-full transition-all ${
                pct === 100 ? 'bg-emerald-500' : 'bg-brand-500'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      {canUpdateOps && (
        <form onSubmit={handleAddTask} className="flex flex-col gap-2 sm:flex-row">
          <select
            value={newPhase}
            onChange={(e) => setNewPhase(e.target.value as DigitalProvisioningPhase)}
            className="h-9 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          >
            {PROVISIONING_PHASES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            placeholder={t('Tambah langkah checklist baru...', 'Add custom checklist step...')}
            className="h-9 flex-1 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
          <button
            type="submit"
            disabled={!newTask.trim()}
            className="inline-flex h-9 items-center justify-center gap-1 rounded-xl bg-zinc-950 px-3.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-brand-500 dark:text-zinc-950 dark:hover:bg-brand-600"
          >
            <Plus className="h-3.5 w-3.5" />
            {t('Tambah', 'Add')}
          </button>
        </form>
      )}

      {list.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 p-6 text-center text-xs text-slate-500 dark:border-zinc-800 dark:text-slate-400">
          {t(
            'Checklist belum dibuat. Klik tombol Muat Template di atas untuk memuat langkah standar sesuai kategori layanan.',
            'No checklist yet. Click Load Template above to populate standard steps for this service category.'
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {PROVISIONING_PHASES.map((phase) => {
            const phaseItems = list.filter((it) => it.phase === phase);
            if (phaseItems.length === 0) return null;
            return (
              <div
                key={phase}
                className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800"
              >
                <div className="border-b border-zinc-200 bg-zinc-50 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-slate-400">
                  {phase}
                </div>
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {phaseItems.map((it) => (
                    <div
                      key={it.id}
                      className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <label
                        className={`flex flex-1 items-start gap-2.5 ${
                          canUpdateOps ? 'cursor-pointer' : ''
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={it.completed}
                          disabled={!canUpdateOps}
                          onChange={() => handleToggle(it.id)}
                          className="mt-0.5"
                        />
                        <span className="min-w-0">
                          <span
                            className={`block ${
                              it.completed
                                ? 'text-slate-400 line-through dark:text-slate-500'
                                : 'font-medium text-zinc-900 dark:text-zinc-100'
                            }`}
                          >
                            {it.task}
                          </span>
                          {it.completed && it.completedBy && (
                            <span className="mt-0.5 block text-[10px] text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="mr-1 inline h-3 w-3" />
                              {it.completedBy}
                              {it.completedAt ? ` · ${it.completedAt.slice(0, 10)}` : ''}
                            </span>
                          )}
                        </span>
                      </label>
                      {canUpdateOps && (
                        <button
                          type="button"
                          onClick={() => onUpdateChecklist(list.filter((x) => x.id !== it.id))}
                          aria-label={t('Hapus tugas', 'Remove task')}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. GLOBAL CROSS-CONTRACT DIGITAL ASSET & DOMAIN EXPIRY REGISTRY            */
/* -------------------------------------------------------------------------- */

interface GlobalDigitalAssetsRegistryViewProps {
  contracts: ManagedServiceContract[];
  companies: CompanyEntity[];
  canSeeMargin: boolean;
  onSelectContract: (contractId: string) => void;
}

export function GlobalDigitalAssetsRegistryView({
  contracts,
  companies,
  canSeeMargin,
  onSelectContract,
}: GlobalDigitalAssetsRegistryViewProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [expiryFilter, setExpiryFilter] = useState<'all' | '30' | '60' | 'expired'>('all');

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);

  const rows = useMemo(() => {
    const out: {
      asset: DigitalServiceAsset;
      contract: ManagedServiceContract;
      companyName: string;
      daysLeft: number | null;
    }[] = [];

    for (const c of contracts) {
      const cmpName = c.companyId ? companyMap.get(c.companyId)?.name ?? 'Tanpa Klien' : 'Tanpa Klien';
      for (const a of c.digitalAssets || []) {
        out.push({
          asset: a,
          contract: c,
          companyName: cmpName,
          daysLeft: getDaysUntil(a.expiryDate),
        });
      }
    }

    return out.sort((a, b) => {
      if (a.daysLeft === null && b.daysLeft === null) return 0;
      if (a.daysLeft === null) return 1;
      if (b.daysLeft === null) return -1;
      return a.daysLeft - b.daysLeft;
    });
  }, [contracts, companyMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(({ asset, contract, companyName, daysLeft }) => {
      if (typeFilter !== 'all' && asset.assetType !== typeFilter) return false;
      if (expiryFilter === 'expired' && !(daysLeft !== null && daysLeft < 0)) return false;
      if (expiryFilter === '30' && !(daysLeft !== null && daysLeft >= 0 && daysLeft <= 30)) return false;
      if (expiryFilter === '60' && !(daysLeft !== null && daysLeft >= 0 && daysLeft <= 60)) return false;
      if (!q) return true;
      return (
        asset.label.toLowerCase().includes(q) ||
        asset.provider.toLowerCase().includes(q) ||
        companyName.toLowerCase().includes(q) ||
        contract.contractNumber.toLowerCase().includes(q)
      );
    });
  }, [rows, search, typeFilter, expiryFilter]);

  const metrics = useMemo(() => {
    const expiring30 = rows.filter(
      (r) => r.asset.status !== 'Dibatalkan' && r.daysLeft !== null && r.daysLeft <= 30
    ).length;
    const emailUsed = rows.reduce((s, r) => s + (r.asset.emailQuotaUsed ?? 0), 0);
    const emailTotal = rows.reduce((s, r) => s + (r.asset.emailQuotaTotal ?? 0), 0);
    const totalAnnualCost = rows.reduce((s, r) => {
      if (r.asset.status === 'Dibatalkan') return s;
      const c = Math.max(0, Number(r.asset.vendorCost) || 0);
      if (r.asset.billingCycle === 'Bulanan') return s + c * 12;
      if (r.asset.billingCycle === 'Tahunan') return s + c;
      return s;
    }, 0);
    return { total: rows.length, expiring30, emailUsed, emailTotal, totalAnnualCost };
  }, [rows]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>{t('Total Item Digital', 'Total Digital Items')}</span>
            <Globe className="h-4 w-4 text-brand-700 dark:text-brand-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
            {metrics.total}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {t('Domain, hosting, SSL, email & DNS', 'Domains, hosting, SSL, email & DNS')}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>{t('Jatuh Tempo ≤ 30 Hari', 'Expiring ≤ 30 Days')}</span>
            <AlertTriangle
              className={`h-4 w-4 ${metrics.expiring30 > 0 ? 'text-amber-600' : 'text-emerald-600'}`}
            />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
            {metrics.expiring30}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {t('Perlu segera diperpanjang', 'Needs renewal soon')}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>{t('Kuota Mailbox Aktif', 'Active Mailboxes')}</span>
            <Mail className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
            {metrics.emailUsed} / {metrics.emailTotal}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {t('Total akun email terkelola', 'Total managed mailboxes')}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>
              {canSeeMargin
                ? t('Estimasi HPP Vendor / Thn', 'Est. Annual Vendor Cost')
                : t('Status SPF/DKIM', 'SPF/DKIM Status')}
            </span>
            {canSeeMargin ? (
              <HardDrive className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            )}
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
            {canSeeMargin
              ? formatCurrencyIdr(metrics.totalAnnualCost)
              : rows.filter((r) => r.asset.spfDkimDmarcStatus === 'Lengkap (Valid)').length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {canSeeMargin
              ? t('Total biaya registrar & server/thn', 'Total registrar & server cost/yr')
              : t('Item terverifikasi lengkap', 'Fully verified items')}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-900">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Cari domain, provider, klien, atau nomor kontrak...', 'Search domain, provider, client, or contract #...')}
            className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-9 pr-3 text-xs text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
        >
          <option value="all">{t('Semua Jenis', 'All Types')}</option>
          {DIGITAL_SERVICE_ASSET_TYPES.map((tp) => (
            <option key={tp} value={tp}>
              {tp}
            </option>
          ))}
        </select>
        <select
          value={expiryFilter}
          onChange={(e) => setExpiryFilter(e.target.value as 'all' | '30' | '60' | 'expired')}
          className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
        >
          <option value="all">{t('Semua Masa Berlaku', 'All Expiry Windows')}</option>
          <option value="expired">{t('Sudah Kedaluwarsa', 'Expired')}</option>
          <option value="30">{t('Jatuh Tempo ≤ 30 Hari', 'Due ≤ 30 Days')}</option>
          <option value="60">{t('Jatuh Tempo ≤ 60 Hari', 'Due ≤ 60 Days')}</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            {t(
              'Belum ada data domain, hosting, SSL, atau email server yang terdaftar pada kontrak. Buka tab "Domain, Hosting & Email" di salah satu kontrak untuk menambahkannya.',
              'No domains, hosting, SSL, or email servers registered yet. Open the "Domain, Hosting & Email" tab inside a contract to add them.'
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">{t('Domain / Layanan', 'Domain / Asset')}</th>
                  <th className="px-4 py-2.5">{t('Klien & Kontrak', 'Client & Contract')}</th>
                  <th className="px-4 py-2.5">Provider</th>
                  <th className="px-4 py-2.5">{t('Jatuh Tempo', 'Expiry')}</th>
                  {canSeeMargin && (
                    <th className="px-4 py-2.5 text-right">{t('HPP Provider', 'Vendor Cost')}</th>
                  )}
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 tabular-nums dark:divide-zinc-800">
                {filtered.map(({ asset, contract, companyName, daysLeft }) => (
                  <tr
                    key={`${contract.id}-${asset.id}`}
                    onClick={() => onSelectContract(contract.id)}
                    className="cursor-pointer transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                  >
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                        {asset.label}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {asset.assetType}
                        {asset.assetType === 'Email Server' && (asset.emailQuotaTotal ?? 0) > 0
                          ? ` · ${asset.emailQuotaUsed ?? 0}/${asset.emailQuotaTotal} mailbox`
                          : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">{companyName}</div>
                      <div className="font-mono text-[11px] text-brand-700 dark:text-brand-400">
                        {contract.contractNumber}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {asset.provider || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div
                        className={`font-mono font-semibold ${
                          daysLeft !== null && daysLeft < 0
                            ? 'text-red-600 dark:text-red-400'
                            : daysLeft !== null && daysLeft <= 30
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      >
                        {asset.expiryDate || '—'}
                      </div>
                      {daysLeft !== null && (
                        <div className="text-[11px] text-slate-500">
                          {daysLeft < 0 ? `lewat ${Math.abs(daysLeft)} hr` : `${daysLeft} hr lagi`}
                        </div>
                      )}
                    </td>
                    {canSeeMargin && (
                      <td className="px-4 py-3 text-right font-mono text-zinc-800 dark:text-zinc-200">
                        {asset.vendorCost > 0
                          ? `${formatCurrencyIdr(asset.vendorCost)}/${asset.billingCycle === 'Bulanan' ? 'bln' : asset.billingCycle === 'Tahunan' ? 'thn' : '1x'}`
                          : '—'}
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${ASSET_STATUS_STYLES[asset.status]}`}
                      >
                        {asset.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
