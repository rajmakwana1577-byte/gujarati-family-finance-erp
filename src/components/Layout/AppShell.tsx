import React from 'react';
import {
  ArrowDownLeft,
  BarChart3,
  Calendar,
  CalendarRange,
  Download,
  Eye,
  EyeOff,
  Home,
  Landmark,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  PieChart,
  PiggyBank,
  Plus,
  Receipt,
  Settings,
  ShoppingBag,
  Sun,
  TrendingUp,
  Users,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { NavSection } from '../../types/finance';
import { BrandLogo } from './BrandLogo';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ReactNode;
  group: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'નાણાકીય ડેશબોર્ડ', icon: <LayoutDashboard size={18} />, group: 'મુખ્ય' },
  { id: 'income', label: 'આવક વ્યવસ્થાપન', icon: <ArrowDownLeft size={18} />, group: 'આવક અને ખર્ચ' },
  { id: 'daily-expense', label: 'રોજિંદો ખર્ચ', icon: <ShoppingBag size={18} />, group: 'આવક અને ખર્ચ' },
  { id: 'monthly-expense', label: 'માસિક ખર્ચ', icon: <Receipt size={18} />, group: 'આવક અને ખર્ચ' },
  { id: 'annual-expense', label: 'વાર્ષિક ખર્ચ', icon: <CalendarRange size={18} />, group: 'આવક અને ખર્ચ' },
  { id: 'loans', label: 'લોન અને EMI', icon: <Landmark size={18} />, group: 'સંપત્તિ અને દેવું' },
  { id: 'savings', label: 'બચત અને લક્ષ્યાંક', icon: <PiggyBank size={18} />, group: 'સંપત્તિ અને દેવું' },
  { id: 'investments', label: 'રોકાણ વ્યવસ્થાપન', icon: <TrendingUp size={18} />, group: 'સંપત્તિ અને દેવું' },
  { id: 'accounts', label: 'ખાતાવહી', icon: <Wallet size={18} />, group: 'સંપત્તિ અને દેવું' },
  { id: 'budgets', label: 'માસિક બજેટ', icon: <PieChart size={18} />, group: 'આયોજન અને રિપોર્ટ' },
  { id: 'family', label: 'પરિવારના સભ્યો', icon: <Users size={18} />, group: 'આયોજન અને રિપોર્ટ' },
  { id: 'calendar', label: 'કેલેન્ડર અને રિમાઇન્ડર', icon: <Calendar size={18} />, group: 'આયોજન અને રિપોર્ટ' },
  { id: 'reports', label: 'રિપોર્ટ અને વિશ્લેષણ', icon: <BarChart3 size={18} />, group: 'આયોજન અને રિપોર્ટ' },
  { id: 'settings', label: 'સેટિંગ્સ અને બેકઅપ', icon: <Settings size={18} />, group: 'સિસ્ટમ' },
];

const SECTION_TITLE_MAP = new Map(NAV_ITEMS.map((n) => [n.id, n.label]));

