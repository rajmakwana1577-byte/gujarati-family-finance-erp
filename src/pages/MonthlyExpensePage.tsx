import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit2,
  IndianRupee,
  Paperclip,
  Plus,
  Receipt,
  Repeat,
  Search,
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
import type { MonthlyBill, MonthlyBillTemplate, PaymentMethod } from '../types/finance';
import {
  getBillDueAmount,
  getBillRemainingAmount,
  getBillStatus,
} from '../utils/calculations';
import {
  clampDay,
  formatDateDDMMYYYY,
  formatINR,
  formatMonthGujarati,
  getTodayIST,
  roundMoney,
} from '../utils/format';
import { generateDocCode, generateUid } from '../utils/id';

export const MonthlyExpensePage: React.FC = () => {
  const {
    monthlyBills,
    monthlyBillTemplates,
    categories,
    accounts,
    activeMonth,
    setActiveMonth,
    settings,
    showToast,
  } = useApp();

  const masked = settings.hideBalances;
  const monthlyCats = useMemo(() => categories.filter((c) => c.type === 'monthly'), [categories]);

  const [tab, setTab] = useState<'bills' | 'templates'>('bills');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MonthlyBill | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MonthlyBill | null>(null);

  // Payment modal (supports partial payment!)
  const [payTarget, setPayTarget] = useState<MonthlyBill | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(getTodayIST());
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [payAccountId, setPayAccountId] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');

  // Bill form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [month, setMonth] = useState(activeMonth);
  const [billDate, setBillDate] = useState(getTodayIST());
  const [dueDate, setDueDate] = useState(getTodayIST());
  const [estimatedAmount, setEstimatedAmount] = useState('');
  const [actualAmount, setActualAmount] = useState('');
  const [attachmentId, setAttachmentId] = useState<string | undefined>(undefined);
  const [note, setNote] = useState('');

  // Template modal
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState('');
  const [tplAmount, setTplAmount] = useState('');
  const [tplDueDay, setTplDueDay] = useState('10');
  const [tplMethod, setTplMethod] = useState<PaymentMethod>('UPI');
  const [tplAccountId, setTplAccountId] = useState('');
  const [tplNote, setTplNote] = useState('');

  const monthBills = useMemo(
    () => monthlyBills.filter((b) => b.month === activeMonth),
    [monthlyBills, activeMonth]
  );

  const filtered = useMemo(() => {
    const today = getTodayIST();
    return monthBills
      .filter((b) => statusFilter === 'all' || getBillStatus(b, today) === statusFilter)
      .filter((b) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return b.name.toLowerCase().includes(q) || b.category.toLowerCase().includes(q) || b.code.toLowerCase().includes(q);
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [monthBills, statusFilter, search]);

  const totalDue = useMemo(() => monthBills.reduce((s, b) => s + getBillDueAmount(b), 0), [monthBills]);
  const totalPaid = useMemo(() => monthBills.reduce((s, b) => s + (b.paidAmount || 0), 0), [monthBills]);
  const totalRemaining = useMemo(() => monthBills.reduce((s, b) => s + getBillRemainingAmount(b), 0), [monthBills]);
  const overdueCount = useMemo(
    () => monthBills.filter((b) => getBillStatus(b) === 'સમયમર્યાદા વીતી ગઈ').length,
    [monthBills]
  );

  const openAdd = () => {
    setEditing(null);
    setCategory(monthlyCats[0]?.name ?? 'વીજળી બિલ');
    setName('');
    setMonth(activeMonth);
    setBillDate(getTodayIST());
    setDueDate(getTodayIST());
    setEstimatedAmount('');
    setActualAmount('');
    setAttachmentId(undefined);
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (bill: MonthlyBill) => {
    setEditing(bill);
    setCategory(bill.category);
    setName(bill.name);
    setMonth(bill.month);
    setBillDate(bill.billDate);
    setDueDate(bill.dueDate);
    setEstimatedAmount(bill.estimatedAmount != null ? String(bill.estimatedAmount) : '');
    setActualAmount(bill.actualAmount != null ? String(bill.actualAmount) : '');
    setAttachmentId(bill.attachmentId);
    setNote(bill.note ?? '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const est = estimatedAmount.trim() === '' ? null : parseFloat(estimatedAmount);
    const act = actualAmount.trim() === '' ? null : parseFloat(actualAmount);
    const now = new Date().toISOString();

    await db.monthlyBills.put({
      id: editing?.id ?? generateUid('bill'),
      code: editing?.code ?? generateDocCode('MEXP', billDate, monthlyBills.map((b) => b.code)),
      name: name.trim() || category,
      category: category || 'અન્ય પરચૂરણ બિલ',
      month,
      billDate,
      dueDate,
      estimatedAmount: est,
      actualAmount: act,
      paidAmount: editing?.paidAmount ?? 0,
      payments: editing?.payments ?? [],
      attachmentId,
      note: note.trim() || undefined,
      isRecurring: editing?.isRecurring,
      templateId: editing?.templateId,
      linkedLoanId: editing?.linkedLoanId,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    });
    showToast(editing ? 'માસિક બિલ અપડેટ થયું.' : 'માસિક બિલ ઉમેરાયું (ચુકવણી પુષ્ટિ પછી જ બેલેન્સ ઘટશે).');
    setModalOpen(false);
  };

  const openPaymentModal = (bill: MonthlyBill) => {
    const rem = getBillRemainingAmount(bill);
    setPayTarget(bill);
    setPayAmount(rem > 0 ? String(rem) : '');
    setPayDate(getTodayIST());
    setPayMethod('UPI');
    setPayAccountId(accounts.find((a) => a.type === 'બેંક ખાતું')?.id ?? accounts[0]?.id ?? 'acc-bank-1');
    setPayRef('');
    setPayNote('');
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const amt = parseFloat(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;

    const newPayment = {
      id: generateUid('pay'),
      date: payDate,
      amount: roundMoney(amt),
      paymentMethod: payMethod,
      accountId: payAccountId || accounts[0]?.id || 'acc-bank-1',
      reference: payRef.trim() || undefined,
      note: payNote.trim() || undefined,
    };

    const nextPayments = [...(payTarget.payments || []), newPayment];
    const nextPaid = roundMoney(nextPayments.reduce((s, p) => s + p.amount, 0));

    await db.monthlyBills.update(payTarget.id, {
      payments: nextPayments,
      paidAmount: nextPaid,
      updatedAt: new Date().toISOString(),
    });
    showToast('બિલની ચુકવણી નોંધાઈ અને ખાતામાંથી રકમ બાદ થઈ.');
    setPayTarget(null);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    const tpl: MonthlyBillTemplate = {
      id: generateUid('mtpl'),
      name: tplName.trim() || tplCategory,
      category: tplCategory,
      estimatedAmount: tplAmount.trim() === '' ? null : parseFloat(tplAmount),
      dueDay: Math.max(1, Math.min(31, parseInt(tplDueDay, 10) || 10)),
      paymentMethod: tplMethod,
      accountId: tplAccountId || accounts[0]?.id || 'acc-bank-1',
      note: tplNote.trim() || undefined,
      active: true,
    };
    await db.monthlyBillTemplates.put(tpl);
    showToast('માસિક બિલ ટેમ્પલેટ સેવ થયું.');
    setTplModalOpen(false);
  };

  const generateBillsFromTemplates = async () => {
    const active = monthlyBillTemplates.filter((t) => t.active);
    if (!active.length) {
      showToast('કોઈ સક્રિય બિલ ટેમ્પલેટ નથી.', 'info');
      return;
    }
    const [y, m] = activeMonth.split('-').map(Number);
    let created = 0;
    const codes = monthlyBills.map((b) => b.code);
    for (const t of active) {
      if (monthlyBills.some((b) => b.templateId === t.id && b.month === activeMonth)) continue;
      const due = clampDay(y, m, t.dueDay);
      const code = generateDocCode('MEXP', due, codes);
      codes.push(code);
      const now = new Date().toISOString();
      await db.monthlyBills.put({
        id: generateUid('bill'),
        code,
        name: t.name,
        category: t.category,
        month: activeMonth,
        billDate: `${activeMonth}-01`,
        dueDate: due,
        estimatedAmount: t.estimatedAmount,
        actualAmount: null,
        paidAmount: 0,
        payments: [],
        note: t.note,
        isRecurring: true,
        templateId: t.id,
        createdAt: now,
        updatedAt: now,
      });
      created += 1;
    }
    showToast(
      created > 0 ? `${created} બાકી બિલ ઉમેરાયા.` : 'આ મહિનાના બધા ટેમ્પલેટ બિલ પહેલેથી હાજર છે.',
      created > 0 ? 'success' : 'info'
    );
  };

  const statusBadgeClass = (st: string) =>
    st === 'સંપૂર્ણ ચૂકવેલ'
      ? 'badge-emerald'
      : st === 'આંશિક ચૂકવેલ'
        ? 'badge-amber'
        : st === 'સમયમર્યાદા વીતી ગઈ'
          ? 'badge-rose'
          : 'badge-blue';

  return (
    <div>
      <div className="page-header">
        <div className="page-title-block">
          <h2>માસિક ખર્ચ અને બિલ</h2>
          <p>પુષ્ટિ કરેલી ચુકવણીઓ જ ખાતા બેલેન્સમાંથી બાદ થાય છે</p>
        </div>
        <div className="page-actions">
          <input
            type="month"
            className="input"
            style={{ width: 'auto' }}
            value={activeMonth}
            onChange={(e) => setActiveMonth(e.target.value)}
          />
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} /> બિલ ઉમેરો
          </button>
        </div>
      </div>

      <div className="kpi-grid cols-4">
        <StatCard label="કુલ બિલ રકમ" value={formatINR(totalDue, masked)} tone="blue" icon={<Receipt size={16} />} hint={formatMonthGujarati(activeMonth)} />
        <StatCard label="ચૂકવેલ રકમ" value={formatINR(totalPaid, masked)} valueTone="emerald" tone="emerald" icon={<CheckCircle2 size={16} />} />
        <StatCard label="બાકી રકમ" value={formatINR(totalRemaining, masked)} valueTone={totalRemaining > 0 ? 'rose' : 'default'} tone="amber" icon={<IndianRupee size={16} />} />
        <StatCard label="સમયમર્યાદા વીતેલ" value={String(overdueCount)} valueTone={overdueCount > 0 ? 'rose' : 'default'} tone="rose" icon={<AlertTriangle size={16} />} />
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'bills' ? 'is-active' : ''}`} onClick={() => setTab('bills')}>
          માસિક બિલ ({monthBills.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'templates' ? 'is-active' : ''}`} onClick={() => setTab('templates')}>
          રિકરિંગ ટેમ્પલેટ ({monthlyBillTemplates.length})
        </button>
      </div>

      {tab === 'bills' && (
        <>
          <div className="filter-bar">
            <div className="search-box">
              <Search size={16} />
              <input className="input" placeholder="બિલનું નામ, કેટેગરી અથવા ID..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">બધી સ્થિતિ</option>
              <option value="ચૂકવવાનું બાકી">ચૂકવવાનું બાકી</option>
              <option value="આંશિક ચૂકવેલ">આંશિક ચૂકવેલ</option>
              <option value="સંપૂર્ણ ચૂકવેલ">સંપૂર્ણ ચૂકવેલ</option>
              <option value="સમયમર્યાદા વીતી ગઈ">સમયમર્યાદા વીતી ગઈ</option>
            </select>
          </div>

          <div className="card">
            {filtered.length === 0 ? (
              <EmptyState
                title="આ મહિને કોઈ માસિક બિલ નથી"
                description="વીજળી, ભાડું, મોબાઇલ, કરિયાણું વગેરે બિલ ઉમેરીને સમયસર ચુકવણી ટ્રેક કરો."
                actionLabel="બિલ ઉમેરો"
                onAction={openAdd}
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>બિલ / ID</th>
                      <th>નિયત તારીખ</th>
                      <th className="num">બિલ રકમ</th>
                      <th className="num">ચૂકવેલ</th>
                      <th className="num">બાકી</th>
                      <th>સ્થિતિ</th>
                      <th className="actions-cell">ક્રિયા</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((bill) => {
                      const st = getBillStatus(bill);
                      const rem = getBillRemainingAmount(bill);
                      return (
                        <tr key={bill.id}>
                          <td>
                            <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
                              {bill.name}
                              {bill.attachmentId && <Paperclip size={13} color="var(--blue)" />}
                            </div>
                            <div className="text-muted" style={{ fontSize: 11.5 }}>{bill.category} • {bill.code}</div>
                          </td>
                          <td>{formatDateDDMMYYYY(bill.dueDate)}</td>
                          <td className="num">{formatINR(getBillDueAmount(bill), masked)}</td>
                          <td className="num text-emerald">{formatINR(bill.paidAmount, masked)}</td>
                          <td className="num text-rose" style={{ fontWeight: 700 }}>{formatINR(rem, masked)}</td>
                          <td>
                            <span className={`badge ${statusBadgeClass(st)}`}>{st}</span>
                          </td>
                          <td className="actions-cell">
                            <div className="row-actions">
                              {rem > 0 && (
                                <button type="button" className="btn btn-primary btn-sm" onClick={() => openPaymentModal(bill)}>
                                  ચુકવો
                                </button>
                              )}
                              <button type="button" className="icon-btn-sm" onClick={() => openEdit(bill)} aria-label="ફેરફાર">
                                <Edit2 size={14} />
                              </button>
                              <button type="button" className="icon-btn-sm danger" onClick={() => setDeleteTarget(bill)} aria-label="કાઢી નાખો">
                                <Trash2 size={14} />
                              </button>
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
        </>
      )}

      {tab === 'templates' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">રિકરિંગ માસિક બિલ ટેમ્પલેટ</h3>
              <p className="card-subtitle">દર મહિને એક જ ક્લિકમાં બાકી બિલની યાદી બનાવો.</p>
            </div>
            <div className="page-actions">
              <button type="button" className="btn btn-secondary btn-sm" onClick={generateBillsFromTemplates}>
                <Repeat size={14} /> {formatMonthGujarati(activeMonth, true)} માં બનાવો
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setTplCategory(monthlyCats[0]?.name ?? 'વીજળી બિલ');
                  setTplName('');
                  setTplAmount('');
                  setTplDueDay('10');
                  setTplAccountId(accounts.find((a) => a.type === 'બેંક ખાતું')?.id ?? accounts[0]?.id ?? '');
                  setTplNote('');
                  setTplModalOpen(true);
                }}
              >
                <Plus size={14} /> ટેમ્પલેટ ઉમેરો
              </button>
            </div>
          </div>

          {monthlyBillTemplates.length === 0 ? (
            <EmptyState title="કોઈ બિલ ટેમ્પલેટ નથી" description="નિયમિત ભાડું, ઇન્ટરનેટ, મેન્ટેનન્સ વગેરે માટે ટેમ્પલેટ બનાવો." />
          ) : (
            <div className="list-stack">
              {monthlyBillTemplates.map((t) => (
                <div key={t.id} className="list-row">
                  <div className="list-row-left">
                    <div className="list-row-title">{t.name}</div>
                    <div className="list-row-meta">{t.category} • નિયત દિવસ: {t.dueDay}</div>
                  </div>
                  <div className="row-actions">
                    <span className="font-mono-num" style={{ fontWeight: 700, marginRight: 8 }}>
                      {t.estimatedAmount ? formatINR(t.estimatedAmount, masked) : '—'}
                    </span>
                    <button
                      type="button"
                      className="icon-btn-sm danger"
                      onClick={async () => {
                        await db.monthlyBillTemplates.delete(t.id);
                        showToast('ટેમ્પલેટ દૂર થયું.');
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bill Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'માસિક બિલ ફેરફાર' : 'નવું માસિક બિલ ઉમેરો'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>રદ કરો</button>
            <button type="submit" form="bill-form" className="btn btn-primary">સેવ કરો</button>
          </>
        }
      >
        <form id="bill-form" onSubmit={handleSave} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">કેટેગરી</label>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              {monthlyCats.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">બિલનું નામ</label>
            <input className="input" placeholder="ખાલી હોય તો કેટેગરી નામ રહેશે" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">બિલનો મહિનો</label>
            <input type="month" className="input" value={month} onChange={(e) => setMonth(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">બિલની તારીખ</label>
            <input type="date" className="input" value={billDate} onChange={(e) => setBillDate(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">નિયત તારીખ</label>
            <input type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">અંદાજિત રકમ (₹)</label>
            <input type="number" step="0.01" min="0" className="input" value={estimatedAmount} onChange={(e) => setEstimatedAmount(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">ખરેખર બિલની રકમ (₹)</label>
            <input type="number" step="0.01" min="0" className="input" value={actualAmount} onChange={(e) => setActualAmount(e.target.value)} />
          </div>
          <ReceiptUploader attachmentId={attachmentId} onChange={setAttachmentId} />
          <div className="form-field span-full">
            <label className="form-label">નોંધ</label>
            <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </form>
      </Modal>

      {/* Partial/Full Payment Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`બિલ ચુકવણી: ${payTarget?.name ?? ''}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setPayTarget(null)}>રદ કરો</button>
            <button type="submit" form="bill-pay-form" className="btn btn-primary">ચુકવણી પુષ્ટિ કરો</button>
          </>
        }
      >
        {payTarget && (
          <form id="bill-pay-form" onSubmit={handleRecordPayment} className="form-grid cols-2">
            <div className="callout info span-full" style={{ marginBottom: 0 }}>
              <div>
                કુલ રકમ: <strong>{formatINR(getBillDueAmount(payTarget), masked)}</strong> • ચૂકવેલ:{' '}
                <strong>{formatINR(payTarget.paidAmount, masked)}</strong> • બાકી:{' '}
                <strong>{formatINR(getBillRemainingAmount(payTarget), masked)}</strong>
              </div>
            </div>
            <div className="form-field">
              <label className="form-label">ચૂકવવાની રકમ (આંશિક અથવા પૂરી) <span className="req">*</span></label>
              <input type="number" step="0.01" min="0.01" className="input" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} required />
            </div>
            <div className="form-field">
              <label className="form-label">ચુકવણીની તારીખ</label>
              <input type="date" className="input" value={payDate} onChange={(e) => setPayDate(e.target.value)} required />
            </div>
            <div className="form-field">
              <label className="form-label">ચુકવણી પદ્ધતિ</label>
              <select className="select" value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">કયા ખાતામાંથી ચૂકવ્યું</label>
              <select className="select" value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">રેફરન્સ નં.</label>
              <input className="input" value={payRef} onChange={(e) => setPayRef(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label">નોંધ</label>
              <input className="input" value={payNote} onChange={(e) => setPayNote(e.target.value)} />
            </div>
          </form>
        )}
      </Modal>

      {/* Template Modal */}
      <Modal
        open={tplModalOpen}
        onClose={() => setTplModalOpen(false)}
        title="માસિક બિલ ટેમ્પલેટ"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setTplModalOpen(false)}>રદ કરો</button>
            <button type="submit" form="mtpl-form" className="btn btn-primary">સેવ કરો</button>
          </>
        }
      >
        <form id="mtpl-form" onSubmit={handleSaveTemplate} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">કેટેગરી</label>
            <select className="select" value={tplCategory} onChange={(e) => setTplCategory(e.target.value)}>
              {monthlyCats.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">બિલનું નામ</label>
            <input className="input" value={tplName} onChange={(e) => setTplName(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">અંદાજિત રકમ (₹)</label>
            <input type="number" step="0.01" min="0" className="input" value={tplAmount} onChange={(e) => setTplAmount(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">નિયત દિવસ (1-31)</label>
            <input type="number" min="1" max="31" className="input" value={tplDueDay} onChange={(e) => setTplDueDay(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">પદ્ધતિ</label>
            <select className="select" value={tplMethod} onChange={(e) => setTplMethod(e.target.value as PaymentMethod)}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">ખાતું</label>
            <select className="select" value={tplAccountId} onChange={(e) => setTplAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field span-full">
            <label className="form-label">નોંધ</label>
            <input className="input" value={tplNote} onChange={(e) => setTplNote(e.target.value)} />
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="બિલ કાઢી નાખો"
        message={`શું તમે "${deleteTarget?.name}" (${deleteTarget?.code}) બિલ કાઢી નાખવા માંગો છો?`}
        confirmLabel="કાઢી નાખો"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await db.monthlyBills.delete(deleteTarget.id);
            showToast('બિલ કાઢી નાખ્યું.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
