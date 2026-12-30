import { mapToBudgetCategory } from '../db/defaults';
import type {
  Account,
  AccountTransfer,
  AnnualExpense,
  BillStatus,
  BudgetItem,
  DailyExpense,
  IncomeEntry,
  Investment,
  Loan,
  MonthlyBill,
  SavingsGoal,
  YearMode,
} from '../types/finance';
import {
  getMonthDateRange,
  getMonthsInYear,
  getTodayIST,
  getYearRangeDates,
  isDateInRange,
  roundMoney,
} from './format';

export interface FinanceDataset {
  accounts: Account[];
  incomes: IncomeEntry[];
  dailyExpenses: DailyExpense[];
  monthlyBills: MonthlyBill[];
  annualExpenses: AnnualExpense[];
  loans: Loan[];
  savingsGoals: SavingsGoal[];
  investments: Investment[];
  transfers: AccountTransfer[];
  budgets: BudgetItem[];
}

export interface LedgerEntry {
  id: string;
  date: string;
  code: string;
  type:
    | 'income'
    | 'daily_expense'
    | 'monthly_bill'
    | 'annual_expense'
    | 'loan_emi'
    | 'transfer_in'
    | 'transfer_out'
    | 'cc_settlement_out'
    | 'cc_settlement_in'
    | 'savings_deposit'
    | 'savings_withdrawal'
    | 'investment_buy'
    | 'investment_income';
  typeLabel: string;
  title: string;
  category: string;
  accountId: string;
  accountName: string;
  memberName?: string;
  paymentMethod?: string;
  credit: number;
  debit: number;
  note?: string;
  countsAsIncome: boolean;
  countsAsExpense: boolean;
}

export interface AccountSummary {
  account: Account;
  openingBalance: number;
  totalCredit: number;
  totalDebit: number;
  currentBalance: number;
  transactionCount: number;
}

export function getBillDueAmount(bill: MonthlyBill): number {
  return roundMoney(bill.actualAmount ?? bill.estimatedAmount ?? 0);
}

export function getBillRemainingAmount(bill: MonthlyBill): number {
  const total = getBillDueAmount(bill);
  return roundMoney(Math.max(0, total - (bill.paidAmount || 0)));
}

export function getBillStatus(bill: MonthlyBill, today = getTodayIST()): BillStatus {
  const total = getBillDueAmount(bill);
  const paid = roundMoney(bill.paidAmount || 0);
  if (total > 0 && paid >= total) return 'સંપૂર્ણ ચૂકવેલ';
  if (paid > 0 && paid < total) return 'આંશિક ચૂકવેલ';
  if (bill.dueDate && bill.dueDate < today && (total === 0 || paid < total)) {
    return 'સમયમર્યાદા વીતી ગઈ';
  }
  return 'ચૂકવવાનું બાકી';
}

export function getAnnualDueAmount(item: AnnualExpense): number {
  return roundMoney(item.actualAmount ?? item.expectedAmount ?? 0);
}

export function getAnnualRemainingAmount(item: AnnualExpense): number {
  return roundMoney(Math.max(0, getAnnualDueAmount(item) - (item.paidAmount || 0)));
}

export function getAnnualStatus(item: AnnualExpense, today = getTodayIST()): BillStatus {
  const total = getAnnualDueAmount(item);
  const paid = roundMoney(item.paidAmount || 0);
  if (total > 0 && paid >= total) return 'સંપૂર્ણ ચૂકવેલ';
  if (paid > 0 && paid < total) return 'આંશિક ચૂકવેલ';
  if (item.dueDate && item.dueDate < today && (total === 0 || paid < total)) {
    return 'સમયમર્યાદા વીતી ગઈ';
  }
  return 'ચૂકવવાનું બાકી';
}

export function getAnnualMonthlyProvision(annualExpenses: AnnualExpense[], year?: number): number {
  return roundMoney(
    annualExpenses
      .filter((a) => a.includeInMonthlyProvision && (year === undefined || a.year === year))
      .reduce((sum, a) => sum + (a.expectedAmount || 0) / 12, 0)
  );
}

