import React, { useEffect, useMemo, useState } from 'react';
import { PieChart, Save } from 'lucide-react';
import { StatCard } from '../components/Common/StatCard';
import { useApp } from '../context/AppContext';
import { db } from '../db/database';
import { getBudgetSpentByCategory } from '../utils/calculations';
import { formatINR, formatMonthGujarati, formatPercent, roundMoney } from '../utils/format';

export const BudgetPage: React.FC = () => {
  const {
    categories,
    budgets,
    accounts,
    incomes,
    dailyExpenses,
    monthlyBills,
    annualExpenses,
    loans,
    savingsGoals,
    investments,
    transfers,
    activeMonth,
    setActiveMonth,
    settings,
    updateSettings,
    showToast,
  } = useApp();

  const masked = settings.hideBalances;
  const budgetCats = useMemo(() => categories.filter((c) => c.type === 'budget'), [categories]);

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

  const spentMap = useMemo(() => getBudgetSpentByCategory(dataset, activeMonth), [dataset, activeMonth]);

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [warnThreshold, setWarnThreshold] = useState(String(settings.budgetWarnThreshold || 75));
  const [dangerThreshold, setDangerThreshold] = useState(String(settings.budgetDangerThreshold || 100));

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const c of budgetCats) {
      const monthRec = budgets.find((b) => b.month === activeMonth && b.category === c.name);
      const defRec = budgets.find((b) => b.month === 'default' && b.category === c.name);
      const chosen = monthRec ?? defRec;
      next[c.name] = chosen?.amount != null ? String(chosen.amount) : '';
    }
    setDrafts(next);
  }, [activeMonth, budgets, budgetCats]);

  const handleSaveAll = async () => {
    const now = new Date().toISOString();
    for (const c of budgetCats) {
      const raw = drafts[c.name] ?? '';
      const amt = raw.trim() === '' ? null : roundMoney(Math.max(0, parseFloat(raw) || 0));
      const id = `bud-${activeMonth}-${c.id}`;
      await db.budgets.put({
        id,
        month: activeMonth,
        category: c.name,
        amount: amt,
        updatedAt: now,
      });
    }
    const w = Math.max(10, Math.min(100, parseInt(warnThreshold, 10) || 75));
    const d = Math.max(w, Math.min(200, parseInt(dangerThreshold, 10) || 100));
    await updateSettings({ budgetWarnThreshold: w, budgetDangerThreshold: d });
    showToast(`${formatMonthGujarati(activeMonth)} નું બજેટ સેવ થઈ ગયું.`);
  };

  const summary = useMemo(() => {
    let totalBudget = 0;
    let totalSpent = 0;
    for (const c of budgetCats) {
      const val = drafts[c.name];
      if (val && val.trim() !== '') totalBudget += parseFloat(val) || 0;
      totalSpent += spentMap.get(c.name) || 0;
    }
    return {
      totalBudget: roundMoney(totalBudget),
      totalSpent: roundMoney(totalSpent),
      remaining: roundMoney(totalBudget - totalSpent),
      pct: totalBudget > 0 ? roundMoney((totalSpent / totalBudget) * 100) : 0,
    };
  }, [budgetCats, drafts, spentMap]);

  return (
    <div>
      <div className="page-header">
        <div className="page-title-block">
          <h2>માસિક બજેટ આયોજન</h2>
          <p>શરૂઆતમાં બધી રકમ ખાલી રહેશે. તમારી જરૂરિયાત મુજબ બજેટ અને ચેતવણી મર્યાદા નક્કી કરો.</p>
        </div>
        <div className="page-actions">
          <input type="month" className="input" style={{ width: 'auto' }} value={activeMonth} onChange={(e) => setActiveMonth(e.target.value)} />
          <button type="button" className="btn btn-primary" onClick={handleSaveAll}>
            <Save size={15} /> બજેટ સેવ કરો
          </button>
        </div>
      </div>

      <div className="kpi-grid cols-4">
        <StatCard label="કુલ નક્કી કરેલ બજેટ" value={formatINR(summary.totalBudget, masked)} tone="gold" icon={<PieChart size={16} />} />
        <StatCard label="કુલ થયેલ ખર્ચ" value={formatINR(summary.totalSpent, masked)} valueTone="rose" tone="rose" icon={<PieChart size={16} />} />
        <StatCard
          label="બાકી બજેટ"
          value={formatINR(summary.remaining, masked)}
          valueTone={summary.remaining >= 0 ? 'emerald' : 'rose'}
          tone={summary.remaining >= 0 ? 'emerald' : 'rose'}
          icon={<PieChart size={16} />}
        />
        <StatCard label="બજેટ ઉપયોગ" value={masked ? '••%' : formatPercent(summary.pct)} tone="blue" icon={<PieChart size={16} />} />
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3 className="card-title" style={{ marginBottom: 10 }}>ચેતવણી મર્યાદા (Alert Thresholds)</h3>
        <div className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">પીળી (Amber) ચેતવણી ટકાવારી (%)</label>
            <input type="number" min="10" max="100" className="input" value={warnThreshold} onChange={(e) => setWarnThreshold(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">લાલ (Red) મર્યાદા ટકાવારી (%)</label>
            <input type="number" min="50" max="200" className="input" value={dangerThreshold} onChange={(e) => setDangerThreshold(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="grid-2">
        {budgetCats.map((c) => {
          const raw = drafts[c.name] ?? '';
          const budget = raw.trim() === '' ? 0 : parseFloat(raw) || 0;
          const spent = spentMap.get(c.name) || 0;
          const remaining = roundMoney(budget - spent);
          const pct = budget > 0 ? roundMoney((spent / budget) * 100) : 0;
          const w = parseInt(warnThreshold, 10) || 75;
          const d = parseInt(dangerThreshold, 10) || 100;
          const tone = budget === 0 ? 'blue' : pct >= d ? 'rose' : pct >= w ? 'amber' : 'emerald';
          return (
            <div key={c.id} className="card">
              <div className="card-header" style={{ marginBottom: 10 }}>
                <div>
                  <h3 className="card-title">{c.name}</h3>
                  <p className="card-subtitle">
                    થયેલ ખર્ચ: <strong>{formatINR(spent, masked)}</strong>
                  </p>
                </div>
                {budget > 0 && (
                  <span className={`badge badge-${tone}`}>{formatPercent(pct, 0)}</span>
                )}
              </div>

              <div className="form-field" style={{ marginBottom: 10 }}>
                <label className="form-label">માસિક બજેટ રકમ (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="input"
                  placeholder="ખાલી રાખો અથવા રકમ દાખલ કરો"
                  value={raw}
                  onChange={(e) => setDrafts((prev) => ({ ...prev, [c.name]: e.target.value }))}
                />
              </div>

              <div className="progress-track" style={{ marginBottom: 6 }}>
                <div className={`progress-fill ${tone}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }} className="text-muted">
                <span>{budget > 0 ? (remaining >= 0 ? `બાકી: ${formatINR(remaining, masked)}` : `બજેટથી વધારે: ${formatINR(Math.abs(remaining), masked)}`) : 'બજેટ નક્કી નથી'}</span>
                <span>{formatINR(spent, masked)} / {budget > 0 ? formatINR(budget, masked) : '—'}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
