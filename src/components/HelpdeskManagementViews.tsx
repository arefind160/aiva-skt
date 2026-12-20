import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  ClockAlert,
  Columns3,
  Copy,
  FileSpreadsheet,
  Headset,
  Pencil,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  CompanyEntity,
  HelpdeskTicket,
  KnowledgeArticle,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  VaultEntry,
  VendorContract,
} from '../types/vault';
import { useI18n } from '../utils/i18n';
import { exportCsvRows } from '../utils/accountingHelpers';
import { InlineClientFilter } from './InlineClientFilter';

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

function getSlaDeltaDays(slaDueDate: string): number | null {
  if (!slaDueDate) return null;
  const dueMs = new Date(`${slaDueDate}T00:00:00`).getTime();
  if (Number.isNaN(dueMs)) return null;
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
  return Math.ceil((dueMs - todayMs) / (1000 * 60 * 60 * 24));
}

function getSlaLabel(
  ticket: HelpdeskTicket
): { text: string; toneClass: string; isOverdue: boolean; isUrgent: boolean } {
  if (ticket.status === 'Selesai' || ticket.status === 'Ditutup') {
    return {
      text: 'Tuntas',
      toneClass: 'text-emerald-700 dark:text-emerald-400',
      isOverdue: false,
      isUrgent: false,
    };
  }
  const days = getSlaDeltaDays(ticket.slaDueDate);
  if (days === null) {
    return {
      text: 'Tanpa Target SLA',
      toneClass: 'text-slate-600 dark:text-slate-400',
      isOverdue: false,
      isUrgent: false,
    };
  }
  if (days < 0) {
    return {
      text: `Lewat ${Math.abs(days)} hr`,
      toneClass: 'text-red-600 dark:text-red-400',
      isOverdue: true,
      isUrgent: true,
    };
  }
  if (days === 0) {
    return {
      text: 'Jatuh Tempo Hari Ini',
      toneClass: 'text-red-600 dark:text-red-400',
      isOverdue: false,
      isUrgent: true,
    };
  }
  if (days === 1) {
    return {
      text: 'Sisa 1 hari',
      toneClass: 'text-amber-700 dark:text-amber-400',
      isOverdue: false,
      isUrgent: true,
    };
  }
  return {
    text: `Sisa ${days} hari`,
    toneClass: 'text-zinc-600 dark:text-zinc-400',
    isOverdue: false,
    isUrgent: false,
  };
}

/* ============================================================================
 * 1. ANTREAN & DETAIL TIKET HELPDESK (hd_tickets)
 * ========================================================================== */