// EMI Calculator (only computes when inputs are positive and provided)
export function calculateEMI(
  principal: number,
  annualRatePercent: number,
  tenureMonths: number
): number {
  if (!principal || principal <= 0 || !tenureMonths || tenureMonths <= 0) return 0;
  if (!annualRatePercent || annualRatePercent <= 0) {
    return roundMoney(principal / tenureMonths);
  }
  const r = annualRatePercent / 12 / 100;
  const factor = Math.pow(1 + r, tenureMonths);
  return roundMoney((principal * r * factor) / (factor - 1));
}

export interface AmortizationRow {
  installment: number;
  openingBalance: number;
  emi: number;
  principal: number;
  interest: number;
  closingBalance: number;
}

export function buildAmortizationSchedule(
  principal: number,
  annualRatePercent: number,
  tenureMonths: number,
  customEmi?: number
): AmortizationRow[] {
  if (!principal || principal <= 0 || !tenureMonths || tenureMonths <= 0) return [];
  const r = (annualRatePercent || 0) / 12 / 100;
  const emi = customEmi && customEmi > 0 ? customEmi : calculateEMI(principal, annualRatePercent, tenureMonths);
  const rows: AmortizationRow[] = [];
  let balance = principal;
  const maxMonths = Math.min(tenureMonths, 480);

  for (let i = 1; i <= maxMonths && balance > 0.01; i++) {
    const interest = roundMoney(balance * r);
    let principalPart = roundMoney(emi - interest);
    if (principalPart <= 0) break;
    let actualEmi = emi;
    if (principalPart >= balance || i === maxMonths) {
      principalPart = roundMoney(balance);
      actualEmi = roundMoney(principalPart + interest);
    }
    const closing = roundMoney(Math.max(0, balance - principalPart));
    rows.push({
      installment: i,
      openingBalance: roundMoney(balance),
      emi: roundMoney(actualEmi),
      principal: principalPart,
      interest,
      closingBalance: closing,
    });
    balance = closing;
  }
  return rows;
}

export function getLoanStats(loan: Loan) {
  const paidCountFromPayments = loan.emiPayments.filter((p) => !p.isPrepayment).length;
  const paidInstallments = (loan.paidInstallmentsManual || 0) + paidCountFromPayments;
  const totalInstallments = loan.totalInstallments ?? loan.tenureMonths ?? 0;
  const remainingInstallments = Math.max(0, totalInstallments - paidInstallments);

  const totalPaidPrincipal = roundMoney(
    loan.emiPayments.reduce((sum, p) => sum + (p.principalComponent || 0), 0)
  );
  const totalPaidInterest = roundMoney(
    loan.emiPayments.reduce((sum, p) => sum + (p.interestComponent || 0), 0)
  );
  const totalPrepayments = roundMoney(
    loan.emiPayments.filter((p) => p.isPrepayment).reduce((sum, p) => sum + (p.amount || 0), 0)
  );
  const totalPaidAmount = roundMoney(
    loan.emiPayments.reduce((sum, p) => sum + (p.amount || 0), 0)
  );

  let outstandingPrincipal = 0;
  if (loan.isClosed) {
    outstandingPrincipal = 0;
  } else if (loan.useManualOutstanding && loan.outstandingPrincipalManual != null) {
    outstandingPrincipal = roundMoney(Math.max(0, loan.outstandingPrincipalManual));
  } else if (loan.principalAmount != null && loan.principalAmount > 0) {
    // If manual historical paid installments exist, estimate from amortization then subtract recorded payments
    if (loan.paidInstallmentsManual > 0 && loan.tenureMonths && loan.tenureMonths > 0) {
      const sched = buildAmortizationSchedule(
        loan.principalAmount,
        loan.interestRate || 0,
        loan.tenureMonths,
        loan.monthlyEmi || undefined
      );
      const afterManual =
        loan.paidInstallmentsManual <= sched.length
          ? sched[loan.paidInstallmentsManual - 1].closingBalance
          : 0;
      outstandingPrincipal = roundMoney(Math.max(0, afterManual - totalPaidPrincipal));
    } else {
      outstandingPrincipal = roundMoney(Math.max(0, loan.principalAmount - totalPaidPrincipal));
    }
  }

  return {
    paidInstallments,
    totalInstallments,
    remainingInstallments,
    totalPaidPrincipal,
    totalPaidInterest,
    totalPrepayments,
    totalPaidAmount,
    outstandingPrincipal,
  };
}

