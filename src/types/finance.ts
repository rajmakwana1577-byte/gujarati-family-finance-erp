export type PaymentMethod = 'રોકડ' | 'બેંક' | 'UPI' | 'ક્રેડિટ કાર્ડ' | 'અન્ય';

export type BillStatus =
  | 'ચૂકવવાનું બાકી'
  | 'આંશિક ચૂકવેલ'
  | 'સંપૂર્ણ ચૂકવેલ'
  | 'સમયમર્યાદા વીતી ગઈ';

export type AccountType =
  | 'રોકડ ખાતું'
  | 'બેંક ખાતું'
  | 'UPI વોલેટ'
  | 'બચત ખાતું'
  | 'ક્રેડિટ કાર્ડ';

export type LoanType =
  | 'હોમ લોન'
  | 'પર્સનલ લોન'
  | 'કાર લોન'
  | 'બાઈક લોન'
  | 'બિઝનેસ લોન'
  | 'ગોલ્ડ લોન'
  | 'અન્ય લોન';

export type InvestmentType =
  | 'SIP'
  | 'મ્યુચ્યુઅલ ફંડ'
  | 'ફિક્સ ડિપોઝિટ'
  | 'રિકરિંગ ડિપોઝિટ'
  | 'PPF'
  | 'સોનું'
  | 'શેરબજાર'
  | 'અન્ય રોકાણ';

export type ThemeMode = 'dark' | 'light';

export type YearMode = 'financial' | 'calendar';

export type NavSection =
  | 'dashboard'
  | 'income'
  | 'daily-expense'
  | 'monthly-expense'
  | 'annual-expense'
  | 'loans'
  | 'savings'
  | 'investments'
  | 'accounts'
  | 'budgets'
  | 'family'
  | 'calendar'
  | 'reports'
  | 'settings';

export interface AppSettings {
  id: 'app';
  appName: string;
  englishName: string;
  familyName: string;
  tagline: string;
  avatarDataUrl?: string;
  financialYearStart: number; // e.g., 2026 means FY 2026-27 (April 2026 to March 2027)
  yearMode: YearMode;
  theme: ThemeMode;
  hideBalances: boolean;
  appLockEnabled: boolean;
  appLockPinHash?: string;
  budgetWarnThreshold: number; // e.g., 75
  budgetDangerThreshold: number; // e.g., 100
  notificationsEnabled: boolean;
  updatedAt: string;
}

export interface Category {
  id: string;
  type: 'income' | 'daily' | 'monthly' | 'annual' | 'budget';
  name: string;
  isDefault: boolean;
  sortOrder: number;
  // Optional monthly default note/day for recurring income sources or templates
  note?: string;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  openingBalance: number; // nullable conceptually, 0 when blank until set
  hasOpeningBalanceSet?: boolean;
  accountNumberLast4?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  defaultIncomeSource?: string;
  personalExpenseNote?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  size: number;
  createdAt: string;
}

