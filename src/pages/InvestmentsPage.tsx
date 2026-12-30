import React, { useMemo, useState } from 'react';
import { Edit2, Info, Plus, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { ConfirmModal } from '../components/Common/ConfirmModal';
import { EmptyState } from '../components/Common/EmptyState';
import { Modal } from '../components/Common/Modal';
import { StatCard } from '../components/Common/StatCard';
import { useApp } from '../context/AppContext';
import { db } from '../db/database';
import { INVESTMENT_TYPES } from '../db/defaults';
import type { Investment, InvestmentType } from '../types/finance';
import { getInvestmentStats } from '../utils/calculations';
import { formatDateDDMMYYYY, formatINR, formatPercent, getTodayIST, roundMoney } from '../utils/format';
import { generateDocCode, generateUid } from '../utils/id';

export const InvestmentsPage: React.FC = () => {
  const { investments, settings, showToast } = useApp();
  const masked = settings.hideBalances;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Investment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Investment | null>(null);

  const [name, setName] = useState('');
  const [type, setType] = useState<InvestmentType>('SIP');
  const [startDate, setStartDate] = useState(getTodayIST());
  const [investedAmount, setInvestedAmount] = useState('');
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const [currentValue, setCurrentValue] = useState('');
  const [maturityDate, setMaturityDate] = useState('');
  const [receivedIncome, setReceivedIncome] = useState('');
  const [note, setNote] = useState('');

  const summary = useMemo(() => {
    let invested = 0;
    let current = 0;
    let income = 0;
    for (const inv of investments) {
      const st = getInvestmentStats(inv);
      invested += st.invested;
      current += st.hasCurrentValue ? st.current : st.invested;
      income += st.totalIncomeReceived;
    }
    const gainLoss = roundMoney(current - invested);
    const pct = invested > 0 ? roundMoney((gainLoss / invested) * 100) : 0;
    return { invested, current, income, gainLoss, pct };
  }, [investments]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setType('SIP');
    setStartDate(getTodayIST());
    setInvestedAmount('');
    setMonthlyAmount('');
    setCurrentValue('');
    setMaturityDate('');
    setReceivedIncome('');
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (inv: Investment) => {
    setEditing(inv);
    setName(inv.name);
    setType(inv.type);
    setStartDate(inv.startDate);
    setInvestedAmount(inv.investedAmount != null ? String(inv.investedAmount) : '');
    setMonthlyAmount(inv.monthlyAmount != null ? String(inv.monthlyAmount) : '');
    setCurrentValue(inv.currentValue != null ? String(inv.currentValue) : '');
    setMaturityDate(inv.maturityDate ?? '');
    setReceivedIncome(inv.receivedIncome ? String(inv.receivedIncome) : '');
    setNote(inv.note ?? '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    await db.investments.put({
      id: editing?.id ?? generateUid('inv'),
      code: editing?.code ?? generateDocCode('INV', startDate, investments.map((i) => i.code)),
      name: name.trim() || type,
      type,
      startDate,
      investedAmount: investedAmount.trim() === '' ? null : parseFloat(investedAmount),
      monthlyAmount: monthlyAmount.trim() === '' ? null : parseFloat(monthlyAmount),
      currentValue: currentValue.trim() === '' ? null : parseFloat(currentValue),
      maturityDate: maturityDate || undefined,
      receivedIncome: receivedIncome.trim() === '' ? 0 : parseFloat(receivedIncome) || 0,
      transactions: editing?.transactions ?? [],
      note: note.trim() || undefined,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    });
    showToast(editing ? 'રોકાણ વિગત અપડેટ થઈ.' : 'નવું રોકાણ નોંધાયું.');
    setModalOpen(false);
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-block">
          <h2>રોકાણ વ્યવસ્થાપન</h2>
          <p>SIP, FD, RD, PPF, સોનું, મ્યુચ્યુઅલ ફંડ અને શેરબજારની મેન્યુઅલ નોંધણી</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} /> રોકાણ ઉમેરો
          </button>
        </div>
      </div>

      <div className="callout info">
        <Info size={17} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          આ એપ કોઈ લાઇવ માર્કેટ ભાવ ફેચ કરતી નથી કે રોકાણની સલાહ આપતી નથી. હાલની કિંમત તમે તમારા સ્ટેટમેન્ટ મુજબ જાતે અપડેટ કરી શકો છો.
        </span>
      </div>

      <div className="kpi-grid cols-4">
        <StatCard label="કુલ રોકાણ કરેલ" value={formatINR(summary.invested, masked)} tone="blue" icon={<TrendingUp size={16} />} />
        <StatCard label="હાલની કિંમત (મેન્યુઅલ)" value={formatINR(summary.current, masked)} valueTone="gold" tone="gold" icon={<TrendingUp size={16} />} />
        <StatCard
          label="અંદાજિત નફો / નુકસાન"
          value={formatINR(summary.gainLoss, masked)}
          valueTone={summary.gainLoss >= 0 ? 'emerald' : 'rose'}
          tone={summary.gainLoss >= 0 ? 'emerald' : 'rose'}
          icon={summary.gainLoss >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
          hint={masked ? undefined : formatPercent(summary.pct)}
        />
        <StatCard label="મળેલ વ્યાજ / ડિવિડન્ડ" value={formatINR(summary.income, masked)} valueTone="emerald" tone="emerald" icon={<TrendingUp size={16} />} />
      </div>

      <div className="card">
        {investments.length === 0 ? (
          <EmptyState
            title="કોઈ રોકાણ નોંધાયેલું નથી"
            description="તમારા SIP, FD, PPF, સોનું કે અન્ય રોકાણની વિગતો ઉમેરો."
            actionLabel="રોકાણ ઉમેરો"
            onAction={openAdd}
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>રોકાણ / પ્રકાર</th>
                  <th>શરૂઆત / મેચ્યોરિટી</th>
                  <th className="num">રોકેલ રકમ</th>
                  <th className="num">હાલની કિંમત</th>
                  <th className="num">નફો / નુકસાન</th>
                  <th className="num">વ્યાજ/ડિવિડન્ડ</th>
                  <th className="actions-cell">ક્રિયા</th>
                </tr>
              </thead>
              <tbody>
                {investments.map((inv) => {
                  const st = getInvestmentStats(inv);
                  return (
                    <tr key={inv.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{inv.name}</div>
                        <div className="text-muted" style={{ fontSize: 11.5 }}>{inv.type} • {inv.code}</div>
                      </td>
                      <td>
                        <div>{formatDateDDMMYYYY(inv.startDate)}</div>
                        <div className="text-muted" style={{ fontSize: 11.5 }}>
                          {inv.maturityDate ? `મેચ્યોરિટી: ${formatDateDDMMYYYY(inv.maturityDate)}` : '—'}
                        </div>
                      </td>
                      <td className="num">{formatINR(st.invested, masked)}</td>
                      <td className="num">{st.hasCurrentValue ? formatINR(st.current, masked) : '—'}</td>
                      <td className={`num ${st.gainLoss >= 0 ? 'text-emerald' : 'text-rose'}`} style={{ fontWeight: 700 }}>
                        {st.hasCurrentValue ? `${st.gainLoss >= 0 ? '+' : ''}${formatINR(st.gainLoss, masked)}` : '—'}
                      </td>
                      <td className="num text-gold">{formatINR(st.totalIncomeReceived, masked)}</td>
                      <td className="actions-cell">
                        <div className="row-actions">
                          <button type="button" className="icon-btn-sm" onClick={() => openEdit(inv)}><Edit2 size={14} /></button>
                          <button type="button" className="icon-btn-sm danger" onClick={() => setDeleteTarget(inv)}><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'રોકાણમાં ફેરફાર' : 'નવું રોકાણ ઉમેરો'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>રદ કરો</button>
            <button type="submit" form="inv-form" className="btn btn-primary">સેવ કરો</button>
          </>
        }
      >
        <form id="inv-form" onSubmit={handleSave} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">રોકાણનું નામ <span className="req">*</span></label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">રોકાણનો પ્રકાર</label>
            <select className="select" value={type} onChange={(e) => setType(e.target.value as InvestmentType)}>
              {INVESTMENT_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">શરૂઆતની તારીખ</label>
            <input type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">મેચ્યોરિટી તારીખ</label>
            <input type="date" className="input" value={maturityDate} onChange={(e) => setMaturityDate(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">રોકાણ કરેલી કુલ રકમ (₹)</label>
            <input type="number" step="0.01" min="0" className="input" value={investedAmount} onChange={(e) => setInvestedAmount(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">માસિક રોકાણ (SIP/RD ₹)</label>
            <input type="number" step="0.01" min="0" className="input" value={monthlyAmount} onChange={(e) => setMonthlyAmount(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">હાલની કિંમત (મેન્યુઅલ ₹)</label>
            <input type="number" step="0.01" min="0" className="input" value={currentValue} onChange={(e) => setCurrentValue(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">મળેલ વ્યાજ / ડિવિડન્ડ (₹)</label>
            <input type="number" step="0.01" min="0" className="input" value={receivedIncome} onChange={(e) => setReceivedIncome(e.target.value)} />
          </div>
          <div className="form-field span-full">
            <label className="form-label">નોંધ</label>
            <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="રોકાણ કાઢી નાખો"
        message={`શું તમે "${deleteTarget?.name}" રોકાણ કાઢી નાખવા માંગો છો?`}
        confirmLabel="કાઢી નાખો"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await db.investments.delete(deleteTarget.id);
            showToast('રોકાણ કાઢી નાખ્યું.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