export function getSavingsGoalStats(goal: SavingsGoal) {
  const deposited = goal.contributions
    .filter((c) => c.type === 'deposit')
    .reduce((sum, c) => sum + (c.amount || 0), 0);
  const withdrawn = goal.contributions
    .filter((c) => c.type === 'withdrawal')
    .reduce((sum, c) => sum + (c.amount || 0), 0);
  const currentSaved = roundMoney(Math.max(0, (goal.openingSaved || 0) + deposited - withdrawn));
  const target = goal.targetAmount || 0;
  const progressPercent = target > 0 ? roundMoney(Math.min(100, (currentSaved / target) * 100)) : 0;
  const remaining = roundMoney(Math.max(0, target - currentSaved));
  return { currentSaved, target, progressPercent, remaining, deposited, withdrawn };
}

export function getInvestmentStats(inv: Investment) {
  const invested = roundMoney(inv.investedAmount || 0);
  const current = roundMoney(inv.currentValue ?? 0);
  const hasCurrentValue = inv.currentValue !== null && inv.currentValue !== undefined;
  const gainLoss = hasCurrentValue ? roundMoney(current - invested) : 0;
  const gainLossPercent =
    hasCurrentValue && invested > 0 ? roundMoney(((current - invested) / invested) * 100) : 0;
  const txIncome = inv.transactions
    .filter((t) => t.type === 'dividend' || t.type === 'interest')
    .reduce((s, t) => s + (t.amount || 0), 0);
  const totalIncomeReceived = roundMoney((inv.receivedIncome || 0) + txIncome);
  return { invested, current, hasCurrentValue, gainLoss, gainLossPercent, totalIncomeReceived };
}

