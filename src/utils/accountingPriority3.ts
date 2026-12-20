import {
  AccountBudgetItem,
  ClientInvoice,
  CoaAccount,
  CompanyEntity,
  CurrencyRateItem,
  FinanceTransaction,
  JournalEntry,
  PartReplacementLog,
  RecurringJournalFrequency,
  RecurringJournalTemplate,
  ServiceProject,
} from '../types/vault';
import { isJournalActiveInLedger } from './accountingHelpers';
import { generateId, generateNextSequenceNumber } from './storage';

function roundMoney(v: number): number {
  return Math.round((Number(v) || 0) * 100) / 100;
}

export function advanceRecurringDate(
  isoDate: string,
  frequency: RecurringJournalFrequency
): string {
  const base = isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : new Date().toISOString().slice(0, 10);
  const [yStr, mStr, dStr] = base.split('-');
  const y = Number(yStr);
  const m = Number(mStr) - 1;
  const d = Number(dStr);
  const monthDelta = frequency === 'Bulanan' ? 1 : frequency === 'Triwulan' ? 3 : 12;

  const targetMonthDate = new Date(y, m + monthDelta, 1);
  const lastDayOfTarget = new Date(
    targetMonthDate.getFullYear(),
    targetMonthDate.getMonth() + 1,
    0
  ).getDate();
  const clampedDay = Math.min(d, lastDayOfTarget);

  const ny = targetMonthDate.getFullYear();
  const nm = String(targetMonthDate.getMonth() + 1).padStart(2, '0');
  const nd = String(clampedDay).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function getDueRecurringTemplates(
  templates: RecurringJournalTemplate[],
  asOfIso: string
): RecurringJournalTemplate[] {
  return templates.filter((tpl) => tpl.isActive && tpl.nextRunDate <= asOfIso);
}

export function buildJournalFromRecurring(
  template: RecurringJournalTemplate,
  existingNumbers: string[],
  actorName: string,
  entryDate?: string
): { journal: JournalEntry | null; error?: string } {
  const validLines = template.lines.filter(
    (l) => (Number(l.debit) || 0) > 0 || (Number(l.credit) || 0) > 0
  );
  if (validLines.length < 2) {
    return { journal: null, error: 'Minimal 2 baris akun diperlukan.' };
  }

  const totalDebit = roundMoney(validLines.reduce((s, l) => s + (Number(l.debit) || 0), 0));
  const totalCredit = roundMoney(validLines.reduce((s, l) => s + (Number(l.credit) || 0), 0));
  if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 1) {
    return { journal: null, error: 'Total Debit dan Kredit belum seimbang.' };
  }

  const now = new Date().toISOString();
  const journalNumber = generateNextSequenceNumber('JRN-', existingNumbers);
  const resolvedDate = entryDate || template.nextRunDate || now.slice(0, 10);

  return {
    journal: {
      id: generateId('jrn'),
      journalNumber,
      entryDate: resolvedDate,
      description: `[Berulang · ${template.frequency}] ${template.name}${template.description ? ` — ${template.description}` : ''}`,
      sourceType: 'recurring',
      sourceId: template.id,
      sourceRef: `REC-${template.frequency.toUpperCase()}`,
      lines: validLines.map((l) => ({
        id: generateId('jln'),
        accountId: l.accountId,
        accountCode: l.accountCode,
        accountName: l.accountName,
        description: l.description || template.name,
        debit: roundMoney(l.debit),
        credit: roundMoney(l.credit),
      })),
      totalDebit,
      totalCredit,
      status: template.autoPost ? 'Posted' : 'Draft',
      createdBy: actorName,
      approvedBy: template.autoPost ? actorName : undefined,
      approvedAt: template.autoPost ? now : undefined,
      companyId: template.companyId ?? null,
      projectId: template.projectId ?? null,
      createdAt: now,
      updatedAt: now,
    },
  };
}

export interface BudgetVsActualRow {
  accountId: string;
  accountCode: string;
  accountName: string;
  accountType: 'revenue' | 'expense';
  budgetId: string | null;
  budgetAmount: number;
  actualAmount: number;
  variance: number; // favorable positive: for expense = budget - actual; for revenue = actual - budget
  utilizationPercent: number; // actual / budget * 100
  notes: string;
}

