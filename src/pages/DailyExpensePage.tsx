import React, { useMemo, useState } from 'react';
import {
  Carrot,
  Droplets,
  Edit2,
  Fuel,
  Milk,
  Paperclip,
  Plus,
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
import { PAYMENT_METHODS, UNIT_OPTIONS } from '../db/defaults';
import type { DailyExpense, PaymentMethod } from '../types/finance';
import {
  formatDateDDMMYYYY,
  formatINR,
  formatMonthGujarati,
  getMonthDateRange,
  getTodayIST,
  getWeekStartEnd,
  isDateInRange,
  roundMoney,
} from '../utils/format';
import { generateDocCode, generateUid } from '../utils/id';

export const DailyExpensePage: React.FC = () => {
  const {
    dailyExpenses,
    categories,
    accounts,
    familyMembers,
    activeMonth,
    setActiveMonth,
    settings,
    showToast,
  } = useApp();

  const masked = settings.hideBalances;
  const dailyCats = useMemo(() => categories.filter((c) => c.type === 'daily'), [categories]);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [payFilter, setPayFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DailyExpense | null>(null);
  const [detailedMode, setDetailedMode] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DailyExpense | null>(null);

  // Form fields
  const [date, setDate] = useState(getTodayIST());
  const [category, setCategory] = useState('');
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState<string>(UNIT_OPTIONS[0]);
  const [unitPrice, setUnitPrice] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('રોકડ');
  const [accountId, setAccountId] = useState('');
  const [memberName, setMemberName] = useState('');
  const [attachmentId, setAttachmentId] = useState<string | undefined>(undefined);
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  const today = getTodayIST();
  const weekRange = useMemo(() => getWeekStartEnd(today), [today]);
  const monthRange = useMemo(() => getMonthDateRange(activeMonth), [activeMonth]);

  const monthEntries = useMemo(
    () => dailyExpenses.filter((e) => isDateInRange(e.date, monthRange.start, monthRange.end)),
    [dailyExpenses, monthRange]
  );

  const todayTotal = useMemo(
    () => dailyExpenses.filter((e) => e.date === today).reduce((s, e) => s + e.totalAmount, 0),
    [dailyExpenses, today]
  );
  const weekTotal = useMemo(
    () =>
      dailyExpenses
        .filter((e) => isDateInRange(e.date, weekRange.start, weekRange.end))
        .reduce((s, e) => s + e.totalAmount, 0),
    [dailyExpenses, weekRange]
  );
  const monthTotal = useMemo(() => monthEntries.reduce((s, e) => s + e.totalAmount, 0), [monthEntries]);

  const sumCategory = (catName: string) =>
    monthEntries.filter((e) => e.category === catName).reduce((s, e) => s + e.totalAmount, 0);

  const filtered = useMemo(() => {
    return monthEntries
      .filter((e) => catFilter === 'all' || e.category === catFilter)
      .filter((e) => payFilter === 'all' || e.paymentMethod === payFilter)
      .filter((e) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          e.category.toLowerCase().includes(q) ||
          e.itemName.toLowerCase().includes(q) ||
          e.code.toLowerCase().includes(q) ||
          (e.memberName ?? '').toLowerCase().includes(q) ||
          (e.note ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [monthEntries, catFilter, payFilter, search]);

  const openAdd = () => {
    setEditing(null);
    setDetailedMode(false);
    setDate(getTodayIST());
    setCategory(dailyCats[0]?.name ?? 'શાકભાજી');
    setItemName('');
    setQuantity('');
    setUnit(UNIT_OPTIONS[0]);
    setUnitPrice('');
    setTotalAmount('');
    setPaymentMethod('રોકડ');
    setAccountId(accounts.find((a) => a.type === 'રોકડ ખાતું')?.id ?? accounts[0]?.id ?? 'acc-cash');
    setMemberName('');
    setAttachmentId(undefined);
    setNote('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (item: DailyExpense) => {
    setEditing(item);
    setDetailedMode(Boolean(item.quantity || item.unitPrice));
    setDate(item.date);
    setCategory(item.category);
    setItemName(item.itemName);
    setQuantity(item.quantity != null ? String(item.quantity) : '');
    setUnit(item.unit ?? UNIT_OPTIONS[0]);
    setUnitPrice(item.unitPrice != null ? String(item.unitPrice) : '');
    setTotalAmount(String(item.totalAmount));
    setPaymentMethod(item.paymentMethod);
    setAccountId(item.accountId);
    setMemberName(item.memberName ?? '');
    setAttachmentId(item.attachmentId);
    setNote(item.note ?? '');
    setFormError('');
    setModalOpen(true);
  };

  const recalcFromQtyPrice = (qStr: string, pStr: string) => {
    const q = parseFloat(qStr);
    const p = parseFloat(pStr);
    if (Number.isFinite(q) && Number.isFinite(p) && q > 0 && p >= 0) {
      setTotalAmount(String(roundMoney(q * p)));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const total = parseFloat(totalAmount);
    if (!Number.isFinite(total) || total <= 0) {
      setFormError('કૃપા કરીને માન્ય કુલ રકમ (0 થી વધુ) દાખલ કરો.');
      return;
    }
    const q = quantity.trim() === '' ? null : parseFloat(quantity);
    const up = unitPrice.trim() === '' ? null : parseFloat(unitPrice);
    const now = new Date().toISOString();

    await db.dailyExpenses.put({
      id: editing?.id ?? generateUid('dexp'),
      code: editing?.code ?? generateDocCode('DEXP', date, dailyExpenses.map((d) => d.code)),
      date,
      category: category || 'અન્ય પરચૂરણ ખર્ચ',
      itemName: itemName.trim() || category || 'રોજિંદો ખર્ચ',
      quantity: detailedMode ? q : null,
      unit: detailedMode && q ? unit : undefined,
      unitPrice: detailedMode ? up : null,
      totalAmount: roundMoney(total),
      paymentMethod,
      accountId: accountId || accounts[0]?.id || 'acc-cash',
      memberName: memberName.trim() || undefined,
      attachmentId,
      note: note.trim() || undefined,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    });

    showToast(editing ? 'ખર્ચ અપડેટ થયો.' : 'રોજિંદો ખર્ચ સફળતાપૂર્વક નોંધાયો.');
    setModalOpen(false);
  };

  const accName = (id: string) => accounts.find((a) => a.id === id)?.name ?? 'ખાતું';

  return (
    <div>
      <div className="page-header">
        <div className="page-title-block">
          <h2>રોજિંદો ખર્ચ</h2>
          <p>ઝડપી અથવા જથ્થો × ભાવ આધારિત રોજિંદા ખર્ચનો હિસાબ</p>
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
            <Plus size={16} /> ખર્ચ ઉમેરો
          </button>
        </div>
      </div>

      {/* Period summaries */}
      <div className="kpi-grid cols-3" style={{ gridTemplateColumns: undefined }}>
        <StatCard label="આજનો ખર્ચ" value={formatINR(todayTotal, masked)} valueTone="rose" tone="rose" icon={<Carrot size={16} />} hint={formatDateDDMMYYYY(today)} />
        <StatCard label="આ અઠવાડિયાનો ખર્ચ" value={formatINR(weekTotal, masked)} tone="amber" icon={<Droplets size={16} />} hint="સોમ - રવિ" />
        <StatCard label="માસિક કુલ રોજિંદો" value={formatINR(monthTotal, masked)} valueTone="rose" tone="blue" icon={<Milk size={16} />} hint={formatMonthGujarati(activeMonth)} />
      </div>

      {/* Dedicated Milk, Buttermilk, Vegetable & Petrol summaries */}
      <div className="summary-strip">
        <StatCard label="દૂધ" value={formatINR(sumCategory('દૂધ'), masked)} tone="blue" icon={<Milk size={16} />} hint={formatMonthGujarati(activeMonth, true)} />
        <StatCard label="છાશ" value={formatINR(sumCategory('છાશ'), masked)} tone="blue" icon={<Droplets size={16} />} hint={formatMonthGujarati(activeMonth, true)} />
        <StatCard label="શાકભાજી" value={formatINR(sumCategory('શાકભાજી'), masked)} tone="emerald" icon={<Carrot size={16} />} hint={formatMonthGujarati(activeMonth, true)} />
        <StatCard label="પેટ્રોલ" value={formatINR(sumCategory('પેટ્રોલ'), masked)} tone="gold" icon={<Fuel size={16} />} hint={formatMonthGujarati(activeMonth, true)} />
      </div>

      <div className="filter-bar">
        <div className="search-box">
          <Search size={16} />
          <input
            className="input"
            placeholder="વસ્તુ, કેટેગરી, સભ્ય અથવા ID શોધો..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="select" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          <option value="all">બધી કેટેગરી</option>
          {dailyCats.map((c) => (
            <option key={c.id} value={c.name}>{c.name}</option>
          ))}
        </select>
        <select className="select" value={payFilter} onChange={(e) => setPayFilter(e.target.value)}>
          <option value="all">બધી પદ્ધતિ</option>
          {PAYMENT_METHODS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      <div className="card">
        {filtered.length === 0 ? (
          <EmptyState
            title="આ મહિને કોઈ રોજિંદો ખર્ચ નથી"
            description="માત્ર કેટેગરી, રકમ અને તારીખથી ઝડપી ખર્ચ ઉમેરો."
            actionLabel="રોજિંદો ખર્ચ ઉમેરો"
            onAction={openAdd}
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>તારીખ / ID</th>
                  <th>કેટેગરી / વસ્તુ</th>
                  <th>જથ્થો</th>
                  <th>ચુકવણી</th>
                  <th>સભ્ય</th>
                  <th className="num">કુલ રકમ</th>
                  <th className="actions-cell">ક્રિયા</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{formatDateDDMMYYYY(item.date)}</div>
                      <div className="text-muted" style={{ fontSize: 11 }}>{item.code}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
                        {item.itemName}
                        {item.attachmentId && <Paperclip size={13} color="var(--blue)" />}
                      </div>
                      <div className="text-muted" style={{ fontSize: 11.5 }}>{item.category}</div>
                    </td>
                    <td>
                      {item.quantity ? (
                        <span>
                          {item.quantity} {item.unit || ''}
                          {item.unitPrice ? ` × ₹${item.unitPrice}` : ''}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      <div>{accName(item.accountId)}</div>
                      <div className="text-muted" style={{ fontSize: 11.5 }}>{item.paymentMethod}</div>
                    </td>
                    <td>{item.memberName || '—'}</td>
                    <td className="num text-rose" style={{ fontWeight: 700 }}>
                      {formatINR(item.totalAmount, masked)}
                    </td>
                    <td className="actions-cell">
                      <div className="row-actions">
                        <button type="button" className="icon-btn-sm" onClick={() => openEdit(item)} aria-label="ફેરફાર">
                          <Edit2 size={14} />
                        </button>
                        <button type="button" className="icon-btn-sm danger" onClick={() => setDeleteTarget(item)} aria-label="કાઢી નાખો">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'રોજિંદા ખર્ચમાં ફેરફાર' : 'રોજિંદો ખર્ચ ઉમેરો'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>રદ કરો</button>
            <button type="submit" form="daily-exp-form" className="btn btn-primary">સેવ કરો</button>
          </>
        }
      >
        <div className="tabs" style={{ marginBottom: 12 }}>
          <button
            type="button"
            className={`tab-btn ${!detailedMode ? 'is-active' : ''}`}
            onClick={() => setDetailedMode(false)}
          >
            ઝડપી એન્ટ્રી
          </button>
          <button
            type="button"
            className={`tab-btn ${detailedMode ? 'is-active' : ''}`}
            onClick={() => setDetailedMode(true)}
          >
            જથ્થો × ભાવ વિગત
          </button>
        </div>

        <form id="daily-exp-form" onSubmit={handleSave} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">ખર્ચની તારીખ <span className="req">*</span></label>
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>

          <div className="form-field">
            <label className="form-label">ખર્ચ કેટેગરી <span className="req">*</span></label>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              {dailyCats.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">વસ્તુનું નામ</label>
            <input className="input" placeholder="દા.ત. ગાયનું દૂધ, ટામેટા" value={itemName} onChange={(e) => setItemName(e.target.value)} />
          </div>

          {detailedMode && (
            <>
              <div className="form-field">
                <label className="form-label">જથ્થો</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="input"
                  value={quantity}
                  onChange={(e) => {
                    setQuantity(e.target.value);
                    recalcFromQtyPrice(e.target.value, unitPrice);
                  }}
                />
              </div>
              <div className="form-field">
                <label className="form-label">એકમ</label>
                <select className="select" value={unit} onChange={(e) => setUnit(e.target.value)}>
                  {UNIT_OPTIONS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">પ્રતિ એકમ ભાવ (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="input"
                  value={unitPrice}
                  onChange={(e) => {
                    setUnitPrice(e.target.value);
                    recalcFromQtyPrice(quantity, e.target.value);
                  }}
                />
              </div>
            </>
          )}

          <div className="form-field">
            <label className="form-label">કુલ રકમ (₹) <span className="req">*</span></label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              className="input"
              value={totalAmount}
              onChange={(e) => setTotalAmount(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label">ચુકવણી પદ્ધતિ</label>
            <select className="select" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">સંબંધિત ખાતું</label>
            <select className="select" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">ખર્ચ કરનાર સભ્ય</label>
            <input
              className="input"
              list="member-options-dexp"
              placeholder="વૈકલ્પિક"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
            />
            <datalist id="member-options-dexp">
              {familyMembers.map((m) => (
                <option key={m.id} value={m.name} />
              ))}
            </datalist>
          </div>

          <ReceiptUploader attachmentId={attachmentId} onChange={setAttachmentId} />

          <div className="form-field span-full">
            <label className="form-label">નોંધ</label>
            <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>

          {formError && <div className="form-error span-full">{formError}</div>}
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="ખર્ચ કાઢી નાખો"
        message={`શું તમે "${deleteTarget?.itemName}" (${formatINR(deleteTarget?.totalAmount)}) નો ખર્ચ કાઢી નાખવા માંગો છો?`}
        confirmLabel="કાઢી નાખો"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await db.dailyExpenses.delete(deleteTarget.id);
            showToast('ખર્ચ કાઢી નાખ્યો.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