// Compute complete unified ledger for account balances (zero double counting)
export function buildAccountLedger(data: FinanceDataset, filterAccountId?: string): LedgerEntry[] {
  const accMap = new Map(data.accounts.map((a) => [a.id, a]));
  const getAccName = (id: string) => accMap.get(id)?.name ?? 'ખાતું';
  const entries: LedgerEntry[] = [];

  // 1. Confirmed Received Income ONLY
  for (const inc of data.incomes) {
    if (!inc.isReceived || !inc.receivedAmount || inc.receivedAmount <= 0) continue;
    if (filterAccountId && inc.accountId !== filterAccountId) continue;
    entries.push({
      id: `inc-${inc.id}`,
      date: inc.date,
      code: inc.code,
      type: 'income',
      typeLabel: 'આવક',
      title: inc.sourceName || inc.category,
      category: inc.category,
      accountId: inc.accountId,
      accountName: getAccName(inc.accountId),
      memberName: inc.memberName,
      paymentMethod: inc.paymentMethod,
      credit: roundMoney(inc.receivedAmount),
      debit: 0,
      note: inc.note,
      countsAsIncome: true,
      countsAsExpense: false,
    });
  }

  // 2. Daily Expenses
  for (const exp of data.dailyExpenses) {
    if (!exp.totalAmount || exp.totalAmount <= 0) continue;
    if (filterAccountId && exp.accountId !== filterAccountId) continue;
    entries.push({
      id: `dexp-${exp.id}`,
      date: exp.date,
      code: exp.code,
      type: 'daily_expense',
      typeLabel: 'રોજિંદો ખર્ચ',
      title: exp.itemName || exp.category,
      category: exp.category,
      accountId: exp.accountId,
      accountName: getAccName(exp.accountId),
      memberName: exp.memberName,
      paymentMethod: exp.paymentMethod,
      credit: 0,
      debit: roundMoney(exp.totalAmount),
      note: exp.note,
      countsAsIncome: false,
      countsAsExpense: true,
    });
  }

  // 3. Monthly Bill CONFIRMED Payments (skip bills linked to a loan EMI to prevent duplicate counting)
  for (const bill of data.monthlyBills) {
    if (bill.linkedLoanId) continue;
    for (const p of bill.payments || []) {
      if (!p.amount || p.amount <= 0) continue;
      if (filterAccountId && p.accountId !== filterAccountId) continue;
      entries.push({
        id: `mexp-${bill.id}-${p.id}`,
        date: p.date,
        code: bill.code,
        type: 'monthly_bill',
        typeLabel: 'માસિક બિલ',
        title: bill.name,
        category: bill.category,
        accountId: p.accountId,
        accountName: getAccName(p.accountId),
        memberName: bill.memberName,
        paymentMethod: p.paymentMethod,
        credit: 0,
        debit: roundMoney(p.amount),
        note: p.note || bill.note,
        countsAsIncome: false,
        countsAsExpense: true,
      });
    }
  }

  // 4. Annual Expense CONFIRMED Payments (NEVER provisions!)
  for (const ann of data.annualExpenses) {
    for (const p of ann.payments || []) {
      if (!p.amount || p.amount <= 0) continue;
      if (filterAccountId && p.accountId !== filterAccountId) continue;
      entries.push({
        id: `aexp-${ann.id}-${p.id}`,
        date: p.date,
        code: ann.code,
        type: 'annual_expense',
        typeLabel: 'વાર્ષિક ખર્ચ',
        title: ann.name,
        category: ann.category,
        accountId: p.accountId,
        accountName: getAccName(p.accountId),
        memberName: ann.memberName,
        paymentMethod: p.paymentMethod,
        credit: 0,
        debit: roundMoney(p.amount),
        note: p.note || ann.note,
        countsAsIncome: false,
        countsAsExpense: true,
      });
    }
  }

  // 5. Loan EMI & Prepayments (single source of truth for cash outflow)
  for (const loan of data.loans) {
    for (const p of loan.emiPayments || []) {
      if (!p.amount || p.amount <= 0) continue;
      if (filterAccountId && p.accountId !== filterAccountId) continue;
      entries.push({
        id: `emi-${loan.id}-${p.id}`,
        date: p.date,
        code: loan.code,
        type: 'loan_emi',
        typeLabel: p.isPrepayment ? 'લોન પ્રી-પેમેન્ટ' : 'લોન EMI',
        title: loan.loanName + (p.isPrepayment ? ' (વધારાની ચુકવણી)' : ` (હપ્તો #${p.emiNumber})`),
        category: 'લોન EMI',
        accountId: p.accountId,
        accountName: getAccName(p.accountId),
        paymentMethod: p.paymentMethod,
        credit: 0,
        debit: roundMoney(p.amount),
        note: p.note,
        countsAsIncome: false,
        countsAsExpense: true,
      });
    }
  }

  // 6. Account Transfers & Credit Card Settlements (NEVER income or expense!)
  for (const tr of data.transfers) {
    if (!tr.amount || tr.amount <= 0) continue;
    const isCC = tr.kind === 'credit_card_settlement';
    const isSav = tr.kind === 'savings_transfer';
    if (!filterAccountId || tr.fromAccountId === filterAccountId) {
      entries.push({
        id: `tr-out-${tr.id}`,
        date: tr.date,
        code: tr.code,
        type: isCC ? 'cc_settlement_out' : 'transfer_out',
        typeLabel: isCC ? 'ક્રેડિટ કાર્ડ બિલ ચુકવણી' : isSav ? 'બચત ટ્રાન્સફર' : 'આંતરિક ટ્રાન્સફર',
        title: `→ ${getAccName(tr.toAccountId)}`,
        category: isCC ? 'ક્રેડિટ કાર્ડ સેટલમેન્ટ' : 'ટ્રાન્સફર',
        accountId: tr.fromAccountId,
        accountName: getAccName(tr.fromAccountId),
        credit: 0,
        debit: roundMoney(tr.amount),
        note: tr.note,
        countsAsIncome: false,
        countsAsExpense: false,
      });
    }
    if (!filterAccountId || tr.toAccountId === filterAccountId) {
      entries.push({
        id: `tr-in-${tr.id}`,
        date: tr.date,
        code: tr.code,
        type: isCC ? 'cc_settlement_in' : 'transfer_in',
        typeLabel: isCC ? 'ક્રેડિટ કાર્ડ જમા' : isSav ? 'બચત જમા' : 'આંતરિક ટ્રાન્સફર',
        title: `← ${getAccName(tr.fromAccountId)}`,
        category: isCC ? 'ક્રેડિટ કાર્ડ સેટલમેન્ટ' : 'ટ્રાન્સફર',
        accountId: tr.toAccountId,
        accountName: getAccName(tr.toAccountId),
        credit: roundMoney(tr.amount),
        debit: 0,
        note: tr.note,
        countsAsIncome: false,
        countsAsExpense: false,
      });
    }
  }

  // 7. Savings Goal Contributions (linked to accounts only, NEVER expenses!)
  for (const goal of data.savingsGoals) {
    for (const c of goal.contributions || []) {
      if (!c.amount || c.amount <= 0) continue;
      if (c.type === 'deposit') {
        if (c.fromAccountId && (!filterAccountId || c.fromAccountId === filterAccountId)) {
          entries.push({
            id: `sav-out-${goal.id}-${c.id}`,
            date: c.date,
            code: goal.code,
            type: 'savings_deposit',
            typeLabel: 'બચત ટ્રાન્સફર',
            title: `${goal.name} (બચતમાં જમા)`,
            category: 'બચત',
            accountId: c.fromAccountId,
            accountName: getAccName(c.fromAccountId),
            credit: 0,
            debit: roundMoney(c.amount),
            note: c.note,
            countsAsIncome: false,
            countsAsExpense: false,
          });
        }
        if (c.toAccountId && (!filterAccountId || c.toAccountId === filterAccountId)) {
          entries.push({
            id: `sav-in-${goal.id}-${c.id}`,
            date: c.date,
            code: goal.code,
            type: 'savings_deposit',
            typeLabel: 'બચત જમા',
            title: `${goal.name}`,
            category: 'બચત',
            accountId: c.toAccountId,
            accountName: getAccName(c.toAccountId),
            credit: roundMoney(c.amount),
            debit: 0,
            note: c.note,
            countsAsIncome: false,
            countsAsExpense: false,
          });
        }
      } else {
        if (c.toAccountId && (!filterAccountId || c.toAccountId === filterAccountId)) {
          entries.push({
            id: `sav-wd-in-${goal.id}-${c.id}`,
            date: c.date,
            code: goal.code,
            type: 'savings_withdrawal',
            typeLabel: 'બચત ઉપાડ',
            title: `${goal.name}`,
            category: 'બચત',
            accountId: c.toAccountId,
            accountName: getAccName(c.toAccountId),
            credit: roundMoney(c.amount),
            debit: 0,
            note: c.note,
            countsAsIncome: false,
            countsAsExpense: false,
          });
        }
        if (c.fromAccountId && (!filterAccountId || c.fromAccountId === filterAccountId)) {
          entries.push({
            id: `sav-wd-out-${goal.id}-${c.id}`,
            date: c.date,
            code: goal.code,
            type: 'savings_withdrawal',
            typeLabel: 'બચતમાંથી ઉપાડ',
            title: `${goal.name}`,
            category: 'બચત',
            accountId: c.fromAccountId,
            accountName: getAccName(c.fromAccountId),
            credit: 0,
            debit: roundMoney(c.amount),
            note: c.note,
            countsAsIncome: false,
            countsAsExpense: false,
          });
        }
      }
    }
  }

  // 8. Investment transactions linked to accounts (tracked separately from ordinary expenses)
  for (const inv of data.investments) {
    for (const t of inv.transactions || []) {
      if (!t.accountId || !t.amount || t.amount <= 0) continue;
      if (filterAccountId && t.accountId !== filterAccountId) continue;
      const isBuy = t.type === 'buy';
      entries.push({
        id: `inv-${inv.id}-${t.id}`,
        date: t.date,
        code: inv.code,
        type: isBuy ? 'investment_buy' : 'investment_income',
        typeLabel:
          t.type === 'buy'
            ? 'રોકાણ ખરીદી'
            : t.type === 'dividend'
              ? 'ડિવિડન્ડ'
              : t.type === 'interest'
                ? 'વ્યાજ'
                : 'રોકાણ રિડીમ',
        title: inv.name,
        category: inv.type,
        accountId: t.accountId,
        accountName: getAccName(t.accountId),
        credit: isBuy ? 0 : roundMoney(t.amount),
        debit: isBuy ? roundMoney(t.amount) : 0,
        note: t.note,
        countsAsIncome: false,
        countsAsExpense: false,
      });
    }
  }

  return entries.sort((a, b) => (b.date.localeCompare(a.date) || b.id.localeCompare(a.id)));
}