export function computeBudgetVsActual(
  coa: CoaAccount[],
  budgets: AccountBudgetItem[],
  journals: JournalEntry[],
  periodMonth: string // YYYY-MM
): BudgetVsActualRow[] {
  const actualByCode = new Map<string, number>();

  for (const j of journals) {
    if (!isJournalActiveInLedger(j)) continue;
    if (j.sourceType === 'closing') continue;
    if (!j.entryDate.startsWith(periodMonth)) continue;
    for (const line of j.lines) {
      const code = line.accountCode;
      const isRev = code.startsWith('4');
      const isExp = code.startsWith('5') || code.startsWith('6') || code.startsWith('7') || code.startsWith('8');
      if (!isRev && !isExp) continue;
      const delta = isRev ? line.credit - line.debit : line.debit - line.credit;
      actualByCode.set(code, roundMoney((actualByCode.get(code) ?? 0) + delta));
    }
  }

  const budgetByKey = new Map<string, AccountBudgetItem>();
  for (const b of budgets) {
    if (b.periodMonth === periodMonth) {
      budgetByKey.set(b.accountCode || b.accountId, b);
    }
  }

  const relevantAccounts = coa
    .filter((a) => a.type === 'revenue' || a.type === 'expense')
    .sort((a, b) => a.code.localeCompare(b.code));

  const seenCodes = new Set<string>();
  const rows: BudgetVsActualRow[] = [];

  for (const acc of relevantAccounts) {
    seenCodes.add(acc.code);
    const budget = budgetByKey.get(acc.code) ?? budgetByKey.get(acc.id) ?? null;
    const budgetAmount = roundMoney(budget?.budgetAmount ?? 0);
    const actualAmount = roundMoney(actualByCode.get(acc.code) ?? 0);
    const variance =
      acc.type === 'revenue'
        ? roundMoney(actualAmount - budgetAmount)
        : roundMoney(budgetAmount - actualAmount);
    const utilizationPercent =
      budgetAmount > 0 ? roundMoney((actualAmount / budgetAmount) * 100) : actualAmount > 0 ? 100 : 0;

    rows.push({
      accountId: acc.id,
      accountCode: acc.code,
      accountName: acc.name,
      accountType: acc.type === 'revenue' ? 'revenue' : 'expense',
      budgetId: budget?.id ?? null,
      budgetAmount,
      actualAmount,
      variance,
      utilizationPercent,
      notes: budget?.notes ?? '',
    });
  }

  // Include any budgeted items whose account was removed/missing in COA
  for (const b of budgets) {
    if (b.periodMonth !== periodMonth || seenCodes.has(b.accountCode)) continue;
    const isRev = b.accountCode.startsWith('4');
    const actualAmount = roundMoney(actualByCode.get(b.accountCode) ?? 0);
    const budgetAmount = roundMoney(b.budgetAmount);
    rows.push({
      accountId: b.accountId,
      accountCode: b.accountCode,
      accountName: b.accountCode,
      accountType: isRev ? 'revenue' : 'expense',
      budgetId: b.id,
      budgetAmount,
      actualAmount,
      variance: isRev
        ? roundMoney(actualAmount - budgetAmount)
        : roundMoney(budgetAmount - actualAmount),
      utilizationPercent: budgetAmount > 0 ? roundMoney((actualAmount / budgetAmount) * 100) : 0,
      notes: b.notes ?? '',
    });
  }

  return rows;
}

export interface CostCenterRow {
  id: string;
  kind: 'company' | 'project';
  code: string;
  name: string;
  subtitle: string;
  revenue: number;
  cogs: number;
  operatingExpense: number;
  grossProfit: number;
  netProfit: number;
  marginPercent: number;
  invoiceCount: number;
  txCount: number;
}