const GROUPS = ['મુખ્ય', 'આવક અને ખર્ચ', 'સંપત્તિ અને દેવું', 'આયોજન અને રિપોર્ટ', 'સિસ્ટમ'];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activeNav,
    setActiveNav,
    settings,
    updateSettings,
    mobileMenuOpen,
    setMobileMenuOpen,
    openQuickAdd,
    lockApp,
    canInstallPwa,
    promptInstallPwa,
    showToast,
    isOnline,
  } = useApp();

  const toggleTheme = async () => {
    await updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
  };

  const togglePrivacy = async () => {
    await updateSettings({ hideBalances: !settings.hideBalances });
  };

  const handleInstall = async () => {
    const installed = await promptInstallPwa();
    if (installed) {
      showToast('એપ ઇન્સ્ટોલ થઈ ગઈ છે.');
    }
  };

  return (
    <div className="app-root">
      {/* MAIN CONTENT WRAPPER — receives blur when mobile sidebar is open.
          Sidebar is rendered OUTSIDE this element so it NEVER blurs! */}
      <div className={`app-main-wrap ${mobileMenuOpen ? 'is-blurred' : ''}`}>
        <header className="topbar no-print">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="મેનુ ખોલો"
              aria-expanded={mobileMenuOpen}
            >
              <Menu size={20} />
            </button>
            <div className="topbar-title-wrap">
              <h1 className="topbar-title">{SECTION_TITLE_MAP.get(activeNav) ?? settings.appName}</h1>
              <div className="topbar-subtitle">
                {settings.familyName ? `${settings.familyName} • ` : ''}
                {settings.appName}
              </div>
            </div>
          </div>

          <div className="topbar-actions">
            {!isOnline && (
              <span className="badge badge-amber" title="ઓફલાઇન મોડ">
                <WifiOff size={13} /> ઓફલાઇન
              </span>
            )}
            {canInstallPwa && (
              <button type="button" className="btn btn-primary btn-sm" onClick={handleInstall}>
                <Download size={14} /> 📲 એપ ઇન્સ્ટોલ કરો
              </button>
            )}
            <button
              type="button"
              className={`icon-btn ${settings.hideBalances ? 'is-active' : ''}`}
              onClick={togglePrivacy}
              aria-label={settings.hideBalances ? 'બેલેન્સ બતાવો' : 'બેલેન્સ છુપાવો'}
              title={settings.hideBalances ? 'બેલેન્સ બતાવો' : 'બેલેન્સ છુપાવો'}
            >
              {settings.hideBalances ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label="થીમ બદલો"
              title={settings.theme === 'dark' ? 'લાઇટ મોડ' : 'ડાર્ક મોડ'}
            >
              {settings.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {settings.appLockEnabled && settings.appLockPinHash && (
              <button
                type="button"
                className="icon-btn"
                onClick={lockApp}
                aria-label="એપ લોક કરો"
                title="એપ લોક કરો"
              >
                <Lock size={17} />
              </button>
            )}
          </div>
        </header>

        <main className="main-content">{children}</main>

        {/* Mobile Bottom Navigation */}
        <nav className="bottom-nav no-print" aria-label="મુખ્ય મોબાઇલ નેવિગેશન">
          <button
            type="button"
            className={`bottom-nav-btn ${activeNav === 'dashboard' ? 'is-active' : ''}`}
            onClick={() => setActiveNav('dashboard')}
          >
            <Home size={19} />
            <span>હોમ</span>
          </button>
          <button
            type="button"
            className={`bottom-nav-btn ${activeNav === 'income' ? 'is-active' : ''}`}
            onClick={() => setActiveNav('income')}
          >
            <ArrowDownLeft size={19} />
            <span>આવક</span>
          </button>
          <button
            type="button"
            className={`bottom-nav-btn ${activeNav === 'daily-expense' ? 'is-active' : ''}`}
            onClick={() => setActiveNav('daily-expense')}
          >
            <ShoppingBag size={19} />
            <span>રોજિંદો</span>
          </button>
          <button
            type="button"
            className={`bottom-nav-btn ${activeNav === 'monthly-expense' ? 'is-active' : ''}`}
            onClick={() => setActiveNav('monthly-expense')}
          >
            <Receipt size={19} />
            <span>બિલ</span>
          </button>
          <button
            type="button"
            className={`bottom-nav-btn ${mobileMenuOpen ? 'is-active' : ''}`}
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu size={19} />
            <span>વધુ</span>
          </button>
        </nav>

        {/* Floating Quick Add Button */}
        <button
          type="button"
          className="fab no-print"
          onClick={() => openQuickAdd('daily')}
          aria-label="ઝડપી એન્ટ્રી ઉમેરો"
          title="ઝડપી એન્ટ્રી ઉમેરો"
        >
          <Plus size={26} strokeWidth={2.5} />
        </button>
      </div>

      {/* Overlay Backdrop for mobile drawer */}
      <div
        className={`mobile-sidebar-backdrop no-print ${mobileMenuOpen ? 'is-open' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
        aria-hidden="true"
      />

      {/* SHARP, OPAQUE SIDEBAR — direct sibling OUTSIDE .app-main-wrap */}
      <aside
        className={`sidebar no-print ${mobileMenuOpen ? 'is-open' : ''}`}
        aria-label="સાઇડબાર મેનુ"
      >
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <BrandLogo size={36} />
            <div className="sidebar-brand-text">
              <div className="sidebar-brand-title">{settings.appName}</div>
              <div className="sidebar-brand-sub">{settings.tagline}</div>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="મેનુ બંધ કરો"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {GROUPS.map((group) => (
            <div key={group}>
              <div className="nav-group-label">{group}</div>
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${activeNav === item.id ? 'is-active' : ''}`}
                  onClick={() => setActiveNav(item.id)}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          {canInstallPwa && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ width: '100%' }}
              onClick={handleInstall}
            >
              <Download size={14} /> એપ ઇન્સ્ટોલ કરો
            </button>
          )}
          <div className="sidebar-family-chip">
            {settings.avatarDataUrl ? (
              <img src={settings.avatarDataUrl} alt="પ્રોફાઇલ" className="avatar-circle" />
            ) : (
              <div className="avatar-circle">₹</div>
            )}
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {settings.familyName || 'પરિવાર પ્રોફાઇલ'}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                {settings.yearMode === 'financial'
                  ? `FY ${settings.financialYearStart}-${String(settings.financialYearStart + 1).slice(-2)}`
                  : `વર્ષ ${settings.financialYearStart}`}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
