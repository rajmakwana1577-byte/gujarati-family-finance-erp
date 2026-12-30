import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, initializeDatabase } from '../db/database';
import { getDefaultSettings } from '../db/defaults';
import type {
  Account,
  AccountTransfer,
  AnnualExpense,
  AppSettings,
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
  NavSection,
  SavingsGoal,
} from '../types/finance';
import { getCurrentMonthIST } from '../utils/format';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface AppContextValue {
  ready: boolean;
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  activeMonth: string;
  setActiveMonth: (m: string) => void;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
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
  toasts: ToastItem[];
  showToast: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  quickAddOpen: boolean;
  setQuickAddOpen: (open: boolean) => void;
  quickAddTab: 'daily' | 'income' | 'bill' | 'transfer';
  openQuickAdd: (tab?: 'daily' | 'income' | 'bill' | 'transfer') => void;
  isLocked: boolean;
  unlockApp: () => void;
  lockApp: () => void;
  canInstallPwa: boolean;
  promptInstallPwa: () => Promise<boolean>;
  isOnline: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [activeNav, setActiveNavState] = useState<NavSection>('dashboard');
  const [activeMonth, setActiveMonth] = useState<string>(getCurrentMonthIST());
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddTab, setQuickAddTab] = useState<'daily' | 'income' | 'bill' | 'transfer'>('daily');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    initializeDatabase().then(() => setReady(true));
  }, []);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDeferredPrompt(null);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const liveSettings = useLiveQuery(() => db.settings.get('app'), [], undefined);
  const categories = useLiveQuery(() => db.categories.orderBy('sortOrder').toArray(), [], []);
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], []);
  const familyMembers = useLiveQuery(() => db.familyMembers.toArray(), [], []);
  const incomes = useLiveQuery(() => db.incomes.toArray(), [], []);
  const incomeTemplates = useLiveQuery(() => db.incomeTemplates.toArray(), [], []);
  const dailyExpenses = useLiveQuery(() => db.dailyExpenses.toArray(), [], []);
  const monthlyBills = useLiveQuery(() => db.monthlyBills.toArray(), [], []);
  const monthlyBillTemplates = useLiveQuery(() => db.monthlyBillTemplates.toArray(), [], []);
  const annualExpenses = useLiveQuery(() => db.annualExpenses.toArray(), [], []);
  const loans = useLiveQuery(() => db.loans.toArray(), [], []);
  const savingsGoals = useLiveQuery(() => db.savingsGoals.toArray(), [], []);
  const investments = useLiveQuery(() => db.investments.toArray(), [], []);
  const transfers = useLiveQuery(() => db.transfers.toArray(), [], []);
  const budgets = useLiveQuery(() => db.budgets.toArray(), [], []);

  const defaultSettings = useMemo(() => getDefaultSettings(), []);
  const settings = liveSettings ?? defaultSettings;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme || 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', settings.theme === 'light' ? '#FFFFFF' : '#0F172A');
    }
    document.title = `${settings.appName} | ${settings.englishName || 'Family Finance ERP'}`;
  }, [settings.theme, settings.appName, settings.englishName]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const showToast = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    const current = (await db.settings.get('app')) ?? getDefaultSettings();
    await db.settings.put({
      ...current,
      ...patch,
      id: 'app',
      updatedAt: new Date().toISOString(),
    });
  }, []);

  const setActiveNav = useCallback((nav: NavSection) => {
    setActiveNavState(nav);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openQuickAdd = useCallback((tab: 'daily' | 'income' | 'bill' | 'transfer' = 'daily') => {
    setQuickAddTab(tab);
    setQuickAddOpen(true);
  }, []);

  const isLocked = Boolean(ready && settings.appLockEnabled && settings.appLockPinHash && !isUnlocked);

  const unlockApp = useCallback(() => setIsUnlocked(true), []);
  const lockApp = useCallback(() => setIsUnlocked(false), []);

  const promptInstallPwa = useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res.outcome === 'accepted') {
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  const value: AppContextValue = {
    ready,
    activeNav,
    setActiveNav,
    activeMonth,
    setActiveMonth,
    settings,
    updateSettings,
    categories: categories ?? [],
    accounts: accounts ?? [],
    familyMembers: familyMembers ?? [],
    incomes: incomes ?? [],
    incomeTemplates: incomeTemplates ?? [],
    dailyExpenses: dailyExpenses ?? [],
    monthlyBills: monthlyBills ?? [],
    monthlyBillTemplates: monthlyBillTemplates ?? [],
    annualExpenses: annualExpenses ?? [],
    loans: loans ?? [],
    savingsGoals: savingsGoals ?? [],
    investments: investments ?? [],
    transfers: transfers ?? [],
    budgets: budgets ?? [],
    toasts,
    showToast,
    dismissToast,
    mobileMenuOpen,
    setMobileMenuOpen,
    quickAddOpen,
    setQuickAddOpen,
    quickAddTab,
    openQuickAdd,
    isLocked,
    unlockApp,
    lockApp,
    canInstallPwa: Boolean(deferredPrompt),
    promptInstallPwa,
    isOnline,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