export function computeCostCenterProfitability(params: {
  companies: CompanyEntity[];
  projects: ServiceProject[];
  invoices: ClientInvoice[];
  financeTransactions: FinanceTransaction[];
  replacementLogs: PartReplacementLog[];
  journals: JournalEntry[];
  periodMonth: string; // YYYY-MM or 'all'
}): { companyRows: CostCenterRow[]; projectRows: CostCenterRow[] } {
  const {
    companies,
    projects,
    invoices,
    financeTransactions,
    replacementLogs,
    journals,
    periodMonth,
  } = params;

  const matchPeriod = (dateStr?: string | null) =>
    periodMonth === 'all' || (dateStr || '').startsWith(periodMonth);

  const companyNameMap = new Map(companies.map((c) => [c.id, c.name]));

  const makeEmpty = (
    id: string,
    kind: 'company' | 'project',
    code: string,
    name: string,
    subtitle: string
  ): CostCenterRow => ({
    id,
    kind,
    code,
    name,
    subtitle,
    revenue: 0,
    cogs: 0,
    operatingExpense: 0,
    grossProfit: 0,
    netProfit: 0,
    marginPercent: 0,
    invoiceCount: 0,
    txCount: 0,
  });

  const companyAcc = new Map<string, CostCenterRow>();
  for (const c of companies) {
    companyAcc.set(c.id, makeEmpty(c.id, 'company', c.code || 'KLIEN', c.name, c.industry || ''));
  }

  const projectAcc = new Map<string, CostCenterRow>();
  for (const p of projects) {
    const compName = p.companyId ? companyNameMap.get(p.companyId) ?? '-' : 'Internal';
    projectAcc.set(p.id, makeEmpty(p.id, 'project', p.projectCode || 'PRJ', p.title, compName));
  }

  // Invoices -> Revenue (net of discount + handling, excluding PPN output)
  for (const inv of invoices) {
    if (inv.status === 'Draft' || inv.status === 'Dibatalkan') continue;
    if (!matchPeriod(inv.issueDate)) continue;
    const rev = roundMoney(
      Math.max(0, (inv.subtotal || 0) - (inv.discountAmount || 0) + (inv.handlingFee || 0))
    );
    if (inv.companyId && companyAcc.has(inv.companyId)) {
      const row = companyAcc.get(inv.companyId)!;
      row.revenue = roundMoney(row.revenue + rev);
      row.invoiceCount += 1;
    }
    if (inv.linkedProjectId && projectAcc.has(inv.linkedProjectId)) {
      const row = projectAcc.get(inv.linkedProjectId)!;
      row.revenue = roundMoney(row.revenue + rev);
      row.invoiceCount += 1;
    }
  }

  // Replacement logs -> COGS
  for (const rep of replacementLogs) {
    if (!matchPeriod(rep.replacementDate || rep.createdAt)) continue;
    const cost = roundMoney((Number(rep.qty) || 0) * (Number(rep.costPrice) || 0));
    if (cost <= 0) continue;
    if (rep.companyId && companyAcc.has(rep.companyId)) {
      const row = companyAcc.get(rep.companyId)!;
      row.cogs = roundMoney(row.cogs + cost);
      row.txCount += 1;
    }
    if (rep.projectId && projectAcc.has(rep.projectId)) {
      const row = projectAcc.get(rep.projectId)!;
      row.cogs = roundMoney(row.cogs + cost);
      row.txCount += 1;
    }
  }

  // Finance transactions -> Operating expense (BOP & Ops)
  for (const tx of financeTransactions) {
    if (!matchPeriod(tx.transactionDate)) continue;
    if (tx.type === 'Pemasukan / Tagihan Klien') continue;
    const amt = roundMoney(tx.totalAmount || 0);
    if (amt <= 0) continue;
    if (tx.companyId && companyAcc.has(tx.companyId)) {
      const row = companyAcc.get(tx.companyId)!;
      row.operatingExpense = roundMoney(row.operatingExpense + amt);
      row.txCount += 1;
    }
    if (tx.linkedProjectId && projectAcc.has(tx.linkedProjectId)) {
      const row = projectAcc.get(tx.linkedProjectId)!;
      row.operatingExpense = roundMoney(row.operatingExpense + amt);
      row.txCount += 1;
    }
  }

  // Tagged manual/recurring journals -> additional cost center P&L entries
  for (const j of journals) {
    if (!isJournalActiveInLedger(j)) continue;
    if (j.sourceType !== 'manual' && j.sourceType !== 'recurring') continue;
    if (!matchPeriod(j.entryDate)) continue;
    if (!j.companyId && !j.projectId) continue;

    let revDelta = 0;
    let cogsDelta = 0;
    let expDelta = 0;
    for (const line of j.lines) {
      if (line.accountCode.startsWith('4')) {
        revDelta += line.credit - line.debit;
      } else if (line.accountCode.startsWith('5')) {
        cogsDelta += line.debit - line.credit;
      } else if (line.accountCode.startsWith('6') || line.accountCode.startsWith('7') || line.accountCode.startsWith('8')) {
        expDelta += line.debit - line.credit;
      }
    }

    if (j.companyId && companyAcc.has(j.companyId)) {
      const row = companyAcc.get(j.companyId)!;
      row.revenue = roundMoney(row.revenue + revDelta);
      row.cogs = roundMoney(row.cogs + cogsDelta);
      row.operatingExpense = roundMoney(row.operatingExpense + expDelta);
      row.txCount += 1;
    }
    if (j.projectId && projectAcc.has(j.projectId)) {
      const row = projectAcc.get(j.projectId)!;
      row.revenue = roundMoney(row.revenue + revDelta);
      row.cogs = roundMoney(row.cogs + cogsDelta);
      row.operatingExpense = roundMoney(row.operatingExpense + expDelta);
      row.txCount += 1;
    }
  }

  const finalize = (map: Map<string, CostCenterRow>) =>
    Array.from(map.values())
      .map((r) => {
        const grossProfit = roundMoney(r.revenue - r.cogs);
        const netProfit = roundMoney(grossProfit - r.operatingExpense);
        const marginPercent = r.revenue > 0 ? roundMoney((netProfit / r.revenue) * 100) : 0;
        return { ...r, grossProfit, netProfit, marginPercent };
      })
      .filter((r) => r.revenue !== 0 || r.cogs !== 0 || r.operatingExpense !== 0 || r.invoiceCount > 0 || r.txCount > 0)
      .sort((a, b) => b.netProfit - a.netProfit);

  return {
    companyRows: finalize(companyAcc),
    projectRows: finalize(projectAcc),
  };
}

