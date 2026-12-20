import { FormEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  Calculator,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Landmark,
  Layers,
  Lock,
  Paperclip,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AccountingAccountMapping,
  AccountingPeriodLock,
  BankStatementLine,
  CoaAccount,
  CoaAccountType,
  FixedAssetRecord,
  JournalEntry,
  JournalEntryLine,
  JournalEntryStatus,
  JournalSourceType,
  NormalBalance,
  PurchaseReceiptAttachment,
  TaxFilingRecord,
  TaxFilingStatus,
  TaxFilingType,
  VaultData,
} from '../types/vault';
import {
  exportFinancialPackageExcel,
  exportFinancialPackagePdf,
} from '../utils/accountingExports';
import {
  buildReversalJournal,
  buildStarterCoaAccounts,
  computeBalanceSheet,
  computeCashFlowStatement,
  computeChangesInEquity,
  computeGeneralLedger,
  computeIncomeStatement,
  computeMonthlyTaxSummary,
  computePreviousDateRange,
  computeTrialBalance,
  exportCsvRows,
  generateAutoJournalsFromVault,
  isDateInLockedPeriod,
} from '../utils/accountingHelpers';
import {
  AccountMappingPanel,
  CashFlowReportSection,
  ChangesInEquityReportSection,
  OpeningBalanceAndClosingPanel,
  VoidJournalModal,
} from './AccountingEnterprisePanels';
import { BankReconciliationPanel, FixedAssetsPanel } from './AccountingPriority2Panels';
import {
  deleteUploadedFile,
  downloadDataUrlAttachment,
  formatFileSize,
  processReceiptFileUpload,
} from '../utils/fileUpload';
import { useI18n } from '../utils/i18n';
import { formatCurrencyIdr, generateId, generateNextSequenceNumber, getLocalDateIso } from '../utils/storage';

export type AccountingTab =
  | 'tax'
  | 'journals'
  | 'ledger'
  | 'reports'
  | 'reconciliation'
  | 'fixed_assets'
  | 'closing'
  | 'mapping'
  | 'coa';

const SECTION_META: Record<
  AccountingTab,
  { titleId: string; titleEn: string; descId: string; descEn: string }
> = {
  tax: {
    titleId: 'Pajak (PPN & PPh)',
    titleEn: 'Tax (VAT & WHT)',
    descId: 'Rekap PPN Keluaran/Masukan, NSFP, PPh 23 (e-Bupot), pelaporan SPT/NTPN, lampiran SSP/BPN, dan ekspor CSV e-Faktur / Coretax.',
    descEn: 'Output/Input VAT summary, NSFP, PPh 23 (e-Bupot), SPT/NTPN filings, SSP/BPN attachments, and e-Faktur / Coretax CSV export.',
  },
  journals: {
    titleId: 'Jurnal Umum',
    titleEn: 'General Journal',
    descId: 'Entri jurnal ganda manual maupun otomatis, alur persetujuan (Draft → Review → Posted), serta fitur Void & jurnal pembalik.',
    descEn: 'Manual and automated double-entry journals, approval workflow (Draft → Review → Posted), and Void with reversal journal.',
  },
  ledger: {
    titleId: 'Buku Besar',
    titleEn: 'General Ledger',
    descId: 'Mutasi debit/kredit dan saldo berjalan per akun Chart of Accounts dalam periode terpilih.',
    descEn: 'Debit/credit movements and running balances per Chart of Accounts entry for the selected period.',
  },
  reports: {
    titleId: 'Laporan Keuangan PSAK (5)',
    titleEn: 'PSAK Financial Statements (5)',
    descId: 'Neraca Saldo, Laba Rugi komparatif, Neraca, Arus Kas, dan Perubahan Ekuitas beserta paket ekspor Excel & PDF.',
    descEn: 'Trial Balance, comparative Income Statement, Balance Sheet, Cash Flow, and Changes in Equity with Excel & PDF export.',
  },
  reconciliation: {
    titleId: 'Rekonsiliasi Bank',
    titleEn: 'Bank Reconciliation',
    descId: 'Impor mutasi rekening koran CSV/Excel, pencocokan otomatis maupun manual, dan jurnal penyesuaian bank.',
    descEn: 'Import CSV/Excel bank statements, auto or manual matching, and bank adjustment journals.',
  },
  fixed_assets: {
    titleId: 'Aset Tetap & Penyusutan',
    titleEn: 'Fixed Assets & Depreciation',
    descId: 'Daftar aset tetap, jadwal penyusutan garis lurus maupun saldo menurun, dan posting jurnal penyusutan otomatis.',
    descEn: 'Fixed asset register, straight-line or double-declining schedules, and 1-click depreciation journal posting.',
  },
  closing: {
    titleId: 'Saldo Awal & Tutup Buku',
    titleEn: 'Opening Balance & Period Closing',
    descId: 'Input saldo awal neraca, penguncian periode bulanan dengan jurnal penutup otomatis, serta riwayat buka kembali periode.',
    descEn: 'Opening balance setup, monthly period lock with auto closing journal, and reopen audit trail.',
  },
  mapping: {
    titleId: 'Pemetaan Akun Otomatis',
    titleEn: 'Account Mapping',
    descId: 'Atur akun COA default untuk invoice jasa/produk, piutang, hutang, pajak, kas/bank, gaji, dan persediaan.',
    descEn: 'Configure default COA accounts for service/product invoices, AR/AP, tax, cash/bank, payroll, and inventory.',
  },
  coa: {
    titleId: 'Bagan Akun (COA)',
    titleEn: 'Chart of Accounts (COA)',
    descId: 'Kelola struktur akun Aset, Kewajiban, Ekuitas, Pendapatan, dan Beban/HPP sesuai standar PSAK.',
    descEn: 'Manage Asset, Liability, Equity, Revenue, and Expense/COGS accounts aligned with PSAK standards.',
  },
};
type FinancialReportTab =
  | 'trial_balance'
  | 'income_statement'
  | 'balance_sheet'
  | 'cash_flow'
  | 'equity_changes';

const ACCOUNT_TYPE_LABELS: Record<CoaAccountType, { id: string; en: string }> = {
  asset: { id: 'Aset', en: 'Assets' },
  liability: { id: 'Kewajiban', en: 'Liabilities' },
  equity: { id: 'Ekuitas', en: 'Equity' },
  revenue: { id: 'Pendapatan', en: 'Revenue' },
  expense: { id: 'Beban & HPP', en: 'Expenses & COGS' },
};

const SOURCE_LABELS: Record<JournalSourceType, { id: string; en: string }> = {
  manual: { id: 'Manual', en: 'Manual' },
  invoice: { id: 'Invoice Klien', en: 'Client Invoice' },
  invoice_payment: { id: 'Bayar Invoice', en: 'Invoice Payment' },
  payable: { id: 'Hutang Supplier', en: 'Supplier Payable' },
  payable_payment: { id: 'Bayar Hutang', en: 'Payable Payment' },
  finance_tx: { id: 'Kas Ops / BOP', en: 'Ops Cash / BOP' },
  purchase_request: { id: 'Realisasi PR', en: 'PR Disbursement' },
  payroll: { id: 'Payroll Gaji', en: 'Payroll' },
  inventory_inbound: { id: 'Stok Masuk', en: 'Inventory Inbound' },
  inventory_cogs: { id: 'HPP Pemakaian', en: 'Inventory COGS' },
  opening_balance: { id: 'Saldo Awal', en: 'Opening Balance' },
  closing: { id: 'Tutup Buku', en: 'Period Closing' },
  reversal: { id: 'Jurnal Pembalik', en: 'Reversal' },
  depreciation: { id: 'Penyusutan', en: 'Depreciation' },
  bank_adjustment: { id: 'Penyesuaian Bank', en: 'Bank Adjustment' },
  recurring: { id: 'Jurnal Berulang', en: 'Recurring Journal' },
  fx_revaluation: { id: 'Selisih Kurs (FX)', en: 'FX Revaluation' },
};

const TAX_TYPES: TaxFilingType[] = ['PPN', 'PPh 21', 'PPh 23', 'PPh 4(2)', 'PPh Badan'];
const TAX_STATUSES: TaxFilingStatus[] = ['Draft', 'Siap Lapor', 'Sudah Lapor'];

interface AccountingTaxViewProps {
  section?: AccountingTab;
  onNavigateSection?: (section: AccountingTab) => void;
  vault: VaultData;
  currentUserName: string;
  onUpdateCoa: (nextCoa: CoaAccount[]) => void;
  onAddJournal: (entry: JournalEntry) => void;
  onBulkAddJournals: (entries: JournalEntry[], ensureCoa?: CoaAccount[]) => void;
  onUpdateJournal: (journalId: string, updater: (prev: JournalEntry) => JournalEntry) => void;
  onVoidJournal: (originalId: string, reversalEntry: JournalEntry, reason: string, actorName: string) => void;
  onDeleteJournal: (journalId: string) => void;
  onSaveTaxFiling: (record: TaxFilingRecord) => void;
  onDeleteTaxFiling: (filingId: string) => void;
  onSaveMapping: (mapping: AccountingAccountMapping) => void;
  onClosePeriod: (period: AccountingPeriodLock, closingJournal: JournalEntry | null) => void;
  onReopenPeriod: (periodId: string, reason: string, actorName: string) => void;
  onImportBankLines: (lines: BankStatementLine[]) => void;
  onUpdateBankLine: (lineId: string, updater: (prev: BankStatementLine) => BankStatementLine) => void;
  onDeleteBankLine: (lineId: string) => void;
  onCreateBankAdjustment: (lineId: string, entry: JournalEntry) => void;
  onSaveFixedAsset: (asset: FixedAssetRecord) => void;
  onDeleteFixedAsset: (assetId: string) => void;
  onUpdateInvoiceTaxMeta: (
    invoiceId: string,
    patch: { taxInvoiceNumber?: string; withholdingSlipNo?: string }
  ) => void;
  onUpdateInputTaxNsfp: (kind: 'ap' | 'pr', id: string, taxInvoiceNumber: string) => void;
}

