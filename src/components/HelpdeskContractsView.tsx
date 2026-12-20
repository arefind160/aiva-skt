import React, { useMemo, useState } from 'react';
import {
  FileCheck2,
  Headset,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import {
  CONTRACT_STATUSES,
  CompanyEntity,
  ContractStatus,
  HelpdeskTicket,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TicketPriority,
  TicketStatus,
  VaultEntry,
  VendorContract,
} from '../types/vault';
import { formatCurrencyIdr } from '../utils/storage';
import { useI18n } from '../utils/i18n';
import { InlineClientFilter } from './InlineClientFilter';

interface VendorContractsViewProps {
  contracts: VendorContract[];
  companies: CompanyEntity[];
  tickets: HelpdeskTicket[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  canEdit?: boolean;
  canCreateTicket?: boolean;
  onAddNewContract: () => void;
  onEditContract: (contract: VendorContract) => void;
  onDeleteContract: (contractId: string) => void;
  onCreateTicketForContract: (contract: VendorContract) => void;
}

const CONTRACT_STATUS_CLASS: Record<ContractStatus, string> = {
  Aktif: 'text-emerald-700 dark:text-emerald-400',
  'Akan Berakhir': 'text-amber-700 dark:text-amber-400',
  Berakhir: 'text-slate-600 dark:text-slate-400',
};

export function VendorContractsView({
  contracts,
  companies,
  tickets,
  activeCompanyId,
  onChangeActiveCompany,
  canEdit = true,
  canCreateTicket = true,
  onAddNewContract,
  onEditContract,
  onDeleteContract,
  onCreateTicketForContract,
}: VendorContractsViewProps) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ContractStatus | 'all'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contracts.filter((c) => {
      if (activeCompanyId !== 'all' && c.companyId !== activeCompanyId) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (q) {
        const hay = [c.contractCode, c.vendorName, c.serviceTitle, c.picVendor]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [contracts, activeCompanyId, statusFilter, search]);

  const totalMonthlyFee = filtered.reduce((acc, c) => acc + (c.monthlyFee || 0), 0);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>Helpdesk &amp; SLA</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{filtered.length} {t('Kontrak Vendor', 'Vendor Contracts')}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {t('Langganan', 'Subscription')} {formatCurrencyIdr(totalMonthlyFee)}/{t('bln', 'mo')}
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Langganan Kontrak Vendor IT', 'IT Vendor Contract Subscriptions')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Daftar kontrak MSP, SLA perbaikan perangkat, dan dukungan vendor IT per perusahaan beserta target waktu respons untuk tiket Helpdesk.',
                'Directory of MSP contracts, repair SLAs, and IT vendor support per client with response targets for Helpdesk tickets.'
              )}
            </p>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={onAddNewContract}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              {t('Tambah Kontrak Vendor', 'Add Vendor Contract')}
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
                  'Cari nomor kontrak, nama vendor, layanan, atau PIC vendor...',
                  'Search contract #, vendor name, service, or vendor PIC...'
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
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ContractStatus | 'all')}
              aria-label={t('Filter status kontrak', 'Filter contract status')}
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">{t('Semua Status Kontrak', 'All Contract Statuses')}</option>
              {CONTRACT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <FileCheck2 className="mx-auto h-7 w-7 text-slate-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {t('Belum ada kontrak vendor IT', 'No IT vendor contracts yet')}
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={onAddNewContract}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                <Plus className="h-4 w-4" />
                Tambah Kontrak Vendor
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filtered.map((ctr) => {
              const compName = ctr.companyId ? companyMap.get(ctr.companyId) : 'Umum';
              const linkedTickets = tickets.filter((t) => t.contractId === ctr.id);
              const activeTickets = linkedTickets.filter(
                (t) => t.status !== 'Selesai' && t.status !== 'Ditutup'
              ).length;

              return (
                <div
                  key={ctr.id}
                  className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                          <span className="font-mono">{ctr.contractCode}</span>
                          <span aria-hidden="true">·</span>
                          <span>{compName}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-medium ${CONTRACT_STATUS_CLASS[ctr.status]}`}>
                            {ctr.status}
                          </span>
                        </div>
                        <h2 className="mt-1 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                          {ctr.serviceTitle}
                        </h2>
                        <div className="text-xs font-medium text-brand-700 dark:text-brand-400">
                          Vendor: {ctr.vendorName} ({ctr.contractType})
                        </div>
                      </div>

                      {canEdit && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditContract(ctr)}
                            title="Edit kontrak"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {confirmDeleteId === ctr.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteContract(ctr.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded-lg bg-red-600 px-2 py-1 text-xs font-medium text-white"
                            >
                              Hapus
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(ctr.id)}
                              title="Hapus kontrak"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 border-t border-zinc-100 pt-3 text-xs sm:grid-cols-4 dark:border-zinc-800">
                      <div>
                        <div className="text-slate-600 dark:text-slate-400">Periode Kontrak</div>
                        <div className="mt-0.5 font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                          {ctr.endDate || '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-600 dark:text-slate-400">SLA Respons / Selesai</div>
                        <div className="mt-0.5 font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                          {ctr.slaResponseHours}j / {ctr.slaResolutionHours}j
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-600 dark:text-slate-400">Biaya / Bulan</div>
                        <div className="mt-0.5 font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                          {formatCurrencyIdr(ctr.monthlyFee)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-600 dark:text-slate-400">Tiket Helpdesk</div>
                        <div className="mt-0.5 tabular-nums text-zinc-900 dark:text-zinc-100">
                          {activeTickets} aktif / {linkedTickets.length} total
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                      PIC Vendor: <span className="text-zinc-800 dark:text-zinc-200">{ctr.picVendor || '—'}</span>
                      {ctr.contactPhone ? ` · ${ctr.contactPhone}` : ''}
                      {ctr.contactEmail ? ` · ${ctr.contactEmail}` : ''}
                    </div>
                  </div>

                  {canCreateTicket && (
                    <div className="mt-4 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={() => onCreateTicketForContract(ctr)}
                        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                      >
                        <Headset className="h-3.5 w-3.5 text-brand-700 dark:text-brand-400" />
                        Buat Tiket Helpdesk di Kontrak Ini
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

interface HelpdeskViewProps {
  tickets: HelpdeskTicket[];
  contracts: VendorContract[];
  companies: CompanyEntity[];
  entries: VaultEntry[];
  activeCompanyId: string;
  onAddNewTicket: () => void;
  onEditTicket: (ticket: HelpdeskTicket) => void;
  onDeleteTicket: (ticketId: string) => void;
  onChangeTicketStatus: (ticketId: string, status: TicketStatus) => void;
  onAddTicketFollowUp: (ticketId: string, author: string, message: string) => void;
}

const PRIORITY_TEXT: Record<TicketPriority, string> = {
  Rendah: 'text-slate-600 dark:text-slate-400',
  Normal: 'text-brand-700 dark:text-brand-400',
  Tinggi: 'text-amber-700 dark:text-amber-400',
  Kritis: 'text-red-600 dark:text-red-400',
};

const TICKET_STATUS_TEXT: Record<TicketStatus, string> = {
  Baru: 'text-brand-700 dark:text-brand-400',
  Diproses: 'text-amber-700 dark:text-amber-400',
  'Menunggu Vendor': 'text-sky-700 dark:text-sky-400',
  Selesai: 'text-emerald-700 dark:text-emerald-400',
  Ditutup: 'text-slate-600 dark:text-slate-400',
};

export function HelpdeskView({
  tickets,
  contracts,
  companies,
  entries,
  activeCompanyId,
  onAddNewTicket,
  onEditTicket,
  onDeleteTicket,
  onChangeTicketStatus,
  onAddTicketFollowUp,
}: HelpdeskViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TicketStatus | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(() => tickets[0]?.id ?? null);
  const [replyAuthor, setReplyAuthor] = useState('IT Support');
  const [replyMessage, setReplyMessage] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);
  const contractMap = useMemo(() => new Map(contracts.map((c) => [c.id, c])), [contracts]);
  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e.name])), [entries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (activeCompanyId !== 'all' && t.companyId !== activeCompanyId) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (q) {
        const contractName = t.contractId ? contractMap.get(t.contractId)?.vendorName ?? '' : '';
        const hay = [
          t.ticketNumber,
          t.title,
          t.requesterName,
          t.assignedAgent,
          t.description,
          contractName,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, activeCompanyId, statusFilter, priorityFilter, search, contractMap]);

  const selectedTicket = useMemo(
    () => filtered.find((t) => t.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  const openCount = filtered.filter((t) => t.status !== 'Selesai' && t.status !== 'Ditutup').length;

  const handleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyMessage.trim()) return;
    onAddTicketFollowUp(
      selectedTicket.id,
      replyAuthor.trim() || 'IT Support',
      replyMessage.trim()
    );
    setReplyMessage('');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>Operasional IT &amp; Layanan</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{filtered.length} Tiket</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{openCount} Aktif</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Helpdesk Kontrak Vendor IT
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Kelola tiket insiden dan permintaan layanan yang tercakup dalam langganan kontrak vendor IT, lengkap dengan SLA dan riwayat tindak lanjut.
            </p>
          </div>

          <button
            type="button"
            onClick={onAddNewTicket}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Buat Tiket Helpdesk
          </button>
        </div>

        {/* Filters */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-6">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor tiket, judul keluhan, pemohon, vendor..."
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as TicketStatus | 'all')}
                aria-label="Filter status tiket"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
              >
                <option value="all">Semua Status Tiket</option>
                {TICKET_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as TicketPriority | 'all')}
                aria-label="Filter prioritas tiket"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
              >
                <option value="all">Semua Prioritas</option>
                {TICKET_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <Headset className="mx-auto h-7 w-7 text-slate-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Belum ada tiket helpdesk yang cocok
            </p>
            <button
              type="button"
              onClick={onAddNewTicket}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
            >
              <Plus className="h-4 w-4" />
              Buat Tiket Baru
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Ticket List 5 Cols */}
            <div className="space-y-2.5 lg:col-span-5">
              {filtered.map((tkt) => {
                const contract = tkt.contractId ? contractMap.get(tkt.contractId) : null;
                const compName = tkt.companyId ? companyMap.get(tkt.companyId) : 'Umum';
                const active = selectedTicket?.id === tkt.id;

                return (
                  <button
                    key={tkt.id}
                    type="button"
                    onClick={() => setSelectedId(tkt.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                      active
                        ? 'border-brand-500 bg-white dark:border-brand-500 dark:bg-zinc-900'
                        : 'border-zinc-200/90 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-medium text-slate-600 dark:text-slate-400">
                        {tkt.ticketNumber} ·{' '}
                        <span className={PRIORITY_TEXT[tkt.priority]}>{tkt.priority}</span>
                      </span>
                      <span className={`font-medium ${TICKET_STATUS_TEXT[tkt.status]}`}>
                        {tkt.status}
                      </span>
                    </div>
                    <h2 className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {tkt.title}
                    </h2>
                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {compName}
                      {contract ? ` · ${contract.vendorName}` : ''}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Ticket Thread & SLA Panel 7 Cols */}
            {selectedTicket && (
              <div className="space-y-5 rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4 sm:flex-row sm:items-start sm:justify-between dark:border-zinc-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <span className="font-mono">{selectedTicket.ticketNumber}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedTicket.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-medium ${PRIORITY_TEXT[selectedTicket.priority]}`}>
                        Prioritas {selectedTicket.priority}
                      </span>
                    </div>
                    <h2 className="mt-1 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                      {selectedTicket.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={selectedTicket.status}
                      onChange={(e) =>
                        onChangeTicketStatus(selectedTicket.id, e.target.value as TicketStatus)
                      }
                      aria-label="Ubah status tiket"
                      className="h-8 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                    >
                      {TICKET_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onEditTicket(selectedTicket)}
                      title="Edit tiket"
                      className="rounded-lg border border-zinc-200 p-1.5 text-slate-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    {confirmDeleteId === selectedTicket.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteTicket(selectedTicket.id);
                          setConfirmDeleteId(null);
                        }}
                        className="h-8 rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white"
                      >
                        Hapus
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(selectedTicket.id)}
                        title="Hapus tiket"
                        className="rounded-lg border border-zinc-200 p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:border-zinc-700 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                  <div>
                    <div className="text-slate-600 dark:text-slate-400">Perusahaan</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {selectedTicket.companyId
                        ? companyMap.get(selectedTicket.companyId)
                        : 'Umum'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600 dark:text-slate-400">Pemohon</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {selectedTicket.requesterName || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600 dark:text-slate-400">Ditangani Oleh</div>
                    <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                      {selectedTicket.assignedAgent || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-600 dark:text-slate-400">Batas SLA</div>
                    <div className="mt-0.5 font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                      {selectedTicket.slaDueDate || '—'}
                    </div>
                  </div>
                </div>

                {selectedTicket.contractId && contractMap.get(selectedTicket.contractId) && (
                  <div className="rounded-xl border border-brand-200 bg-brand-50/70 p-3 text-xs dark:border-brand-900/60 dark:bg-brand-950/30">
                    <div className="font-medium text-brand-800 dark:text-brand-300">
                      Kontrak Terkait: {contractMap.get(selectedTicket.contractId)!.serviceTitle}
                    </div>
                    <div className="mt-0.5 text-zinc-600 dark:text-zinc-400">
                      {contractMap.get(selectedTicket.contractId)!.vendorName} · SLA Respons{' '}
                      {contractMap.get(selectedTicket.contractId)!.slaResponseHours} jam · PIC{' '}
                      {contractMap.get(selectedTicket.contractId)!.picVendor || '—'}
                    </div>
                  </div>
                )}

                {selectedTicket.assetEntryId && entryMap.get(selectedTicket.assetEntryId) && (
                  <div className="text-xs text-zinc-600 dark:text-zinc-400">
                    Perangkat Terdampak:{' '}
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {entryMap.get(selectedTicket.assetEntryId)}
                    </span>
                  </div>
                )}

                <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Deskripsi Masalah
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                    {selectedTicket.description || '—'}
                  </p>
                </div>

                {/* Follow-Up Log (GLPI Ticket Timeline) */}
                <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <h3 className="mb-3 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Riwayat Tindak Lanjut ({selectedTicket.updates.length})
                  </h3>

                  {selectedTicket.updates.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-zinc-200 p-3 text-center text-xs text-slate-500 dark:border-zinc-800">
                      Belum ada catatan tindak lanjut. Tambahkan pembaruan di bawah ini.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {selectedTicket.updates.map((upd) => (
                        <div
                          key={upd.id}
                          className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                              {upd.author}
                            </span>
                            <span className="font-mono tabular-nums">
                              {new Date(upd.timestamp).toLocaleString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="mt-1 text-zinc-800 dark:text-zinc-200">{upd.message}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleFollowUpSubmit} className="mt-4 space-y-2.5">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        value={replyAuthor}
                        onChange={(e) => setReplyAuthor(e.target.value)}
                        placeholder="Nama pengirim (IT / Vendor)"
                        className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                      <input
                        type="text"
                        value={replyMessage}
                        onChange={(e) => setReplyMessage(e.target.value)}
                        placeholder="Tulis catatan tindak lanjut / progres dari vendor..."
                        className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none sm:col-span-2 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Kirim Tindak Lanjut
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
