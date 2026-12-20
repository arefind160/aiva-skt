import { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  ClientBranch,
  ClientContact,
  CompanyEntity,
  CompanyStatus,
  HelpdeskTicket,
  MaintenanceRecord,
  PartReplacementLog,
  ServiceProject,
  VaultEntry,
  VendorContract,
} from '../types/vault';

interface CompaniesViewProps {
  companies: CompanyEntity[];
  clientBranches?: ClientBranch[];
  clientContacts?: ClientContact[];
  activeCompanyId: string;
  entries: VaultEntry[];
  maintenanceRecords: MaintenanceRecord[];
  serviceProjects: ServiceProject[];
  vendorContracts: VendorContract[];
  helpdeskTickets: HelpdeskTicket[];
  partReplacementLogs?: PartReplacementLog[];
  onSelectCompanyContext: (companyId: string) => void;
  canEdit?: boolean;
  onAddNewCompany: () => void;
  onEditCompany: (company: CompanyEntity) => void;
  onDeleteCompany: (companyId: string) => void;
}

const COMPANY_STATUS_TEXT: Record<CompanyStatus, string> = {
  Aktif: 'text-emerald-700 dark:text-emerald-400',
  Onboarding: 'text-amber-700 dark:text-amber-400',
  Nonaktif: 'text-slate-600 dark:text-slate-400',
};

export function CompaniesView({
  companies,
  clientBranches = [],
  clientContacts = [],
  activeCompanyId,
  entries,
  maintenanceRecords,
  serviceProjects,
  vendorContracts,
  helpdeskTickets,
  partReplacementLogs = [],
  onSelectCompanyContext,
  canEdit = true,
  onAddNewCompany,
  onEditCompany,
  onDeleteCompany,
}: CompaniesViewProps) {
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter((c) =>
      [c.name, c.code, c.industry, c.picName, c.address, c.accountManager ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [companies, search]);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Perusahaan Klien · {companies.length} Entitas Terdaftar
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Profil &amp; Daftar Perusahaan Klien
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Kelola data perusahaan klien beserta cabang, kontak PIC, aset, riwayat penggantian part, maintenance, service project, dan kontrak helpdesk.
            </p>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={onAddNewCompany}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Tambah Klien
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama klien, kode, industri, atau PIC..."
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>

            {activeCompanyId !== 'all' && (
              <button
                type="button"
                onClick={() => onSelectCompanyContext('all')}
                className="h-9 rounded-xl border border-zinc-200 px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Tampilkan Semua Klien
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <Building2 className="mx-auto h-7 w-7 text-slate-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Belum ada data perusahaan klien
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Tambahkan perusahaan klien untuk memantau aset, pengeluaran spare part, kontrak, dan tiket helpdesk.
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={onAddNewCompany}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                <Plus className="h-4 w-4" />
                Tambah Klien Pertama
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((company) => {
              const isSelected = activeCompanyId === company.id;
              const branchCount = clientBranches.filter((b) => b.companyId === company.id).length;
              const contactCount = clientContacts.filter((c) => c.companyId === company.id).length;
              const assetCount = entries.filter((e) => e.companyId === company.id).length;
              const partOutCount = partReplacementLogs.filter((l) => l.companyId === company.id).length;
              const maintCount = maintenanceRecords.filter((m) => m.companyId === company.id).length;
              const projectCount = serviceProjects.filter((p) => p.companyId === company.id).length;
              const contractCount = vendorContracts.filter((c) => c.companyId === company.id).length;
              const openTicketCount = helpdeskTickets.filter(
                (t) => t.companyId === company.id && t.status !== 'Ditutup' && t.status !== 'Selesai'
              ).length;
              const compStatus: CompanyStatus = company.status ?? 'Aktif';

              return (
                <div
                  key={company.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-5 transition-colors dark:bg-zinc-900 ${
                    isSelected
                      ? 'border-brand-500 dark:border-brand-500'
                      : 'border-zinc-200/90 dark:border-zinc-800'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                          <span className="font-mono font-medium">{company.code || 'KLIEN'}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-medium ${COMPANY_STATUS_TEXT[compStatus]}`}>
                            {compStatus}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{company.industry || 'Umum'}</span>
                        </div>
                        <h2 className="mt-1 truncate text-base font-semibold text-zinc-900 dark:text-zinc-100">
                          {company.name}
                        </h2>
                      </div>

                      {canEdit && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditCompany(company)}
                            title="Edit klien"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {confirmDeleteId === company.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteCompany(company.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-lg bg-red-600 px-2 py-1 text-xs font-medium text-white"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-zinc-200 px-2 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(company.id)}
                              title="Hapus klien"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <p className="mt-2 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                      {company.address || company.notes || 'Alamat belum dicatat.'}
                    </p>

                    <div className="mt-3 space-y-0.5 text-xs text-zinc-600 dark:text-zinc-300">
                      <div>
                        PIC Klien: <span className="font-medium">{company.picName || '—'}</span>
                        {company.picContact ? ` · ${company.picContact}` : ''}
                      </div>
                      <div className="text-slate-600 dark:text-slate-400">
                        Cabang: <span className="font-medium tabular-nums">{branchCount}</span> · Kontak:{' '}
                        <span className="font-medium tabular-nums">{contactCount}</span>
                        {company.accountManager ? ` · AM: ${company.accountManager}` : ''}
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-6 gap-1 border-t border-zinc-100 pt-3 text-center dark:border-zinc-800">
                      <div>
                        <div className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {assetCount}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">Aset</div>
                      </div>
                      <div>
                        <div className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {partOutCount}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">Part</div>
                      </div>
                      <div>
                        <div className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {maintCount}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">Maint.</div>
                      </div>
                      <div>
                        <div className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {projectCount}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">Project</div>
                      </div>
                      <div>
                        <div className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {contractCount}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">Kontrak</div>
                      </div>
                      <div>
                        <div className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {openTicketCount}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">Tiket</div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => onSelectCompanyContext(isSelected ? 'all' : company.id)}
                      className={`flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-medium transition-colors ${
                        isSelected
                          ? 'bg-brand-500 text-zinc-950 hover:bg-brand-600'
                          : 'border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
                      }`}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5" />}
                      {isSelected ? 'Klien Aktif (Klik untuk Reset)' : 'Filter Berdasarkan Klien Ini'}
                    </button>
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
