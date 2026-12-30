import Dexie, { type Table } from 'dexie';
import type {
  Account,
  AccountTransfer,
  AnnualExpense,
  AppSettings,
  BackupPayload,
  BudgetItem,
  Category,
  DailyExpense,
  FamilyMember,
  IncomeEntry,
  IncomeTemplate,
  Investment,
  Loan,
  MonthlyBill,
  MonthlyBillTemplate,
  ReceiptAttachment,
  SavingsGoal,
} from '../types/finance';
import {
  getDefaultAccounts,
  getDefaultCategories,
  getDefaultSettings,
} from './defaults';

export const SCHEMA_VERSION = 1;

export class FamilyFinanceDB extends Dexie {
  settings!: Table<AppSettings, string>;
  categories!: Table<Category, string>;
  accounts!: Table<Account, string>;
  familyMembers!: Table<FamilyMember, string>;
  incomes!: Table<IncomeEntry, string>;
  incomeTemplates!: Table<IncomeTemplate, string>;
  dailyExpenses!: Table<DailyExpense, string>;
  monthlyBills!: Table<MonthlyBill, string>;
  monthlyBillTemplates!: Table<MonthlyBillTemplate, string>;
  annualExpenses!: Table<AnnualExpense, string>;
  loans!: Table<Loan, string>;
  savingsGoals!: Table<SavingsGoal, string>;
  investments!: Table<Investment, string>;
  transfers!: Table<AccountTransfer, string>;
  budgets!: Table<BudgetItem, string>;
  attachments!: Table<ReceiptAttachment, string>;

  constructor() {
    super('GujaratiFamilyFinanceERP');
    this.version(1).stores({
      settings: 'id',
      categories: 'id, type, sortOrder, name',
      accounts: 'id, type, name',
      familyMembers: 'id, name',
      incomes: 'id, code, date, month, sourceId, accountId, memberId, isReceived',
      incomeTemplates: 'id, sourceId, active',
      dailyExpenses: 'id, code, date, category, accountId, memberId, paymentMethod',
      monthlyBills: 'id, code, month, dueDate, category, linkedLoanId',
      monthlyBillTemplates: 'id, category, active',
      annualExpenses: 'id, code, year, dueDate, category',
      loans: 'id, code, type, isClosed',
      savingsGoals: 'id, code, category, accountId',
      investments: 'id, code, type, accountId',
      transfers: 'id, code, date, fromAccountId, toAccountId, kind',
      budgets: 'id, month, category',
      attachments: 'id, createdAt',
    });
  }
}

export const db = new FamilyFinanceDB();

let initPromise: Promise<void> | null = null;

export async function initializeDatabase(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const existingSettings = await db.settings.get('app');
    if (!existingSettings) {
      await db.settings.put(getDefaultSettings());
    }
    const catCount = await db.categories.count();
    if (catCount === 0) {
      await db.categories.bulkPut(getDefaultCategories());
    }
    const accCount = await db.accounts.count();
    if (accCount === 0) {
      await db.accounts.bulkPut(getDefaultAccounts());
    }
  })();
  return initPromise;
}

export async function exportFullBackup(): Promise<BackupPayload> {
  const [
    settings,
    categories,
    accounts,
    familyMembers,
    incomes,
    incomeTemplates,
    dailyExpenses,
    monthlyBills,
    monthlyBillTemplates,
    annualExpenses,
    loans,
    savingsGoals,
    investments,
    transfers,
    budgets,
    attachments,
  ] = await Promise.all([
    db.settings.toArray(),
    db.categories.toArray(),
    db.accounts.toArray(),
    db.familyMembers.toArray(),
    db.incomes.toArray(),
    db.incomeTemplates.toArray(),
    db.dailyExpenses.toArray(),
    db.monthlyBills.toArray(),
    db.monthlyBillTemplates.toArray(),
    db.annualExpenses.toArray(),
    db.loans.toArray(),
    db.savingsGoals.toArray(),
    db.investments.toArray(),
    db.transfers.toArray(),
    db.budgets.toArray(),
    db.attachments.toArray(),
  ]);

  return {
    app: 'gujarati-family-finance-erp',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      settings,
      categories,
      accounts,
      familyMembers,
      incomes,
      incomeTemplates,
      dailyExpenses,
      monthlyBills,
      monthlyBillTemplates,
      annualExpenses,
      loans,
      savingsGoals,
      investments,
      transfers,
      budgets,
      attachments,
    },
  };
}