export function getAccountSummaries(data: FinanceDataset): AccountSummary[] {
  const ledger = buildAccountLedger(data);
  const byAcc = new Map<string, { credit: number; debit: number; count: number }>();
  for (const acc of data.accounts) {
    byAcc.set(acc.id, { credit: 0, debit: 0, count: 0 });
  }
  for (const e of ledger) {
    const bucket = byAcc.get(e.accountId);
    if (!bucket) continue;
    bucket.credit += e.credit;
    bucket.debit += e.debit;
    bucket.count += 1;
  }
  return data.accounts.map((account) => {
    const b = byAcc.get(account.id) ?? { credit: 0, debit: 0, count: 0 };
    const opening = roundMoney(account.openingBalance || 0);
    const totalCredit = roundMoney(b.credit);
    const totalDebit = roundMoney(b.debit);
    const currentBalance = roundMoney(opening + totalCredit - totalDebit);
    return {
      account,
      openingBalance: opening,
      totalCredit,
      totalDebit,
      currentBalance,
      transactionCount: b.count,
    };
  });
}

export interface MonthlyMetrics {
  month: string;
  receivedIncome: number;
  expectedIncome: number;
  dailyExpense: number;
  monthlyBillPaid: number;
  annualExpensePaid: number;
  emiPaid: number;
  totalCashExpense: number;
  pendingBillsAmount: number;
  netSurplus: number;
  savingsRate: number;
}

