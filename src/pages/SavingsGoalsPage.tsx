import React, { useMemo, useState } from 'react';
import { Edit2, PiggyBank, Plus, Target, Trash2 } from 'lucide-react';
import { ConfirmModal } from '../components/Common/ConfirmModal';
import { EmptyState } from '../components/Common/EmptyState';
import { Modal } from '../components/Common/Modal';
import { StatCard } from '../components/Common/StatCard';
import { useApp } from '../context/AppContext';
import { db } from '../db/database';
import { SAVINGS_GOAL_CATEGORIES } from '../db/defaults';
import type { SavingsGoal } from '../types/finance';
import { getSavingsGoalStats } from '../utils/calculations';
import { formatDateDDMMYYYY, formatINR, formatPercent, getTodayIST, roundMoney } from '../utils/format';
import { generateDocCode, generateUid } from '../utils/id';

export const SavingsGoalsPage: React.FC = () => {
  const { savingsGoals, accounts, settings, showToast } = useApp();
  const masked = settings.hideBalances;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SavingsGoal | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavingsGoal | null>(null);

  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null);
  const [cType, setCType] = useState<'deposit' | 'withdrawal'>('deposit');
  const [cDate, setCDate] = useState(getTodayIST());
  const [cAmount, setCAmount] = useState('');
  const [cFromAcc, setCFromAcc] = useState('');
  const [cToAcc, setCToAcc] = useState('');
  const [cNote, setCNote] = useState('');

  // Form
  const [category, setCategory] = useState(SAVINGS_GOAL_CATEGORIES[0]);
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [openingSaved, setOpeningSaved] = useState('');
  const [monthlyTarget, setMonthlyTarget] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [accountId, setAccountId] = useState('');
  const [note, setNote] = useState('');

  const totals = useMemo(() => {
    let target = 0;
    let saved = 0;
    for (const g of savingsGoals) {
      const st = getSavingsGoalStats(g);
      target += st.target;
      saved += st.currentSaved;
    }
    const pct = target > 0 ? (saved / target) * 100 : 0;
    return { target, saved, pct };
  }, [savingsGoals]);

  const openAdd = () => {
    setEditing(null);
    setCategory(SAVINGS_GOAL_CATEGORIES[0]);
    setName('');
    setTargetAmount('');
    setOpeningSaved('');
    setMonthlyTarget('');
    setTargetDate('');
    setAccountId(accounts.find((a) => a.type === 'બચત ખાતું')?.id ?? accounts[0]?.id ?? '');
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (g: SavingsGoal) => {
    setEditing(g);
    setCategory(g.category);
    setName(g.name);
    setTargetAmount(g.targetAmount != null ? String(g.targetAmount) : '');
    setOpeningSaved(g.openingSaved ? String(g.openingSaved) : '');
    setMonthlyTarget(g.monthlyTarget != null ? String(g.monthlyTarget) : '');
    setTargetDate(g.targetDate ?? '');
    setAccountId(g.accountId ?? '');
    setNote(g.note ?? '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    await db.savingsGoals.put({
      id: editing?.id ?? generateUid('sav'),
      code: editing?.code ?? generateDocCode('SAV', getTodayIST(), savingsGoals.map((g) => g.code)),
      name: name.trim() || category,
      category,
      targetAmount: targetAmount.trim() === '' ? null : parseFloat(targetAmount),
      openingSaved: openingSaved.trim() === '' ? 0 : parseFloat(openingSaved) || 0,
      monthlyTarget: monthlyTarget.trim() === '' ? null : parseFloat(monthlyTarget),
      targetDate: targetDate || undefined,
      accountId: accountId || undefined,
      contributions: editing?.contributions ?? [],
      note: note.trim() || undefined,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    });
    showToast(editing ? 'લક્ષ્યાંક અપડેટ થયો.' : 'નવો બચત લક્ષ્યાંક ઉમેરાયો.');
    setModalOpen(false);
  };

  const handleContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contribGoal) return;
    const amt = parseFloat(cAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;

    const nextContribs = [
      ...(contribGoal.contributions || []),
      {
        id: generateUid('sc'),
        date: cDate,
        amount: roundMoney(amt),
        type: cType,
        fromAccountId: cFromAcc || undefined,
        toAccountId: cToAcc || undefined,
        note: cNote.trim() || undefined,
      },
    ];
    await db.savingsGoals.update(contribGoal.id, {
      contributions: nextContribs,
      updatedAt: new Date().toISOString(),
    });
    showToast(
      cType === 'deposit'
        ? 'બચતમાં રકમ જમા થઈ (આ ખર્ચમાં ગણાશે નહીં).'
        : 'બચતમાંથી ઉપાડ નોંધાયો.'
    );
    setContribGoal(null);
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-block">
          <h2>બચત અને નાણાકીય લક્ષ્યાંક</h2>
          <p>બચત ખાતામાં ટ્રાન્સફર થયેલી રકમ ખર્ચમાં ગણાતી નથી</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} /> લક્ષ્યાંક ઉમેરો
          </button>
        </div>
      </div>

      <div className="kpi-grid cols-3" style={{ gridTemplateColumns: undefined }}>
        <StatCard label="કુલ બચત લક્ષ્યાંક" value={formatINR(totals.target, masked)} tone="gold" icon={<Target size={16} />} />
        <StatCard label="અત્યાર સુધીની બચત" value={formatINR(totals.saved, masked)} valueTone="emerald" tone="emerald" icon={<PiggyBank size={16} />} />
        <StatCard label="કુલ પ્રગતિ" value={masked ? '••%' : formatPercent(totals.pct)} tone="blue" icon={<Target size={16} />} />
      </div>

      {savingsGoals.length === 0 ? (
        <div className="card">
          <EmptyState
            title="કોઈ બચત લક્ષ્યાંક નથી"
            description="ઇમરજન્સી ફંડ, ઘર, વાહન, બાળકોનું શિક્ષણ, નિવૃત્તિ વગેરે લક્ષ્યાંક ઉમેરો."
            actionLabel="લક્ષ્યાંક ઉમેરો"
            onAction={openAdd}
          />
        </div>
      ) : (
        <div className="grid-2">
          {savingsGoals.map((g) => {
            const st = getSavingsGoalStats(g);
            return (
              <div key={g.id} className="card">
                <div className="card-header">
                  <div>
                    <h3 className="card-title">{g.name}</h3>
                    <p className="card-subtitle">
                      {g.category} {g.targetDate ? `• લક્ષ્ય તારીખ: ${formatDateDDMMYYYY(g.targetDate)}` : ''}
                    </p>
                  </div>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setContribGoal(g);
                        setCType('deposit');
                        setCDate(getTodayIST());
                        setCAmount('');
                        setCFromAcc(accounts.find((a) => a.type === 'બેંક ખાતું')?.id ?? '');
                        setCToAcc(g.accountId ?? accounts.find((a) => a.type === 'બચત ખાતું')?.id ?? '');
                        setCNote('');
                      }}
                    >
                      + બચત
                    </button>
                    <button type="button" className="icon-btn-sm" onClick={() => openEdit(g)}><Edit2 size={14} /></button>
                    <button type="button" className="icon-btn-sm danger" onClick={() => setDeleteTarget(g)}><Trash2 size={14} /></button>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13 }}>
                  <span className="text-emerald font-mono-num" style={{ fontWeight: 700 }}>{formatINR(st.currentSaved, masked)}</span>
                  <span className="text-muted font-mono-num">/ {formatINR(st.target, masked)} ({formatPercent(st.progressPercent)})</span>
                </div>
                <div className="progress-track" style={{ marginBottom: 10 }}>
                  <div className="progress-fill emerald" style={{ width: `${st.progressPercent}%` }} />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }} className="text-muted">
                  <span>બાકી: {formatINR(st.remaining, masked)}</span>
                  <span>માસિક લક્ષ્ય: {g.monthlyTarget ? formatINR(g.monthlyTarget, masked) : '—'}</span>
                </div>

                {g.contributions.length > 0 && (
                  <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
                    <div className="form-label" style={{ marginBottom: 6 }}>તાજેતરની બચત હિસ્ટ્રી</div>
                    <div className="list-stack">
                      {g.contributions.slice(-3).reverse().map((c) => (
                        <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                          <span>{formatDateDDMMYYYY(c.date)} • {c.type === 'deposit' ? 'જમા' : 'ઉપાડ'}</span>
                          <span className={`font-mono-num ${c.type === 'deposit' ? 'text-emerald' : 'text-rose'}`}>
                            {c.type === 'deposit' ? '+' : '-'}{formatINR(c.amount, masked)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'બચત લક્ષ્યાંક ફેરફાર' : 'નવો બચત લક્ષ્યાંક'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>રદ કરો</button>
            <button type="submit" form="sav-form" className="btn btn-primary">સેવ કરો</button>
          </>
        }
      >
        <form id="sav-form" onSubmit={handleSave} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">પ્રકાર</label>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              {SAVINGS_GOAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">લક્ષ્યાંકનું નામ</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">લક્ષ્યાંક રકમ (₹)</label>
            <input type="number" step="0.01" min="0" className="input" value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">અત્યાર સુધીની બચત (શરૂઆતની ₹)</label>
            <input type="number" step="0.01" min="0" className="input" value={openingSaved} onChange={(e) => setOpeningSaved(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">માસિક બચત લક્ષ્યાંક (₹)</label>
            <input type="number" step="0.01" min="0" className="input" value={monthlyTarget} onChange={(e) => setMonthlyTarget(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">પૂર્ણ કરવાની તારીખ</label>
            <input type="date" className="input" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
          </div>
          <div className="form-field span-full">
            <label className="form-label">સંબંધિત ખાતું</label>
            <select className="select" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">પસંદ કરો (વૈકલ્પિક)</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field span-full">
            <label className="form-label">નોંધ</label>
            <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(contribGoal)}
        onClose={() => setContribGoal(null)}
        title={`બચત એન્ટ્રી: ${contribGoal?.name ?? ''}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setContribGoal(null)}>રદ કરો</button>
            <button type="submit" form="sav-c-form" className="btn btn-primary">સેવ કરો</button>
          </>
        }
      >
        <form id="sav-c-form" onSubmit={handleContribution} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">પ્રકાર</label>
            <select className="select" value={cType} onChange={(e) => setCType(e.target.value as 'deposit' | 'withdrawal')}>
              <option value="deposit">બચત જમા</option>
              <option value="withdrawal">બચત ઉપાડ</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">તારીખ</label>
            <input type="date" className="input" value={cDate} onChange={(e) => setCDate(e.target.value)} required />
          </div>
          <div className="form-field span-full">
            <label className="form-label">રકમ (₹) <span className="req">*</span></label>
            <input type="number" step="0.01" min="0.01" className="input" value={cAmount} onChange={(e) => setCAmount(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">કયા ખાતામાંથી (વૈકલ્પિક)</label>
            <select className="select" value={cFromAcc} onChange={(e) => setCFromAcc(e.target.value)}>
              <option value="">ખાતા વગર</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">કયા ખાતામાં (વૈકલ્પિક)</label>
            <select className="select" value={cToAcc} onChange={(e) => setCToAcc(e.target.value)}>
              <option value="">ખાતા વગર</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field span-full">
            <label className="form-label">નોંધ</label>
            <input className="input" value={cNote} onChange={(e) => setCNote(e.target.value)} />
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="લક્ષ્યાંક કાઢી નાખો"
        message={`શું તમે "${deleteTarget?.name}" લક્ષ્યાંક કાઢી નાખવા માંગો છો?`}
        confirmLabel="કાઢી નાખો"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await db.savingsGoals.delete(deleteTarget.id);
            showToast('લક્ષ્યાંક કાઢી નાખ્યો.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