export const STARTER_CURRENCY_TEMPLATES: Array<{ code: string; name: string; defaultRate: number }> = [
  { code: 'USD', name: 'Dolar Amerika Serikat', defaultRate: 16200 },
  { code: 'SGD', name: 'Dolar Singapura', defaultRate: 12000 },
  { code: 'EUR', name: 'Euro', defaultRate: 17500 },
  { code: 'JPY', name: 'Yen Jepang', defaultRate: 108 },
  { code: 'MYR', name: 'Ringgit Malaysia', defaultRate: 3650 },
  { code: 'AUD', name: 'Dolar Australia', defaultRate: 10500 },
];

export function buildStarterCurrencyRates(existing: CurrencyRateItem[]): CurrencyRateItem[] {
  const now = new Date().toISOString();
  const existingCodes = new Set(existing.map((r) => r.code.toUpperCase()));
  const additions: CurrencyRateItem[] = [];
  for (const tpl of STARTER_CURRENCY_TEMPLATES) {
    if (existingCodes.has(tpl.code)) continue;
    additions.push({
      id: generateId('fx'),
      code: tpl.code,
      name: tpl.name,
      rateToIdr: tpl.defaultRate,
      notes: 'Kurs referensi awal — silakan sesuaikan dengan kurs BI/bank terkini.',
      updatedAt: now,
    });
  }
  return [...existing, ...additions].sort((a, b) => a.code.localeCompare(b.code));
}

export function computeFxRevaluation(
  amountForeign: number,
  bookRate: number,
  currentRate: number,
  positionType: 'asset' | 'liability'
): {
  bookValueIdr: number;
  currentValueIdr: number;
  gainLossIdr: number; // positive = gain, negative = loss
} {
  const amt = Math.max(0, Number(amountForeign) || 0);
  const bRate = Math.max(0, Number(bookRate) || 0);
  const cRate = Math.max(0, Number(currentRate) || 0);
  const bookValueIdr = roundMoney(amt * bRate);
  const currentValueIdr = roundMoney(amt * cRate);
  const rawDiff = roundMoney(currentValueIdr - bookValueIdr);
  const gainLossIdr = positionType === 'asset' ? rawDiff : -rawDiff;
  return { bookValueIdr, currentValueIdr, gainLossIdr };
}