export interface IncomeEntry {
  id: string;
  code: string; // e.g., INC-2026-0001
  sourceId: string;
  sourceName: string;
  category: string; // e.g., પગાર, વ્યવસાયની આવક, બોનસ...
  memberId?: string;
  memberName: string;
  date: string; // YYYY-MM-DD
  month: string; // YYYY-MM
  expectedAmount: number | null;
  receivedAmount: number | null;
  isReceived: boolean; // IMPORTANT: do NOT automatically treat expected income as received
  paymentMethod: PaymentMethod;
  accountId: string;
  reference?: string;
  note?: string;
  isRecurring?: boolean;
  recurringDay?: number;
  templateId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IncomeTemplate {
  id: string;
  sourceId: string;
  sourceName: string;
  category: string;
  memberId?: string;
  memberName: string;
  expectedAmount: number | null;
  paymentMethod: PaymentMethod;
  accountId: string;
  dayOfMonth: number;
  note?: string;
  active: boolean;
}

export interface DailyExpense {
  id: string;
  code: string; // DEXP-...
  date: string; // YYYY-MM-DD
  category: string;
  itemName: string;
  quantity?: number | null;
  unit?: string;
  unitPrice?: number | null;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  accountId: string;
  memberId?: string;
  memberName?: string;
  attachmentId?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BillPayment {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  paymentMethod: PaymentMethod;
  accountId: string;
  reference?: string;
  note?: string;
}

export interface MonthlyBill {
  id: string;
  code: string; // MEXP-...
  name: string;
  category: string;
  month: string; // YYYY-MM
  billDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  estimatedAmount: number | null;
  actualAmount: number | null;
  paidAmount: number;
  payments: BillPayment[]; // Only confirmed payments reduce account balance
  attachmentId?: string;
  note?: string;
  isRecurring?: boolean;
  templateId?: string;
  linkedLoanId?: string; // If created from EMI payment, prevents duplicate counting
  linkedEmiNumber?: number;
  memberId?: string;
  memberName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MonthlyBillTemplate {
  id: string;
  name: string;
  category: string;
  estimatedAmount: number | null;
  dueDay: number;
  paymentMethod: PaymentMethod;
  accountId: string;
  note?: string;
  active: boolean;
}

export interface AnnualExpense {
  id: string;
  code: string; // AEXP-...
  name: string;
  category: string;
  year: number; // e.g., 2026
  expectedAmount: number | null;
  actualAmount: number | null;
  dueDate: string; // YYYY-MM-DD
  paidAmount: number;
  payments: BillPayment[]; // Confirmed outgoing payments only
  includeInMonthlyProvision: boolean; // Expected / 12 kept SEPARATE from actual cash expenses
  recurringYearly: boolean;
  attachmentId?: string;
  note?: string;
  memberId?: string;
  memberName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LoanEmiPayment {
  id: string;
  emiNumber: number; // 0 for extra prepayment
  isPrepayment: boolean;
  date: string; // YYYY-MM-DD
  amount: number;
  principalComponent: number;
  interestComponent: number;
  paymentMethod: PaymentMethod;
  accountId: string;
  reference?: string;
  note?: string;
}

export interface Loan {
  id: string;
  code: string; // LN-...
  type: LoanType;
  lenderName: string;
  loanName: string;
  accountNumber?: string;
  principalAmount: number | null;
  interestRate: number | null; // % per annum (manual, never invented)
  startDate: string; // YYYY-MM-DD
  tenureMonths: number | null;
  monthlyEmi: number | null;
  emiDay: number; // 1-28/31
  totalInstallments: number | null;
  paidInstallmentsManual: number; // if historical installments were paid before tracking
  outstandingPrincipalManual?: number | null; // allow manual override from lender statement
  useManualOutstanding?: boolean;
  defaultAccountId?: string;
  defaultPaymentMethod?: PaymentMethod;
  isClosed: boolean;
  closedDate?: string;
  emiPayments: LoanEmiPayment[];
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsContribution {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  type: 'deposit' | 'withdrawal';
  fromAccountId?: string; // If transfer from bank to savings, NOT an expense
  toAccountId?: string;
  note?: string;
}

export interface SavingsGoal {
  id: string;
  code: string; // SAV-...
  name: string;
  category: string;
  targetAmount: number | null;
  monthlyTarget: number | null;
  targetDate?: string;
  accountId?: string;
  openingSaved: number;
  contributions: SavingsContribution[];
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvestmentTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'buy' | 'dividend' | 'interest' | 'redeem';
  amount: number;
  accountId?: string;
  note?: string;
}

export interface Investment {
  id: string;
  code: string; // INV-...
  name: string;
  type: InvestmentType;
  startDate: string; // YYYY-MM-DD
  investedAmount: number | null;
  monthlyAmount: number | null;
  currentValue: number | null; // Manually entered only
  maturityDate?: string;
  receivedIncome: number; // Interest / dividend manually recorded
  accountId?: string;
  transactions: InvestmentTransaction[];
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccountTransfer {
  id: string;
  code: string; // TRF-...
  date: string; // YYYY-MM-DD
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  kind: 'transfer' | 'credit_card_settlement' | 'savings_transfer';
  reference?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetItem {
  id: string;
  month: string; // YYYY-MM (or 'default' for reusable monthly default)
  category: string;
  amount: number | null;
  warnThreshold?: number;
  dangerThreshold?: number;
  note?: string;
  updatedAt: string;
}

export interface BackupPayload {
  app: 'gujarati-family-finance-erp';
  schemaVersion: number;
  exportedAt: string;
  data: {
    settings: AppSettings[];
    categories: Category[];
    accounts: Account[];
    familyMembers: FamilyMember[];
    incomes: IncomeEntry[];
    incomeTemplates: IncomeTemplate[];
    dailyExpenses: DailyExpense[];
    monthlyBills: MonthlyBill[];
    monthlyBillTemplates: MonthlyBillTemplate[];
    annualExpenses: AnnualExpense[];
    loans: Loan[];
    savingsGoals: SavingsGoal[];
    investments: Investment[];
    transfers: AccountTransfer[];
    budgets: BudgetItem[];
    attachments: ReceiptAttachment[];
  };
}