export function calculateMonthlyMetrics(data: FinanceDataset, month: string): MonthlyMetrics {
  const { start, end } = getMonthDateRange(month);

  const monthIncomes = data.incomes.filter((i) => i.month === month || isDateInRange(i.date, start, end));
  const receivedIncome = roundMoney(
    monthIncomes.filter((i) => i.isReceived).reduce((s, i) => s + (i.receivedAmount || 0), 0)
  );
  const expectedIncome = roundMoney(
    monthIncomes.reduce((s, i) => s + (i.expectedAmount ?? i.receivedAmount ?? 0), 0)
  );

  const dailyExpense = roundMoney(
    data.dailyExpenses
      .filter((e) => isDateInRange(e.date, start, end))
      .reduce((s, e) => s + (e.totalAmount || 0), 0)
  );

  const monthlyBillPaid = roundMoney(
    data.monthlyBills
      .filter((b) => !b.linkedLoanId)
      .reduce(
        (sum, b) =>
          sum +
          (b.payments || [])
            .filter((p) => isDateInRange(p.date, start, end))
            .reduce((ps, p) => ps + (p.amount || 0), 0),
        0
      )
  );

  const annualExpensePaid = roundMoney(
    data.annualExpenses.reduce(
      (sum, a) =>
        sum +
        (a.payments || [])
          .filter((p) => isDateInRange(p.date, start, end))
          .reduce((ps, p) => ps + (p.amount || 0), 0),
      0
    )
  );

  const emiPaid = roundMoney(
    data.loans.reduce(
      (sum, l) =>
        sum +
        (l.emiPayments || [])
          .filter((p) => isDateInRange(p.date, start, end))
          .reduce((ps, p) => ps + (p.amount || 0), 0),
      0
    )
  );

  const totalCashExpense = roundMoney(dailyExpense + monthlyBillPaid + annualExpensePaid + emiPaid);

  const pendingBillsAmount = roundMoney(
    data.monthlyBills
      .filter((b) => b.month === month)
      .reduce((sum, b) => sum + getBillRemainingAmount(b), 0)
  );

  const netSurplus = roundMoney(receivedIncome - totalCashExpense);
  const savingsRate = receivedIncome > 0 ? roundMoney((netSurplus / receivedIncome) * 100) : 0;

  return {
    month,
    receivedIncome,
    expectedIncome,
    dailyExpense,
    monthlyBillPaid,
    annualExpensePaid,
    emiPaid,
    totalCashExpense,
    pendingBillsAmount,
    netSurplus,
    savingsRate,
  };
}

export interface DashboardMetrics {
  monthly: MonthlyMetrics;
  yearlyReceivedIncome: number;
  yearlyCashExpense: number;
  yearlyAnnualExpensePaid: number;
  yearlyProvisionAnnual: number;
  totalCashBalance: number;
  totalBankBalance: number;
  totalUpiBalance: number;
  totalSavingsBalance: number;
  totalCreditCardOwed: number;
  availableBalance: number;
  totalOutstandingLoans: number;
  totalInvestmentsInvested: number;
  totalInvestmentsCurrent: number;
  totalPendingBills: number;
  monthlySeries: MonthlyMetrics[];
  expenseCategoryBreakdown: Array<{ name: string; value: number }>;
  budgetUtilization: Array<{
    category: string;
    budget: number;
    spent: number;
    remaining: number;
    percent: number;
  }>;
}

