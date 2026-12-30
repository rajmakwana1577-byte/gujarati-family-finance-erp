import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CalendarClock,
  CreditCard,
  Landmark,
  Percent,
  PiggyBank,
  Plus,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { EmptyState } from '../components/Common/EmptyState';
import { StatCard } from '../components/Common/StatCard';
import { useApp } from '../context/AppContext';
import {
  buildAccountLedger,
  calculateDashboardMetrics,
  getBillRemainingAmount,
  getBillStatus,
} from '../utils/calculations';
import {
  clampDay,
  daysUntil,
  formatDateDDMMYYYY,
  formatINR,
  formatMonthGujarati,
  formatPercent,
  getFinancialYearLabel,
  getMonthsInYear,
  getTodayIST,
} from '../utils/format';

const CHART_COLORS = [
  '#10B981',
  '#60A5FA',
  '#D4AF37',
  '#F43F5E',
  '#F59E0B',
  '#14B8A6',
  '#3B82F6',
  '#EC4899',
];

export const Dashboard: React.FC = () => {
  const {
    settings,
    updateSettings,
    activeMonth,
    setActiveMonth,
    accounts,
    incomes,
    dailyExpenses,
    monthlyBills,
    annualExpenses,
    loans,
    savingsGoals,
    investments,
    transfers,
    budgets,
    setActiveNav,
    openQuickAdd,
  } = useApp();

  const masked = settings.hideBalances;
  const dataset = useMemo(
    () => ({
      accounts,
      incomes,
      dailyExpenses,
      monthlyBills,
      annualExpenses,
      loans,
      savingsGoals,
      investments,
      transfers,
      budgets,
    }),
    [accounts, incomes, dailyExpenses, monthlyBills, annualExpenses, loans, savingsGoals, investments, transfers, budgets]
  );

  const metrics = useMemo(
    () => calculateDashboardMetrics(dataset, activeMonth, settings.financialYearStart, settings.yearMode),
    [dataset, activeMonth, settings.financialYearStart, settings.yearMode]
  );

  const monthsInYear = useMemo(
    () => getMonthsInYear(settings.financialYearStart, settings.yearMode),
    [settings.financialYearStart, settings.yearMode]
  );

  const chartData = useMemo(
    () =>
      metrics.monthlySeries.map((m) => ({
        name: formatMonthGujarati(m.month, true).split(' ')[0],
        આવક: m.receivedIncome,
        ખર્ચ: m.totalCashExpense,
        બચત: m.netSurplus,
      })),
    [metrics.monthlySeries]
  );

  const recentLedger = useMemo(() => buildAccountLedger(dataset).slice(0, 8), [dataset]);

  const upcomingItems = useMemo(() => {
    const today = getTodayIST();
    const list: Array<{ id: string; title: string; dueDate: string; amount: number; badge: string; tone: string }> = [];

    for (const bill of monthlyBills) {
      const rem = getBillRemainingAmount(bill);
      if (rem <= 0) continue;
      const st = getBillStatus(bill, today);
      list.push({
        id: `b-${bill.id}`,
        title: bill.name,
        dueDate: bill.dueDate,
        amount: rem,
        badge: st,
        tone: st === 'સમયમર્યાદા વીતી ગઈ' ? 'rose' : 'amber',
      });
    }

    const [ty, tm] = today.split('-').map(Number);
    for (const loan of loans) {
      if (loan.isClosed || !loan.monthlyEmi || loan.monthlyEmi <= 0) continue;
      const due = clampDay(ty, tm, loan.emiDay || 5);
      const alreadyPaidThisMonth = loan.emiPayments.some((p) => !p.isPrepayment && p.date.startsWith(today.slice(0, 7)));
      if (!alreadyPaidThisMonth) {
        const diff = daysUntil(due, today);
        list.push({
          id: `l-${loan.id}`,
          title: `${loan.loanName} (EMI)`,
          dueDate: due,
          amount: loan.monthlyEmi,
          badge: diff < 0 ? 'સમયમર્યાદા વીતી ગઈ' : 'આગામી EMI',
          tone: diff < 0 ? 'rose' : 'blue',
        });
      }
    }

    return list.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 7);
  }, [monthlyBills, loans]);

  const hasAnyTransactions =
    incomes.length > 0 ||
    dailyExpenses.length > 0 ||
    monthlyBills.length > 0 ||
    annualExpenses.length > 0 ||
    loans.length > 0 ||
    savingsGoals.length > 0 ||
    investments.length > 0;

  const yearOptions = useMemo(() => {
    const cur = new Date().getFullYear();
    const arr: number[] = [];
    for (let y = cur - 4; y <= cur + 2; y++) arr.push(y);
    return arr;
  }, []);

  return (
    <div>
      {/* Period Selector Bar */}
      <div className="filter-bar">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 130, flex: '1 1 140px' }}>
          <span className="form-label">મહિનો પસંદ કરો</span>
          <select
            className="select"
            value={activeMonth}
            onChange={(e) => setActiveMonth(e.target.value)}
            aria-label="મહિનો પસંદ કરો"
          >
            {monthsInYear.map((m) => (
              <option key={m} value={m}>
                {formatMonthGujarati(m)}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 130, flex: '1 1 140px' }}>
          <span className="form-label">વર્ષનો પ્રકાર</span>
          <select
            className="select"
            value={settings.yearMode}
            onChange={(e) => updateSettings({ yearMode: e.target.value as 'financial' | 'calendar' })}
            aria-label="વર્ષનો પ્રકાર"
          >
            <option value="financial">નાણાકીય વર્ષ (એપ્રિલ-માર્ચ)</option>
            <option value="calendar">કેલેન્ડર વર્ષ (જાન્યુ-ડિસે)</option>
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 110, flex: '1 1 120px' }}>
          <span className="form-label">વર્ષ</span>
          <select
            className="select"
            value={settings.financialYearStart}
            onChange={(e) => updateSettings({ financialYearStart: Number(e.target.value) })}
            aria-label="વર્ષ પસંદ કરો"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {getFinancialYearLabel(y, settings.yearMode)}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
          <button type="button" className="btn btn-primary" onClick={() => openQuickAdd('daily')}>
            <Plus size={16} /> ઝડપી એન્ટ્રી
          </button>
        </div>
      </div>

      {!hasAnyTransactions && (
        <div className="callout info">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>સ્વાગત છે!</strong> અહીં કોઈ નકલી (ડેમો) આંકડા રાખ્યા નથી. તમારા બધા ખાતા, આવક સ્ત્રોત અને કેટેગરી તૈયાર છે.
            શરૂઆત કરવા માટે <strong>ખાતાવહી</strong> માં શરૂઆતનું બેલેન્સ દાખલ કરો અથવા <strong>+ ઝડપી એન્ટ્રી</strong> બટનથી તમારો પ્રથમ હિસાબ ઉમેરો.
          </div>
        </div>
      )}

      {/* 14 Financial KPIs */}
      <div className="kpi-grid cols-4">
        <StatCard
          label="કુલ માસિક આવક"
          value={formatINR(metrics.monthly.receivedIncome, masked)}
          valueTone="emerald"
          tone="emerald"
          icon={<ArrowDownLeft size={16} />}
          hint={
            metrics.monthly.expectedIncome > metrics.monthly.receivedIncome
              ? `અપેક્ષિત: ${formatINR(metrics.monthly.expectedIncome, masked)}`
              : 'માત્ર મળેલ આવક'
          }
          onClick={() => setActiveNav('income')}
        />
        <StatCard
          label="આ મહિનાનો કુલ ખર્ચ"
          value={formatINR(metrics.monthly.totalCashExpense, masked)}
          valueTone="rose"
          tone="rose"
          icon={<ArrowUpRight size={16} />}
          hint="ચૂકવેલ રોકડ/બેંક ખર્ચ"
        />
        <StatCard
          label="કુલ રોજિંદો ખર્ચ"
          value={formatINR(metrics.monthly.dailyExpense, masked)}
          tone="rose"
          icon={<ShoppingBag size={16} />}
          hint={formatMonthGujarati(activeMonth, true)}
          onClick={() => setActiveNav('daily-expense')}
        />
        <StatCard
          label="કુલ માસિક ખર્ચ"
          value={formatINR(metrics.monthly.monthlyBillPaid, masked)}
          tone="amber"
          icon={<Receipt size={16} />}
          hint="ચૂકવેલ માસિક બિલ"
          onClick={() => setActiveNav('monthly-expense')}
        />
        <StatCard
          label="કુલ વાર્ષિક ખર્ચ"
          value={formatINR(metrics.yearlyAnnualExpensePaid, masked)}
          tone="blue"
          icon={<CalendarClock size={16} />}
          hint={getFinancialYearLabel(settings.financialYearStart, settings.yearMode)}
          onClick={() => setActiveNav('annual-expense')}
        />
        <StatCard
          label="કુલ EMI"
          value={formatINR(metrics.monthly.emiPaid, masked)}
          tone="rose"
          icon={<Landmark size={16} />}
          hint="આ મહિને ચૂકવેલ EMI"
          onClick={() => setActiveNav('loans')}
        />
        <StatCard
          label="બાકી બિલ"
          value={formatINR(metrics.totalPendingBills, masked)}
          valueTone={metrics.totalPendingBills > 0 ? 'rose' : 'default'}
          tone="amber"
          icon={<AlertCircle size={16} />}
          hint="કુલ ચૂકવવાના બાકી"
          onClick={() => setActiveNav('monthly-expense')}
        />
        <StatCard
          label="કુલ રોકડ બેલેન્સ"
          value={formatINR(metrics.totalCashBalance, masked)}
          tone="gold"
          icon={<Banknote size={16} />}
          onClick={() => setActiveNav('accounts')}
        />
        <StatCard
          label="કુલ બેંક બેલેન્સ"
          value={formatINR(metrics.totalBankBalance, masked)}
          tone="blue"
          icon={<Wallet size={16} />}
          hint={metrics.totalUpiBalance !== 0 ? `UPI: ${formatINR(metrics.totalUpiBalance, masked)}` : undefined}
          onClick={() => setActiveNav('accounts')}
        />
        <StatCard
          label="કુલ બચત"
          value={formatINR(metrics.totalSavingsBalance, masked)}
          valueTone="emerald"
          tone="emerald"
          icon={<PiggyBank size={16} />}
          hint={`માસિક વધારો: ${formatINR(metrics.monthly.netSurplus, masked)}`}
          onClick={() => setActiveNav('savings')}
        />
        <StatCard
          label="ઉપલબ્ધ બેલેન્સ"
          value={formatINR(metrics.availableBalance, masked)}
          valueTone="gold"
          tone="gold"
          icon={<CreditCard size={16} />}
          hint="રોકડ + બેંક + UPI"
          onClick={() => setActiveNav('accounts')}
        />
        <StatCard
          label="બચત ટકાવારી"
          value={masked ? '••%' : formatPercent(metrics.monthly.savingsRate)}
          valueTone={metrics.monthly.savingsRate >= 20 ? 'emerald' : metrics.monthly.savingsRate < 0 ? 'rose' : 'default'}
          tone="emerald"
          icon={<Percent size={16} />}
          hint="આવક − ખર્ચ ÷ આવક"
        />
        <StatCard
          label="કુલ બાકી લોન"
          value={formatINR(metrics.totalOutstandingLoans, masked)}
          valueTone={metrics.totalOutstandingLoans > 0 ? 'rose' : 'default'}
          tone="rose"
          icon={<Landmark size={16} />}
          hint="બાકી મૂળ રકમ"
          onClick={() => setActiveNav('loans')}
        />
        <StatCard
          label="કુલ રોકાણ"
          value={formatINR(metrics.totalInvestmentsCurrent, masked)}
          valueTone="blue"
          tone="blue"
          icon={<TrendingUp size={16} />}
          hint={`રોકેલ રકમ: ${formatINR(metrics.totalInvestmentsInvested, masked)}`}
          onClick={() => setActiveNav('investments')}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">માસિક આવક વિરુદ્ધ ખર્ચ</h3>
              <p className="card-subtitle">{getFinancialYearLabel(settings.financialYearStart, settings.yearMode)}</p>
            </div>
          </div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="name" tick={{ fill: 'var(--chart-text)', fontSize: 11 }} />
                <YAxis tick={{ fill: 'var(--chart-text)', fontSize: 11 }} />
                <Tooltip
                  formatter={(v) => formatINR(Number(v), masked)}
                  contentStyle={{
                    background: 'var(--tooltip-bg)',
                    border: '1px solid var(--tooltip-border)',
                    borderRadius: 10,
                    color: 'var(--text-primary)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="આવક" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ખર્ચ" fill="#F43F5E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">કેટેગરી પ્રમાણે ખર્ચ</h3>
              <p className="card-subtitle">{formatMonthGujarati(activeMonth)}</p>
            </div>
          </div>
          {metrics.expenseCategoryBreakdown.length === 0 ? (
            <EmptyState
              title="આ મહિને કોઈ ખર્ચ નોંધાયો નથી"
              description="રોજિંદો ખર્ચ અથવા બિલ ઉમેર્યા પછી અહીં ચાર્ટ દેખાશે."
            />
          ) : (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.expenseCategoryBreakdown.slice(0, 8)}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={2}
                  >
                    {metrics.expenseCategoryBreakdown.slice(0, 8).map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => formatINR(Number(v), masked)}
                    contentStyle={{
                      background: 'var(--tooltip-bg)',
                      border: '1px solid var(--tooltip-border)',
                      borderRadius: 10,
                      color: 'var(--text-primary)',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11.5 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">માસિક બચત ટ્રેન્ડ</h3>
              <p className="card-subtitle">ચોખ્ખી માસિક વધ/ઘટ (આવક − ખર્ચ)</p>
            </div>
          </div>
          <div className="chart-box-sm">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="name" tick={{ fill: 'var(--chart-text)', fontSize: 11 }} />
                <YAxis tick={{ fill: 'var(--chart-text)', fontSize: 11 }} />
                <Tooltip
                  formatter={(v) => formatINR(Number(v), masked)}
                  contentStyle={{
                    background: 'var(--tooltip-bg)',
                    border: '1px solid var(--tooltip-border)',
                    borderRadius: 10,
                    color: 'var(--text-primary)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="બચત"
                  stroke="#D4AF37"
                  fill="rgba(212, 175, 55, 0.22)"
                  strokeWidth={2.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">વાર્ષિક નાણાકીય કામગીરી</h3>
              <p className="card-subtitle">
                કુલ આવક: {formatINR(metrics.yearlyReceivedIncome, masked)} • કુલ ખર્ચ:{' '}
                {formatINR(metrics.yearlyCashExpense, masked)}
              </p>
            </div>
          </div>
          <div className="chart-box-sm">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="name" tick={{ fill: 'var(--chart-text)', fontSize: 11 }} />
                <YAxis tick={{ fill: 'var(--chart-text)', fontSize: 11 }} />
                <Tooltip
                  formatter={(v) => formatINR(Number(v), masked)}
                  contentStyle={{
                    background: 'var(--tooltip-bg)',
                    border: '1px solid var(--tooltip-border)',
                    borderRadius: 10,
                    color: 'var(--text-primary)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="આવક" stroke="#10B981" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="ખર્ચ" stroke="#F43F5E" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="બચત" stroke="#60A5FA" strokeWidth={2} strokeDasharray="4 4" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Panels */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">આગામી બિલ અને EMI</h3>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveNav('calendar')}>
              બધા જુઓ
            </button>
          </div>
          {upcomingItems.length === 0 ? (
            <EmptyState
              title="કોઈ બાકી બિલ કે EMI નથી"
              description="તમારા માસિક બિલ અને લોન ઉમેર્યા પછી અહીં રિમાઇન્ડર દેખાશે."
            />
          ) : (
            <div className="list-stack">
              {upcomingItems.map((item) => (
                <div key={item.id} className="list-row">
                  <div className="list-row-left">
                    <div className="list-row-title">{item.title}</div>
                    <div className="list-row-meta">નિયત તારીખ: {formatDateDDMMYYYY(item.dueDate)}</div>
                  </div>
                  <div className="list-row-right">
                    <div className="font-mono-num" style={{ fontWeight: 700, fontSize: 13.5 }}>
                      {formatINR(item.amount, masked)}
                    </div>
                    <span className={`badge badge-${item.tone}`}>{item.badge}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">બજેટ ઉપયોગ</h3>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveNav('budgets')}>
              બજેટ સેટ કરો
            </button>
          </div>
          {metrics.budgetUtilization.length === 0 ? (
            <EmptyState
              title="કોઈ માસિક બજેટ સેટ કરેલું નથી"
              description="માસિક બજેટ વિભાગમાં કેટેગરી મુજબ લક્ષ્ય રકમ દાખલ કરો."
              actionLabel="બજેટ બનાવો"
              onAction={() => setActiveNav('budgets')}
            />
          ) : (
            <div className="list-stack">
              {metrics.budgetUtilization.slice(0, 6).map((b) => {
                const tone =
                  b.percent >= settings.budgetDangerThreshold
                    ? 'rose'
                    : b.percent >= settings.budgetWarnThreshold
                      ? 'amber'
                      : 'emerald';
                return (
                  <div key={b.category} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, gap: 8 }}>
                      <span style={{ fontWeight: 600 }}>{b.category}</span>
                      <span className="font-mono-num text-muted">
                        {formatINR(b.spent, masked)} / {formatINR(b.budget, masked)} ({formatPercent(b.percent, 0)})
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${tone}`}
                        style={{ width: `${Math.min(100, Math.max(0, b.percent))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">તાજેતરના વ્યવહારો</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveNav('accounts')}>
            ખાતાવહી જુઓ
          </button>
        </div>
        {recentLedger.length === 0 ? (
          <EmptyState
            title="હજુ સુધી કોઈ વ્યવહાર નોંધાયો નથી"
            description="તમારી પ્રથમ આવક અથવા ખર્ચ ઉમેરીને હિસાબ શરૂ કરો."
            actionLabel="ઝડપી એન્ટ્રી"
            onAction={() => openQuickAdd('daily')}
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>તારીખ</th>
                  <th>પ્રકાર</th>
                  <th>વિગત</th>
                  <th>ખાતું</th>
                  <th className="num">રકમ</th>
                </tr>
              </thead>
              <tbody>
                {recentLedger.map((e) => (
                  <tr key={e.id}>
                    <td>{formatDateDDMMYYYY(e.date)}</td>
                    <td>
                      <span
                        className={`badge ${
                          e.countsAsIncome ? 'badge-emerald' : e.countsAsExpense ? 'badge-rose' : 'badge-blue'
                        }`}
                      >
                        {e.typeLabel}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{e.title}</div>
                      <div className="text-muted" style={{ fontSize: 11.5 }}>{e.category}</div>
                    </td>
                    <td>{e.accountName}</td>
                    <td
                      className={`num ${e.credit > 0 ? 'text-emerald' : 'text-rose'}`}
                      style={{ fontWeight: 700 }}
                    >
                      {e.credit > 0 ? `+${formatINR(e.credit, masked)}` : `-${formatINR(e.debit, masked)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
