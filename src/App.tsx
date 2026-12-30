import React from 'react';
import { QuickAddModal } from './components/Common/QuickAddModal';
import { ToastContainer } from './components/Common/Toast';
import { AppShell } from './components/Layout/AppShell';
import { LockScreen } from './components/Layout/LockScreen';
import { useApp } from './context/AppContext';
import { AccountsPage } from './pages/AccountsPage';
import { AnnualExpensePage } from './pages/AnnualExpensePage';
import { BudgetPage } from './pages/BudgetPage';
import { CalendarPage } from './pages/CalendarPage';
import { DailyExpensePage } from './pages/DailyExpensePage';
import { Dashboard } from './pages/Dashboard';
import { FamilyMembersPage } from './pages/FamilyMembersPage';
import { IncomePage } from './pages/IncomePage';
import { InvestmentsPage } from './pages/InvestmentsPage';
import { LoansPage } from './pages/LoansPage';
import { MonthlyExpensePage } from './pages/MonthlyExpensePage';
import { ReportsPage } from './pages/ReportsPage';
import { SavingsGoalsPage } from './pages/SavingsGoalsPage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  const { ready, isLocked, activeNav } = useApp();

  if (!ready) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0F172A',
          color: '#F8FAFC',
          fontFamily: "'Noto Sans Gujarati', sans-serif",
          fontSize: 16,
          gap: 12,
        }}
      >
        <span>પરિવાર નાણાં વ્યવસ્થાપન લોડ થઈ રહ્યું છે...</span>
      </div>
    );
  }

  if (isLocked) {
    return <LockScreen />;
  }

  const renderPage = () => {
    switch (activeNav) {
      case 'dashboard':
        return <Dashboard />;
      case 'income':
        return <IncomePage />;
      case 'daily-expense':
        return <DailyExpensePage />;
      case 'monthly-expense':
        return <MonthlyExpensePage />;
      case 'annual-expense':
        return <AnnualExpensePage />;
      case 'loans':
        return <LoansPage />;
      case 'savings':
        return <SavingsGoalsPage />;
      case 'investments':
        return <InvestmentsPage />;
      case 'accounts':
        return <AccountsPage />;
      case 'budgets':
        return <BudgetPage />;
      case 'family':
        return <FamilyMembersPage />;
      case 'calendar':
        return <CalendarPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <>
      <AppShell>{renderPage()}</AppShell>
      <QuickAddModal />
      <ToastContainer />
    </>
  );
};

export default App;