export function calculateDashboardMetrics(
  data: FinanceDataset,
  activeMonth: string,
  yearStart: number,
  yearMode: YearMode
): DashboardMetrics {
  const monthly = calculateMonthlyMetrics(data, activeMonth);
  const monthsInYear = getMonthsInYear(yearStart, yearMode);
  const monthlySeries = monthsInYear.map((m) => calculateMonthlyMetrics(data, m));

  const yearlyReceivedIncome = roundMoney(monthlySeries.reduce((s, m) => s + m.receivedIncome, 0));
  const yearlyCashExpense = roundMoney(monthlySeries.reduce((s, m) => s + m.totalCashExpense, 0));
  const yearlyAnnualExpensePaid = roundMoney(
    monthlySeries.reduce((s, m) => s + m.annualExpensePaid, 0)
  );
  const { start: yStart, end: yEnd } = getYearRangeDates(yearStart, yearMode);
  const yearlyProvisionAnnual = roundMoney(
    data.annualExpenses
      .filter((a) => a.includeInMonthlyProvision && isDateInRange(a.dueDate || `${a.year}-04-01`, yStart, yEnd))
      .reduce((s, a) => s + (a.expectedAmount || 0), 0)
  );

  const accountSummaries = getAccountSummaries(data);
  const sumType = (type: Account['type']) =>
    roundMoney(accountSummaries.filter((a) => a.account.type === type).reduce((s, a) => s + a.currentBalance, 0));

  const totalCashBalance = sumType('રોકડ ખાતું');
  const totalBankBalance = sumType('બેંક ખાતું');
  const totalUpiBalance = sumType('UPI વોલેટ');
  const totalSavingsAccountBalance = sumType('બચત ખાતું');
  const totalGoalsSaved = roundMoney(
    data.savingsGoals.reduce((s, g) => s + getSavingsGoalStats(g).currentSaved, 0)
  );
  // Display savings account balance + goal opening balance without double counting linked transfers
  const totalSavingsBalance =
    totalSavingsAccountBalance > 0 ? totalSavingsAccountBalance : totalGoalsSaved;

  const totalCreditCardOwed = roundMoney(
    accountSummaries
      .filter((a) => a.account.type === 'ક્રેડિટ કાર્ડ')
      .reduce((s, a) => s + Math.max(0, -a.currentBalance), 0)
  );

  const availableBalance = roundMoney(totalCashBalance + totalBankBalance + totalUpiBalance);

  const totalOutstandingLoans = roundMoney(
    data.loans.filter((l) => !l.isClosed).reduce((s, l) => s + getLoanStats(l).outstandingPrincipal, 0)
  );

  const totalInvestmentsInvested = roundMoney(
    data.investments.reduce((s, inv) => s + (inv.investedAmount || 0), 0)
  );
  const totalInvestmentsCurrent = roundMoney(
    data.investments.reduce(
      (s, inv) => s + (inv.currentValue !== null && inv.currentValue !== undefined ? inv.currentValue : inv.investedAmount || 0),
      0
    )
  );

  const totalPendingBills = roundMoney(
    data.monthlyBills.reduce((s, b) => s + getBillRemainingAmount(b), 0)
  );

  // Category breakdown for active month
  const { start: mStart, end: mEnd } = getMonthDateRange(activeMonth);
  const catMap = new Map<string, number>();
  const addCat = (cat: string, amt: number) => {
    if (!amt || amt <= 0) return;
    catMap.set(cat, roundMoney((catMap.get(cat) || 0) + amt));
  };

  data.dailyExpenses
    .filter((e) => isDateInRange(e.date, mStart, mEnd))
    .forEach((e) => addCat(e.category, e.totalAmount));
  data.monthlyBills
    .filter((b) => !b.linkedLoanId)
    .forEach((b) =>
      (b.payments || [])
        .filter((p) => isDateInRange(p.date, mStart, mEnd))
        .forEach((p) => addCat(b.category, p.amount))
    );
  data.annualExpenses.forEach((a) =>
    (a.payments || [])
      .filter((p) => isDateInRange(p.date, mStart, mEnd))
      .forEach((p) => addCat(a.category, p.amount))
  );
  data.loans.forEach((l) =>
    (l.emiPayments || [])
      .filter((p) => isDateInRange(p.date, mStart, mEnd))
      .forEach((p) => addCat('લોન EMI', p.amount))
  );

  const expenseCategoryBreakdown = Array.from(catMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  // Budget utilization for active month
  const spentByBudgetCat = new Map<string, number>();
  const addBudgetSpent = (bCat: string, amt: number) => {
    spentByBudgetCat.set(bCat, roundMoney((spentByBudgetCat.get(bCat) || 0) + amt));
  };
  data.dailyExpenses
    .filter((e) => isDateInRange(e.date, mStart, mEnd))
    .forEach((e) => addBudgetSpent(mapToBudgetCategory('daily', e.category), e.totalAmount));
  data.monthlyBills
    .filter((b) => !b.linkedLoanId)
    .forEach((b) =>
      (b.payments || [])
        .filter((p) => isDateInRange(p.date, mStart, mEnd))
        .forEach((p) => addBudgetSpent(mapToBudgetCategory('monthly', b.category), p.amount))
    );
  data.annualExpenses.forEach((a) =>
    (a.payments || [])
      .filter((p) => isDateInRange(p.date, mStart, mEnd))
      .forEach((p) => addBudgetSpent(mapToBudgetCategory('annual', a.category), p.amount))
  );
  data.loans.forEach((l) =>
    (l.emiPayments || [])
      .filter((p) => isDateInRange(p.date, mStart, mEnd))
      .forEach((p) => addBudgetSpent('EMI', p.amount))
  );

  const activeMonthBudgets = new Map<string, BudgetItem>();
  for (const b of data.budgets) {
    if (b.month === 'default' && !activeMonthBudgets.has(b.category)) {
      activeMonthBudgets.set(b.category, b);
    }
    if (b.month === activeMonth) {
      activeMonthBudgets.set(b.category, b);
    }
  }

  const budgetUtilization = Array.from(activeMonthBudgets.values())
    .filter((b) => b.amount !== null && b.amount > 0)
    .map((b) => {
      const budget = roundMoney(b.amount || 0);
      const spent = roundMoney(spentByBudgetCat.get(b.category) || 0);
      const remaining = roundMoney(budget - spent);
      const percent = budget > 0 ? roundMoney((spent / budget) * 100) : 0;
      return { category: b.category, budget, spent, remaining, percent };
    })
    .sort((a, b) => b.percent - a.percent);

  return {
    monthly,
    yearlyReceivedIncome,
    yearlyCashExpense,
    yearlyAnnualExpensePaid,
    yearlyProvisionAnnual,
    totalCashBalance,
    totalBankBalance,
    totalUpiBalance,
    totalSavingsBalance,
    totalCreditCardOwed,
    availableBalance,
    totalOutstandingLoans,
    totalInvestmentsInvested,
    totalInvestmentsCurrent,
    totalPendingBills,
    monthlySeries,
    expenseCategoryBreakdown,
    budgetUtilization,
  };
}

export function getBudgetSpentByCategory(data: FinanceDataset, month: string): Map<string, number> {
  const { start, end } = getMonthDateRange(month);
  const map = new Map<string, number>();
  const add = (cat: string, amt: number) => {
    map.set(cat, roundMoney((map.get(cat) || 0) + amt));
  };
  data.dailyExpenses
    .filter((e) => isDateInRange(e.date, start, end))
    .forEach((e) => add(mapToBudgetCategory('daily', e.category), e.totalAmount));
  data.monthlyBills
    .filter((b) => !b.linkedLoanId)
    .forEach((b) =>
      (b.payments || [])
        .filter((p) => isDateInRange(p.date, start, end))
        .forEach((p) => add(mapToBudgetCategory('monthly', b.category), p.amount))
    );
  data.annualExpenses.forEach((a) =>
    (a.payments || [])
      .filter((p) => isDateInRange(p.date, start, end))
      .forEach((p) => add(mapToBudgetCategory('annual', a.category), p.amount))
  );
  data.loans.forEach((l) =>
    (l.emiPayments || [])
      .filter((p) => isDateInRange(p.date, start, end))
      .forEach((p) => add('EMI', p.amount))
  );
  return map;
}