export function AccountingTaxView({
  section,
  onNavigateSection,
  vault,
  currentUserName,
  onUpdateCoa,
  onAddJournal,
  onBulkAddJournals,
  onUpdateJournal,
  onVoidJournal,
  onDeleteJournal,
  onSaveTaxFiling,
  onDeleteTaxFiling,
  onSaveMapping,
  onClosePeriod,
  onReopenPeriod,
  onImportBankLines,
  onUpdateBankLine,
  onDeleteBankLine,
  onCreateBankAdjustment,
  onSaveFixedAsset,
  onDeleteFixedAsset,
  onUpdateInvoiceTaxMeta,
  onUpdateInputTaxNsfp,
}: AccountingTaxViewProps) {
  const { isEn, t, getStatusLabel } = useI18n();
  const todayIso = getLocalDateIso();
  const currentMonth = todayIso.slice(0, 7);

  const coa = useMemo(() => vault.chartOfAccounts ?? [], [vault.chartOfAccounts]);
  const journals = useMemo(() => vault.journalEntries ?? [], [vault.journalEntries]);
  const taxFilings = useMemo(() => vault.taxFilings ?? [], [vault.taxFilings]);
  const accountingPeriods = useMemo(() => vault.accountingPeriods ?? [], [vault.accountingPeriods]);

  const [internalTab, setInternalTab] = useState<AccountingTab>('tax');
  const activeTab: AccountingTab = section ?? internalTab;
  const setActiveTab = setInternalTab;
  const activeMeta = SECTION_META[activeTab];
  const [reportTab, setReportTab] = useState<FinancialReportTab>('trial_balance');
  const [periodMonth, setPeriodMonth] = useState<string>(currentMonth);
  const [dateFrom, setDateFrom] = useState<string>(`${todayIso.slice(0, 4)}-01-01`);
  const [dateTo, setDateTo] = useState<string>(todayIso);
  const [journalSearch, setJournalSearch] = useState('');
  const [journalSourceFilter, setJournalSourceFilter] = useState<'all' | JournalSourceType>('all');
  const [journalStatusFilter, setJournalStatusFilter] = useState<'all' | JournalEntryStatus>('all');
  const [voidTargetJournal, setVoidTargetJournal] = useState<JournalEntry | null>(null);
  const [jStatus, setJStatus] = useState<'Posted' | 'Draft' | 'Menunggu Review'>('Posted');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Manual Journal modal state
  const [journalModalOpen, setJournalModalOpen] = useState(false);
  const [jDate, setJDate] = useState(todayIso);
  const [jDesc, setJDesc] = useState('');
  const [jRef, setJRef] = useState('');
  const [jLines, setJLines] = useState<Array<{ id: string; accountId: string; description: string; debit: string; credit: string }>>([
    { id: 'l1', accountId: '', description: '', debit: '', credit: '' },
    { id: 'l2', accountId: '', description: '', debit: '', credit: '' },
  ]);

  // COA modal state
  const [coaModalOpen, setCoaModalOpen] = useState(false);
  const [editingCoaId, setEditingCoaId] = useState<string | null>(null);
  const [coaCode, setCoaCode] = useState('');
  const [coaName, setCoaName] = useState('');
  const [coaType, setCoaType] = useState<CoaAccountType>('expense');
  const [coaNormal, setCoaNormal] = useState<NormalBalance>('debit');
  const [coaGroup, setCoaGroup] = useState('');
  const [coaDesc, setCoaDesc] = useState('');

  // Tax filing modal state
  const [taxModalOpen, setTaxModalOpen] = useState(false);
  const [editingTaxId, setEditingTaxId] = useState<string | null>(null);
  const [taxType, setTaxType] = useState<TaxFilingType>('PPN');
  const [taxPeriod, setTaxPeriod] = useState(currentMonth);
  const [taxBase, setTaxBase] = useState('');
  const [taxAmount, setTaxAmount] = useState('');
  const [taxInputVat, setTaxInputVat] = useState('');
  const [taxStatus, setTaxStatus] = useState<TaxFilingStatus>('Draft');
  const [taxFilingDate, setTaxFilingDate] = useState(todayIso);
  const [taxNtpn, setTaxNtpn] = useState('');
  const [taxNotes, setTaxNotes] = useState('');
  const [taxAttachments, setTaxAttachments] = useState<PurchaseReceiptAttachment[]>([]);
  const [taxUploading, setTaxUploading] = useState(false);
  const taxFileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 4500);
  };

  // Auto-post preview
  const autoPostPreview = useMemo(
    () => generateAutoJournalsFromVault(vault, coa, journals, currentUserName),
    [vault, coa, journals, currentUserName]
  );

  // Tax summary
  const taxSummary = useMemo(
    () => computeMonthlyTaxSummary(vault, periodMonth),
    [vault, periodMonth]
  );

  // Trial Balance, Income Statement (+ Prior Comparison), Balance Sheet, Cash Flow & Equity Changes
  const trialBalance = useMemo(
    () => computeTrialBalance(coa, journals, dateFrom, dateTo),
    [coa, journals, dateFrom, dateTo]
  );
  const prevDateRange = useMemo(
    () => computePreviousDateRange(dateFrom, dateTo),
    [dateFrom, dateTo]
  );
  const prevTrialBalance = useMemo(
    () =>
      prevDateRange
        ? computeTrialBalance(coa, journals, prevDateRange.prevFrom, prevDateRange.prevTo)
        : [],
    [coa, journals, prevDateRange]
  );
  const incomeStatement = useMemo(
    () => computeIncomeStatement(trialBalance),
    [trialBalance]
  );
  const prevIncomeStatement = useMemo(
    () => (prevDateRange ? computeIncomeStatement(prevTrialBalance) : null),
    [prevDateRange, prevTrialBalance]
  );
  const balanceSheet = useMemo(() => computeBalanceSheet(trialBalance), [trialBalance]);
  const cashFlowStatement = useMemo(
    () => computeCashFlowStatement(coa, journals, dateFrom, dateTo, vault.accountingMapping),
    [coa, journals, dateFrom, dateTo, vault.accountingMapping]
  );
  const equityChanges = useMemo(
    () => computeChangesInEquity(coa, journals, dateFrom, dateTo),
    [coa, journals, dateFrom, dateTo]
  );

  const activeLedgerAccount = useMemo(
    () => coa.find((a) => a.id === selectedAccountId) ?? coa[0],
    [coa, selectedAccountId]
  );
  const ledgerRows = useMemo(
    () => computeGeneralLedger(activeLedgerAccount, journals, dateFrom, dateTo),
    [activeLedgerAccount, journals, dateFrom, dateTo]
  );

  const filteredJournals = useMemo(() => {
    const q = journalSearch.trim().toLowerCase();
    return journals
      .filter((j) => {
        if (journalSourceFilter !== 'all' && j.sourceType !== journalSourceFilter) return false;
        if (journalStatusFilter !== 'all' && j.status !== journalStatusFilter) return false;
        if (!q) return true;
        return (
          j.journalNumber.toLowerCase().includes(q) ||
          j.description.toLowerCase().includes(q) ||
          j.sourceRef.toLowerCase().includes(q) ||
          j.lines.some(
            (l) =>
              l.accountCode.toLowerCase().includes(q) ||
              l.accountName.toLowerCase().includes(q)
          )
        );
      })
      .sort((a, b) => b.entryDate.localeCompare(a.entryDate) || b.journalNumber.localeCompare(a.journalNumber));
  }, [journals, journalSearch, journalSourceFilter, journalStatusFilter]);

  const handleApplyStarterCoa = () => {
    const next = buildStarterCoaAccounts(coa);
    const added = next.length - coa.length;
    onUpdateCoa(next);
    showToast(
      'ok',
      added > 0
        ? t(`${added} akun standar PSAK berhasil ditambahkan ke COA.`, `${added} standard PSAK accounts added to COA.`)
        : t('Seluruh akun standar PSAK sudah tersedia di COA.', 'All standard PSAK accounts already exist in COA.')
    );
  };

  const handleRunAutoPost = () => {
    if (autoPostPreview.entries.length === 0) {
      const lockedNote =
        autoPostPreview.skippedLockedCount > 0
          ? t(
              ` (${autoPostPreview.skippedLockedCount} transaksi berada di periode terkunci.)`,
              ` (${autoPostPreview.skippedLockedCount} transactions fall in locked periods.)`
            )
          : '';
      showToast(
        'ok',
        t(
          `Semua transaksi operasional sudah tersinkron ke Jurnal Umum.${lockedNote}`,
          `All operational transactions are already synced to the General Journal.${lockedNote}`
        )
      );
      return;
    }
    const ensureCoa = coa.length === 0 ? buildStarterCoaAccounts([]) : undefined;
    onBulkAddJournals(autoPostPreview.entries, ensureCoa);
    const lockedNote =
      autoPostPreview.skippedLockedCount > 0
        ? t(
            ` · ${autoPostPreview.skippedLockedCount} dilewati (periode terkunci)`,
            ` · ${autoPostPreview.skippedLockedCount} skipped (locked period)`
          )
        : '';
    showToast(
      'ok',
      t(
        `${autoPostPreview.entries.length} jurnal otomatis berhasil diposting seimbang.${lockedNote}`,
        `${autoPostPreview.entries.length} balanced journal entries posted automatically.${lockedNote}`
      )
    );
  };

  const openNewManualJournal = () => {
    if (coa.length === 0) {
      showToast('err', t('Terapkan template COA atau buat akun terlebih dahulu.', 'Apply the starter COA template or add accounts first.'));
      if (onNavigateSection) {
        onNavigateSection('coa');
      } else {
        setActiveTab('coa');
      }
      return;
    }
    setJDate(todayIso);
    setJDesc('');
    setJRef('');
    setJStatus('Posted');
    setJLines([
      { id: generateId('jl'), accountId: coa[0]?.id ?? '', description: '', debit: '', credit: '' },
      { id: generateId('jl'), accountId: coa[1]?.id ?? coa[0]?.id ?? '', description: '', debit: '', credit: '' },
    ]);
    setJournalModalOpen(true);
  };

  const manualTotals = useMemo(() => {
    const debit = jLines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
    const credit = jLines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
    return { debit, credit, diff: Math.abs(debit - credit), balanced: debit > 0 && Math.abs(debit - credit) < 0.01 };
  }, [jLines]);

  const handleSubmitManualJournal = (e: FormEvent) => {
    e.preventDefault();
    if (!manualTotals.balanced) {
      showToast('err', t('Total Debit dan Kredit harus sama dan lebih dari 0.', 'Total Debit and Credit must match and exceed 0.'));
      return;
    }
    const lines: JournalEntryLine[] = [];
    for (const row of jLines) {
      const deb = Number(row.debit) || 0;
      const cred = Number(row.credit) || 0;
      if (deb <= 0 && cred <= 0) continue;
      const acc = coa.find((a) => a.id === row.accountId);
      if (!acc) {
        showToast('err', t('Pilih akun COA pada setiap baris yang memiliki nominal.', 'Select a COA account for every line with an amount.'));
        return;
      }
      lines.push({
        id: generateId('jln'),
        accountId: acc.id,
        accountCode: acc.code,
        accountName: acc.name,
        description: row.description.trim() || jDesc.trim(),
        debit: deb,
        credit: cred,
      });
    }
    if (lines.length < 2) {
      showToast('err', t('Minimal diperlukan 2 baris akun (Debit & Kredit).', 'At least 2 account lines (Debit & Credit) are required.'));
      return;
    }
    const lockedPeriod = isDateInLockedPeriod(jDate, accountingPeriods);
    if (lockedPeriod) {
      showToast(
        'err',
        t(
          `Periode ${lockedPeriod.periodMonth} sudah ditutup/dikunci. Buka kembali periode di tab Tutup Buku.`,
          `Period ${lockedPeriod.periodMonth} is locked. Reopen it under Closing tab.`
        )
      );
      return;
    }
    const now = new Date().toISOString();
    const entry: JournalEntry = {
      id: generateId('jrn'),
      journalNumber: generateNextSequenceNumber('JRN-', journals.map((j) => j.journalNumber)),
      entryDate: jDate,
      description: jDesc.trim() || t('Jurnal Umum Manual', 'Manual Journal Entry'),
      sourceType: 'manual',
      sourceId: null,
      sourceRef: jRef.trim() || 'MANUAL',
      lines,
      totalDebit: manualTotals.debit,
      totalCredit: manualTotals.credit,
      status: jStatus,
      createdBy: currentUserName,
      approvedBy: jStatus === 'Posted' ? currentUserName : undefined,
      approvedAt: jStatus === 'Posted' ? now : undefined,
      createdAt: now,
      updatedAt: now,
    };
    onAddJournal(entry);
    setJournalModalOpen(false);
    showToast(
      'ok',
      jStatus === 'Posted'
        ? t(`Jurnal ${entry.journalNumber} berhasil diposting.`, `Journal ${entry.journalNumber} posted.`)
        : t(`Jurnal ${entry.journalNumber} disimpan sebagai ${jStatus}.`, `Journal ${entry.journalNumber} saved as ${jStatus}.`)
    );
  };

  const openCoaModal = (acc?: CoaAccount) => {
    if (acc) {
      setEditingCoaId(acc.id);
      setCoaCode(acc.code);
      setCoaName(acc.name);
      setCoaType(acc.type);
      setCoaNormal(acc.normalBalance);
      setCoaGroup(acc.groupLabel);
      setCoaDesc(acc.description);
    } else {
      setEditingCoaId(null);
      setCoaCode('');
      setCoaName('');
      setCoaType('expense');
      setCoaNormal('debit');
      setCoaGroup('Beban Operasional');
      setCoaDesc('');
    }
    setCoaModalOpen(true);
  };

  const handleSaveCoaAccount = (e: FormEvent) => {
    e.preventDefault();
    const code = coaCode.trim();
    const name = coaName.trim();
    if (!code || !name) return;
    const duplicate = coa.find((a) => a.code === code && a.id !== editingCoaId);
    if (duplicate) {
      showToast('err', t(`Kode akun ${code} sudah digunakan.`, `Account code ${code} is already in use.`));
      return;
    }
    const now = new Date().toISOString();
    if (editingCoaId) {
      onUpdateCoa(
        coa
          .map((a) =>
            a.id === editingCoaId
              ? { ...a, code, name, type: coaType, normalBalance: coaNormal, groupLabel: coaGroup.trim(), description: coaDesc.trim(), updatedAt: now }
              : a
          )
          .sort((a, b) => a.code.localeCompare(b.code))
      );
      showToast('ok', t(`Akun ${code} diperbarui.`, `Account ${code} updated.`));
    } else {
      const next: CoaAccount = {
        id: generateId('coa'),
        code,
        name,
        type: coaType,
        normalBalance: coaNormal,
        groupLabel: coaGroup.trim() || ACCOUNT_TYPE_LABELS[coaType].id,
        isSystem: false,
        isActive: true,
        description: coaDesc.trim(),
        createdAt: now,
        updatedAt: now,
      };
      onUpdateCoa([...coa, next].sort((a, b) => a.code.localeCompare(b.code)));
      showToast('ok', t(`Akun ${code} ditambahkan.`, `Account ${code} added.`));
    }
    setCoaModalOpen(false);
  };

  const openTaxModal = (record?: TaxFilingRecord, prefillVat?: boolean) => {
    if (record) {
      setEditingTaxId(record.id);
      setTaxType(record.taxType);
      setTaxPeriod(record.periodMonth);
      setTaxBase(String(record.taxBase));
      setTaxAmount(String(record.taxAmount));
      setTaxInputVat(String(record.inputVatCredit));
      setTaxStatus(record.status);
      setTaxFilingDate(record.filingDate || todayIso);
      setTaxNtpn(record.ntpnOrBpe || '');
      setTaxNotes(record.notes || '');
      setTaxAttachments(record.attachments ? [...record.attachments] : []);
    } else {
      setEditingTaxId(null);
      setTaxType(prefillVat ? 'PPN' : 'PPh 23');
      setTaxPeriod(periodMonth === 'all' ? currentMonth : periodMonth);
      if (prefillVat) {
        setTaxBase(String(taxSummary.totalDppOut));
        setTaxAmount(String(taxSummary.totalVatOut));
        setTaxInputVat(String(taxSummary.totalVatIn));
      } else {
        setTaxBase(String(taxSummary.totalDppOut));
        setTaxAmount(String(taxSummary.totalPph23));
        setTaxInputVat('0');
      }
      setTaxStatus('Draft');
      setTaxFilingDate(todayIso);
      setTaxNtpn('');
      setTaxNotes('');
      setTaxAttachments([]);
    }
    setTaxModalOpen(true);
  };

  const handleUploadTaxAttachment = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setTaxUploading(true);
    try {
      const next: PurchaseReceiptAttachment[] = [];
      for (const file of Array.from(files)) {
        const att = await processReceiptFileUpload(file, currentUserName, 'SSP/BPN/e-Bupot');
        next.push(att);
      }
      setTaxAttachments((prev) => [...prev, ...next]);
      showToast('ok', t(`${next.length} lampiran pajak berhasil diunggah.`, `${next.length} tax attachment(s) uploaded.`));
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : t('Gagal mengunggah file.', 'Failed to upload file.'));
    } finally {
      setTaxUploading(false);
      if (taxFileInputRef.current) taxFileInputRef.current.value = '';
    }
  };

  const handleRemoveTaxAttachment = async (att: PurchaseReceiptAttachment) => {
    if (att.storageFileId) {
      await deleteUploadedFile(att.storageFileId);
    }
    setTaxAttachments((prev) => prev.filter((item) => item.id !== att.id));
  };

  const handleExportCoretaxCsv = () => {
    const masa = periodMonth === 'all' ? 'SEMUA' : periodMonth.slice(5, 7);
    const tahun = periodMonth === 'all' ? todayIso.slice(0, 4) : periodMonth.slice(0, 4);
    const rows: Array<Array<string | number>> = [
      ...taxSummary.vatOutInvoices.map((v) => [
        masa,
        tahun,
        'PPN Keluaran (FK)',
        v.taxInvoiceNumber || '',
        v.date,
        v.ref,
        v.title,
        v.dpp,
        v.tax,
        0,
        v.withholdingSlipNo || '',
      ]),
      ...taxSummary.vatInPayables.map((v) => [
        masa,
        tahun,
        `PPN Masukan (${v.kind.toUpperCase()})`,
        v.taxInvoiceNumber || '',
        v.date,
        v.ref,
        v.source,
        v.dpp,
        v.tax,
        0,
        '',
      ]),
      ...taxSummary.pph23FromInvoices.map((v) => [
        masa,
        tahun,
        'PPh 23 (e-Bupot)',
        '',
        v.date,
        v.ref,
        v.title,
        v.dpp,
        0,
        v.tax,
        v.withholdingSlipNo || '',
      ]),
    ];
    exportCsvRows(
      `efaktur-coretax-${periodMonth}`,
      ['Masa', 'Tahun', 'Jenis', 'NSFP', 'Tanggal', 'Referensi', 'Lawan Transaksi', 'DPP', 'PPN', 'PPh 23', 'No Bupot'],
      rows
    );
    showToast('ok', t(`CSV e-Faktur / Coretax (${rows.length} baris) diunduh.`, `e-Faktur / Coretax CSV (${rows.length} rows) downloaded.`));
  };

  const handleSubmitTaxFiling = (e: FormEvent) => {
    e.preventDefault();
    const baseNum = Number(taxBase) || 0;
    const amtNum = Number(taxAmount) || 0;
    const inVatNum = taxType === 'PPN' ? Number(taxInputVat) || 0 : 0;
    const net = taxType === 'PPN' ? amtNum - inVatNum : amtNum;
    const now = new Date().toISOString();
    onSaveTaxFiling({
      id: editingTaxId ?? generateId('tax'),
      periodMonth: taxPeriod || currentMonth,
      taxType,
      taxBase: baseNum,
      taxAmount: amtNum,
      inputVatCredit: inVatNum,
      netPayable: net,
      status: taxStatus,
      filingDate: taxFilingDate,
      ntpnOrBpe: taxNtpn.trim(),
      notes: taxNotes.trim(),
      attachments: taxAttachments,
      updatedBy: currentUserName,
      updatedAt: now,
    });
    setTaxModalOpen(false);
    showToast('ok', t(`Rekap pajak ${taxType} (${taxPeriod}) disimpan.`, `${taxType} tax filing (${taxPeriod}) saved.`));
  };

  const totalTbDebit = trialBalance.reduce((s, r) => s + r.endingDebit, 0);
  const totalTbCredit = trialBalance.reduce((s, r) => s + r.endingCredit, 0);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1440px] space-y-5 p-5 sm:p-6">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
              {section
                ? t(activeMeta.titleId, activeMeta.titleEn)
                : t('Akuntansi & Perpajakan Corporate', 'Corporate Accounting & Tax')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {section
                ? t(activeMeta.descId, activeMeta.descEn)
                : t(
                    'Bagan Akun (COA), Jurnal Umum ganda otomatis, Buku Besar, Laporan Keuangan PSAK, serta rekap PPN & PPh.',
                    'Chart of Accounts (COA), automated double-entry General Journal, General Ledger, Financial Statements, and VAT/WHT tax center.'
                  )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {coa.length === 0 && (
              <button
                type="button"
                onClick={handleApplyStarterCoa}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-brand-400 bg-brand-50 px-3.5 text-xs font-semibold text-brand-900 hover:bg-brand-100 dark:border-brand-500/40 dark:bg-brand-500/15 dark:text-brand-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t('Terapkan Template COA Standar', 'Apply Standard COA Template')}
              </button>
            )}
            <button
              type="button"
              onClick={handleRunAutoPost}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {t(
                `Auto-Post Jurnal (${autoPostPreview.entries.length})`,
                `Auto-Post Journals (${autoPostPreview.entries.length})`
              )}
            </button>
          </div>
        </div>

        {/* Inline Toast */}
        {feedback && (
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium ${
              feedback.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                : 'border-red-200 bg-red-50 text-red-900 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-200'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="ml-2 opacity-70 hover:opacity-100">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Segmented Workspace Tabs (only shown when not routed as dedicated sidebar page) */}
        {!section && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-zinc-200 bg-white p-1.5 dark:border-zinc-800 dark:bg-zinc-900">
            {([
              { id: 'tax', icon: Calculator, label: t('Pajak (PPN & PPh)', 'Tax (VAT & WHT)') },
              { id: 'journals', icon: BookOpen, label: `${t('Jurnal Umum', 'General Journal')} (${journals.length})` },
              { id: 'ledger', icon: FileSpreadsheet, label: t('Buku Besar', 'General Ledger') },
              { id: 'reports', icon: Scale, label: t('Laporan PSAK (5)', 'Reports (5)') },
              { id: 'reconciliation', icon: Landmark, label: t('Rekonsiliasi Bank', 'Bank Reconciliation') },
              { id: 'fixed_assets', icon: Building2, label: t('Aset Tetap', 'Fixed Assets') },
              { id: 'closing', icon: Lock, label: t('Saldo Awal & Tutup Buku', 'Opening & Closing') },
              { id: 'mapping', icon: Settings2, label: t('Pemetaan Akun', 'Account Mapping') },
              { id: 'coa', icon: Layers, label: `${t('COA', 'COA')} (${coa.length})` },
            ] as const).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-zinc-950 text-white dark:bg-brand-500 dark:text-zinc-950'
                      : 'text-slate-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-slate-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* =================== TAB 1: PAJAK (PPN & PPh) =================== */}
        {activeTab === 'tax' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {t('Masa Pajak:', 'Tax Period:')}
                </label>
                <input
                  type="month"
                  value={periodMonth === 'all' ? '' : periodMonth}
                  onChange={(e) => setPeriodMonth(e.target.value || 'all')}
                  className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={() => setPeriodMonth(periodMonth === 'all' ? currentMonth : 'all')}
                  className="h-9 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  {periodMonth === 'all' ? t('Bulan Ini', 'This Month') : t('Semua Periode', 'All Periods')}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCoretaxCsv}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  {t('CSV e-Faktur / Coretax', 'e-Faktur / Coretax CSV')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportCsvRows(
                      `rekap-ppn-${periodMonth}`,
                      ['Tipe', 'Referensi', 'NSFP', 'No Bupot', 'Tanggal', 'Mitra / Judul', 'DPP', 'PPN'],
                      [
                        ...taxSummary.vatOutInvoices.map((v) => ['PPN Keluaran', v.ref, v.taxInvoiceNumber || '', v.withholdingSlipNo || '', v.date, v.title, v.dpp, v.tax]),
                        ...taxSummary.vatInPayables.map((v) => ['PPN Masukan', v.ref, v.taxInvoiceNumber || '', '', v.date, v.source, v.dpp, v.tax]),
                      ]
                    )
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t('Ekspor CSV Pajak', 'Export Tax CSV')}
                </button>
                <button
                  type="button"
                  onClick={() => openTaxModal(undefined, true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-brand-500 dark:text-zinc-950"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('Catat SPT / NTPN', 'Record SPT / Filing')}
                </button>
              </div>
            </div>

            {/* Tax KPI Strip */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t('PPN Keluaran (Invoice)', 'Output VAT (Invoices)')}
                </div>
                <div className="mt-1.5 font-display text-xl font-bold tabular-nums text-zinc-950 dark:text-white">
                  {formatCurrencyIdr(taxSummary.totalVatOut)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  {t(`DPP: ${formatCurrencyIdr(taxSummary.totalDppOut)} · ${taxSummary.vatOutInvoices.length} faktur`, `Tax Base: ${formatCurrencyIdr(taxSummary.totalDppOut)} · ${taxSummary.vatOutInvoices.length} invoices`)}
                </div>
              </div>
              <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t('PPN Masukan (AP & PR)', 'Input VAT (AP & PR)')}
                </div>
                <div className="mt-1.5 font-display text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatCurrencyIdr(taxSummary.totalVatIn)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  {t(`DPP: ${formatCurrencyIdr(taxSummary.totalDppIn)} · ${taxSummary.vatInPayables.length} bukti`, `Tax Base: ${formatCurrencyIdr(taxSummary.totalDppIn)} · ${taxSummary.vatInPayables.length} bills`)}
                </div>
              </div>
              <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {taxSummary.netVatPayable >= 0
                    ? t('PPN Kurang Bayar', 'Net VAT Payable')
                    : t('PPN Lebih Bayar (Kompensasi)', 'VAT Overpayment (Credit)')}
                </div>
                <div
                  className={`mt-1.5 font-display text-xl font-bold tabular-nums ${
                    taxSummary.netVatPayable > 0
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {formatCurrencyIdr(Math.abs(taxSummary.netVatPayable))}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {t('Selisih Keluaran - Masukan', 'Output minus Input VAT')}
                </div>
              </div>
              <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t('Kredit PPh 23 (Potongan Klien)', 'WHT PPh 23 (Client Withheld)')}
                </div>
                <div className="mt-1.5 font-display text-xl font-bold tabular-nums text-sky-700 dark:text-sky-400">
                  {formatCurrencyIdr(taxSummary.totalPph23)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  {taxSummary.pph23FromInvoices.length} {t('invoice dipotong PPh', 'invoices with WHT')}
                </div>
              </div>
            </div>

            {/* Detail Tables: PPN Keluaran & PPN Masukan */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                <div className="border-b border-zinc-100 px-4 py-3 text-sm font-semibold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
                  {t('Rincian PPN Keluaran', 'Output VAT Detail')} ({taxSummary.vatOutInvoices.length})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-100 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60">
                      <tr>
                        <th className="px-4 py-2.5">{t('No. Invoice', 'Invoice #')}</th>
                        <th className="px-4 py-2.5">{t('NSFP / Bupot', 'NSFP / WHT Slip')}</th>
                        <th className="px-4 py-2.5 text-right">{t('DPP', 'Tax Base')}</th>
                        <th className="px-4 py-2.5 text-right">{t('PPN', 'VAT')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {taxSummary.vatOutInvoices.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                            {t('Belum ada invoice ber-PPN pada periode ini.', 'No VAT invoices in this period.')}
                          </td>
                        </tr>
                      ) : (
                        taxSummary.vatOutInvoices.map((v) => (
                          <tr key={v.id}>
                            <td className="px-4 py-2.5">
                              <div className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">{v.ref}</div>
                              <div className="truncate text-[11px] text-slate-500 max-w-[160px]">{v.title}</div>
                              <div className="text-[10px] text-slate-400 tabular-nums">{v.date}</div>
                            </td>
                            <td className="px-4 py-2.5 space-y-1">
                              <input
                                key={`${v.id}-nsfp-${v.taxInvoiceNumber || ''}`}
                                defaultValue={v.taxInvoiceNumber || ''}
                                onBlur={(e) => {
                                  const nextVal = e.target.value.trim();
                                  if (nextVal !== (v.taxInvoiceNumber || '')) {
                                    onUpdateInvoiceTaxMeta(v.id, { taxInvoiceNumber: nextVal });
                                    showToast('ok', t(`NSFP ${v.ref} diperbarui.`, `NSFP for ${v.ref} updated.`));
                                  }
                                }}
                                placeholder="NSFP 010.xxx"
                                className="h-7 w-full min-w-[135px] rounded-lg border border-zinc-200 bg-zinc-50 px-2 font-mono text-[11px] text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                              />
                              <input
                                key={`${v.id}-bupot-${v.withholdingSlipNo || ''}`}
                                defaultValue={v.withholdingSlipNo || ''}
                                onBlur={(e) => {
                                  const nextVal = e.target.value.trim();
                                  if (nextVal !== (v.withholdingSlipNo || '')) {
                                    onUpdateInvoiceTaxMeta(v.id, { withholdingSlipNo: nextVal });
                                    showToast('ok', t(`No. Bupot ${v.ref} diperbarui.`, `WHT Slip # for ${v.ref} updated.`));
                                  }
                                }}
                                placeholder={t('No. e-Bupot PPh 23', 'PPh 23 e-Bupot #')}
                                className="h-7 w-full min-w-[135px] rounded-lg border border-zinc-200 bg-zinc-50 px-2 font-mono text-[11px] text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                              />
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">{formatCurrencyIdr(v.dpp)}</td>
                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">{formatCurrencyIdr(v.tax)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                <div className="border-b border-zinc-100 px-4 py-3 text-sm font-semibold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
                  {t('Rincian PPN Masukan (Supplier AP & PR)', 'Input VAT Detail (AP & PR)')} ({taxSummary.vatInPayables.length})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-100 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60">
                      <tr>
                        <th className="px-4 py-2.5">{t('Faktur / PR', 'Bill / PR')}</th>
                        <th className="px-4 py-2.5">{t('NSFP Masukan', 'Input NSFP')}</th>
                        <th className="px-4 py-2.5 text-right">{t('DPP', 'Tax Base')}</th>
                        <th className="px-4 py-2.5 text-right">{t('PPN', 'VAT')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {taxSummary.vatInPayables.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                            {t('Belum ada PPN Masukan dari tagihan supplier atau PR pada periode ini.', 'No Input VAT from supplier bills or PRs in this period.')}
                          </td>
                        </tr>
                      ) : (
                        taxSummary.vatInPayables.map((v) => (
                          <tr key={v.id}>
                            <td className="px-4 py-2.5">
                              <div className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">{v.ref}</div>
                              <div className="truncate text-[11px] text-slate-500 max-w-[160px]">{v.source}</div>
                              <div className="text-[10px] text-slate-400 tabular-nums">{v.date} · {v.kind.toUpperCase()}</div>
                            </td>
                            <td className="px-4 py-2.5">
                              <input
                                key={`${v.kind}-${v.id}-nsfp-${v.taxInvoiceNumber || ''}`}
                                defaultValue={v.taxInvoiceNumber || ''}
                                onBlur={(e) => {
                                  const nextVal = e.target.value.trim();
                                  if (nextVal !== (v.taxInvoiceNumber || '')) {
                                    onUpdateInputTaxNsfp(v.kind, v.id, nextVal);
                                    showToast('ok', t(`NSFP ${v.ref} diperbarui.`, `NSFP for ${v.ref} updated.`));
                                  }
                                }}
                                placeholder="NSFP 010.xxx"
                                className="h-7 w-full min-w-[135px] rounded-lg border border-zinc-200 bg-zinc-50 px-2 font-mono text-[11px] text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                              />
                            </td>
                            <td className="px-4 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">{formatCurrencyIdr(v.dpp)}</td>
                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">{formatCurrencyIdr(v.tax)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {taxSummary.pph23FromInvoices.length > 0 && (
              <div className="rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                <div className="border-b border-zinc-100 px-4 py-3 text-sm font-semibold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
                  {t('Rincian PPh 23 Dipotong & Nomor e-Bupot', 'Withheld PPh 23 & e-Bupot Numbers')} ({taxSummary.pph23FromInvoices.length})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-100 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60">
                      <tr>
                        <th className="px-4 py-2.5">{t('No. Invoice', 'Invoice #')}</th>
                        <th className="px-4 py-2.5">{t('Tanggal', 'Date')}</th>
                        <th className="px-4 py-2.5">{t('No. Bukti Potong (e-Bupot)', 'WHT Slip (e-Bupot #)')}</th>
                        <th className="px-4 py-2.5 text-right">{t('DPP', 'Tax Base')}</th>
                        <th className="px-4 py-2.5 text-right">{t('PPh 23', 'PPh 23')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {taxSummary.pph23FromInvoices.map((v) => (
                        <tr key={v.id}>
                          <td className="px-4 py-2.5">
                            <div className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">{v.ref}</div>
                            <div className="truncate text-[11px] text-slate-500 max-w-[220px]">{v.title}</div>
                          </td>
                          <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400 tabular-nums">{v.date}</td>
                          <td className="px-4 py-2.5">
                            <input
                              key={`pph-${v.id}-${v.withholdingSlipNo || ''}`}
                              defaultValue={v.withholdingSlipNo || ''}
                              onBlur={(e) => {
                                const nextVal = e.target.value.trim();
                                if (nextVal !== (v.withholdingSlipNo || '')) {
                                  onUpdateInvoiceTaxMeta(v.id, { withholdingSlipNo: nextVal });
                                  showToast('ok', t(`No. Bupot ${v.ref} diperbarui.`, `WHT Slip # for ${v.ref} updated.`));
                                }
                              }}
                              placeholder={t('Masukkan No. e-Bupot...', 'Enter e-Bupot #...')}
                              className="h-7 w-full max-w-[200px] rounded-lg border border-zinc-200 bg-zinc-50 px-2 font-mono text-[11px] text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                            />
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">{formatCurrencyIdr(v.dpp)}</td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-amber-700 dark:text-amber-400">{formatCurrencyIdr(v.tax)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Tax Filing / SPT Tracker */}
            <div className="rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {t('Riwayat Pelaporan SPT & Bukti Setor (NTPN / BPE)', 'Tax Return (SPT) & Payment Receipt Log')}
                </h2>
                <button
                  type="button"
                  onClick={() => openTaxModal(undefined, false)}
                  className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400"
                >
                  + {t('Tambah Catatan PPh', 'Add WHT Filing')}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-100 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60">
                    <tr>
                      <th className="px-4 py-2.5">{t('Masa', 'Period')}</th>
                      <th className="px-4 py-2.5">{t('Jenis Pajak', 'Tax Type')}</th>
                      <th className="px-4 py-2.5 text-right">{t('DPP', 'Tax Base')}</th>
                      <th className="px-4 py-2.5 text-right">{t('Kurang/(Lebih) Bayar', 'Net Payable')}</th>
                      <th className="px-4 py-2.5">{t('Status', 'Status')}</th>
                      <th className="px-4 py-2.5">{t('NTPN / BPE', 'NTPN / BPE')}</th>
                      <th className="px-4 py-2.5 text-right">{t('Aksi', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {taxFilings.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                          {t('Belum ada arsip pelaporan SPT. Klik "Catat SPT / NTPN" untuk menyimpan bukti lapor pajak.', 'No SPT filing records yet. Click "Record SPT / Filing" to log tax returns.')}
                        </td>
                      </tr>
                    ) : (
                      [...taxFilings]
                        .sort((a, b) => b.periodMonth.localeCompare(a.periodMonth))
                        .map((f) => (
                          <tr key={f.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                            <td className="px-4 py-2.5 font-mono font-semibold tabular-nums">{f.periodMonth}</td>
                            <td className="px-4 py-2.5 font-semibold">{f.taxType}</td>
                            <td className="px-4 py-2.5 text-right tabular-nums">{formatCurrencyIdr(f.taxBase)}</td>
                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{formatCurrencyIdr(f.netPayable)}</td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  f.status === 'Sudah Lapor'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                    : f.status === 'Siap Lapor'
                                      ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                      : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                                }`}
                              >
                                {getStatusLabel(f.status)}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span>{f.ntpnOrBpe || '—'}</span>
                                {(f.attachments?.length ?? 0) > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const first = f.attachments?.[0];
                                      if (first) void downloadDataUrlAttachment(first);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-sans font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                                    title={t('Unduh lampiran SSP/BPN/e-Bupot', 'Download SSP/BPN/e-Bupot attachment')}
                                  >
                                    <Paperclip className="h-2.5 w-2.5" />
                                    {f.attachments?.length}
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openTaxModal(f)}
                                  className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
                                >
                                  {t('Edit', 'Edit')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteTaxFiling(f.id)}
                                  className="text-slate-400 hover:text-red-600"
                                  title={t('Hapus', 'Delete')}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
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

        {/* =================== TAB 2: JURNAL UMUM =================== */}
        {activeTab === 'journals' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={journalSearch}
                    onChange={(e) => setJournalSearch(e.target.value)}
                    placeholder={t('Cari no. jurnal, akun, referensi...', 'Search journal #, account, ref...')}
                    className="h-9 w-60 rounded-xl border border-zinc-200 bg-zinc-50 pl-9 pr-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>
                <select
                  value={journalSourceFilter}
                  onChange={(e) => setJournalSourceFilter(e.target.value as 'all' | JournalSourceType)}
                  className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  <option value="all">{t('Semua Sumber', 'All Sources')}</option>
                  {(Object.keys(SOURCE_LABELS) as JournalSourceType[]).map((s) => (
                    <option key={s} value={s}>
                      {isEn ? SOURCE_LABELS[s].en : SOURCE_LABELS[s].id}
                    </option>
                  ))}
                </select>
                <select
                  value={journalStatusFilter}
                  onChange={(e) => setJournalStatusFilter(e.target.value as 'all' | JournalEntryStatus)}
                  className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  <option value="all">{t('Semua Status', 'All Statuses')}</option>
                  <option value="Posted">Posted</option>
                  <option value="Menunggu Review">{t('Menunggu Review', 'Pending Review')}</option>
                  <option value="Draft">Draft</option>
                  <option value="Void">Void</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportCsvRows(
                      'jurnal-umum-aiva',
                      ['No Jurnal', 'Tanggal', 'Sumber', 'Referensi', 'Kode Akun', 'Nama Akun', 'Keterangan', 'Debit', 'Kredit'],
                      filteredJournals.flatMap((j) =>
                        j.lines.map((l) => [j.journalNumber, j.entryDate, j.sourceType, j.sourceRef, l.accountCode, l.accountName, l.description, l.debit, l.credit])
                      )
                    )
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={openNewManualJournal}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-brand-500 dark:text-zinc-950"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('Tambah Jurnal Manual', 'New Manual Journal')}
                </button>
              </div>
            </div>

            {filteredJournals.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-900">
                <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  {t('Belum ada entri jurnal', 'No journal entries yet')}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {t(
                    'Klik "Auto-Post Jurnal" untuk menarik transaksi dari Invoice, AP, BOP, PR & Payroll, atau buat jurnal manual.',
                    'Click "Auto-Post Journals" to sync Invoices, AP, BOP, PR & Payroll, or create a manual entry.'
                  )}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredJournals.map((j) => (
                  <div
                    key={j.id}
                    className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 bg-zinc-50/70 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/50">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs">
                        <span className="font-mono font-bold text-zinc-950 dark:text-white">{j.journalNumber}</span>
                        <span className="tabular-nums text-slate-500">{j.entryDate}</span>
                        <span className="rounded-md bg-zinc-200/70 px-2 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {isEn ? SOURCE_LABELS[j.sourceType].en : SOURCE_LABELS[j.sourceType].id} · {j.sourceRef}
                        </span>
                        <span className="font-medium text-zinc-800 dark:text-zinc-200">{j.description}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            j.status === 'Posted'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : j.status === 'Void'
                                ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                                : j.status === 'Menunggu Review'
                                  ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                  : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                          }`}
                        >
                          {j.status}
                        </span>
                        {j.voidReason && (
                          <span className="text-[10.5px] italic text-red-600 dark:text-red-400">
                            ({j.voidReason})
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs tabular-nums">
                        <span className={`font-semibold ${j.status === 'Void' ? 'line-through text-slate-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                          {formatCurrencyIdr(j.totalDebit)}
                        </span>
                        {j.status === 'Draft' && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateJournal(j.id, (prev) => ({
                                ...prev,
                                status: 'Menunggu Review',
                                updatedAt: new Date().toISOString(),
                              }))
                            }
                            className="rounded-lg border border-amber-300/70 bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                          >
                            {t('Ajukan Review', 'Submit')}
                          </button>
                        )}
                        {(j.status === 'Draft' || j.status === 'Menunggu Review') && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                const lock = isDateInLockedPeriod(j.entryDate, accountingPeriods);
                                if (lock) {
                                  showToast('err', t(`Periode ${lock.periodMonth} terkunci.`, `Period ${lock.periodMonth} is locked.`));
                                  return;
                                }
                                const now = new Date().toISOString();
                                onUpdateJournal(j.id, (prev) => ({
                                  ...prev,
                                  status: 'Posted',
                                  approvedBy: currentUserName,
                                  approvedAt: now,
                                  updatedAt: now,
                                }));
                                showToast('ok', t(`Jurnal ${j.journalNumber} disetujui & Posted.`, `Journal ${j.journalNumber} approved & posted.`));
                              }}
                              className="rounded-lg bg-emerald-600 px-2 py-0.5 text-[10.5px] font-semibold text-white hover:bg-emerald-700"
                            >
                              {t('Setujui & Post', 'Approve & Post')}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteJournal(j.id)}
                              className="text-slate-400 hover:text-red-600"
                              title={t('Hapus Draft', 'Delete Draft')}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        {j.status === 'Posted' && j.sourceType !== 'reversal' && j.sourceType !== 'closing' && (
                          <button
                            type="button"
                            onClick={() => setVoidTargetJournal(j)}
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-amber-700 hover:bg-amber-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-amber-400"
                            title={t('Void & buat jurnal pembalik', 'Void & create reversal journal')}
                          >
                            <RotateCcw className="h-3 w-3" />
                            Void
                          </button>
                        )}
                      </div>
                    </div>
                    <table className="w-full text-left text-xs">
                      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                        {j.lines.map((l) => (
                          <tr key={l.id}>
                            <td className="w-24 px-4 py-2 font-mono text-[11px] font-semibold text-brand-700 dark:text-brand-400">
                              {l.accountCode}
                            </td>
                            <td className="px-2 py-2 font-medium text-zinc-800 dark:text-zinc-200">
                              {l.accountName}
                            </td>
                            <td className="hidden px-2 py-2 text-slate-500 md:table-cell">{l.description}</td>
                            <td className="w-36 px-4 py-2 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
                              {l.debit > 0 ? formatCurrencyIdr(l.debit) : '—'}
                            </td>
                            <td className="w-36 px-4 py-2 text-right tabular-nums text-zinc-900 dark:text-zinc-100">
                              {l.credit > 0 ? formatCurrencyIdr(l.credit) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* =================== TAB 3: BUKU BESAR =================== */}
        {activeTab === 'ledger' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={activeLedgerAccount?.id ?? ''}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="h-9 min-w-[260px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  {coa.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} — {a.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                />
                <span className="text-xs text-slate-400">–</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                />
              </div>
              <button
                type="button"
                disabled={!activeLedgerAccount}
                onClick={() => {
                  if (!activeLedgerAccount) return;
                  exportCsvRows(
                    `buku-besar-${activeLedgerAccount.code}`,
                    ['Tanggal', 'No Jurnal', 'Referensi', 'Keterangan', 'Debit', 'Kredit', 'Saldo Berjalan'],
                    ledgerRows.map((r) => [r.entryDate, r.journalNumber, r.sourceRef, r.description, r.debit, r.credit, r.runningBalance])
                  );
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-800">
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {activeLedgerAccount
                    ? `${activeLedgerAccount.code} · ${activeLedgerAccount.name}`
                    : t('Pilih Akun COA', 'Select a COA Account')}
                </div>
                {activeLedgerAccount && (
                  <div className="text-xs font-semibold tabular-nums text-brand-700 dark:text-brand-400">
                    {t('Saldo Akhir:', 'Ending Balance:')}{' '}
                    {formatCurrencyIdr(ledgerRows[ledgerRows.length - 1]?.runningBalance ?? 0)}
                  </div>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-100 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60">
                    <tr>
                      <th className="px-4 py-2.5">{t('Tanggal', 'Date')}</th>
                      <th className="px-4 py-2.5">{t('No. Jurnal', 'Journal #')}</th>
                      <th className="px-4 py-2.5">{t('Keterangan', 'Description')}</th>
                      <th className="px-4 py-2.5 text-right">{t('Debit', 'Debit')}</th>
                      <th className="px-4 py-2.5 text-right">{t('Kredit', 'Credit')}</th>
                      <th className="px-4 py-2.5 text-right">{t('Saldo', 'Balance')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {ledgerRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                          {t('Belum ada mutasi jurnal pada akun & rentang tanggal ini.', 'No journal mutations for this account and date range.')}
                        </td>
                      </tr>
                    ) : (
                      ledgerRows.map((r, i) => (
                        <tr key={`${r.journalId}-${i}`}>
                          <td className="px-4 py-2.5 tabular-nums text-slate-600 dark:text-slate-400">{r.entryDate}</td>
                          <td className="px-4 py-2.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">{r.journalNumber}</td>
                          <td className="px-4 py-2.5 text-zinc-700 dark:text-zinc-300">{r.description}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{r.debit > 0 ? formatCurrencyIdr(r.debit) : '—'}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{r.credit > 0 ? formatCurrencyIdr(r.credit) : '—'}</td>
                          <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-zinc-950 dark:text-white">{formatCurrencyIdr(r.runningBalance)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* =================== TAB 4: NERACA & LABA RUGI =================== */}
        {activeTab === 'reports' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap items-center gap-1.5">
                {([
                  { id: 'trial_balance', label: t('Neraca Saldo', 'Trial Balance') },
                  { id: 'income_statement', label: t('Laba Rugi (P&L)', 'Income Statement') },
                  { id: 'balance_sheet', label: t('Neraca Keuangan', 'Balance Sheet') },
                  { id: 'cash_flow', label: t('Arus Kas', 'Cash Flow') },
                  { id: 'equity_changes', label: t('Perubahan Ekuitas', 'Equity Changes') },
                ] as const).map((rt) => (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => setReportTab(rt.id)}
                    className={`h-8 rounded-lg px-3 text-xs font-semibold ${
                      reportTab === rt.id
                        ? 'bg-brand-500 text-zinc-950'
                        : 'bg-zinc-100 text-slate-600 hover:text-zinc-900 dark:bg-zinc-800 dark:text-slate-300'
                    }`}
                  >
                    {rt.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                />
                <span className="text-xs text-slate-400">–</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                />
                <button
                  type="button"
                  onClick={() =>
                    void exportFinancialPackageExcel({
                      dateFrom,
                      dateTo,
                      prevDateRange,
                      coa,
                      journals,
                      trialBalance,
                      incomeStatement,
                      prevIncomeStatement,
                      balanceSheet,
                      cashFlow: cashFlowStatement,
                      equityChanges,
                    })
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-300/70 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  {t('Excel (8 Sheet)', 'Excel (8 Sheets)')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportFinancialPackagePdf({
                      dateFrom,
                      dateTo,
                      prevDateRange,
                      coa,
                      journals,
                      trialBalance,
                      incomeStatement,
                      prevIncomeStatement,
                      balanceSheet,
                      cashFlow: cashFlowStatement,
                      equityChanges,
                    })
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-zinc-950 px-3 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-brand-500 dark:text-zinc-950"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t('PDF Resmi', 'Official PDF')}
                </button>
              </div>
            </div>

            {reportTab === 'trial_balance' && (
              <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-100 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60">
                    <tr>
                      <th className="px-4 py-2.5">{t('Kode', 'Code')}</th>
                      <th className="px-4 py-2.5">{t('Nama Akun', 'Account Name')}</th>
                      <th className="px-4 py-2.5 text-right">{t('Saldo Debit', 'Ending Debit')}</th>
                      <th className="px-4 py-2.5 text-right">{t('Saldo Kredit', 'Ending Credit')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {trialBalance.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                          {t('Belum ada jurnal ter-posting pada rentang tanggal ini.', 'No posted journals in this date range.')}
                        </td>
                      </tr>
                    ) : (
                      trialBalance.map((r) => (
                        <tr key={r.code}>
                          <td className="px-4 py-2.5 font-mono font-semibold text-brand-700 dark:text-brand-400">{r.code}</td>
                          <td className="px-4 py-2.5 font-medium text-zinc-900 dark:text-zinc-100">{r.name}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{r.endingDebit > 0 ? formatCurrencyIdr(r.endingDebit) : '—'}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{r.endingCredit > 0 ? formatCurrencyIdr(r.endingCredit) : '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {trialBalance.length > 0 && (
                    <tfoot className="border-t-2 border-zinc-200 bg-zinc-50 font-bold dark:border-zinc-700 dark:bg-zinc-950/70">
                      <tr>
                        <td colSpan={2} className="px-4 py-3 text-right">{t('TOTAL NERACA SALDO', 'TRIAL BALANCE TOTAL')}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatCurrencyIdr(totalTbDebit)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatCurrencyIdr(totalTbCredit)}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}

            {reportTab === 'income_statement' && (
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50">
                    <div className="text-xs text-slate-500">{t('Total Pendapatan', 'Total Revenue')}</div>
                    <div className="mt-1 font-display text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatCurrencyIdr(incomeStatement.totalRevenue)}
                    </div>
                    {prevIncomeStatement && (
                      <div className="mt-0.5 text-[11px] tabular-nums text-slate-500">
                        {t('Sblm:', 'Prev:')} {formatCurrencyIdr(prevIncomeStatement.totalRevenue)}
                      </div>
                    )}
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50">
                    <div className="text-xs text-slate-500">{t('HPP + Beban Operasional', 'COGS + Operating Expenses')}</div>
                    <div className="mt-1 font-display text-lg font-bold tabular-nums text-red-600 dark:text-red-400">
                      {formatCurrencyIdr(incomeStatement.cogs + incomeStatement.operatingExpenses)}
                    </div>
                    {prevIncomeStatement && (
                      <div className="mt-0.5 text-[11px] tabular-nums text-slate-500">
                        {t('Sblm:', 'Prev:')} {formatCurrencyIdr(prevIncomeStatement.cogs + prevIncomeStatement.operatingExpenses)}
                      </div>
                    )}
                  </div>
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/50">
                    <div className="text-xs text-slate-500">{t('Laba / (Rugi) Bersih', 'Net Income / (Loss)')}</div>
                    <div className={`mt-1 font-display text-lg font-bold tabular-nums ${incomeStatement.netIncome >= 0 ? 'text-zinc-950 dark:text-white' : 'text-red-600 dark:text-red-400'}`}>
                      {formatCurrencyIdr(incomeStatement.netIncome)}
                    </div>
                    {prevIncomeStatement && (
                      <div className="mt-0.5 text-[11px] tabular-nums text-slate-500">
                        {t('Sblm:', 'Prev:')} {formatCurrencyIdr(prevIncomeStatement.netIncome)}
                      </div>
                    )}
                  </div>
                </div>
                {prevDateRange && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t(
                      `Perbandingan periode sebelumnya: ${prevDateRange.prevFrom} s/d ${prevDateRange.prevTo}`,
                      `Compared to prior period: ${prevDateRange.prevFrom} to ${prevDateRange.prevTo}`
                    )}
                  </div>
                )}
                <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 text-xs dark:divide-zinc-800 dark:border-zinc-800">
                  {incomeStatement.revenues.map((r) => (
                    <div key={r.code} className="flex justify-between px-4 py-2.5">
                      <span><span className="mr-2 font-mono text-emerald-700 dark:text-emerald-400">{r.code}</span>{r.name}</span>
                      <span className="font-semibold tabular-nums">{formatCurrencyIdr(r.creditTotal - r.debitTotal)}</span>
                    </div>
                  ))}
                  {incomeStatement.expenses.map((r) => (
                    <div key={r.code} className="flex justify-between px-4 py-2.5">
                      <span><span className="mr-2 font-mono text-red-600 dark:text-red-400">{r.code}</span>{r.name}</span>
                      <span className="font-semibold tabular-nums text-red-600 dark:text-red-400">({formatCurrencyIdr(r.debitTotal - r.creditTotal)})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {reportTab === 'balance_sheet' && (
              <div className="space-y-4">
                <div className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${balanceSheet.isBalanced ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300'}`}>
                  {balanceSheet.isBalanced ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                  {balanceSheet.isBalanced
                    ? t('Neraca Seimbang (Total Aset = Kewajiban + Ekuitas)', 'Balance Sheet is Balanced (Assets = Liabilities + Equity)')
                    : t('Perhatian: Total Aset belum sama dengan Kewajiban + Ekuitas', 'Warning: Assets do not yet equal Liabilities + Equity')}
                </div>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <div className="rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="flex justify-between border-b border-zinc-100 px-4 py-3 text-sm font-semibold dark:border-zinc-800">
                      <span>{t('ASET (AKTIVA)', 'ASSETS')}</span>
                      <span className="tabular-nums">{formatCurrencyIdr(balanceSheet.totalAssets)}</span>
                    </div>
                    <div className="divide-y divide-zinc-100 text-xs dark:divide-zinc-800">
                      {balanceSheet.assets.map((r) => (
                        <div key={r.code} className="flex justify-between px-4 py-2.5">
                          <span><span className="mr-2 font-mono text-brand-700 dark:text-brand-400">{r.code}</span>{r.name}</span>
                          <span className="font-semibold tabular-nums">{formatCurrencyIdr(r.debitTotal - r.creditTotal)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="flex justify-between border-b border-zinc-100 px-4 py-3 text-sm font-semibold dark:border-zinc-800">
                      <span>{t('KEWAJIBAN & EKUITAS', 'LIABILITIES & EQUITY')}</span>
                      <span className="tabular-nums">{formatCurrencyIdr(balanceSheet.totalLiabilitiesAndEquity)}</span>
                    </div>
                    <div className="divide-y divide-zinc-100 text-xs dark:divide-zinc-800">
                      {balanceSheet.liabilities.map((r) => (
                        <div key={r.code} className="flex justify-between px-4 py-2.5">
                          <span><span className="mr-2 font-mono text-amber-700 dark:text-amber-400">{r.code}</span>{r.name}</span>
                          <span className="font-semibold tabular-nums">{formatCurrencyIdr(r.creditTotal - r.debitTotal)}</span>
                        </div>
                      ))}
                      {balanceSheet.equity.map((r) => (
                        <div key={r.code} className="flex justify-between px-4 py-2.5">
                          <span><span className="mr-2 font-mono text-sky-700 dark:text-sky-400">{r.code}</span>{r.name}</span>
                          <span className="font-semibold tabular-nums">{formatCurrencyIdr(r.creditTotal - r.debitTotal)}</span>
                        </div>
                      ))}
                      <div className="flex justify-between bg-zinc-50 px-4 py-2.5 font-semibold dark:bg-zinc-950/60">
                        <span>{t('Laba / (Rugi) Periode Berjalan', 'Current Period Net Income')}</span>
                        <span className="tabular-nums">{formatCurrencyIdr(balanceSheet.currentPeriodIncome)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {reportTab === 'cash_flow' && (
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <CashFlowReportSection data={cashFlowStatement} />
              </div>
            )}

            {reportTab === 'equity_changes' && (
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <ChangesInEquityReportSection data={equityChanges} />
              </div>
            )}
          </div>
        )}

        {/* =================== TAB: SALDO AWAL & TUTUP BUKU =================== */}
        {activeTab === 'closing' && (
          <OpeningBalanceAndClosingPanel
            coa={coa}
            journals={journals}
            periods={accountingPeriods}
            mapping={vault.accountingMapping}
            currentUserName={currentUserName}
            onAddJournal={onAddJournal}
            onClosePeriod={onClosePeriod}
            onReopenPeriod={(periodId, reason) => onReopenPeriod(periodId, reason, currentUserName)}
            onToast={showToast}
          />
        )}

        {/* =================== TAB: REKONSILIASI BANK =================== */}
        {activeTab === 'reconciliation' && (
          <BankReconciliationPanel
            financeAccounts={vault.financeAccounts ?? []}
            coa={coa}
            journals={journals}
            statementLines={vault.bankStatementLines ?? []}
            mapping={vault.accountingMapping}
            periods={accountingPeriods}
            currentUserName={currentUserName}
            onImportLines={onImportBankLines}
            onUpdateLine={onUpdateBankLine}
            onDeleteLine={onDeleteBankLine}
            onCreateAdjustmentJournal={onCreateBankAdjustment}
            onToast={showToast}
          />
        )}

        {/* =================== TAB: ASET TETAP & PENYUSUTAN =================== */}
        {activeTab === 'fixed_assets' && (
          <FixedAssetsPanel
            assets={vault.fixedAssets ?? []}
            coa={coa}
            journals={journals}
            periods={accountingPeriods}
            currentUserName={currentUserName}
            onSaveAsset={onSaveFixedAsset}
            onDeleteAsset={onDeleteFixedAsset}
            onPostDepreciationJournals={(entries) => onBulkAddJournals(entries)}
            onToast={showToast}
          />
        )}

        {/* =================== TAB: PEMETAAN AKUN =================== */}
        {activeTab === 'mapping' && (
          <AccountMappingPanel
            coa={coa}
            financeAccounts={vault.financeAccounts ?? []}
            mapping={vault.accountingMapping}
            onSaveMapping={onSaveMapping}
            onToast={showToast}
          />
        )}

        {/* =================== TAB 5: BAGAN AKUN (COA) =================== */}
        {activeTab === 'coa' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="text-xs text-slate-600 dark:text-slate-400">
                {t(
                  `Terdaftar ${coa.length} akun dalam Chart of Accounts.`,
                  `${coa.length} accounts registered in Chart of Accounts.`
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyStarterCoa}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {t('Lengkapi Template PSAK', 'Fill PSAK Template')}
                </button>
                <button
                  type="button"
                  onClick={() => openCoaModal()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-brand-500 dark:text-zinc-950"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('Tambah Akun COA', 'Add COA Account')}
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-100 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60">
                  <tr>
                    <th className="px-4 py-2.5">{t('Kode', 'Code')}</th>
                    <th className="px-4 py-2.5">{t('Nama Akun', 'Account Name')}</th>
                    <th className="px-4 py-2.5">{t('Kategori', 'Type')}</th>
                    <th className="px-4 py-2.5">{t('Saldo Normal', 'Normal')}</th>
                    <th className="px-4 py-2.5">{t('Grup', 'Group')}</th>
                    <th className="px-4 py-2.5 text-right">{t('Aksi', 'Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {coa.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        {t('Belum ada akun COA. Klik "Lengkapi Template PSAK" untuk memulai dalam 1 klik.', 'No COA accounts yet. Click "Fill PSAK Template" to get started in 1 click.')}
                      </td>
                    </tr>
                  ) : (
                    coa.map((a) => (
                      <tr key={a.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                        <td className="px-4 py-2.5 font-mono font-bold text-brand-700 dark:text-brand-400">{a.code}</td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-zinc-900 dark:text-zinc-100">{a.name}</div>
                          {a.description && <div className="text-[11px] text-slate-500">{a.description}</div>}
                        </td>
                        <td className="px-4 py-2.5">{isEn ? ACCOUNT_TYPE_LABELS[a.type].en : ACCOUNT_TYPE_LABELS[a.type].id}</td>
                        <td className="px-4 py-2.5 uppercase text-[11px] font-semibold">{a.normalBalance}</td>
                        <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">{a.groupLabel}</td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => openCoaModal(a)}
                            className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400"
                          >
                            {t('Edit', 'Edit')}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Manual Journal Modal */}
      {journalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={handleSubmitManualJournal}
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">{t('Entri Jurnal Umum Manual', 'New Manual Journal Entry')}</h3>
              <button type="button" onClick={() => setJournalModalOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">{t('Tanggal', 'Date')}</label>
                <input type="date" required value={jDate} onChange={(e) => setJDate(e.target.value)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">{t('No. Referensi', 'Reference #')}</label>
                <input type="text" value={jRef} onChange={(e) => setJRef(e.target.value)} placeholder="MEMO-001" className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">{t('Keterangan Utama', 'Description')}</label>
                <input type="text" required value={jDesc} onChange={(e) => setJDesc(e.target.value)} placeholder={t('Contoh: Setoran modal awal', 'e.g. Initial capital deposit')} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
            </div>
            <div className="space-y-2">
              {jLines.map((row, idx) => (
                <div key={row.id} className="grid grid-cols-12 gap-2">
                  <select
                    value={row.accountId}
                    onChange={(e) => setJLines((prev) => prev.map((x, i) => (i === idx ? { ...x, accountId: e.target.value } : x)))}
                    className="col-span-5 h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                  >
                    {coa.map((a) => (
                      <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    placeholder={t('Debit', 'Debit')}
                    value={row.debit}
                    onChange={(e) => setJLines((prev) => prev.map((x, i) => (i === idx ? { ...x, debit: e.target.value, credit: e.target.value ? '' : x.credit } : x)))}
                    className="col-span-3 h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-right text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-950"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder={t('Kredit', 'Credit')}
                    value={row.credit}
                    onChange={(e) => setJLines((prev) => prev.map((x, i) => (i === idx ? { ...x, credit: e.target.value, debit: e.target.value ? '' : x.debit } : x)))}
                    className="col-span-3 h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-right text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-950"
                  />
                  <button
                    type="button"
                    disabled={jLines.length <= 2}
                    onClick={() => setJLines((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setJLines((prev) => [...prev, { id: generateId('jl'), accountId: coa[0]?.id ?? '', description: '', debit: '', credit: '' }])}
                className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400"
              >
                + {t('Tambah Baris', 'Add Line')}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs tabular-nums dark:border-zinc-800 dark:bg-zinc-950">
              <span>{t('Debit:', 'Debit:')} <strong>{formatCurrencyIdr(manualTotals.debit)}</strong></span>
              <span>{t('Kredit:', 'Credit:')} <strong>{formatCurrencyIdr(manualTotals.credit)}</strong></span>
              <span className={manualTotals.balanced ? 'font-bold text-emerald-700 dark:text-emerald-400' : 'font-bold text-red-600 dark:text-red-400'}>
                {manualTotals.balanced ? t('SEIMBANG', 'BALANCED') : `${t('Selisih:', 'Diff:')} ${formatCurrencyIdr(manualTotals.diff)}`}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-slate-500">{t('Status:', 'Status:')}</label>
                <select
                  value={jStatus}
                  onChange={(e) => setJStatus(e.target.value as 'Posted' | 'Draft' | 'Menunggu Review')}
                  className="h-9 rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                >
                  <option value="Posted">{t('Langsung Posted', 'Post Immediately')}</option>
                  <option value="Menunggu Review">{t('Menunggu Review', 'Pending Review')}</option>
                  <option value="Draft">Draft</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setJournalModalOpen(false)} className="h-9 rounded-xl border border-zinc-200 px-4 text-xs font-medium dark:border-zinc-700">{t('Batal', 'Cancel')}</button>
                <button type="submit" disabled={!manualTotals.balanced} className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 disabled:opacity-40">
                  {jStatus === 'Posted' ? t('Posting Jurnal', 'Post Journal') : t('Simpan Jurnal', 'Save Journal')}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* COA Modal */}
      {coaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form onSubmit={handleSaveCoaAccount} className="w-full max-w-md space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-bold">{editingCoaId ? t('Edit Akun COA', 'Edit COA Account') : t('Tambah Akun COA', 'Add COA Account')}</h3>
              <button type="button" onClick={() => setCoaModalOpen(false)}><X className="h-4 w-4 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Kode', 'Code')}</label>
                <input required value={coaCode} onChange={(e) => setCoaCode(e.target.value)} placeholder="6105" className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Nama Akun', 'Account Name')}</label>
                <input required value={coaName} onChange={(e) => setCoaName(e.target.value)} placeholder={t('Beban Sewa Server', 'Server Hosting Expense')} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Tipe', 'Type')}</label>
                <select value={coaType} onChange={(e) => { const next = e.target.value as CoaAccountType; setCoaType(next); setCoaNormal(next === 'asset' || next === 'expense' ? 'debit' : 'credit'); }} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950">
                  {(Object.keys(ACCOUNT_TYPE_LABELS) as CoaAccountType[]).map((k) => (
                    <option key={k} value={k}>{isEn ? ACCOUNT_TYPE_LABELS[k].en : ACCOUNT_TYPE_LABELS[k].id}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Saldo Normal', 'Normal Balance')}</label>
                <select value={coaNormal} onChange={(e) => setCoaNormal(e.target.value as NormalBalance)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950">
                  <option value="debit">DEBIT</option>
                  <option value="credit">CREDIT</option>
                </select>
              </div>
            </div>
            <input value={coaGroup} onChange={(e) => setCoaGroup(e.target.value)} placeholder={t('Grup (cth. Beban Operasional)', 'Group (e.g. Operating Expenses)')} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950" />
            <input value={coaDesc} onChange={(e) => setCoaDesc(e.target.value)} placeholder={t('Deskripsi singkat (opsional)', 'Short description (optional)')} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCoaModalOpen(false)} className="h-9 rounded-xl border border-zinc-200 px-4 text-xs dark:border-zinc-700">{t('Batal', 'Cancel')}</button>
              <button type="submit" className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950">{t('Simpan Akun', 'Save Account')}</button>
            </div>
          </form>
        </div>
      )}

      {/* Tax Filing Modal */}
      {taxModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <form onSubmit={handleSubmitTaxFiling} className="w-full max-w-md space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
              <h3 className="text-sm font-bold">{editingTaxId ? t('Edit Pelaporan Pajak', 'Edit Tax Filing') : t('Catat SPT / NTPN Pajak', 'Record SPT / Tax Filing')}</h3>
              <button type="button" onClick={() => setTaxModalOpen(false)}><X className="h-4 w-4 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Masa Pajak', 'Tax Period')}</label>
                <input type="month" required value={taxPeriod} onChange={(e) => setTaxPeriod(e.target.value)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Jenis Pajak', 'Tax Type')}</label>
                <select value={taxType} onChange={(e) => setTaxType(e.target.value as TaxFilingType)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950">
                  {TAX_TYPES.map((tp) => <option key={tp} value={tp}>{tp}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('DPP (Dasar Pengenaan)', 'Tax Base (DPP)')}</label>
                <input type="number" min="0" value={taxBase} onChange={(e) => setTaxBase(e.target.value)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{taxType === 'PPN' ? t('PPN Keluaran', 'Output VAT') : t('Nilai Pajak', 'Tax Amount')}</label>
                <input type="number" min="0" value={taxAmount} onChange={(e) => setTaxAmount(e.target.value)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
            </div>
            {taxType === 'PPN' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Kredit PPN Masukan', 'Input VAT Credit')}</label>
                <input type="number" min="0" value={taxInputVat} onChange={(e) => setTaxInputVat(e.target.value)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Status Lapor', 'Filing Status')}</label>
                <select value={taxStatus} onChange={(e) => setTaxStatus(e.target.value as TaxFilingStatus)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950">
                  {TAX_STATUSES.map((st) => <option key={st} value={st}>{getStatusLabel(st)}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t('Tanggal Lapor/Setor', 'Filing Date')}</label>
                <input type="date" value={taxFilingDate} onChange={(e) => setTaxFilingDate(e.target.value)} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950" />
              </div>
            </div>
            <input value={taxNtpn} onChange={(e) => setTaxNtpn(e.target.value)} placeholder={t('Kode NTPN / Nomor BPE DJP Online', 'NTPN Code / Tax Receipt Number')} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950" />
            <input value={taxNotes} onChange={(e) => setTaxNotes(e.target.value)} placeholder={t('Catatan tambahan', 'Additional notes')} className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950" />
            <div className="space-y-2 rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 p-3 dark:border-zinc-700 dark:bg-zinc-950/60">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  <Paperclip className="h-3.5 w-3.5" />
                  {t('Lampiran SSP / BPN / e-Bupot', 'SSP / BPN / e-Bupot Attachments')}
                </div>
                <input
                  ref={taxFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleUploadTaxAttachment(e.target.files)}
                />
                <button
                  type="button"
                  disabled={taxUploading}
                  onClick={() => taxFileInputRef.current?.click()}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                >
                  <Upload className="h-3 w-3" />
                  {taxUploading ? t('Mengunggah...', 'Uploading...') : t('Upload PDF / JPG', 'Upload PDF / JPG')}
                </button>
              </div>
              {taxAttachments.length === 0 ? (
                <div className="text-[11px] text-slate-500">
                  {t('Belum ada file bukti setor/lapor (PDF maks 2.5 MB, gambar JPG/PNG/WebP).', 'No tax receipt files uploaded yet (PDF max 2.5 MB, JPG/PNG/WebP).')}
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {taxAttachments.map((att) => (
                    <li
                      key={att.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <button
                        type="button"
                        onClick={() => void downloadDataUrlAttachment(att)}
                        className="truncate text-left font-medium text-brand-700 hover:underline dark:text-brand-400"
                        title={att.fileName}
                      >
                        {att.fileName}
                      </button>
                      <div className="flex shrink-0 items-center gap-2 text-slate-500">
                        <span className="tabular-nums">{formatFileSize(att.sizeBytes)}</span>
                        <button
                          type="button"
                          onClick={() => void handleRemoveTaxAttachment(att)}
                          className="text-slate-400 hover:text-red-600"
                          title={t('Hapus lampiran', 'Remove attachment')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setTaxModalOpen(false)} className="h-9 rounded-xl border border-zinc-200 px-4 text-xs dark:border-zinc-700">{t('Batal', 'Cancel')}</button>
              <button type="submit" disabled={taxUploading} className="h-9 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 disabled:opacity-50">{t('Simpan', 'Save')}</button>
            </div>
          </form>
        </div>
      )}

      {voidTargetJournal && (
        <VoidJournalModal
          journal={voidTargetJournal}
          onCancel={() => setVoidTargetJournal(null)}
          onConfirm={(reason, reversalDate) => {
            const lock = isDateInLockedPeriod(reversalDate, accountingPeriods);
            if (lock) {
              showToast(
                'err',
                t(
                  `Tanggal pembalik berada di periode terkunci (${lock.periodMonth}). Pilih tanggal di periode terbuka.`,
                  `Reversal date falls in locked period (${lock.periodMonth}). Choose an open period date.`
                )
              );
              return;
            }
            const revEntry = buildReversalJournal(
              voidTargetJournal,
              journals.map((j) => j.journalNumber),
              currentUserName,
              reason,
              reversalDate
            );
            onVoidJournal(voidTargetJournal.id, revEntry, reason, currentUserName);
            setVoidTargetJournal(null);
            showToast(
              'ok',
              t(
                `Jurnal ${voidTargetJournal.journalNumber} di-void & jurnal pembalik ${revEntry.journalNumber} dibuat.`,
                `Journal ${voidTargetJournal.journalNumber} voided & reversal ${revEntry.journalNumber} created.`
              )
            );
          }}
        />
      )}
    </div>
  );
}
