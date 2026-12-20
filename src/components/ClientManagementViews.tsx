import { useMemo, useState } from 'react';
import {
  Briefcase,
  Check,
  Copy,
  HardDrive,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {
  BRANCH_SITE_TYPES,
  BranchSiteType,
  CATEGORY_LABELS,
  CONTACT_ESCALATION_LEVELS,
  ClientBranch,
  ClientContact,
  CompanyEntity,
  ContactEscalationLevel,
  EntryCategory,
  HelpdeskTicket,
  MaintenanceRecord,
  PartReplacementLog,
  ServiceProject,
  VaultEntry,
  VendorContract,
} from '../types/vault';
import { formatCurrencyIdr } from '../utils/storage';
import { useI18n } from '../utils/i18n';
import { InlineClientFilter } from './InlineClientFilter';

/* ============================================================================
 * 1. LOKASI & CABANG PERUSAHAAN KLIEN (cmp_branches)
 * ========================================================================== */
export function ClientBranchesView({
  branches,
  companies,
  activeCompanyId,
  onChangeActiveCompany,
  canEdit = true,
  onAddNewBranch,
  onEditBranch,
  onDeleteBranch,
}: {
  branches: ClientBranch[];
  companies: CompanyEntity[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  canEdit?: boolean;
  onAddNewBranch: () => void;
  onEditBranch: (branch: ClientBranch) => void;
  onDeleteBranch: (branchId: string) => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [siteTypeFilter, setSiteTypeFilter] = useState<BranchSiteType | 'all'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branches.filter((b) => {
      if (activeCompanyId !== 'all' && b.companyId !== activeCompanyId) return false;
      if (siteTypeFilter !== 'all' && b.siteType !== siteTypeFilter) return false;
      if (q) {
        const compName = companyMap.get(b.companyId)?.name ?? '';
        const hay = [b.branchCode, b.name, b.city, b.address, b.subnetCidr, b.picName, compName]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [branches, activeCompanyId, siteTypeFilter, search, companyMap]);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Perusahaan Klien', 'Client Companies')}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{filtered.length} {t('Lokasi / Cabang', 'Locations / Branches')}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Lokasi & Cabang Klien', 'Client Locations & Branches')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Kelola daftar kantor pusat, cabang regional, gudang, gerai, dan colocation data center milik perusahaan klien lengkap dengan subnet LAN & PIC lokasi.',
                'Manage headquarters, regional branches, warehouses, outlets, and data centers for each client with LAN subnets and site PICs.'
              )}
            </p>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={onAddNewBranch}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              {t('Tambah Cabang Klien', 'Add Client Branch')}
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(
                  'Cari kode cabang, nama lokasi, kota, subnet CIDR, atau PIC...',
                  'Search branch code, location name, city, CIDR subnet, or PIC...'
                )}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>

            <InlineClientFilter
              companies={companies}
              value={activeCompanyId}
              onChange={onChangeActiveCompany}
            />

            <select
              value={siteTypeFilter}
              onChange={(e) => setSiteTypeFilter(e.target.value as BranchSiteType | 'all')}
              aria-label={t('Filter tipe lokasi cabang', 'Filter branch site type')}
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">{t('Semua Tipe Lokasi', 'All Site Types')}</option>
              {BRANCH_SITE_TYPES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <MapPin className="mx-auto h-7 w-7 text-slate-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {t('Belum ada data lokasi atau cabang klien', 'No client locations or branches yet')}
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={onAddNewBranch}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                <Plus className="h-4 w-4" />
                Tambah Lokasi Cabang
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filtered.map((branch) => {
              const comp = companyMap.get(branch.companyId);
              return (
                <div
                  key={branch.id}
                  className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                          <span className="font-mono font-medium text-brand-700 dark:text-brand-400">
                            {branch.branchCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{branch.siteType}</span>
                          {branch.isPrimary && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                                Site Utama
                              </span>
                            </>
                          )}
                        </div>
                        <h2 className="mt-1 truncate text-base font-semibold text-zinc-900 dark:text-zinc-100">
                          {branch.name}
                        </h2>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {comp ? `${comp.code ? `[${comp.code}] ` : ''}${comp.name}` : 'Klien Umum'}
                          {branch.city ? ` · ${branch.city}` : ''}
                        </div>
                      </div>

                      {canEdit && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditBranch(branch)}
                            title="Edit cabang"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {confirmDeleteId === branch.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteBranch(branch.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded-lg bg-red-600 px-2 py-1 text-xs font-medium text-white"
                            >
                              Hapus
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(branch.id)}
                              title="Hapus cabang"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <p className="mt-3 text-xs text-zinc-600 dark:text-zinc-300">
                      {branch.address || 'Alamat belum dicatat.'}
                    </p>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-zinc-100 pt-3 text-xs sm:grid-cols-3 dark:border-zinc-800">
                    <div>
                      <div className="text-slate-600 dark:text-slate-400">Subnet LAN</div>
                      <div className="mt-0.5 font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                        {branch.subnetCidr || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-600 dark:text-slate-400">PIC Lokasi</div>
                      <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                        {branch.picName || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-600 dark:text-slate-400">Kontak Lokasi</div>
                      <div className="mt-0.5 font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                        {branch.picPhone || '—'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. DIREKTORI KONTAK & PIC KLIEN (cmp_contacts)
 * ========================================================================== */
const ESCALATION_TONE: Record<ContactEscalationLevel, string> = {
  'Utama (PIC)': 'text-brand-700 dark:text-brand-400',
  'Teknis / IT': 'text-sky-700 dark:text-sky-400',
  'Approver / Finance': 'text-emerald-700 dark:text-emerald-400',
  'Darurat / 24x7': 'text-red-600 dark:text-red-400',
};

export function ClientContactsView({
  contacts,
  companies,
  branches,
  activeCompanyId,
  onChangeActiveCompany,
  canEdit = true,
  onAddNewContact,
  onEditContact,
  onDeleteContact,
}: {
  contacts: ClientContact[];
  companies: CompanyEntity[];
  branches: ClientBranch[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  canEdit?: boolean;
  onAddNewContact: () => void;
  onEditContact: (contact: ClientContact) => void;
  onDeleteContact: (contactId: string) => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<ContactEscalationLevel | 'all'>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);
  const branchMap = useMemo(() => new Map(branches.map((b) => [b.id, b.name])), [branches]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (activeCompanyId !== 'all' && c.companyId !== activeCompanyId) return false;
      if (levelFilter !== 'all' && c.escalationLevel !== levelFilter) return false;
      if (q) {
        const compName = companyMap.get(c.companyId) ?? '';
        const hay = [c.name, c.roleTitle, c.department, c.phone, c.email, compName]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [contacts, activeCompanyId, levelFilter, search, companyMap]);

  const handleCopy = (key: string, val: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Perusahaan Klien', 'Client Companies')}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{filtered.length} {t('Kontak / PIC', 'Contacts / PICs')}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Direktori Kontak & PIC Klien', 'Client Contacts & PIC Directory')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Daftar penanggung jawab IT, penyetuju anggaran (Approver), dan kontak darurat di setiap perusahaan dan cabang klien.',
                'Directory of IT leads, budget approvers, and emergency contacts across client companies and branches.'
              )}
            </p>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={onAddNewContact}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              {t('Tambah Kontak PIC', 'Add PIC Contact')}
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(
                  'Cari nama PIC, jabatan, departemen, nomor telepon, atau email...',
                  'Search PIC name, title, department, phone, or email...'
                )}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>

            <InlineClientFilter
              companies={companies}
              value={activeCompanyId}
              onChange={onChangeActiveCompany}
            />

            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value as ContactEscalationLevel | 'all')}
              aria-label={t('Filter peran eskalasi kontak', 'Filter contact escalation level')}
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">{t('Semua Level Peran / Eskalasi', 'All Escalation Levels')}</option>
              {CONTACT_ESCALATION_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <Users className="mx-auto h-7 w-7 text-slate-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {t('Belum ada kontak PIC terdaftar', 'No PIC contacts registered yet')}
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={onAddNewContact}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                <Plus className="h-4 w-4" />
                Tambah Kontak Pertama
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50/70 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">Nama &amp; Jabatan</th>
                    <th className="px-4 py-3">Perusahaan &amp; Cabang</th>
                    <th className="px-4 py-3">Level Eskalasi</th>
                    <th className="px-4 py-3">Telepon / WhatsApp</th>
                    <th className="px-4 py-3">Email</th>
                    {canEdit && <th className="px-4 py-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {filtered.map((cnt) => (
                    <tr key={cnt.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {cnt.name}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {cnt.roleTitle || '—'}
                          {cnt.department ? ` · ${cnt.department}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100">
                          {companyMap.get(cnt.companyId) ?? 'Umum'}
                        </div>
                        <div className="text-slate-600 dark:text-slate-400">
                          {cnt.branchId ? branchMap.get(cnt.branchId) ?? 'Cabang' : 'Seluruh Lokasi'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-semibold ${ESCALATION_TONE[cnt.escalationLevel]}`}
                        >
                          {cnt.escalationLevel}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                        {cnt.phone ? (
                          <button
                            type="button"
                            onClick={() => handleCopy(`ph_${cnt.id}`, cnt.phone)}
                            className="inline-flex items-center gap-1.5 hover:text-brand-700 dark:hover:text-brand-400"
                          >
                            <span>{cnt.phone}</span>
                            {copiedKey === `ph_${cnt.id}` ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3 text-slate-500" />
                            )}
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-600 dark:text-zinc-300">
                        {cnt.email ? (
                          <button
                            type="button"
                            onClick={() => handleCopy(`em_${cnt.id}`, cnt.email)}
                            className="inline-flex items-center gap-1.5 hover:text-brand-700 dark:hover:text-brand-400"
                          >
                            <span>{cnt.email}</span>
                            {copiedKey === `em_${cnt.id}` ? (
                              <Check className="h-3 w-3 text-emerald-600" />
                            ) : (
                              <Copy className="h-3 w-3 text-slate-500" />
                            )}
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                      {canEdit && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditContact(cnt)}
                              title="Edit kontak"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            {confirmDeleteId === cnt.id ? (
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteContact(cnt.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-lg bg-red-600 px-2 py-1 text-xs font-medium text-white"
                              >
                                Hapus
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(cnt.id)}
                                title="Hapus kontak"
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. REKAP ASET & PART TERPASANG PER KLIEN (cmp_assets)
 * ========================================================================== */
export function ClientAssetsSummaryView({
  companies,
  entries,
  replacementLogs,
  activeCompanyId,
  onChangeActiveCompany,
  onViewEntry,
}: {
  companies: CompanyEntity[];
  entries: VaultEntry[];
  replacementLogs: PartReplacementLog[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  onViewEntry: (entry: VaultEntry) => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<EntryCategory | 'all'>('all');

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);

  const scopedEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (activeCompanyId !== 'all' && e.companyId !== activeCompanyId) return false;
      if (catFilter !== 'all' && e.category !== catFilter) return false;
      if (q) {
        const compName = e.companyId ? companyMap.get(e.companyId) ?? '' : '';
        const hay = [e.name, e.assetTag, e.serialNumber, e.host, e.location, compName]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, activeCompanyId, catFilter, search, companyMap]);

  const scopedReplacements = useMemo(() => {
    return replacementLogs.filter(
      (l) => activeCompanyId === 'all' || l.companyId === activeCompanyId
    );
  }, [replacementLogs, activeCompanyId]);

  const maintenanceCount = scopedEntries.filter(
    (e) => e.status === 'Maintenance' || e.status === 'Nonaktif'
  ).length;
  const totalPartsInstalledQty = scopedReplacements.reduce((acc, l) => acc + l.qty, 0);
  const totalPartsSalesValue = scopedReplacements.reduce(
    (acc, l) => acc + l.qty * (l.sellingPrice ?? 0),
    0
  );

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>{t('Perusahaan Klien', 'Client Companies')}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {t(`${scopedEntries.length} Aset & Koneksi`, `${scopedEntries.length} Assets & Connections`)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {t(`${totalPartsInstalledQty} Unit Part Terpasang`, `${totalPartsInstalledQty} Part Units Installed`)}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            {t('Rekap Aset & Pergantian Part Klien', 'Client Assets & Part Replacement Summary')}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t(
              'Ringkasan perangkat keras, server, lisensi, dan histori pengeluaran spare part gudang yang terpasang pada aset perusahaan klien.',
              'Summary of hardware, servers, licenses, and warehouse spare parts installed across client company assets.'
            )}
          </p>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Total Entri Aset', 'Total Asset Entries')}
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {scopedEntries.length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Maintenance / Nonaktif', 'Maintenance / Inactive')}
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {maintenanceCount}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Transaksi Ganti Part', 'Part Replacement Logs')}
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {scopedReplacements.length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Total Qty Part Terpasang', 'Total Installed Part Qty')}
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {totalPartsInstalledQty}
            </div>
          </div>
        </div>

        {/* Filter */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(
                  'Cari nama perangkat, asset tag, serial number, host IP, atau perusahaan...',
                  'Search device name, asset tag, serial number, host IP, or company...'
                )}
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>

            <InlineClientFilter
              companies={companies}
              value={activeCompanyId}
              onChange={onChangeActiveCompany}
            />

            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as EntryCategory | 'all')}
              aria-label={t('Filter kategori aset klien', 'Filter client asset category')}
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">{t('Semua Kategori Aset', 'All Asset Categories')}</option>
              {(Object.keys(CATEGORY_LABELS) as EntryCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Assets Table */}
        <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4 flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-brand-700 dark:text-brand-400" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {t(
                `Inventaris Aset & Endpoint Klien (${scopedEntries.length})`,
                `Client Assets & Endpoint Inventory (${scopedEntries.length})`
              )}
            </h2>
          </div>

          {scopedEntries.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-600 dark:text-slate-400">
              {t(
                'Tidak ada aset klien yang cocok dengan filter saat ini.',
                'No client assets match the current filter.'
              )}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:text-zinc-400">
                  <tr>
                    <th className="py-2.5 pr-4">{t('Nama Aset / Endpoint', 'Asset / Endpoint Name')}</th>
                    <th className="py-2.5 pr-4">{t('Perusahaan Klien', 'Client Company')}</th>
                    <th className="py-2.5 pr-4">Kategori / Tipe</th>
                    <th className="py-2.5 pr-4">Host / Asset Tag</th>
                    <th className="py-2.5 pr-4">Lokasi / PIC</th>
                    <th className="py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {scopedEntries.map((ent) => (
                    <tr
                      key={ent.id}
                      onClick={() => onViewEntry(ent)}
                      className="cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                    >
                      <td className="py-2.5 pr-4">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100">{ent.name}</div>
                        <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                          {ent.serialNumber || ent.model || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-zinc-700 dark:text-zinc-300">
                        {ent.companyId ? companyMap.get(ent.companyId) ?? 'Umum' : 'Umum'}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-zinc-600 dark:text-zinc-400">
                        {CATEGORY_LABELS[ent.category]} · {ent.subType}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                        {ent.host || ent.assetTag || '—'}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-zinc-600 dark:text-zinc-400">
                        {ent.location || ent.assignedTo || '—'}
                      </td>
                      <td className="py-2.5 text-right text-xs font-medium text-zinc-800 dark:text-zinc-200">
                        {ent.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Part Replacements per Client */}
        <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Riwayat Pergantian Spare Part di Klien ({scopedReplacements.length})
            </h2>
            <span className="text-xs font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              Total Harga Jual Part: {formatCurrencyIdr(totalPartsSalesValue)}
            </span>
          </div>
          {scopedReplacements.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-600 dark:text-slate-400">
              Belum ada pengeluaran spare part tercatat untuk klien ini.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:text-zinc-400">
                  <tr>
                    <th className="py-2.5 pr-4">Tanggal Pasang</th>
                    <th className="py-2.5 pr-4">Perusahaan &amp; Perangkat</th>
                    <th className="py-2.5 pr-4">Komponen Spare Part</th>
                    <th className="py-2.5 pr-4 text-right">Qty</th>
                    <th className="py-2.5 pr-4 text-right">Total Harga Jual</th>
                    <th className="py-2.5 pr-4">Garansi Part</th>
                    <th className="py-2.5 text-right">Garansi Pasang</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {scopedReplacements.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 pr-4 font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                        {log.replacementDate}
                      </td>
                      <td className="py-2.5 pr-4 text-xs">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100">
                          {log.assetLabel}
                        </div>
                        <div className="text-slate-600 dark:text-slate-400">
                          {log.companyId ? companyMap.get(log.companyId) ?? 'Umum' : 'Umum'}
                        </div>
                      </td>
                      <td className="py-2.5 pr-4 text-xs">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100">
                          {log.partName}
                        </div>
                        <div className="font-mono text-slate-600 dark:text-slate-400">
                          {log.partCode} {log.partSerialNumber ? `· S/N ${log.partSerialNumber}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {log.qty}
                      </td>
                      <td className="py-2.5 pr-4 text-right text-xs font-semibold tabular-nums text-brand-700 dark:text-brand-400">
                        {formatCurrencyIdr(log.qty * (log.sellingPrice ?? 0))}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                        {log.partWarrantyExpiry || '—'}
                      </td>
                      <td className="py-2.5 text-right font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                        {log.installWarrantyExpiry || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. RINGKASAN LAYANAN & BIAYA PER KLIEN (cmp_services)
 * ========================================================================== */
export function ClientServicesSummaryView({
  companies,
  branches,
  contacts,
  vendorContracts,
  serviceProjects,
  maintenanceRecords,
  helpdeskTickets,
  activeCompanyId,
  onSelectCompanyContext,
}: {
  companies: CompanyEntity[];
  branches: ClientBranch[];
  contacts: ClientContact[];
  vendorContracts: VendorContract[];
  serviceProjects: ServiceProject[];
  maintenanceRecords: MaintenanceRecord[];
  helpdeskTickets: HelpdeskTicket[];
  activeCompanyId: string;
  onSelectCompanyContext: (companyId: string) => void;
}) {
  const { t } = useI18n();
  const rows = useMemo(() => {
    return companies
      .filter((c) => activeCompanyId === 'all' || c.id === activeCompanyId)
      .map((cmp) => {
        const cmpContracts = vendorContracts.filter((c) => c.companyId === cmp.id);
        const activeContracts = cmpContracts.filter((c) => c.status !== 'Berakhir');
        const monthlyRecurringFee = activeContracts.reduce(
          (acc, c) => acc + (c.monthlyFee || 0),
          0
        );

        const cmpProjects = serviceProjects.filter((p) => p.companyId === cmp.id);
        const projectBudgetTotal = cmpProjects.reduce((acc, p) => acc + (p.budgetEstimate || 0), 0);

        const cmpMaintenance = maintenanceRecords.filter((m) => m.companyId === cmp.id);
        const maintCostTotal = cmpMaintenance.reduce((acc, m) => acc + (m.cost || 0), 0);

        const cmpTickets = helpdeskTickets.filter((t) => t.companyId === cmp.id);
        const openTickets = cmpTickets.filter(
          (t) => t.status !== 'Selesai' && t.status !== 'Ditutup'
        ).length;

        const branchCount = branches.filter((b) => b.companyId === cmp.id).length;
        const contactCount = contacts.filter((c) => c.companyId === cmp.id).length;

        return {
          company: cmp,
          branchCount,
          contactCount,
          activeContractsCount: activeContracts.length,
          monthlyRecurringFee,
          projectCount: cmpProjects.length,
          projectBudgetTotal,
          maintCount: cmpMaintenance.length,
          maintCostTotal,
          openTickets,
          totalTickets: cmpTickets.length,
        };
      });
  }, [
    companies,
    branches,
    contacts,
    vendorContracts,
    serviceProjects,
    maintenanceRecords,
    helpdeskTickets,
    activeCompanyId,
  ]);

  const portfolioMonthlyFee = rows.reduce((acc, r) => acc + r.monthlyRecurringFee, 0);
  const portfolioProjectBudget = rows.reduce((acc, r) => acc + r.projectBudgetTotal, 0);
  const portfolioMaintCost = rows.reduce((acc, r) => acc + r.maintCostTotal, 0);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>{t('Perusahaan Klien', 'Client Companies')}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{rows.length} {t('Klien Ditampilkan', 'Clients Shown')}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Ringkasan Layanan & Biaya per Klien', 'Services & Cost Summary per Client')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Konsolidasi nilai langganan kontrak MSP bulanan, anggaran service project base, biaya maintenance, dan beban tiket Helpdesk per klien.',
                'Consolidated monthly MSP contract fees, project budgets, maintenance costs, and Helpdesk ticket load per client.'
              )}
            </p>
          </div>
          <InlineClientFilter
            companies={companies}
            value={activeCompanyId}
            onChange={onSelectCompanyContext}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Nilai Kontrak Rutin / Bulan', 'Monthly Recurring Contract Value')}
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(portfolioMonthlyFee)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Total Estimasi Service Project', 'Total Service Project Estimate')}
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {formatCurrencyIdr(portfolioProjectBudget)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t('Total Biaya Maintenance', 'Total Maintenance Cost')}
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(portfolioMaintCost)}
            </div>
          </div>
        </div>

        <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4 flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-brand-700 dark:text-brand-400" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Matriks Keterlibatan Layanan Klien
            </h2>
          </div>

          {rows.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-600 dark:text-slate-400">
              Belum ada perusahaan klien terdaftar.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:text-zinc-400">
                  <tr>
                    <th className="py-2.5 pr-4">Perusahaan Klien</th>
                    <th className="py-2.5 pr-4 text-right">Cabang / PIC</th>
                    <th className="py-2.5 pr-4 text-right">Kontrak / Bulan</th>
                    <th className="py-2.5 pr-4 text-right">Service Project</th>
                    <th className="py-2.5 pr-4 text-right">Maintenance</th>
                    <th className="py-2.5 pr-4 text-right">Tiket Aktif</th>
                    <th className="py-2.5 text-right">Konteks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {rows.map((r) => {
                    const isFocused = activeCompanyId === r.company.id;
                    return (
                      <tr key={r.company.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                        <td className="py-3 pr-4">
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {r.company.name}
                          </div>
                          <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                            {r.company.code || 'KLIEN'} · {r.company.accountManager || 'Tanpa AM'}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                          {r.branchCount} cab · {r.contactCount} pic
                        </td>
                        <td className="py-3 pr-4 text-right">
                          <div className="text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatCurrencyIdr(r.monthlyRecurringFee)}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">
                            {r.activeContractsCount} kontrak aktif
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-right">
                          <div className="text-xs tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatCurrencyIdr(r.projectBudgetTotal)}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">
                            {r.projectCount} project
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-right">
                          <div className="text-xs tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatCurrencyIdr(r.maintCostTotal)}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">
                            {r.maintCount} catatan
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-zinc-900 dark:text-zinc-100">
                          {r.openTickets} / {r.totalTickets}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              onSelectCompanyContext(isFocused ? 'all' : r.company.id)
                            }
                            className={`h-8 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                              isFocused
                                ? 'bg-brand-500 text-zinc-950 hover:bg-brand-600'
                                : 'border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
                            }`}
                          >
                            {isFocused ? 'Reset Filter' : 'Fokuskan'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
