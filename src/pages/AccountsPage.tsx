import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CreditCard,
  Edit2,
  Plus,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import { ConfirmModal } from '../components/Common/ConfirmModal';
import { EmptyState } from '../components/Common/EmptyState';
import { Modal } from '../components/Common/Modal';
import { StatCard } from '../components/Common/StatCard';
import { useApp } from '../context/AppContext';
import { db } from '../db/database';
import type { Account, AccountTransfer, AccountType } from '../types/finance';
import { buildAccountLedger, getAccountSummaries } from '../utils/calculations';
import { formatDateDDMMYYYY, formatINR, getTodayIST, roundMoney } from '../utils/format';
import { generateDocCode, generateUid } from '../utils/id';

const ACCOUNT_TYPES: AccountType[] = [
  'રોકડ ખાતું',
  'બેંક ખાતું',
  'UPI વોલેટ',
  'બચત ખાતું',
  'ક્રેડિટ કાર્ડ',
];

export const AccountsPage: React.FC = () => {
  const {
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
    settings,
    showToast,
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

  const summaries = useMemo(() => getAccountSummaries(dataset), [dataset]);
  const [tab, setTab] = useState<'accounts' | 'ledger' | 'transfers'>('accounts');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [accModalOpen, setAccModalOpen] = useState(false);
  const [editingAcc, setEditingAcc] = useState<Account | null>(null);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('બેંક ખાતું');
  const [accOpening, setAccOpening] = useState('');
  const [accLast4, setAccLast4] = useState('');
  const [accNote, setAccNote] = useState('');

  const [trModalOpen, setTrModalOpen] = useState(false);
  const [trKind, setTrKind] = useState<AccountTransfer['kind']>('transfer');
  const [trDate, setTrDate] = useState(getTodayIST());
  const [trFrom, setTrFrom] = useState('');
  const [trTo, setTrTo] = useState('');
  const [trAmount, setTrAmount] = useState('');
  const [trRef, setTrRef] = useState('');
  const [trNote, setTrNote] = useState('');
  const [trError, setTrError] = useState('');

  const [deleteTr, setDeleteTr] = useState<AccountTransfer | null>(null);

  const ledger = useMemo(() => {
    const raw = buildAccountLedger(dataset, selectedAccountId === 'all' ? undefined : selectedAccountId);
    if (!search.trim()) return raw;
    const q = search.toLowerCase();
    return raw.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.code.toLowerCase().includes(q) ||
        e.accountName.toLowerCase().includes(q)
    );
  }, [dataset, selectedAccountId, search]);

  const totalAssets = useMemo(
    () =>
      summaries
        .filter((s) => s.account.type !== 'ક્રેડિટ કાર્ડ')
        .reduce((sum, s) => sum + s.currentBalance, 0),
    [summaries]
  );

  const totalCreditOwed = useMemo(
    () =>
      summaries
        .filter((s) => s.account.type === 'ક્રેડિટ કાર્ડ')
        .reduce((sum, s) => sum + Math.max(0, -s.currentBalance), 0),
    [summaries]
  );

  const openAddAcc = () => {
    setEditingAcc(null);
    setAccName('');
    setAccType('બેંક ખાતું');
    setAccOpening('');
    setAccLast4('');
    setAccNote('');
    setAccModalOpen(true);
  };

  const openEditAcc = (a: Account) => {
    setEditingAcc(a);
    setAccName(a.name);
    setAccType(a.type);
    setAccOpening(a.hasOpeningBalanceSet || a.openingBalance !== 0 ? String(a.openingBalance) : '');
    setAccLast4(a.accountNumberLast4 ?? '');
    setAccNote(a.note ?? '');
    setAccModalOpen(true);
  };

  const handleSaveAcc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    const now = new Date().toISOString();
    const openVal = accOpening.trim() === '' ? 0 : roundMoney(parseFloat(accOpening) || 0);
    await db.accounts.put({
      id: editingAcc?.id ?? generateUid('acc'),
      name: accName.trim(),
      type: accType,
      openingBalance: openVal,
      hasOpeningBalanceSet: accOpening.trim() !== '',
      accountNumberLast4: accLast4.trim() || undefined,
      note: accNote.trim() || undefined,
      createdAt: editingAcc?.createdAt ?? now,
      updatedAt: now,
    });
    showToast(editingAcc ? 'ખાતું અપડેટ થયું.' : 'નવું ખાતું ઉમેરાયું.');
    setAccModalOpen(false);
  };

  const openTransfer = (kind: AccountTransfer['kind'] = 'transfer') => {
    setTrKind(kind);
    setTrDate(getTodayIST());
    const fromDef = accounts.find((a) => a.type === 'બેંક ખાતું')?.id ?? accounts[0]?.id ?? '';
    const toDef =
      kind === 'credit_card_settlement'
        ? accounts.find((a) => a.type === 'ક્રેડિટ કાર્ડ')?.id ?? ''
        : kind === 'savings_transfer'
          ? accounts.find((a) => a.type === 'બચત ખાતું')?.id ?? ''
          : accounts.find((a) => a.id !== fromDef)?.id ?? '';
    setTrFrom(fromDef);
    setTrTo(toDef);
    setTrAmount('');
    setTrRef('');
    setTrNote('');
    setTrError('');
    setTrModalOpen(true);
  };

  const handleSaveTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(trAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setTrError('માન્ય રકમ (0 થી વધુ) દાખલ કરો.');
      return;
    }
    if (!trFrom || !trTo || trFrom === trTo) {
      setTrError('બે અલગ ખાતા પસંદ કરો.');
      return;
    }
    const now = new Date().toISOString();
    await db.transfers.put({
      id: generateUid('trf'),
      code: generateDocCode('TRF', trDate, transfers.map((t) => t.code)),
      date: trDate,
      fromAccountId: trFrom,
      toAccountId: trTo,
      amount: roundMoney(amt),
      kind: trKind,
      reference: trRef.trim() || undefined,
      note: trNote.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    });
    showToast(
      trKind === 'credit_card_settlement'
        ? 'ક્રેડિટ કાર્ડ બિલ સેટલમેન્ટ નોંધાયું (મૂળ ખર્ચ ડુપ્લિકેટ થયો નથી).'
        : 'આંતરિક ટ્રાન્સફર નોંધાયું (આવક/ખર્ચમાં ગણાશે નહીં).'
    );
    setTrModalOpen(false);
  };

  const getAccName = (id: string) => accounts.find((a) => a.id === id)?.name ?? 'ખાતું';

  return (
    <div>
      <div className="page-header">
        <div className="page-title-block">
          <h2>રોકડ, બેંક અને ખાતાવહી</h2>
          <p>તમારા કોઈપણ બેંક લોગિન, PIN કે પાસવર્ડ માંગવામાં આવતા નથી</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={() => openTransfer('credit_card_settlement')}>
            <CreditCard size={15} /> કાર્ડ બિલ ચુકવો
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => openTransfer('transfer')}>
            <ArrowLeftRight size={15} /> ટ્રાન્સફર
          </button>
          <button type="button" className="btn btn-primary" onClick={openAddAcc}>
            <Plus size={16} /> ખાતું ઉમેરો
          </button>
        </div>
      </div>

      <div className="kpi-grid cols-3" style={{ gridTemplateColumns: undefined }}>
        <StatCard label="કુલ ઉપલબ્ધ / સંપત્તિ બેલેન્સ" value={formatINR(totalAssets, masked)} valueTone="gold" tone="gold" icon={<Wallet size={16} />} hint="રોકડ + બેંક + UPI + બચત" />
        <StatCard label="ક્રેડિટ કાર્ડ બાકી" value={formatINR(totalCreditOwed, masked)} valueTone={totalCreditOwed > 0 ? 'rose' : 'default'} tone="rose" icon={<CreditCard size={16} />} />
        <StatCard label="કુલ ખાતા" value={String(accounts.length)} tone="blue" icon={<ArrowLeftRight size={16} />} />
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'accounts' ? 'is-active' : ''}`} onClick={() => setTab('accounts')}>
          બધા ખાતા ({accounts.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'ledger' ? 'is-active' : ''}`} onClick={() => setTab('ledger')}>
          સંયુક્ત ખાતાવહી ({ledger.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'transfers' ? 'is-active' : ''}`} onClick={() => setTab('transfers')}>
          ટ્રાન્સફર અને સેટલમેન્ટ ({transfers.length})
        </button>
      </div>

      {tab === 'accounts' && (
        <div className="grid-2">
          {summaries.map((s) => (
            <div key={s.account.id} className="card">
              <div className="card-header">
                <div>
                  <h3 className="card-title">
                    {s.account.name}
                    {s.account.accountNumberLast4 && (
                      <span className="text-muted" style={{ fontSize: 12, fontWeight: 500 }}>
                        ••{s.account.accountNumberLast4}
                      </span>
                    )}
                  </h3>
                  <p className="card-subtitle">{s.account.type}</p>
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setSelectedAccountId(s.account.id);
                      setTab('ledger');
                    }}
                  >
                    હિસ્ટ્રી
                  </button>
                  <button type="button" className="icon-btn-sm" onClick={() => openEditAcc(s.account)} aria-label="ફેરફાર">
                    <Edit2 size={14} />
                  </button>
                </div>
              </div>

              <div className="stat-value gold" style={{ marginBottom: 12 }}>
                {formatINR(s.currentBalance, masked)}
              </div>

              <div className="summary-strip" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginBottom: 0 }}>
                <div>
                  <div className="stat-label">શરૂઆત</div>
                  <div className="font-mono-num" style={{ fontWeight: 600, fontSize: 13 }}>{formatINR(s.openingBalance, masked)}</div>
                </div>
                <div>
                  <div className="stat-label">કુલ જમા</div>
                  <div className="font-mono-num text-emerald" style={{ fontWeight: 600, fontSize: 13 }}>+{formatINR(s.totalCredit, masked)}</div>
                </div>
                <div>
                  <div className="stat-label">કુલ ઉપાડ</div>
                  <div className="font-mono-num text-rose" style={{ fontWeight: 600, fontSize: 13 }}>-{formatINR(s.totalDebit, masked)}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'ledger' && (
        <>
          <div className="filter-bar">
            <div className="search-box">
              <Search size={16} />
              <input className="input" placeholder="વિગત, કેટેગરી અથવા ID શોધો..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="select" value={selectedAccountId} onChange={(e) => setSelectedAccountId(e.target.value)}>
              <option value="all">બધા ખાતા</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="card">
            {ledger.length === 0 ? (
              <EmptyState title="ખાતાવહીમાં કોઈ વ્યવહાર નથી" description="આવક, ખર્ચ અથવા ટ્રાન્સફર નોંધતા અહીં દેખાશે." />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>તારીખ</th>
                      <th>પ્રકાર</th>
                      <th>ખાતું</th>
                      <th>વિગત</th>
                      <th className="num">જમા (+)</th>
                      <th className="num">ઉપાડ (−)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.map((e) => (
                      <tr key={e.id}>
                        <td>{formatDateDDMMYYYY(e.date)}</td>
                        <td>
                          <span className={`badge ${e.countsAsIncome ? 'badge-emerald' : e.countsAsExpense ? 'badge-rose' : 'badge-blue'}`}>
                            {e.typeLabel}
                          </span>
                        </td>
                        <td>{e.accountName}</td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{e.title}</div>
                          <div className="text-muted" style={{ fontSize: 11 }}>{e.code} • {e.category}</div>
                        </td>
                        <td className="num text-emerald">{e.credit > 0 ? formatINR(e.credit, masked) : '—'}</td>
                        <td className="num text-rose">{e.debit > 0 ? formatINR(e.debit, masked) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'transfers' && (
        <div className="card">
          {transfers.length === 0 ? (
            <EmptyState
              title="કોઈ આંતરિક ટ્રાન્સફર નથી"
              description="એક ખાતામાંથી બીજા ખાતામાં ટ્રાન્સફર અથવા ક્રેડિટ કાર્ડ બિલ ચુકવણી અહીંથી કરો."
              actionLabel="નવું ટ્રાન્સફર"
              onAction={() => openTransfer('transfer')}
            />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>તારીખ / ID</th>
                    <th>પ્રકાર</th>
                    <th>કયા ખાતામાંથી</th>
                    <th>કયા ખાતામાં</th>
                    <th className="num">રકમ</th>
                    <th className="actions-cell">ક્રિયા</th>
                  </tr>
                </thead>
                <tbody>
                  {transfers.map((tr) => (
                    <tr key={tr.id}>
                      <td>
                        <div>{formatDateDDMMYYYY(tr.date)}</div>
                        <div className="text-muted" style={{ fontSize: 11 }}>{tr.code}</div>
                      </td>
                      <td>
                        <span className="badge badge-blue">
                          {tr.kind === 'credit_card_settlement'
                            ? 'કાર્ડ સેટલમેન્ટ'
                            : tr.kind === 'savings_transfer'
                              ? 'બચત ટ્રાન્સફર'
                              : 'આંતરિક ટ્રાન્સફર'}
                        </span>
                      </td>
                      <td>{getAccName(tr.fromAccountId)}</td>
                      <td>{getAccName(tr.toAccountId)}</td>
                      <td className="num" style={{ fontWeight: 700 }}>{formatINR(tr.amount, masked)}</td>
                      <td className="actions-cell">
                        <button type="button" className="icon-btn-sm danger" onClick={() => setDeleteTr(tr)}>
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Account Add/Edit Modal */}
      <Modal
        open={accModalOpen}
        onClose={() => setAccModalOpen(false)}
        title={editingAcc ? 'ખાતું સંપાદિત કરો' : 'નવું ખાતું ઉમેરો'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setAccModalOpen(false)}>રદ કરો</button>
            <button type="submit" form="acc-form" className="btn btn-primary">સેવ કરો</button>
          </>
        }
      >
        <form id="acc-form" onSubmit={handleSaveAcc} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">ખાતાનું નામ <span className="req">*</span></label>
            <input className="input" value={accName} onChange={(e) => setAccName(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">ખાતાનો પ્રકાર</label>
            <select className="select" value={accType} onChange={(e) => setAccType(e.target.value as AccountType)}>
              {ACCOUNT_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">શરૂઆતનું બેલેન્સ (₹)</label>
            <input type="number" step="0.01" className="input" placeholder="0" value={accOpening} onChange={(e) => setAccOpening(e.target.value)} />
            <span className="form-hint">ક્રેડિટ કાર્ડમાં બાકી હોય તો ઋણ (−) રકમ લખો.</span>
          </div>
          <div className="form-field">
            <label className="form-label">છેલ્લા 4 અંક (વૈકલ્પિક)</label>
            <input className="input" maxLength={4} value={accLast4} onChange={(e) => setAccLast4(e.target.value)} />
          </div>
          <div className="form-field span-full">
            <label className="form-label">નોંધ (પાસવર્ડ/PIN ક્યારેય લખશો નહીં)</label>
            <input className="input" value={accNote} onChange={(e) => setAccNote(e.target.value)} />
          </div>
        </form>
      </Modal>

      {/* Transfer / Credit Card Settlement Modal */}
      <Modal
        open={trModalOpen}
        onClose={() => setTrModalOpen(false)}
        title="ખાતા ટ્રાન્સફર / ક્રેડિટ કાર્ડ સેટલમેન્ટ"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setTrModalOpen(false)}>રદ કરો</button>
            <button type="submit" form="trf-form" className="btn btn-primary">ટ્રાન્સફર નોંધો</button>
          </>
        }
      >
        <form id="trf-form" onSubmit={handleSaveTransfer} className="form-grid cols-2">
          <div className="form-field span-full">
            <label className="form-label">ટ્રાન્સફરનો પ્રકાર</label>
            <select className="select" value={trKind} onChange={(e) => setTrKind(e.target.value as AccountTransfer['kind'])}>
              <option value="transfer">આંતરિક ખાતા ટ્રાન્સફર</option>
              <option value="savings_transfer">બચત ખાતામાં ટ્રાન્સફર</option>
              <option value="credit_card_settlement">ક્રેડિટ કાર્ડ બિલ ચુકવણી (ડુપ્લિકેટ ખર્ચ વગર)</option>
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">તારીખ</label>
            <input type="date" className="input" value={trDate} onChange={(e) => setTrDate(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">રકમ (₹) <span className="req">*</span></label>
            <input type="number" step="0.01" min="0.01" className="input" value={trAmount} onChange={(e) => setTrAmount(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">કયા ખાતામાંથી</label>
            <select className="select" value={trFrom} onChange={(e) => setTrFrom(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">કયા ખાતામાં</label>
            <select className="select" value={trTo} onChange={(e) => setTrTo(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">રેફરન્સ નં.</label>
            <input className="input" value={trRef} onChange={(e) => setTrRef(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">નોંધ</label>
            <input className="input" value={trNote} onChange={(e) => setTrNote(e.target.value)} />
          </div>
          {trError && <div className="form-error span-full">{trError}</div>}
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTr)}
        title="ટ્રાન્સફર કાઢી નાખો"
        message={`શું તમે ${deleteTr?.code} (${formatINR(deleteTr?.amount)}) ટ્રાન્સફર કાઢી નાખવા માંગો છો?`}
        confirmLabel="કાઢી નાખો"
        danger
        onCancel={() => setDeleteTr(null)}
        onConfirm={async () => {
          if (deleteTr) {
            await db.transfers.delete(deleteTr.id);
            showToast('ટ્રાન્સફર કાઢી નાખ્યું.');
          }
          setDeleteTr(null);
        }}
      />
    </div>
  );
};
