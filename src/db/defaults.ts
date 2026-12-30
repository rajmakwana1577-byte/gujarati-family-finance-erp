import type {
  Account,
  AppSettings,
  Category,
  SavingsGoal,
} from '../types/finance';

export const DEFAULT_INCOME_SOURCES: string[] = [
  'પગાર આવક 1',
  'પગાર આવક 2',
  'પગાર આવક 3',
  'અન્ય આવક 4',
];

export const INCOME_CATEGORIES: string[] = [
  'પગાર',
  'વ્યવસાયની આવક',
  'બોનસ',
  'કમિશન',
  'ભાડાની આવક',
  'વ્યાજની આવક',
  'ખેતીની આવક',
  'અન્ય આવક',
];

export const DEFAULT_DAILY_CATEGORIES: string[] = [
  'શાકભાજી',
  'દૂધ',
  'છાશ',
  'ફળફળાદિ',
  'નાસ્તો',
  'પેટ્રોલ',
  'ડીઝલ',
  'ચા / કોફી',
  'દવા',
  'મુસાફરી',
  'બહારનું જમવાનું',
  'ઘરવપરાશની વસ્તુઓ',
  'બાળકોનો રોજિંદો ખર્ચ',
  'અન્ય પરચૂરણ ખર્ચ',
];

export const DEFAULT_MONTHLY_CATEGORIES: string[] = [
  'લોન EMI',
  'ઘરનું ભાડું',
  'વીજળી બિલ',
  'મોબાઇલ બિલ',
  'ઇન્ટરનેટ બિલ',
  'ઘરનું કરિયાણું',
  'ગેસ સિલિન્ડર',
  'પાણી બિલ',
  'સોસાયટી મેન્ટેનન્સ',
  'બાળકોની માસિક ફી',
  'ઘરકામની મજૂરી',
  'DTH / ટીવી રિચાર્જ',
  'OTT સબ્સ્ક્રિપ્શન',
  'દવાનો માસિક ખર્ચ',
  'અન્ય પરચૂરણ બિલ',
];

export const DEFAULT_ANNUAL_CATEGORIES: string[] = [
  'જીવન વીમો',
  'આરોગ્ય વીમો',
  'વાહન વીમો',
  'સ્કૂલ / કોલેજ ફી',
  'વાહન સર્વિસ',
  'વાહન રિપેરિંગ',
  'ઘર રિપેરિંગ',
  'પ્રોપર્ટી ટેક્સ',
  'વાર્ષિક મેન્ટેનન્સ',
  'દિવાળી ખર્ચ',
  'નવરાત્રી ખર્ચ',
  'લગ્ન અને સામાજિક પ્રસંગ',
  'ધાર્મિક પ્રસંગ',
  'પ્રવાસ / વેકેશન',
  'કપડાંની ખરીદી',
  'વાર્ષિક સબ્સ્ક્રિપ્શન',
  'અન્ય વાર્ષિક ખર્ચ',
];

export const DEFAULT_BUDGET_CATEGORIES: string[] = [
  'ઘરખર્ચ',
  'શાકભાજી અને દૂધ',
  'કરિયાણું',
  'પેટ્રોલ',
  'બિલ',
  'EMI',
  'મનોરંજન',
  'આરોગ્ય',
  'શિક્ષણ',
  'અન્ય ખર્ચ',
];

export const SAVINGS_GOAL_CATEGORIES: string[] = [
  'ઇમરજન્સી ફંડ',
  'ઘર ખરીદી',
  'વાહન ખરીદી',
  'બાળકોનું શિક્ષણ',
  'લગ્ન ખર્ચ',
  'પ્રવાસ',
  'નિવૃત્તિ બચત',
  'અન્ય લક્ષ્યાંક',
];

export const LOAN_TYPES = [
  'હોમ લોન',
  'પર્સનલ લોન',
  'કાર લોન',
  'બાઈક લોન',
  'બિઝનેસ લોન',
  'ગોલ્ડ લોન',
  'અન્ય લોન',
] as const;

export const INVESTMENT_TYPES = [
  'SIP',
  'મ્યુચ્યુઅલ ફંડ',
  'ફિક્સ ડિપોઝિટ',
  'રિકરિંગ ડિપોઝિટ',
  'PPF',
  'સોનું',
  'શેરબજાર',
  'અન્ય રોકાણ',
] as const;

export const PAYMENT_METHODS = [
  'રોકડ',
  'બેંક',
  'UPI',
  'ક્રેડિટ કાર્ડ',
  'અન્ય',
] as const;

export const UNIT_OPTIONS = [
  'કિ.ગ્રા.',
  'ગ્રામ',
  'લિટર',
  'મિ.લિ.',
  'નંગ',
  'પેકેટ',
  'ડઝન',
  'બોટલ',
  'કિ.મી.',
] as const;

export const GUJARATI_MONTHS = [
  'જાન્યુઆરી',
  'ફેબ્રુઆરી',
  'માર્ચ',
  'એપ્રિલ',
  'મે',
  'જૂન',
  'જુલાઈ',
  'ઓગસ્ટ',
  'સપ્ટેમ્બર',
  'ઓક્ટોબર',
  'નવેમ્બર',
  'ડિસેમ્બર',
];

export const GUJARATI_MONTHS_SHORT = [
  'જાન્યુ',
  'ફેબ્રુ',
  'માર્ચ',
  'એપ્રિ',
  'મે',
  'જૂન',
  'જુલાઈ',
  'ઓગસ્ટ',
  'સપ્ટે',
  'ઓક્ટો',
  'નવે',
  'ડિસે',
];

export const GUJARATI_WEEKDAYS_SHORT = ['રવિ', 'સોમ', 'મંગળ', 'બુધ', 'ગુરુ', 'શુક્ર', 'શનિ'];

