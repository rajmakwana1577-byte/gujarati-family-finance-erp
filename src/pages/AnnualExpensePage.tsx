import React, { useMemo, useState } from 'react';
import {
  CalendarRange,
  CheckCircle2,
  Paperclip,
  PiggyBank,
  Plus,
  Edit2,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from '../components/Common/ConfirmModal';
import { EmptyState } from '../components/Common/EmptyState';
import { Modal } from '../components/Common/Modal';
import { ReceiptUploader } from '../components/Common/ReceiptUploader';
import { StatCard } from '../components/Common/StatCard';
import { useApp } from '../context/AppContext';
import { db } from '../db/database';
import { PAYMENT_METHODS } from '../db/defaults';
import type { AnnualExpense, PaymentMethod } from '../types/finance';
import {
  getAnnualDueAmount,
  getAnnualMonthlyProvision,
  getAnnualRemainingAmount,
  getAnnualStatus,
} from '../utils/calculations';
import { formatDateDDMMYYYY, formatINR, getTodayIST, roundMoney } from '../utils/format';
import { generateDocCode, generateUid } from '../utils/id';

export const AnnualExpensePage: React.FC = () => {
  const { annualExpenses, categories, accounts, settings, showToast } = useApp();
  const masked = settings.hideBalances;
  const annualCats = useMemo(() => categories.filter((c) => c.type === 'annual'), [categories]);

  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AnnualExpense | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AnnualExpense | null>(null);

  const [payTarget, setPayTarget] = useState<AnnualExpense | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(getTodayIST());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('બેંક');
  const [payAccountId, setPayAccountId] = useState('');
  const [payNote, setPayNote] = useState('');

  // Form
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [expectedAmount, setExpectedAmount] = useState('');
  const [actualAmount, setActualAmount] = useState('');
  const [dueDate, setDueDate] = useState(getTodayIST());
  const [includeProvision, setIncludeProvision] = useState(true);
  const [recurringYearly, setRecurringYearly] = useState(true);
  const [attachmentId, setAttachmentId] = useState<string | undefined>(undefined);
  const [note, setNote] = useState('');

  const yearItems = useMemo(
    () => annualExpenses.filter((a) => a.year === selectedYear).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [annualExpenses, selectedYear]
  );

  const totalExpected = useMemo(() => yearItems.reduce((s, a) => s + (a.expectedAmount || 0), 0), [yearItems]);
  const totalPaid = useMemo(() => yearItems.reduce((s, a) => s + (a.paidAmount || 0), 0), [yearItems]);
  const totalRemaining = useMemo(() => yearItems.reduce((s, a) => s + getAnnualRemainingAmount(a), 0), [yearItems]);
  const monthlyProvision = useMemo(
    () => getAnnualMonthlyProvision(annualExpenses, selectedYear),
    [annualExpenses, selectedYear]
  );

  const yearOptions = useMemo(() => {
    const cur = new Date().getFullYear();
    return [cur - 2, cur - 1, cur, cur + 1, cur + 2];
  }, []);

  const openAdd = () => {
    setEditing(null);
    setCategory(annualCats[0]?.name ?? 'જીવન વીમો');
    setName('');
    setYear(String(selectedYear));
    setExpectedAmount('');
    setActualAmount('');
    setDueDate(`${selectedYear}-04-01`);
    setIncludeProvision(true);
    setRecurringYearly(true);
    setAttachmentId(undefined);
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (item: AnnualExpense) => {
    setEditing(item);
    setCategory(item.category);
    setName(item.name);
    setYear(String(item.year));
    setExpectedAmount(item.expectedAmount != null ? String(item.expectedAmount) : '');
    setActualAmount(item.actualAmount != null ? String(item.actualAmount) : '');
    setDueDate(item.dueDate);
    setIncludeProvision(item.includeInMonthlyProvision);
    setRecurringYearly(item.recurringYearly);
    setAttachmentId(item.attachmentId);
    setNote(item.note ?? '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const yr = parseInt(year, 10) || selectedYear;
    const now = new Date().toISOString();
    await db.annualExpenses.put({
      id: editing?.id ?? generateUid('aexp'),
      code: editing?.code ?? generateDocCode('AEXP', dueDate, annualExpenses.map((a) => a.code)),
      name: name.trim() || category,
      category,
      year: yr,
      expectedAmount: expectedAmount.trim() === '' ? null : parseFloat(expectedAmount),
      actualAmount: actualAmount.trim() === '' ? null : parseFloat(actualAmount),
      dueDate,
      paidAmount: editing?.paidAmount ?? 0,
      payments: editing?.payments ?? [],
      includeInMonthlyProvision: includeProvision,
      recurringYearly,
      attachmentId,
      note: note.trim() || undefined,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    });
    showToast(editing ? 'વાર્ષિક ખર્ચ અપડેટ થયો.' : 'વાર્ષિક ખર્ચ આયોજનમાં ઉમેરાયો.');
    setModalOpen(false);
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const amt = parseFloat(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const nextPayments = [
      ...(payTarget.payments || []),
      {
        id: generateUid('apay'),
        date: payDate,
        amount: roundMoney(amt),
        paymentMethod: payMethod,
        accountId: payAccountId || accounts[0]?.id || 'acc-bank-1',
        note: payNote.trim() || undefined,
      },
    ];
    await db.annualExpenses.update(payTarget.id, {
      payments: nextPayments,
      paidAmount: roundMoney(nextPayments.reduce((s, p) => s + p.amount, 0)),
      updatedAt: new Date().toISOString(),
    });
    showToast('વાર્ષિક ખર્ચની ચુકવણી નોંધાઈ.');
    setPayTarget(null);
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-block">
          <h2>વાર્ષિક ખર્ચ અને આયોજન</h2>
          <p>વીમો, સ્કૂલ ફી, ટેક્સ, તહેવારો અને ભલામણ કરેલ માસિક જોગવાઈ (અપેક્ષિત ÷ 12)</p>
        </div>
        <div className="page-actions">
          <select className="select" style={{ width: 'auto' }} value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))}>
            {yearOptions.map((y) => (
              <option key={y} value={y}>વર્ષ {y}</option>
            ))}
          </select>
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} /> વાર્ષિક ખર્ચ ઉમેરો
          </button>
        </div>
      </div>

      <div className="callout gold">
        <PiggyBank size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>ડબલ-કાઉન્ટિંગ સુરક્ષા:</strong> ભલામણ કરેલ માસિક જોગવાઈ (<strong>{formatINR(monthlyProvision, masked)} / મહિનો</strong>) માત્ર આયોજન માટે છે.
          તેને ખરેખર રોકડ ખર્ચમાં ગણવામાં આવતી નથી; માત્ર ચૂકવેલી રકમ જ ખાતા બેલેન્સ અને ખર્ચમાં ઉમેરાય છે.
        </div>
      </div>

      <div className="kpi-grid cols-4">
        <StatCard label="અપેક્ષિત વાર્ષિક ખર્ચ" value={formatINR(totalExpected, masked)} tone="blue" icon={<CalendarRange size={16} />} hint={`વર્ષ ${selectedYear}`} />
        <StatCard label="માસિક જોગવાઈ (÷ 12)" value={formatINR(monthlyProvision, masked)} valueTone="gold" tone="gold" icon={<PiggyBank size={16} />} hint="માત્ર આયોજન રકમ" />
        <StatCard label="ખરેખર ચૂકવેલ" value={formatINR(totalPaid, masked)} valueTone="emerald" tone="emerald" icon={<CheckCircle2 size={16} />} />
        <StatCard label="ચૂકવવાનું બાકી" value={formatINR(totalRemaining, masked)} valueTone={totalRemaining > 0 ? 'rose' : 'default'} tone="rose" icon={<CalendarRange size={16} />} />
      </div>

      <div className="card">
        {yearItems.length === 0 ? (
          <EmptyState
            title={`વર્ષ ${selectedYear} માટે કોઈ વાર્ષિક ખર્ચ નથી`}
            description="વીમો, વાહન સર્વિસ, સ્કૂલ ફી, દિવાળી/નવરાત્રી ખર્ચ વગેરે ઉમેરો."
            actionLabel="વાર્ષિક ખર્ચ ઉમેરો"
            onAction={openAdd}
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ખર્ચનું નામ</th>
                  <th>નિયત તારીખ</th>
                  <th className="num">અપેક્ષિત</th>
                  <th className="num">માસિક જોગવાઈ (÷12)</th>
                  <th className="num">ચૂકવેલ</th>
                  <th className="num">બાકી</th>
                  <th>સ્થિતિ</th>
                  <th className="actions-cell">ક્રિયા</th>
                </tr>
              </thead>
              <tbody>
                {yearItems.map((item) => {
                  const rem = getAnnualRemainingAmount(item);
                  const st = getAnnualStatus(item);
                  const prov = item.includeInMonthlyProvision && item.expectedAmount ? item.expectedAmount / 12 : 0;
                  return (
                    <tr key={item.id}>
                      <td>
                        <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
                          {item.name}
                          {item.attachmentId && <Paperclip size={13} color="var(--blue)" />}
                        </div>
                        <div className="text-muted" style={{ fontSize: 11.5 }}>
                          {item.category} {item.recurringYearly ? '• વાર્ષિક રિકરિંગ' : ''}
                        </div>
                      </td>
                      <td>{formatDateDDMMYYYY(item.dueDate)}</td>
                      <td className="num">{formatINR(item.expectedAmount ?? getAnnualDueAmount(item), masked)}</td>
                      <td className="num text-gold">{prov > 0 ? formatINR(prov, masked) : '—'}</td>
                      <td className="num text-emerald">{formatINR(item.paidAmount, masked)}</td>
                      <td className="num text-rose" style={{ fontWeight: 700 }}>{formatINR(rem, masked)}</td>
                      <td>
                        <span
                          className={`badge ${
                            st === 'સંપૂર્ણ ચૂકવેલ'
                              ? 'badge-emerald'
                              : st === 'આંશિક ચૂકવેલ'
                                ? 'badge-amber'
                                : st === 'સમયમર્યાદા વીતી ગઈ'
                                  ? 'badge-rose'
                                  : 'badge-blue'
                          }`}
                        >
                          {st}
                        </span>
                      </td>
                      <td className="actions-cell">
                        <div className="row-actions">
                          {rem > 0 && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                setPayTarget(item);
                                setPayAmount(String(rem));
                                setPayDate(getTodayIST());
                                setPayMethod('બેંક');
                                setPayAccountId(accounts.find((a) => a.type === 'બેંક ખાતું')?.id ?? accounts[0]?.id ?? '');
                                setPayNote('');
                              }}
                            >
                              ચુકવો
                            </button>
                          )}
                          <button type="button" className="icon-btn-sm" onClick={() => openEdit(item)}><Edit2 size={14} /></button>
                          <button type="button" className="icon-btn-sm danger" onClick={() => setDeleteTarget(item)}><Trash2 size={14} /></button>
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
        title={editing ? 'વાર્ષિક ખર્ચ ફેરફાર' : 'નવો વાર્ષિક ખર્ચ'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>રદ કરો</button>
            <button type="submit" form="ann-form" className="btn btn-primary">સેવ કરો</button>
          </>
        }
      >
        <form id="ann-form" onSubmit={handleSave} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">કેટેગરી</label>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              {annualCats.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">ખર્ચનું નામ</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="ખાલી હોય તો કેટેગરી રહેશે" />
          </div>
          <div className="form-field">
            <label className="form-label">સંબંધિત વર્ષ</label>
            <input type="number" className="input" value={year} onChange={(e) => setYear(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">નિયત તારીખ</label>
            <input type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">અપેક્ષિત ખર્ચ (₹)</label>
            <input type="number" step="0.01" min="0" className="input" value={expectedAmount} onChange={(e) => setExpectedAmount(e.target.value)} />
            {expectedAmount && Number(expectedAmount) > 0 && (
              <span className="form-hint">માસિક જોગવાઈ: {formatINR(Number(expectedAmount) / 12)} / મહિનો</span>
            )}
          </div>
          <div className="form-field">
            <label className="form-label">ખરેખર ખર્ચ (₹)</label>
            <input type="number" step="0.01" min="0" className="input" value={actualAmount} onChange={(e) => setActualAmount(e.target.value)} />
          </div>
          <div className="form-field span-full">
            <label className="checkbox-row">
              <input type="checkbox" checked={includeProvision} onChange={(e) => setIncludeProvision(e.target.checked)} />
              <span>માસિક જોગવાઈ (અપેક્ષિત ÷ 12) આયોજનમાં સામેલ કરો (વાસ્તવિક ખર્ચથી અલગ રહેશે)</span>
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={recurringYearly} onChange={(e) => setRecurringYearly(e.target.checked)} />
              <span>વાર્ષિક રિકરિંગ રિમાઇન્ડર રાખો</span>
            </label>
          </div>
          <ReceiptUploader attachmentId={attachmentId} onChange={setAttachmentId} />
          <div className="form-field span-full">
            <label className="form-label">નોંધ</label>
            <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`વાર્ષિક ખર્ચ ચુકવણી: ${payTarget?.name ?? ''}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setPayTarget(null)}>રદ કરો</button>
            <button type="submit" form="ann-pay-form" className="btn btn-primary">ચુકવણી પુષ્ટિ કરો</button>
          </>
        }
      >
        <form id="ann-pay-form" onSubmit={handlePay} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">ચુકવણીની રકમ (₹)</label>
            <input type="number" step="0.01" min="0.01" className="input" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">તારીખ</label>
            <input type="date" className="input" value={payDate} onChange={(e) => setPayDate(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">પદ્ધતિ</label>
            <select className="select" value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">ખાતું</label>
            <select className="select" value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field span-full">
            <label className="form-label">નોંધ</label>
            <input className="input" value={payNote} onChange={(e) => setPayNote(e.target.value)} />
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="વાર્ષિક ખર્ચ કાઢી નાખો"
        message={`શું તમે "${deleteTarget?.name}" (${deleteTarget?.year}) કાઢી નાખવા માંગો છો?`}
        confirmLabel="કાઢી નાખો"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await db.annualExpenses.delete(deleteTarget.id);
            showToast('વાર્ષિક ખર્ચ કાઢી નાખ્યો.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
