import React, { useEffect, useState } from 'react';
import { db } from '../../db/database';
import { INCOME_CATEGORIES, PAYMENT_METHODS } from '../../db/defaults';
import { useApp } from '../../context/AppContext';
import type { PaymentMethod } from '../../types/finance';
import { getTodayIST } from '../../utils/format';
import { generateDocCode, generateUid } from '../../utils/id';
import { Modal } from './Modal';

export const QuickAddModal: React.FC = () => {
  const {
    quickAddOpen,
    setQuickAddOpen,
    quickAddTab,
    categories,
    accounts,
    familyMembers,
    dailyExpenses,
    incomes,
    monthlyBills,
    transfers,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'daily' | 'income' | 'bill' | 'transfer'>(quickAddTab);
  const [date, setDate] = useState(getTodayIST());
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('રોકડ');
  const [memberName, setMemberName] = useState('');
  const [isReceived, setIsReceived] = useState(true);
  const [isPaidNow, setIsPaidNow] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const dailyCats = categories.filter((c) => c.type === 'daily');
  const incomeSources = categories.filter((c) => c.type === 'income');
  const monthlyCats = categories.filter((c) => c.type === 'monthly');

  useEffect(() => {
    if (quickAddOpen) {
      setTab(quickAddTab);
      setDate(getTodayIST());
      setAmount('');
      setTitle('');
      setNote('');
      setError('');
      setMemberName('');
      setIsReceived(true);
      setIsPaidNow(false);
      setAccountId(accounts[0]?.id ?? 'acc-cash');
      setToAccountId(accounts[1]?.id ?? accounts[0]?.id ?? '');
      if (quickAddTab === 'daily') setCategory(dailyCats[0]?.name ?? 'શાકભાજી');
      if (quickAddTab === 'income') setCategory(incomeSources[0]?.id ?? '');
      if (quickAddTab === 'bill') setCategory(monthlyCats[0]?.name ?? 'વીજળી બિલ');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickAddOpen, quickAddTab]);

  const handleTabChange = (next: 'daily' | 'income' | 'bill' | 'transfer') => {
    setTab(next);
    setError('');
    if (next === 'daily') setCategory(dailyCats[0]?.name ?? 'શાકભાજી');
    if (next === 'income') setCategory(incomeSources[0]?.id ?? '');
    if (next === 'bill') setCategory(monthlyCats[0]?.name ?? 'વીજળી બિલ');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError('કૃપા કરીને માન્ય રકમ (0 થી વધુ) દાખલ કરો.');
      return;
    }
    if (!date) {
      setError('કૃપા કરીને તારીખ પસંદ કરો.');
      return;
    }
    const now = new Date().toISOString();

    if (tab === 'daily') {
      const code = generateDocCode('DEXP', date, dailyExpenses.map((d) => d.code));
      await db.dailyExpenses.put({
        id: generateUid('dexp'),
        code,
        date,
        category: category || 'અન્ય પરચૂરણ ખર્ચ',
        itemName: title.trim() || category || 'રોજિંદો ખર્ચ',
        totalAmount: num,
        paymentMethod,
        accountId: accountId || 'acc-cash',
        memberName: memberName.trim() || undefined,
        note: note.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      });
      showToast('રોજિંદો ખર્ચ સફળતાપૂર્વક ઉમેરાયો.');
    } else if (tab === 'income') {
      const src = incomeSources.find((s) => s.id === category) ?? incomeSources[0];
      const code = generateDocCode('INC', date, incomes.map((i) => i.code));
      await db.incomes.put({
        id: generateUid('inc'),
        code,
        sourceId: src?.id ?? 'inc-src-4',
        sourceName: src?.name ?? 'અન્ય આવક 4',
        category: title.trim() || INCOME_CATEGORIES[0],
        memberName: memberName.trim(),
        date,
        month: date.slice(0, 7),
        expectedAmount: num,
        receivedAmount: isReceived ? num : null,
        isReceived,
        paymentMethod,
        accountId: accountId || 'acc-bank-1',
        note: note.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      });
      showToast(isReceived ? 'મળેલ આવક સફળતાપૂર્વક નોંધાઈ.' : 'અપેક્ષિત આવક નોંધાઈ (બેલેન્સમાં ઉમેરાઈ નથી).');
    } else if (tab === 'bill') {
      const code = generateDocCode('MEXP', date, monthlyBills.map((b) => b.code));
      const payments = isPaidNow
        ? [
            {
              id: generateUid('pay'),
              date,
              amount: num,
              paymentMethod,
              accountId: accountId || 'acc-bank-1',
              note: note.trim() || undefined,
            },
          ]
        : [];
      await db.monthlyBills.put({
        id: generateUid('bill'),
        code,
        name: title.trim() || category,
        category: category || 'અન્ય પરચૂરણ બિલ',
        month: date.slice(0, 7),
        billDate: date,
        dueDate: date,
        estimatedAmount: num,
        actualAmount: num,
        paidAmount: isPaidNow ? num : 0,
        payments,
        note: note.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      });
      showToast(isPaidNow ? 'માસિક બિલ ચૂકવેલ તરીકે નોંધાયું.' : 'માસિક બિલ બાકી તરીકે ઉમેરાયું.');
    } else {
      if (!accountId || !toAccountId || accountId === toAccountId) {
        setError('મહેરબાની કરીને બે અલગ ખાતા પસંદ કરો.');
        return;
      }
      const code = generateDocCode('TRF', date, transfers.map((t) => t.code));
      const targetAcc = accounts.find((a) => a.id === toAccountId);
      const kind =
        targetAcc?.type === 'ક્રેડિટ કાર્ડ'
          ? 'credit_card_settlement'
          : targetAcc?.type === 'બચત ખાતું'
            ? 'savings_transfer'
            : 'transfer';
      await db.transfers.put({
        id: generateUid('trf'),
        code,
        date,
        fromAccountId: accountId,
        toAccountId,
        amount: num,
        kind,
        note: note.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      });
      showToast('ખાતા ટ્રાન્સફર સફળતાપૂર્વક નોંધાયું (આવક/ખર્ચમાં ગણાશે નહીં).');
    }
    setQuickAddOpen(false);
  };

  return (
    <Modal
      open={quickAddOpen}
      onClose={() => setQuickAddOpen(false)}
      title="ઝડપી એન્ટ્રી"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={() => setQuickAddOpen(false)}>
            રદ કરો
          </button>
          <button type="submit" form="quick-add-form" className="btn btn-primary">
            સેવ કરો
          </button>
        </>
      }
    >
      <div className="tabs" style={{ marginBottom: 14 }}>
        <button type="button" className={`tab-btn ${tab === 'daily' ? 'is-active' : ''}`} onClick={() => handleTabChange('daily')}>
          રોજિંદો ખર્ચ
        </button>
        <button type="button" className={`tab-btn ${tab === 'income' ? 'is-active' : ''}`} onClick={() => handleTabChange('income')}>
          આવક
        </button>
        <button type="button" className={`tab-btn ${tab === 'bill' ? 'is-active' : ''}`} onClick={() => handleTabChange('bill')}>
          માસિક બિલ
        </button>
        <button type="button" className={`tab-btn ${tab === 'transfer' ? 'is-active' : ''}`} onClick={() => handleTabChange('transfer')}>
          ખાતા ટ્રાન્સફર
        </button>
      </div>

      <form id="quick-add-form" onSubmit={handleSave} className="form-grid cols-2">
        <div className="form-field">
          <label className="form-label">
            તારીખ <span className="req">*</span>
          </label>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>

        <div className="form-field">
          <label className="form-label">
            રકમ (₹) <span className="req">*</span>
          </label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            className="input"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </div>

        {tab === 'daily' && (
          <>
            <div className="form-field">
              <label className="form-label">કેટેગરી</label>
              <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {dailyCats.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">વસ્તુનું નામ (વૈકલ્પિક)</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="દા.ત. બટાકા, દૂધ" />
            </div>
          </>
        )}

        {tab === 'income' && (
          <>
            <div className="form-field">
              <label className="form-label">આવકનો સ્ત્રોત</label>
              <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {incomeSources.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">આવકનો પ્રકાર</label>
              <select className="select" value={title} onChange={(e) => setTitle(e.target.value)}>
                {INCOME_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="form-field span-full">
              <label className="checkbox-row">
                <input type="checkbox" checked={isReceived} onChange={(e) => setIsReceived(e.target.checked)} />
                <span>આ આવક ખરેખર મળી ગઈ છે (બેલેન્સમાં ઉમેરો)</span>
              </label>
            </div>
          </>
        )}

        {tab === 'bill' && (
          <>
            <div className="form-field">
              <label className="form-label">બિલ કેટેગરી</label>
              <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {monthlyCats.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">બિલનું નામ</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="વૈકલ્પિક નામ" />
            </div>
            <div className="form-field span-full">
              <label className="checkbox-row">
                <input type="checkbox" checked={isPaidNow} onChange={(e) => setIsPaidNow(e.target.checked)} />
                <span>બિલ ચૂકવી દીધું છે (ખાતામાંથી રકમ બાદ કરો)</span>
              </label>
            </div>
          </>
        )}

        {tab === 'transfer' ? (
          <>
            <div className="form-field">
              <label className="form-label">કયા ખાતામાંથી</label>
              <select className="select" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">કયા ખાતામાં</label>
              <select className="select" value={toAccountId} onChange={(e) => setToAccountId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
          </>
        ) : (
          <>
            <div className="form-field">
              <label className="form-label">ચુકવણી પદ્ધતિ</label>
              <select
                className="select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">ખાતું</label>
              <select className="select" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            {familyMembers.length > 0 && tab !== 'bill' && (
              <div className="form-field span-full">
                <label className="form-label">પરિવારનો સભ્ય</label>
                <select className="select" value={memberName} onChange={(e) => setMemberName(e.target.value)}>
                  <option value="">પસંદ કરો (વૈકલ્પિક)</option>
                  {familyMembers.map((m) => (
                    <option key={m.id} value={m.name}>{m.name}</option>
                  ))}
                </select>
              </div>
            )}
          </>
        )}

        <div className="form-field span-full">
          <label className="form-label">નોંધ</label>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="વૈકલ્પિક નોંધ..." />
        </div>

        {error && <div className="form-error span-full">{error}</div>}
      </form>
    </Modal>
  );
};