export function getDefaultSettings(): AppSettings {
  const now = new Date();
  // Indian financial year starts April
  const fyStart = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return {
    id: 'app',
    appName: 'પરિવાર નાણાં વ્યવસ્થાપન',
    englishName: 'Family Finance ERP',
    familyName: '',
    tagline: 'આવક, ખર્ચ અને બચતનો સંપૂર્ણ હિસાબ',
    financialYearStart: fyStart,
    yearMode: 'financial',
    theme: 'dark',
    hideBalances: false,
    appLockEnabled: false,
    budgetWarnThreshold: 75,
    budgetDangerThreshold: 100,
    notificationsEnabled: false,
    updatedAt: new Date().toISOString(),
  };
}

export function getDefaultCategories(): Category[] {
  const categories: Category[] = [];
  const push = (type: Category['type'], list: string[], prefix: string) => {
    list.forEach((name, idx) => {
      categories.push({
        id: `${prefix}-${idx + 1}`,
        type,
        name,
        isDefault: true,
        sortOrder: idx + 1,
      });
    });
  };
  push('income', DEFAULT_INCOME_SOURCES, 'inc-src');
  push('daily', DEFAULT_DAILY_CATEGORIES, 'daily-cat');
  push('monthly', DEFAULT_MONTHLY_CATEGORIES, 'monthly-cat');
  push('annual', DEFAULT_ANNUAL_CATEGORIES, 'annual-cat');
  push('budget', DEFAULT_BUDGET_CATEGORIES, 'budget-cat');
  return categories;
}

export function getDefaultAccounts(): Account[] {
  const now = new Date().toISOString();
  const defs: Array<{ id: string; name: string; type: Account['type'] }> = [
    { id: 'acc-cash', name: 'રોકડ ખાતું', type: 'રોકડ ખાતું' },
    { id: 'acc-bank-1', name: 'બેંક ખાતું 1', type: 'બેંક ખાતું' },
    { id: 'acc-bank-2', name: 'બેંક ખાતું 2', type: 'બેંક ખાતું' },
    { id: 'acc-bank-3', name: 'બેંક ખાતું 3', type: 'બેંક ખાતું' },
    { id: 'acc-upi', name: 'UPI વોલેટ', type: 'UPI વોલેટ' },
    { id: 'acc-savings', name: 'બચત ખાતું', type: 'બચત ખાતું' },
    { id: 'acc-cc', name: 'ક્રેડિટ કાર્ડ', type: 'ક્રેડિટ કાર્ડ' },
  ];
  return defs.map((d) => ({
    ...d,
    openingBalance: 0,
    hasOpeningBalanceSet: false,
    note: '',
    createdAt: now,
    updatedAt: now,
  }));
}

export function getDefaultSavingsGoals(): SavingsGoal[] {
  return []; // Keep amounts & goals clean initially so no fake figures ever appear
}

// Map daily/monthly/annual categories to budget categories cleanly
export function mapToBudgetCategory(sourceType: 'daily' | 'monthly' | 'annual', category: string): string {
  if (sourceType === 'daily') {
    if (['શાકભાજી', 'દૂધ', 'છાશ', 'ફળફળાદિ'].includes(category)) return 'શાકભાજી અને દૂધ';
    if (['પેટ્રોલ', 'ડીઝલ', 'મુસાફરી'].includes(category)) return 'પેટ્રોલ';
    if (['દવા'].includes(category)) return 'આરોગ્ય';
    if (['બાળકોનો રોજિંદો ખર્ચ'].includes(category)) return 'શિક્ષણ';
    if (['નાસ્તો', 'ચા / કોફી', 'બહારનું જમવાનું'].includes(category)) return 'મનોરંજન';
    if (['ઘરવપરાશની વસ્તુઓ'].includes(category)) return 'ઘરખર્ચ';
    return 'અન્ય ખર્ચ';
  }
  if (sourceType === 'monthly') {
    if (category === 'લોન EMI') return 'EMI';
    if (category === 'ઘરનું કરિયાણું') return 'કરિયાણું';
    if (['બાળકોની માસિક ફી'].includes(category)) return 'શિક્ષણ';
    if (['દવાનો માસિક ખર્ચ'].includes(category)) return 'આરોગ્ય';
    if (['DTH / ટીવી રિચાર્જ', 'OTT સબ્સ્ક્રિપ્શન'].includes(category)) return 'મનોરંજન';
    if (
      [
        'વીજળી બિલ',
        'મોબાઇલ બિલ',
        'ઇન્ટરનેટ બિલ',
        'ગેસ સિલિન્ડર',
        'પાણી બિલ',
        'સોસાયટી મેન્ટેનન્સ',
      ].includes(category)
    )
      return 'બિલ';
    if (['ઘરનું ભાડું', 'ઘરકામની મજૂરી'].includes(category)) return 'ઘરખર્ચ';
    return 'અન્ય ખર્ચ';
  }
  // annual
  if (['સ્કૂલ / કોલેજ ફી'].includes(category)) return 'શિક્ષણ';
  if (['આરોગ્ય વીમો'].includes(category)) return 'આરોગ્ય';
  if (['પ્રવાસ / વેકેશન', 'દિવાળી ખર્ચ', 'નવરાત્રી ખર્ચ', 'વાર્ષિક સબ્સ્ક્રિપ્શન'].includes(category))
    return 'મનોરંજન';
  if (['ઘર રિપેરિંગ', 'પ્રોપર્ટી ટેક્સ', 'વાર્ષિક મેન્ટેનન્સ'].includes(category)) return 'ઘરખર્ચ';
  return 'અન્ય ખર્ચ';
}