interface HelpdeskTicketsViewProps {
  tickets: HelpdeskTicket[];
  contracts: VendorContract[];
  companies: CompanyEntity[];
  entries: VaultEntry[];
  knowledgeArticles: KnowledgeArticle[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  initialSelectedTicketId?: string | null;
  onAddNewTicket: () => void;
  onEditTicket: (ticket: HelpdeskTicket) => void;
  onDeleteTicket: (ticketId: string) => void;
  onChangeTicketStatus: (ticketId: string, status: TicketStatus) => void;
  onAddTicketFollowUp: (ticketId: string, author: string, message: string) => void;
  onOpenKbPage?: () => void;
}

export function HelpdeskTicketsView({
  tickets,
  contracts,
  companies,
  entries,
  knowledgeArticles,
  activeCompanyId,
  onChangeActiveCompany,
  initialSelectedTicketId,
  onAddNewTicket,
  onEditTicket,
  onDeleteTicket,
  onChangeTicketStatus,
  onAddTicketFollowUp,
  onOpenKbPage,
}: HelpdeskTicketsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TicketStatus | 'all'>('all');
  const { t } = useI18n();
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<TicketCategory | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialSelectedTicketId ?? tickets[0]?.id ?? null
  );
  const [replyAuthor, setReplyAuthor] = useState('IT Support');
  const [replyMessage, setReplyMessage] = useState('');
  const [selectedKbId, setSelectedKbId] = useState('');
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
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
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
  }, [tickets, activeCompanyId, statusFilter, priorityFilter, categoryFilter, search, contractMap]);

  const selectedTicket = useMemo(
    () => filtered.find((t) => t.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  const openCount = filtered.filter((t) => t.status !== 'Selesai' && t.status !== 'Ditutup').length;
  const vendorWaitingCount = filtered.filter((t) => t.status === 'Menunggu Vendor').length;

  const handleApplyKbToReply = (articleId: string) => {
    setSelectedKbId(articleId);
    const article = knowledgeArticles.find((kb) => kb.id === articleId);
    if (!article) return;
    setReplyMessage(`[Ref SOP ${article.articleCode} · ${article.title}]\n${article.solutionSteps}`);
  };

  const handleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyMessage.trim()) return;
    onAddTicketFollowUp(
      selectedTicket.id,
      replyAuthor.trim() || 'IT Support',
      replyMessage.trim()
    );
    setReplyMessage('');
    setSelectedKbId('');
  };

  const handleExportCsv = () => {
    const headers = [
      'No. Tiket',
      'Judul / Keluhan',
      'Perusahaan Klien',
      'Pemohon',
      'Kategori',
      'Prioritas',
      'Status',
      'PIC / Agen',
      'Target SLA',
      'Tanggal Dibuat',
      'Tanggal Selesai',
      'Catatan Resolusi',
    ];
    const rows = filtered.map((tk) => [
      tk.ticketNumber,
      tk.title,
      tk.companyId ? companyMap.get(tk.companyId) ?? '' : 'Internal',
      tk.requesterName,
      tk.category,
      tk.priority,
      tk.status,
      tk.assignedAgent,
      tk.slaDueDate,
      tk.createdAt.slice(0, 10),
      tk.resolvedAt ? tk.resolvedAt.slice(0, 10) : '',
      tk.solutionNote ?? '',
    ]);
    exportCsvRows(`tiket-helpdesk-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>Helpdesk &amp; SLA</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{filtered.length} {t('Tiket', 'Tickets')}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{openCount} {t('Aktif', 'Open')}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{vendorWaitingCount} {t('Menunggu Vendor', 'Awaiting Vendor')}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Antrean & Tiket Helpdesk', 'Helpdesk Tickets & Queue')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Pusat penanganan insiden, permintaan layanan, eskalasi kontrak vendor IT, dan tindak lanjut teknis.',
                'Central hub for incident handling, service requests, IT vendor escalation, and technical follow-ups.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {t('Ekspor CSV', 'Export CSV')}
            </button>
            <button
              type="button"
              onClick={onAddNewTicket}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              {t('Buat Tiket Helpdesk', 'Create Ticket')}
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor tiket, keluhan, pemohon, agen, atau vendor..."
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
              onChange={(e) => setStatusFilter(e.target.value as TicketStatus | 'all')}
              aria-label="Filter status tiket"
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">Semua Status</option>
              {TICKET_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as TicketPriority | 'all')}
              aria-label="Filter prioritas tiket"
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">Semua Prioritas</option>
              {TICKET_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as TicketCategory | 'all')}
              aria-label="Filter kategori tiket"
              className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
            >
              <option value="all">Semua Kategori</option>
              {TICKET_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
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
            {/* Ticket Queue List */}
            <div className="space-y-2.5 lg:col-span-5">
              {filtered.map((tkt) => {
                const contract = tkt.contractId ? contractMap.get(tkt.contractId) : null;
                const compName = tkt.companyId ? companyMap.get(tkt.companyId) : 'Umum';
                const active = selectedTicket?.id === tkt.id;
                const sla = getSlaLabel(tkt);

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
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <span className="truncate">
                        {compName}
                        {contract ? ` · ${contract.vendorName}` : ''}
                      </span>
                      <span className={`shrink-0 font-mono text-xs font-medium tabular-nums ${sla.toneClass}`}>
                        {sla.text}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Ticket Detail & Follow-up Workspace */}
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
                      <span aria-hidden="true">·</span>
                      <span className={`font-mono font-medium tabular-nums ${getSlaLabel(selectedTicket).toneClass}`}>
                        {getSlaLabel(selectedTicket).text}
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
                      {contractMap.get(selectedTicket.contractId)!.slaResponseHours} jam · SLA Selesai{' '}
                      {contractMap.get(selectedTicket.contractId)!.slaResolutionHours} jam · PIC{' '}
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

                {/* Follow-Up Timeline + KB Quick Insert */}
                <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Riwayat Tindak Lanjut ({selectedTicket.updates.length})
                    </h3>
                    {onOpenKbPage && (
                      <button
                        type="button"
                        onClick={onOpenKbPage}
                        className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
                      >
                        Lihat Semua SOP / KB
                      </button>
                    )}
                  </div>

                  {selectedTicket.updates.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-zinc-200 p-3 text-center text-xs text-slate-500 dark:border-zinc-800">
                      Belum ada catatan tindak lanjut. Tambahkan pembaruan atau sisipkan langkah SOP di bawah ini.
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
                          <p className="mt-1 whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">
                            {upd.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleFollowUpSubmit} className="mt-4 space-y-2.5">
                    {knowledgeArticles.length > 0 && (
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <select
                          value={selectedKbId}
                          onChange={(e) => handleApplyKbToReply(e.target.value)}
                          aria-label="Sisipkan solusi dari Basis Pengetahuan"
                          className="h-8 flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-300"
                        >
                          <option value="">-- Sisipkan SOP / Solusi dari Basis Pengetahuan --</option>
                          {knowledgeArticles.map((kb) => (
                            <option key={kb.id} value={kb.id}>
                              [{kb.articleCode}] {kb.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        value={replyAuthor}
                        onChange={(e) => setReplyAuthor(e.target.value)}
                        placeholder="Nama pengirim (IT / Vendor)"
                        className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
                      />
                      <textarea
                        rows={2}
                        value={replyMessage}
                        onChange={(e) => setReplyMessage(e.target.value)}
                        placeholder="Tulis catatan tindak lanjut, eskalasi vendor, atau solusi penyelesaian..."
                        className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none sm:col-span-2 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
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

/* ============================================================================
 * 2. PAPAN STATUS HELPDESK / KANBAN (hd_board)
 * ========================================================================== */
export function HelpdeskBoardView({
  tickets,
  companies,
  contracts,
  activeCompanyId,
  onChangeActiveCompany,
  onAddNewTicket,
  onChangeTicketStatus,
  onOpenTicketInQueue,
}: {
  tickets: HelpdeskTicket[];
  companies: CompanyEntity[];
  contracts: VendorContract[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  onAddNewTicket: () => void;
  onChangeTicketStatus: (ticketId: string, status: TicketStatus) => void;
  onOpenTicketInQueue: (ticketId: string) => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);
  const contractMap = useMemo(() => new Map(contracts.map((c) => [c.id, c])), [contracts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (activeCompanyId !== 'all' && t.companyId !== activeCompanyId) return false;
      if (q) {
        const hay = [t.ticketNumber, t.title, t.assignedAgent, t.requesterName]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, activeCompanyId, search]);

  const columns: {
    key: string;
    title: string;
    statuses: TicketStatus[];
    quickMoveOptions: TicketStatus[];
  }[] = [
    {
      key: 'Baru',
      title: 'Antrean Baru',
      statuses: ['Baru'],
      quickMoveOptions: ['Diproses', 'Menunggu Vendor'],
    },
    {
      key: 'Diproses',
      title: 'Sedang Diproses',
      statuses: ['Diproses'],
      quickMoveOptions: ['Menunggu Vendor', 'Selesai'],
    },
    {
      key: 'Menunggu Vendor',
      title: 'Eskalasi / Menunggu Vendor',
      statuses: ['Menunggu Vendor'],
      quickMoveOptions: ['Diproses', 'Selesai'],
    },
    {
      key: 'Selesai',
      title: 'Selesai & Ditutup',
      statuses: ['Selesai', 'Ditutup'],
      quickMoveOptions: ['Ditutup', 'Diproses'],
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>Helpdesk &amp; SLA</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{filtered.length} {t('Tiket pada Papan Status', 'Tickets on Board')}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Papan Status Tiket (Kanban)', 'Ticket Status Board (Kanban)')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Pantau alur penyelesaian tiket secara visual dari antrean masuk, penanganan teknisi, hingga eskalasi vendor.',
                'Track ticket resolution visually from incoming queue and technician work through vendor escalation.'
              )}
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

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter cepat nomor tiket, judul, atau agen..."
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <InlineClientFilter
              companies={companies}
              value={activeCompanyId}
              onChange={onChangeActiveCompany}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <Columns3 className="mx-auto h-7 w-7 text-slate-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Belum ada tiket pada papan status
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {columns.map((col) => {
              const items = filtered.filter((t) => col.statuses.includes(t.status));
              return (
                <div
                  key={col.key}
                  className="flex flex-col rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-zinc-100 pb-2.5 dark:border-zinc-800">
                    <h2 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {col.title}
                    </h2>
                    <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-400">
                      {items.length}
                    </span>
                  </div>

                  {items.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-zinc-200 py-8 text-center text-xs text-slate-500 dark:border-zinc-800">
                      Kosong
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {items.map((tkt) => {
                        const sla = getSlaLabel(tkt);
                        const compName = tkt.companyId ? companyMap.get(tkt.companyId) : 'Umum';
                        const contract = tkt.contractId ? contractMap.get(tkt.contractId) : null;

                        return (
                          <div
                            key={tkt.id}
                            className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-mono text-slate-600 dark:text-slate-400">
                                {tkt.ticketNumber}
                              </span>
                              <span className={`font-medium ${PRIORITY_TEXT[tkt.priority]}`}>
                                {tkt.priority}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => onOpenTicketInQueue(tkt.id)}
                              className="mt-1.5 text-left text-xs font-semibold text-zinc-900 hover:text-brand-700 dark:text-zinc-100 dark:hover:text-brand-400"
                            >
                              {tkt.title}
                            </button>

                            <div className="mt-2 space-y-0.5 text-xs text-slate-600 dark:text-slate-400">
                              <div className="truncate">{compName}</div>
                              <div className="truncate">
                                Agen: {tkt.assignedAgent || 'Belum ditugaskan'}
                              </div>
                              {contract && (
                                <div className="truncate text-brand-700 dark:text-brand-400">
                                  Vendor: {contract.vendorName}
                                </div>
                              )}
                            </div>

                            <div className="mt-2.5 flex items-center justify-between border-t border-zinc-200/70 pt-2 text-xs dark:border-zinc-800">
                              <span className={`font-mono font-medium tabular-nums ${sla.toneClass}`}>
                                {sla.text}
                              </span>
                              <div className="flex items-center gap-1">
                                {col.quickMoveOptions
                                  .filter((target) => target !== tkt.status)
                                  .slice(0, 2)
                                  .map((targetStatus) => (
                                    <button
                                      key={targetStatus}
                                      type="button"
                                      onClick={() => onChangeTicketStatus(tkt.id, targetStatus)}
                                      className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                                    >
                                      → {targetStatus === 'Menunggu Vendor' ? 'Vendor' : targetStatus}
                                    </button>
                                  ))}
                              </div>
                            </div>
                          </div>
                        );
                      })}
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

/* ============================================================================
 * 3. PEMANTAUAN SLA & ESKALASI (hd_sla)
 * ========================================================================== */
export function HelpdeskSlaView({
  tickets,
  contracts,
  companies,
  activeCompanyId,
  onChangeActiveCompany,
  onOpenTicketInQueue,
  onChangeTicketStatus,
}: {
  tickets: HelpdeskTicket[];
  contracts: VendorContract[];
  companies: CompanyEntity[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  onOpenTicketInQueue: (ticketId: string) => void;
  onChangeTicketStatus: (ticketId: string, status: TicketStatus) => void;
}) {
  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);
  const contractMap = useMemo(() => new Map(contracts.map((c) => [c.id, c])), [contracts]);

  const scopedTickets = useMemo(
    () =>
      tickets.filter((t) => activeCompanyId === 'all' || t.companyId === activeCompanyId),
    [tickets, activeCompanyId]
  );

  const openTickets = useMemo(
    () => scopedTickets.filter((t) => t.status !== 'Selesai' && t.status !== 'Ditutup'),
    [scopedTickets]
  );

  const overdueTickets = useMemo(
    () =>
      openTickets.filter((t) => {
        const d = getSlaDeltaDays(t.slaDueDate);
        return d !== null && d < 0;
      }),
    [openTickets]
  );

  const urgentTickets = useMemo(
    () =>
      openTickets.filter((t) => {
        const d = getSlaDeltaDays(t.slaDueDate);
        return d !== null && d >= 0 && d <= 1;
      }),
    [openTickets]
  );

  const escalatedVendorTickets = useMemo(
    () => openTickets.filter((t) => t.status === 'Menunggu Vendor' || t.priority === 'Kritis'),
    [openTickets]
  );

  const slaCompliancePct = useMemo(() => {
    if (scopedTickets.length === 0) return 100;
    const onTrackCount = scopedTickets.length - overdueTickets.length;
    return Math.round((onTrackCount / scopedTickets.length) * 100);
  }, [scopedTickets.length, overdueTickets.length]);

  const prioritizedQueue = useMemo(() => {
    return [...openTickets].sort((a, b) => {
      const da = getSlaDeltaDays(a.slaDueDate) ?? 9999;
      const db = getSlaDeltaDays(b.slaDueDate) ?? 9999;
      return da - db;
    });
  }, [openTickets]);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>Helpdesk &amp; SLA</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{openTickets.length} Tiket Aktif Dipantau</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Pemantauan SLA &amp; Eskalasi
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Awasi tiket yang melewati tenggat SLA, mendekati jatuh tempo, atau sedang menunggu tindak lanjut vendor kontrak IT.
          </p>
          </div>
          <InlineClientFilter
            companies={companies}
            value={activeCompanyId}
            onChange={onChangeActiveCompany}
          />
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Melewati Batas SLA
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-red-600 dark:text-red-400">
              {overdueTickets.length}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Tiket aktif berstatus terlambat
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Jatuh Tempo &le; 24 Jam
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {urgentTickets.length}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Perlu penyelesaian prioritas
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Eskalasi Vendor / Kritis
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-sky-700 dark:text-sky-400">
              {escalatedVendorTickets.length}
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Menunggu vendor atau prioritas kritis
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Kepatuhan SLA Keseluruhan
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {slaCompliancePct}%
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Dari total {scopedTickets.length} tiket tercatat
            </div>
          </div>
        </div>

        {/* Prioritized SLA Watchlist */}
        <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClockAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Daftar Prioritas Tenggat SLA Tiket Aktif
              </h2>
            </div>
            <span className="text-xs tabular-nums text-slate-500">
              {prioritizedQueue.length} tiket terbuka
            </span>
          </div>

          {prioritizedQueue.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 py-12 text-center dark:border-zinc-800">
              <ShieldCheck className="mx-auto h-7 w-7 text-emerald-600 dark:text-emerald-400" />
              <p className="mt-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Seluruh tiket aktif sudah terselesaikan
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Tidak ada antrean tiket yang mendekati atau melewati target SLA saat ini.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:text-zinc-400">
                  <tr>
                    <th className="py-2.5 pr-4">Tiket &amp; Subjek</th>
                    <th className="py-2.5 pr-4">Klien / Kontrak Vendor</th>
                    <th className="py-2.5 pr-4">Target SLA Kontrak</th>
                    <th className="py-2.5 pr-4">Batas Waktu</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {prioritizedQueue.map((tkt) => {
                    const sla = getSlaLabel(tkt);
                    const contract = tkt.contractId ? contractMap.get(tkt.contractId) : null;
                    const compName = tkt.companyId ? companyMap.get(tkt.companyId) : 'Umum';
                    return (
                      <tr key={tkt.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono text-slate-600 dark:text-slate-400">
                              {tkt.ticketNumber}
                            </span>
                            <span className={`font-medium ${PRIORITY_TEXT[tkt.priority]}`}>
                              {tkt.priority}
                            </span>
                          </div>
                          <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                            {tkt.title}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div className="text-zinc-900 dark:text-zinc-100">{compName}</div>
                          <div className="text-slate-600 dark:text-slate-400">
                            {contract ? contract.vendorName : 'Penanganan Internal'}
                          </div>
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-300">
                          {contract
                            ? `Resp ${contract.slaResponseHours}j / Sol ${contract.slaResolutionHours}j`
                            : 'Standar Internal'}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-mono text-xs tabular-nums text-zinc-800 dark:text-zinc-200">
                            {tkt.slaDueDate || '—'}
                          </div>
                          <div className={`font-mono text-xs font-medium tabular-nums ${sla.toneClass}`}>
                            {sla.isOverdue && <AlertTriangle className="mr-1 inline h-3 w-3" />}
                            {sla.text}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <select
                            value={tkt.status}
                            onChange={(e) =>
                              onChangeTicketStatus(tkt.id, e.target.value as TicketStatus)
                            }
                            aria-label={`Ubah status ${tkt.ticketNumber}`}
                            className="h-8 rounded-lg border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
                          >
                            {TICKET_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => onOpenTicketInQueue(tkt.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                          >
                            Buka
                            <ArrowRight className="h-3.5 w-3.5" />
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

/* ============================================================================
 * 4. BASIS PENGETAHUAN / KNOWLEDGE BASE & SOP (hd_kb)
 * ========================================================================== */
export function HelpdeskKnowledgeView({
  articles,
  onAddNewArticle,
  onEditArticle,
  onDeleteArticle,
}: {
  articles: KnowledgeArticle[];
  onAddNewArticle: () => void;
  onEditArticle: (article: KnowledgeArticle) => void;
  onDeleteArticle: (articleId: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<TicketCategory | 'all'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((kb) => {
      if (categoryFilter !== 'all' && kb.category !== categoryFilter) return false;
      if (q) {
        const hay = [kb.articleCode, kb.title, kb.symptoms, kb.solutionSteps, kb.tags.join(' ')]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [articles, categoryFilter, search]);

  const handleCopySteps = (kb: KnowledgeArticle) => {
    navigator.clipboard.writeText(`${kb.title}\n\n${kb.solutionSteps}`);
    setCopiedId(kb.id);
    window.setTimeout(() => setCopiedId((curr) => (curr === kb.id ? null : curr)), 1800);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>Helpdesk &amp; SLA</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{filtered.length} Panduan SOP</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Basis Pengetahuan &amp; SOP Troubleshooting
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Dokumentasi solusi standar (runbook) yang dapat disisipkan langsung ke tindak lanjut tiket Helpdesk.
            </p>
          </div>

          <button
            type="button"
            onClick={onAddNewArticle}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Tambah Artikel SOP
          </button>
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-8">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode KB, gejala error, langkah penyelesaian, atau tag..."
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>

            <div className="md:col-span-4">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as TicketCategory | 'all')}
                aria-label="Filter kategori basis pengetahuan"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
              >
                <option value="all">Semua Kategori Masalah</option>
                {TICKET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <BookOpen className="mx-auto h-7 w-7 text-slate-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Belum ada artikel basis pengetahuan
            </p>
            <button
              type="button"
              onClick={onAddNewArticle}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
            >
              <Plus className="h-4 w-4" />
              Tambah Artikel SOP
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filtered.map((kb) => (
              <article
                key={kb.id}
                className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                        <span className="font-mono font-medium text-brand-700 dark:text-brand-400">
                          {kb.articleCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{kb.category}</span>
                        {kb.author && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Oleh {kb.author}</span>
                          </>
                        )}
                      </div>
                      <h2 className="mt-1 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                        {kb.title}
                      </h2>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditArticle(kb)}
                        title="Edit artikel SOP"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      {confirmDeleteId === kb.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteArticle(kb.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-red-600 px-2 py-1 text-xs font-medium text-white"
                        >
                          Hapus
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(kb.id)}
                          title="Hapus artikel SOP"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {kb.symptoms && (
                    <div className="mt-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                      <div className="font-medium text-zinc-700 dark:text-zinc-300">
                        Gejala / Kondisi Awal
                      </div>
                      <p className="mt-1 text-zinc-600 dark:text-zinc-400">{kb.symptoms}</p>
                    </div>
                  )}

                  <div className="mt-3">
                    <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Langkah Penanganan Standar
                    </div>
                    <pre className="mt-1.5 whitespace-pre-wrap font-sans text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                      {kb.solutionSteps}
                    </pre>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    {kb.tags.length > 0 ? kb.tags.join(' · ') : 'Panduan Umum'}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopySteps(kb)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    {copiedId === kb.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        Tersalin
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Salin Solusi
                      </>
                    )}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. BEBAN AGEN & STATISTIK LAYANAN HELPDESK (hd_reports)
 * ========================================================================== */
export function HelpdeskReportsView({
  tickets,
  companies,
  contracts,
  activeCompanyId,
  onChangeActiveCompany,
}: {
  tickets: HelpdeskTicket[];
  companies: CompanyEntity[];
  contracts: VendorContract[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
}) {
  const scopedTickets = useMemo(
    () => tickets.filter((t) => activeCompanyId === 'all' || t.companyId === activeCompanyId),
    [tickets, activeCompanyId]
  );

  const totalCount = scopedTickets.length;
  const solvedCount = scopedTickets.filter(
    (t) => t.status === 'Selesai' || t.status === 'Ditutup'
  ).length;
  const openCount = totalCount - solvedCount;
  const resolutionRate = totalCount > 0 ? Math.round((solvedCount / totalCount) * 100) : 0;

  const agentStats = useMemo(() => {
    const map = new Map<
      string,
      { agent: string; total: number; open: number; solved: number; overdue: number }
    >();
    for (const t of scopedTickets) {
      const name = t.assignedAgent?.trim() || 'Belum Ditugaskan';
      const entry = map.get(name) ?? { agent: name, total: 0, open: 0, solved: 0, overdue: 0 };
      entry.total += 1;
      const isSolved = t.status === 'Selesai' || t.status === 'Ditutup';
      if (isSolved) {
        entry.solved += 1;
      } else {
        entry.open += 1;
        const d = getSlaDeltaDays(t.slaDueDate);
        if (d !== null && d < 0) entry.overdue += 1;
      }
      map.set(name, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [scopedTickets]);

  const categoryStats = useMemo(() => {
    return TICKET_CATEGORIES.map((cat) => {
      const count = scopedTickets.filter((t) => t.category === cat).length;
      const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
      return { category: cat, count, pct };
    });
  }, [scopedTickets, totalCount]);

  const priorityStats = useMemo(() => {
    return TICKET_PRIORITIES.map((prio) => {
      const count = scopedTickets.filter((t) => t.priority === prio).length;
      const open = scopedTickets.filter(
        (t) => t.priority === prio && t.status !== 'Selesai' && t.status !== 'Ditutup'
      ).length;
      return { priority: prio, count, open };
    });
  }, [scopedTickets]);

  const clientStats = useMemo(() => {
    return companies.map((cmp) => {
      const cmpTickets = tickets.filter((t) => t.companyId === cmp.id);
      const cmpOpen = cmpTickets.filter(
        (t) => t.status !== 'Selesai' && t.status !== 'Ditutup'
      ).length;
      const cmpContracts = contracts.filter(
        (c) => c.companyId === cmp.id && c.status !== 'Berakhir'
      ).length;
      return {
        id: cmp.id,
        name: cmp.name,
        code: cmp.code,
        total: cmpTickets.length,
        open: cmpOpen,
        solved: cmpTickets.length - cmpOpen,
        activeContracts: cmpContracts,
      };
    });
  }, [companies, tickets, contracts]);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-6 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>Helpdesk &amp; SLA</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{totalCount} Total Tiket</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Beban Agen &amp; Statistik Layanan
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Ringkasan performa penyelesaian tiket per teknisi/vendor, distribusi kategori gangguan, serta cakupan klien kontrak.
            </p>
          </div>
          <InlineClientFilter
            companies={companies}
            value={activeCompanyId}
            onChange={onChangeActiveCompany}
          />
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">Total Tiket</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {totalCount}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">Sedang Berjalan</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {openCount}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">Tiket Tuntas</div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {solvedCount}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Rasio Penyelesaian
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {resolutionRate}%
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Workload per Agent / Vendor */}
          <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-4 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-brand-700 dark:text-brand-400" />
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Beban Penanganan Agen &amp; Vendor
              </h2>
            </div>

            {agentStats.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-600 dark:text-slate-400">
                Belum ada data penugasan agen.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-zinc-200 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:text-zinc-400">
                    <tr>
                      <th className="py-2 pr-4">Agen / Vendor PIC</th>
                      <th className="py-2 pr-4 text-right">Total</th>
                      <th className="py-2 pr-4 text-right">Aktif</th>
                      <th className="py-2 pr-4 text-right">Selesai</th>
                      <th className="py-2 text-right">Lewat SLA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {agentStats.map((row) => (
                      <tr key={row.agent}>
                        <td className="py-2.5 pr-4 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                          {row.agent}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                          {row.total}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums text-amber-700 dark:text-amber-400">
                          {row.open}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
                          {row.solved}
                        </td>
                        <td
                          className={`py-2.5 text-right font-mono text-xs tabular-nums ${
                            row.overdue > 0
                              ? 'font-semibold text-red-600 dark:text-red-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {row.overdue}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Category & Priority Distribution */}
          <section className="space-y-6 rounded-2xl border border-zinc-200/90 bg-white p-6 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Distribusi Kategori Tiket
              </h2>
              <div className="mt-3 space-y-3">
                {categoryStats.map((item) => (
                  <div key={item.category}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-700 dark:text-zinc-300">{item.category}</span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-brand-500 dark:bg-brand-400"
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
              <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Sebaran Prioritas
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {priorityStats.map((p) => (
                  <div
                    key={p.priority}
                    className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60"
                  >
                    <div className={`text-xs font-semibold ${PRIORITY_TEXT[p.priority]}`}>
                      {p.priority}
                    </div>
                    <div className="mt-1 text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {p.count} total · {p.open} aktif
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Client Contract Ticket Breakdown */}
        <section className="rounded-2xl border border-zinc-200/90 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-4 text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Ringkasan Tiket per Perusahaan Klien
          </h2>
          {clientStats.length === 0 ? (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Belum ada perusahaan klien terdaftar.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:text-zinc-400">
                  <tr>
                    <th className="py-2 pr-4">Perusahaan Klien</th>
                    <th className="py-2 pr-4 text-right">Kontrak Aktif</th>
                    <th className="py-2 pr-4 text-right">Tiket Aktif</th>
                    <th className="py-2 pr-4 text-right">Tiket Tuntas</th>
                    <th className="py-2 text-right">Total Tiket</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {clientStats.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 pr-4 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                        <span className="mr-2 font-mono text-slate-500">{row.code}</span>
                        {row.name}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-300">
                        {row.activeContracts}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums text-amber-700 dark:text-amber-400">
                        {row.open}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
                        {row.solved}
                      </td>
                      <td className="py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {row.total}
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