export function validateBackupPayload(raw: unknown): { valid: boolean; error?: string; payload?: BackupPayload } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'અમાન્ય JSON ફાઇલ ફોર્મેટ.' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'gujarati-family-finance-erp') {
    return { valid: false, error: 'આ ફાઇલ પરિવાર નાણાં વ્યવસ્થાપન ERP નું બેકઅપ નથી.' };
  }
  if (!obj.data || typeof obj.data !== 'object') {
    return { valid: false, error: 'બેકઅપ ફાઇલમાં ડેટા વિભાગ મળ્યો નથી.' };
  }
  const data = obj.data as Record<string, unknown>;
  const requiredArrays = [
    'categories',
    'accounts',
    'incomes',
    'dailyExpenses',
    'monthlyBills',
    'annualExpenses',
    'loans',
    'savingsGoals',
    'investments',
    'transfers',
    'budgets',
  ];
  for (const key of requiredArrays) {
    if (!Array.isArray(data[key])) {
      return { valid: false, error: `બેકઅપ ફાઇલમાં '${key}' યાદી અમાન્ય અથવા ગાયબ છે.` };
    }
  }
  return { valid: true, payload: obj as unknown as BackupPayload };
}

export async function restoreFullBackup(payload: BackupPayload): Promise<void> {
  const { data } = payload;
  await db.transaction(
    'rw',
    [
      db.settings,
      db.categories,
      db.accounts,
      db.familyMembers,
      db.incomes,
      db.incomeTemplates,
      db.dailyExpenses,
      db.monthlyBills,
      db.monthlyBillTemplates,
      db.annualExpenses,
      db.loans,
      db.savingsGoals,
      db.investments,
      db.transfers,
      db.budgets,
      db.attachments,
    ],
    async () => {
      await Promise.all([
        db.settings.clear(),
        db.categories.clear(),
        db.accounts.clear(),
        db.familyMembers.clear(),
        db.incomes.clear(),
        db.incomeTemplates.clear(),
        db.dailyExpenses.clear(),
        db.monthlyBills.clear(),
        db.monthlyBillTemplates.clear(),
        db.annualExpenses.clear(),
        db.loans.clear(),
        db.savingsGoals.clear(),
        db.investments.clear(),
        db.transfers.clear(),
        db.budgets.clear(),
        db.attachments.clear(),
      ]);

      if (data.settings?.length) await db.settings.bulkPut(data.settings);
      else await db.settings.put(getDefaultSettings());

      if (data.categories?.length) await db.categories.bulkPut(data.categories);
      else await db.categories.bulkPut(getDefaultCategories());

      if (data.accounts?.length) await db.accounts.bulkPut(data.accounts);
      else await db.accounts.bulkPut(getDefaultAccounts());

      if (data.familyMembers?.length) await db.familyMembers.bulkPut(data.familyMembers);
      if (data.incomes?.length) await db.incomes.bulkPut(data.incomes);
      if (data.incomeTemplates?.length) await db.incomeTemplates.bulkPut(data.incomeTemplates);
      if (data.dailyExpenses?.length) await db.dailyExpenses.bulkPut(data.dailyExpenses);
      if (data.monthlyBills?.length) await db.monthlyBills.bulkPut(data.monthlyBills);
      if (data.monthlyBillTemplates?.length) await db.monthlyBillTemplates.bulkPut(data.monthlyBillTemplates);
      if (data.annualExpenses?.length) await db.annualExpenses.bulkPut(data.annualExpenses);
      if (data.loans?.length) await db.loans.bulkPut(data.loans);
      if (data.savingsGoals?.length) await db.savingsGoals.bulkPut(data.savingsGoals);
      if (data.investments?.length) await db.investments.bulkPut(data.investments);
      if (data.transfers?.length) await db.transfers.bulkPut(data.transfers);
      if (data.budgets?.length) await db.budgets.bulkPut(data.budgets);
      if (data.attachments?.length) await db.attachments.bulkPut(data.attachments);
    }
  );
}

export async function resetAllFinancialData(keepSettings = true): Promise<void> {
  const prevSettings = keepSettings ? await db.settings.get('app') : undefined;
  await db.transaction(
    'rw',
    [
      db.settings,
      db.categories,
      db.accounts,
      db.familyMembers,
      db.incomes,
      db.incomeTemplates,
      db.dailyExpenses,
      db.monthlyBills,
      db.monthlyBillTemplates,
      db.annualExpenses,
      db.loans,
      db.savingsGoals,
      db.investments,
      db.transfers,
      db.budgets,
      db.attachments,
    ],
    async () => {
      await Promise.all([
        db.categories.clear(),
        db.accounts.clear(),
        db.familyMembers.clear(),
        db.incomes.clear(),
        db.incomeTemplates.clear(),
        db.dailyExpenses.clear(),
        db.monthlyBills.clear(),
        db.monthlyBillTemplates.clear(),
        db.annualExpenses.clear(),
        db.loans.clear(),
        db.savingsGoals.clear(),
        db.investments.clear(),
        db.transfers.clear(),
        db.budgets.clear(),
        db.attachments.clear(),
      ]);
      if (!keepSettings || !prevSettings) {
        await db.settings.clear();
        await db.settings.put(getDefaultSettings());
      }
      await db.categories.bulkPut(getDefaultCategories());
      await db.accounts.bulkPut(getDefaultAccounts());
    }
  );
}
