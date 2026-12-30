import React, { useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Edit2,
  Landmark,
  Plus,
  TableProperties,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from '../components/Common/ConfirmModal';
import { EmptyState } from '../components/Common/EmptyState';
import { Modal } from '../components/Common/Modal';
import { StatCard } from '../components/Common/StatCard';
import { useApp } from '../context/AppContext';
import { db } from '../db/database';
import { LOAN_TYPES, PAYMENT_METHODS } from '../db/defaults';
import type { Loan, LoanType, PaymentMethod } from '../types/finance';
import {
  buildAmortizationSchedule,
  calculateEMI,
  getLoanStats,
} from '../utils/calculations';
import { formatDateDDMMYYYY, formatINR, getTodayIST, roundMoney } from '../utils/format';
import { generateDocCode, generateUid } from '../utils/id';

export const LoansPage: React.FC = () => {
  const { loans, accounts, settings, showToast } = useApp();
  const masked = settings.hideBalances;

  const [tab, setTab] = useState<'loans' | 'calculator'>('loans');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Loan | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Loan | null>(null);
  const [scheduleLoan, setScheduleLoan] = useState<Loan | null>(null);

  // EMI / Prepayment modal
  const [emiLoan, setEmiLoan] = useState<Loan | null>(null);
  const [emiIsPrepay, setEmiIsPrepay] = useState(false);
  const [emiDate, setEmiDate] = useState(getTodayIST());
  const [emiAmount, setEmiAmount] = useState('');
  const [emiPrincipal, setEmiPrincipal] = useState('');
  const [emiInterest, setEmiInterest] = useState('');
  const [emiMethod, setEmiMethod] = useState<PaymentMethod>('બેંક');
  const [emiAccountId, setEmiAccountId] = useState('');
  const [emiNote, setEmiNote] = useState('');

  // Loan form (never invent rates, amounts, or lender names!)
  const [type, setType] = useState<LoanType>('હોમ લોન');
  const [lenderName, setLenderName] = useState('');
  const [loanName, setLoanName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [principalAmount, setPrincipalAmount] = useState('');
  const [interestRate, setInterestRate] = useState('');
  const [startDate, setStartDate] = useState(getTodayIST());
  const [tenureMonths, setTenureMonths] = useState('');
  const [monthlyEmi, setMonthlyEmi] = useState('');
  const [emiDay, setEmiDay] = useState('5');
  const [paidManual, setPaidManual] = useState('0');
  const [useManualOut, setUseManualOut] = useState(false);
  const [manualOutAmt, setManualOutAmt] = useState('');
  const [defaultAccountId, setDefaultAccountId] = useState('');
  const [note, setNote] = useState('');

  // Calculator state (blank initially!)
  const [calcP, setCalcP] = useState('');
  const [calcR, setCalcR] = useState('');
  const [calcN, setCalcN] = useState('');

  const calcResult = useMemo(() => {
    const p = parseFloat(calcP);
    const r = parseFloat(calcR) || 0;
    const n = parseInt(calcN, 10);
    if (!Number.isFinite(p) || p <= 0 || !Number.isFinite(n) || n <= 0) return null;
    const emi = calculateEMI(p, r, n);
    const schedule = buildAmortizationSchedule(p, r, n, emi);
    const totalPay = roundMoney(schedule.reduce((s, row) => s + row.emi, 0));
    const totalInt = roundMoney(schedule.reduce((s, row) => s + row.interest, 0));
    return { emi, totalPay, totalInt, schedule };
  }, [calcP, calcR, calcN]);

  const activeLoans = useMemo(() => loans.filter((l) => !l.isClosed), [loans]);
  const totalOutstanding = useMemo(
    () => activeLoans.reduce((s, l) => s + getLoanStats(l).outstandingPrincipal, 0),
    [activeLoans]
  );
  const totalMonthlyEmi = useMemo(
    () => activeLoans.reduce((s, l) => s + (l.monthlyEmi || 0), 0),
    [activeLoans]
  );
  const totalInterestPaid = useMemo(
    () => loans.reduce((s, l) => s + getLoanStats(l).totalPaidInterest, 0),
    [loans]
  );

  const openAdd = () => {
    setEditing(null);
    setType('હોમ લોન');
    setLenderName('');
    setLoanName('');
    setAccountNumber('');
    setPrincipalAmount('');
    setInterestRate('');
    setStartDate(getTodayIST());
    setTenureMonths('');
    setMonthlyEmi('');
    setEmiDay('5');
    setPaidManual('0');
    setUseManualOut(false);
    setManualOutAmt('');
    setDefaultAccountId(accounts.find((a) => a.type === 'બેંક ખાતું')?.id ?? accounts[0]?.id ?? '');
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (l: Loan) => {
    setEditing(l);
    setType(l.type);
    setLenderName(l.lenderName);
    setLoanName(l.loanName);
    setAccountNumber(l.accountNumber ?? '');
    setPrincipalAmount(l.principalAmount != null ? String(l.principalAmount) : '');
    setInterestRate(l.interestRate != null ? String(l.interestRate) : '');
    setStartDate(l.startDate);
    setTenureMonths(l.tenureMonths != null ? String(l.tenureMonths) : '');
    setMonthlyEmi(l.monthlyEmi != null ? String(l.monthlyEmi) : '');
    setEmiDay(String(l.emiDay || 5));
    setPaidManual(String(l.paidInstallmentsManual || 0));
    setUseManualOut(Boolean(l.useManualOutstanding));
    setManualOutAmt(l.outstandingPrincipalManual != null ? String(l.outstandingPrincipalManual) : '');
    setDefaultAccountId(l.defaultAccountId ?? accounts[0]?.id ?? '');
    setNote(l.note ?? '');
    setModalOpen(true);
  };

  const autoCalcFormEmi = () => {
    const p = parseFloat(principalAmount);
    const r = parseFloat(interestRate) || 0;
    const n = parseInt(tenureMonths, 10);
    if (p > 0 && n > 0) {
      setMonthlyEmi(String(calculateEMI(p, r, n)));
    }
  };

  const handleSaveLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = principalAmount.trim() === '' ? null : parseFloat(principalAmount);
    const r = interestRate.trim() === '' ? null : parseFloat(interestRate);
    const n = tenureMonths.trim() === '' ? null : parseInt(tenureMonths, 10);
    const emi = monthlyEmi.trim() === '' ? null : parseFloat(monthlyEmi);
    const now = new Date().toISOString();

    await db.loans.put({
      id: editing?.id ?? generateUid('loan'),
      code: editing?.code ?? generateDocCode('LN', startDate, loans.map((l) => l.code)),
      type,
      lenderName: lenderName.trim(),
      loanName: loanName.trim() || type,
      accountNumber: accountNumber.trim() || undefined,
      principalAmount: p,
      interestRate: r,
      startDate,
      tenureMonths: n,
      monthlyEmi: emi,
      emiDay: Math.max(1, Math.min(31, parseInt(emiDay, 10) || 5)),
      totalInstallments: n,
      paidInstallmentsManual: Math.max(0, parseInt(paidManual, 10) || 0),
      useManualOutstanding: useManualOut,
      outstandingPrincipalManual: manualOutAmt.trim() === '' ? null : parseFloat(manualOutAmt),
      defaultAccountId,
      isClosed: editing?.isClosed ?? false,
      closedDate: editing?.closedDate,
      emiPayments: editing?.emiPayments ?? [],
      note: note.trim() || undefined,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    });
    showToast(editing ? 'લોન વિગત અપડેટ થઈ.' : 'નવી લોન ઉમેરાઈ.');
    setModalOpen(false);
  };

  const openEmiModal = (loan: Loan, prepay: boolean) => {
    const st = getLoanStats(loan);
    setEmiLoan(loan);
    setEmiIsPrepay(prepay);
    setEmiDate(getTodayIST());
    const emiAmt = prepay ? '' : loan.monthlyEmi ? String(loan.monthlyEmi) : '';
    setEmiAmount(emiAmt);
    if (!prepay && loan.monthlyEmi && loan.interestRate != null && st.outstandingPrincipal > 0) {
      const interest = roundMoney((st.outstandingPrincipal * loan.interestRate) / 12 / 100);
      const principal = roundMoney(Math.max(0, loan.monthlyEmi - interest));
      setEmiInterest(String(interest));
      setEmiPrincipal(String(principal));
    } else {
      setEmiInterest(prepay ? '0' : '');
      setEmiPrincipal(emiAmt);
    }
    setEmiMethod('બેંક');
    setEmiAccountId(loan.defaultAccountId ?? accounts.find((a) => a.type === 'બેંક ખાતું')?.id ?? accounts[0]?.id ?? '');
    setEmiNote('');
  };

  const handleRecordEmi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emiLoan) return;
    const amt = parseFloat(emiAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const pr = emiIsPrepay
      ? roundMoney(amt)
      : emiPrincipal.trim() !== ''
        ? roundMoney(parseFloat(emiPrincipal) || 0)
        : roundMoney(amt);
    const intr = emiIsPrepay
      ? 0
      : emiInterest.trim() !== ''
        ? roundMoney(parseFloat(emiInterest) || 0)
        : 0;

    const st = getLoanStats(emiLoan);
    const nextPayments = [
      ...(emiLoan.emiPayments || []),
      {
        id: generateUid('emi'),
        emiNumber: emiIsPrepay ? 0 : st.paidInstallments + 1,
        isPrepayment: emiIsPrepay,
        date: emiDate,
        amount: roundMoney(amt),
        principalComponent: pr,
        interestComponent: intr,
        paymentMethod: emiMethod,
        accountId: emiAccountId || accounts[0]?.id || 'acc-bank-1',
        note: emiNote.trim() || undefined,
      },
    ];

    const updatedLoan: Loan = {
      ...emiLoan,
      emiPayments: nextPayments,
      updatedAt: new Date().toISOString(),
    };
    await db.loans.put(updatedLoan);
    showToast(
      emiIsPrepay
        ? 'લોન પ્રી-પેમેન્ટ નોંધાયું.'
        : 'EMI ચુકવણી નોંધાઈ અને માસિક રોકડ ખર્ચમાં આપમેળે ગણાઈ (ડુપ્લિકેટ વગર).'
    );
    setEmiLoan(null);
  };

  const toggleCloseLoan = async (loan: Loan) => {
    const nextClosed = !loan.isClosed;
    await db.loans.update(loan.id, {
      isClosed: nextClosed,
      closedDate: nextClosed ? getTodayIST() : undefined,
      updatedAt: new Date().toISOString(),
    });
    showToast(nextClosed ? 'લોન બંધ તરીકે માર્ક થઈ.' : 'લોન ફરીથી સક્રિય કરાઈ.');
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-block">
          <h2>લોન અને EMI વ્યવસ્થાપન</h2>
          <p>EMI ચુકવણી આપમેળે માસિક ખર્ચમાં ડુપ્લિકેટ વગર ગણાય છે</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} /> લોન ઉમેરો
          </button>
        </div>
      </div>

      <div className="kpi-grid cols-4">
        <StatCard label="સક્રિય લોન" value={String(activeLoans.length)} tone="blue" icon={<Landmark size={16} />} />
        <StatCard label="કુલ બાકી મૂળ રકમ" value={formatINR(totalOutstanding, masked)} valueTone={totalOutstanding > 0 ? 'rose' : 'default'} tone="rose" icon={<Landmark size={16} />} />
        <StatCard label="કુલ માસિક EMI" value={formatINR(totalMonthlyEmi, masked)} tone="amber" icon={<Calculator size={16} />} />
        <StatCard label="કુલ ચૂકવેલ વ્યાજ" value={formatINR(totalInterestPaid, masked)} tone="gold" icon={<CheckCircle2 size={16} />} />
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'loans' ? 'is-active' : ''}`} onClick={() => setTab('loans')}>
          મારી લોન ({loans.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'calculator' ? 'is-active' : ''}`} onClick={() => setTab('calculator')}>
          EMI કેલ્ક્યુલેટર
        </button>
      </div>

      {tab === 'loans' && (
        <div className="list-stack">
          {loans.length === 0 ? (
            <div className="card">
              <EmptyState
                title="કોઈ લોન નોંધાયેલી નથી"
                description="તમારી વાસ્તવિક બેંક/ફાઇનાન્સ લોનની વિગતો જાતે દાખલ કરો."
                actionLabel="લોન ઉમેરો"
                onAction={openAdd}
              />
            </div>
          ) : (
            loans.map((loan) => {
              const st = getLoanStats(loan);
              const pct =
                loan.principalAmount && loan.principalAmount > 0
                  ? Math.min(100, Math.max(0, ((loan.principalAmount - st.outstandingPrincipal) / loan.principalAmount) * 100))
                  : 0;
              return (
                <div key={loan.id} className="card">
                  <div className="card-header">
                    <div>
                      <h3 className="card-title">
                        {loan.loanName}
                        <span className={`badge ${loan.isClosed ? 'badge-emerald' : 'badge-blue'}`}>
                          {loan.isClosed ? 'બંધ' : loan.type}
                        </span>
                      </h3>
                      <p className="card-subtitle">
                        {loan.lenderName || 'બેંક/કંપની નામ બાકી'} • {loan.code}
                        {loan.accountNumber ? ` • ખાતા નં: ${loan.accountNumber}` : ''}
                      </p>
                    </div>
                    <div className="row-actions">
                      {!loan.isClosed && (
                        <>
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => openEmiModal(loan, false)}>
                            EMI ચુકવો
                          </button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEmiModal(loan, true)}>
                            પ્રી-પેમેન્ટ
                          </button>
                        </>
                      )}
                      {loan.principalAmount && loan.tenureMonths && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setScheduleLoan(loan)}>
                          <TableProperties size={14} /> શેડ્યૂલ
                        </button>
                      )}
                      <button type="button" className="icon-btn-sm" onClick={() => openEdit(loan)} aria-label="ફેરફાર">
                        <Edit2 size={14} />
                      </button>
                      <button type="button" className="icon-btn-sm danger" onClick={() => setDeleteTarget(loan)} aria-label="કાઢી નાખો">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="summary-strip">
                    <div className="card-surface" style={{ padding: 10 }}>
                      <div className="stat-label">મૂળ રકમ</div>
                      <div className="font-mono-num" style={{ fontWeight: 700 }}>{loan.principalAmount ? formatINR(loan.principalAmount, masked) : '—'}</div>
                    </div>
                    <div className="card-surface" style={{ padding: 10 }}>
                      <div className="stat-label">માસિક EMI (દિવસ {loan.emiDay})</div>
                      <div className="font-mono-num" style={{ fontWeight: 700 }}>{loan.monthlyEmi ? formatINR(loan.monthlyEmi, masked) : '—'}</div>
                    </div>
                    <div className="card-surface" style={{ padding: 10 }}>
                      <div className="stat-label">હપ્તા (ચૂકવેલ / કુલ)</div>
                      <div className="font-mono-num" style={{ fontWeight: 700 }}>
                        {st.paidInstallments} / {st.totalInstallments || '—'} (બાકી: {st.remainingInstallments})
                      </div>
                    </div>
                    <div className="card-surface" style={{ padding: 10 }}>
                      <div className="stat-label">બાકી મૂળ રકમ</div>
                      <div className="font-mono-num text-rose" style={{ fontWeight: 700 }}>{formatINR(st.outstandingPrincipal, masked)}</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                      <span className="text-muted">ચુકવણી પ્રગતિ • વ્યાજ દર: {loan.interestRate != null ? `${loan.interestRate}%` : '—'}</span>
                      <span style={{ fontWeight: 600 }}>{pct.toFixed(1)}%</span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill emerald" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <span className="text-muted" style={{ fontSize: 12 }}>
                      ચૂકવેલ મૂળ: {formatINR(st.totalPaidPrincipal, masked)} • વ્યાજ: {formatINR(st.totalPaidInterest, masked)} • પ્રી-પેમેન્ટ: {formatINR(st.totalPrepayments, masked)}
                    </span>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggleCloseLoan(loan)}>
                      {loan.isClosed ? 'લોન ફરી ખોલો' : 'લોન બંધ કરો'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'calculator' && (
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 12 }}>વૈકલ્પિક EMI કેલ્ક્યુલેટર</h3>
          <div className="form-grid cols-3" style={{ marginBottom: 16 }}>
            <div className="form-field">
              <label className="form-label">મૂળ લોન રકમ (₹)</label>
              <input type="number" className="input" placeholder="દા.ત. 500000" value={calcP} onChange={(e) => setCalcP(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label">વાર્ષિક વ્યાજ દર (%)</label>
              <input type="number" step="0.01" className="input" placeholder="દા.ત. 8.5" value={calcR} onChange={(e) => setCalcR(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="form-label">મુદત (મહિના)</label>
              <input type="number" className="input" placeholder="દા.ત. 60" value={calcN} onChange={(e) => setCalcN(e.target.value)} />
            </div>
          </div>

          {!calcResult ? (
            <EmptyState title="ગણતરી માટે વિગતો દાખલ કરો" description="રકમ, વ્યાજ દર અને મુદત દાખલ કરતા EMI અને એમોર્ટાઇઝેશન શેડ્યૂલ દેખાશે." />
          ) : (
            <>
              <div className="kpi-grid cols-3" style={{ gridTemplateColumns: undefined }}>
                <StatCard label="માસિક EMI" value={formatINR(calcResult.emi)} valueTone="gold" tone="gold" icon={<Calculator size={16} />} />
                <StatCard label="કુલ વ્યાજ" value={formatINR(calcResult.totalInt)} valueTone="rose" tone="rose" icon={<Landmark size={16} />} />
                <StatCard label="કુલ ચુકવણી" value={formatINR(calcResult.totalPay)} tone="blue" icon={<CheckCircle2 size={16} />} />
              </div>
              <div className="table-wrap" style={{ maxHeight: 360, overflowY: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>હપ્તો</th>
                      <th className="num">શરૂઆતનું બેલેન્સ</th>
                      <th className="num">EMI</th>
                      <th className="num">મૂળ</th>
                      <th className="num">વ્યાજ</th>
                      <th className="num">બાકી બેલેન્સ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calcResult.schedule.map((row) => (
                      <tr key={row.installment}>
                        <td>#{row.installment}</td>
                        <td className="num">{formatINR(row.openingBalance)}</td>
                        <td className="num">{formatINR(row.emi)}</td>
                        <td className="num text-emerald">{formatINR(row.principal)}</td>
                        <td className="num text-rose">{formatINR(row.interest)}</td>
                        <td className="num">{formatINR(row.closingBalance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Add/Edit Loan Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'લોનમાં ફેરફાર કરો' : 'નવી લોન ઉમેરો'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>રદ કરો</button>
            <button type="submit" form="loan-form" className="btn btn-primary">સેવ કરો</button>
          </>
        }
      >
        <form id="loan-form" onSubmit={handleSaveLoan} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">લોનનો પ્રકાર</label>
            <select className="select" value={type} onChange={(e) => setType(e.target.value as LoanType)}>
              {LOAN_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">બેંક / ફાઇનાન્સ કંપની</label>
            <input className="input" value={lenderName} onChange={(e) => setLenderName(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">લોનનું નામ</label>
            <input className="input" value={loanName} onChange={(e) => setLoanName(e.target.value)} placeholder="ખાલી હોય તો પ્રકાર રહેશે" />
          </div>
          <div className="form-field">
            <label className="form-label">લોન ખાતા નંબર</label>
            <input className="input" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">મૂળ લોન રકમ (₹)</label>
            <input type="number" step="0.01" min="0" className="input" value={principalAmount} onChange={(e) => setPrincipalAmount(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">વાર્ષિક વ્યાજ દર (%)</label>
            <input type="number" step="0.01" min="0" className="input" value={interestRate} onChange={(e) => setInterestRate(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">લોન શરૂ થયાની તારીખ</label>
            <input type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">લોનની મુદત (મહિના)</label>
            <input type="number" min="1" className="input" value={tenureMonths} onChange={(e) => setTenureMonths(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">માસિક EMI (₹)</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input type="number" step="0.01" min="0" className="input" value={monthlyEmi} onChange={(e) => setMonthlyEmi(e.target.value)} />
              <button type="button" className="btn btn-secondary btn-sm" onClick={autoCalcFormEmi} title="EMI ગણો">
                <Calculator size={15} />
              </button>
            </div>
          </div>
          <div className="form-field">
            <label className="form-label">EMI તારીખ (મહિનાનો દિવસ)</label>
            <input type="number" min="1" max="31" className="input" value={emiDay} onChange={(e) => setEmiDay(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">પહેલાથી ચૂકવેલ હપ્તાની સંખ્યા</label>
            <input type="number" min="0" className="input" value={paidManual} onChange={(e) => setPaidManual(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">ડિફોલ્ટ ખાતું</label>
            <select className="select" value={defaultAccountId} onChange={(e) => setDefaultAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field span-full">
            <label className="checkbox-row">
              <input type="checkbox" checked={useManualOut} onChange={(e) => setUseManualOut(e.target.checked)} />
              <span>બેંક સ્ટેટમેન્ટ મુજબ બાકી મૂળ રકમ જાતે સુધારો</span>
            </label>
          </div>
          {useManualOut && (
            <div className="form-field">
              <label className="form-label">મેન્યુઅલ બાકી મૂળ રકમ (₹)</label>
              <input type="number" step="0.01" min="0" className="input" value={manualOutAmt} onChange={(e) => setManualOutAmt(e.target.value)} />
            </div>
          )}
          <div className="form-field span-full">
            <label className="form-label">નોંધ</label>
            <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </form>
      </Modal>

      {/* EMI Payment Modal */}
      <Modal
        open={Boolean(emiLoan)}
        onClose={() => setEmiLoan(null)}
        title={emiIsPrepay ? `લોન પ્રી-પેમેન્ટ: ${emiLoan?.loanName}` : `EMI ચુકવણી: ${emiLoan?.loanName}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setEmiLoan(null)}>રદ કરો</button>
            <button type="submit" form="emi-pay-form" className="btn btn-primary">ચુકવણી નોંધો</button>
          </>
        }
      >
        <form id="emi-pay-form" onSubmit={handleRecordEmi} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">તારીખ</label>
            <input type="date" className="input" value={emiDate} onChange={(e) => setEmiDate(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">કુલ રકમ (₹) <span className="req">*</span></label>
            <input type="number" step="0.01" min="0.01" className="input" value={emiAmount} onChange={(e) => setEmiAmount(e.target.value)} required />
          </div>
          {!emiIsPrepay && (
            <>
              <div className="form-field">
                <label className="form-label">મૂળ રકમ ભાગ (₹)</label>
                <input type="number" step="0.01" min="0" className="input" value={emiPrincipal} onChange={(e) => setEmiPrincipal(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="form-label">વ્યાજ ભાગ (₹)</label>
                <input type="number" step="0.01" min="0" className="input" value={emiInterest} onChange={(e) => setEmiInterest(e.target.value)} />
              </div>
            </>
          )}
          <div className="form-field">
            <label className="form-label">ચુકવણી પદ્ધતિ</label>
            <select className="select" value={emiMethod} onChange={(e) => setEmiMethod(e.target.value as PaymentMethod)}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">ખાતું</label>
            <select className="select" value={emiAccountId} onChange={(e) => setEmiAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field span-full">
            <label className="form-label">નોંધ</label>
            <input className="input" value={emiNote} onChange={(e) => setEmiNote(e.target.value)} />
          </div>
        </form>
      </Modal>

      {/* Amortization Schedule Modal */}
      <Modal
        open={Boolean(scheduleLoan)}
        onClose={() => setScheduleLoan(null)}
        title={`એમોર્ટાઇઝેશન શેડ્યૂલ: ${scheduleLoan?.loanName ?? ''}`}
        size="lg"
      >
        {scheduleLoan && scheduleLoan.principalAmount && scheduleLoan.tenureMonths && (
          <>
            <p className="text-muted" style={{ marginTop: 0, fontSize: 12.5 }}>
              શરૂઆત: {formatDateDDMMYYYY(scheduleLoan.startDate)} • વ્યાજ દર: {scheduleLoan.interestRate ?? 0}% • મુદત: {scheduleLoan.tenureMonths} મહિના
            </p>
            <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>હપ્તો</th>
                    <th className="num">શરૂઆત</th>
                    <th className="num">EMI</th>
                    <th className="num">મૂળ</th>
                    <th className="num">વ્યાજ</th>
                    <th className="num">બાકી</th>
                  </tr>
                </thead>
                <tbody>
                  {buildAmortizationSchedule(
                    scheduleLoan.principalAmount,
                    scheduleLoan.interestRate || 0,
                    scheduleLoan.tenureMonths,
                    scheduleLoan.monthlyEmi || undefined
                  ).map((row) => (
                    <tr key={row.installment}>
                      <td>#{row.installment}</td>
                      <td className="num">{formatINR(row.openingBalance, masked)}</td>
                      <td className="num">{formatINR(row.emi, masked)}</td>
                      <td className="num text-emerald">{formatINR(row.principal, masked)}</td>
                      <td className="num text-rose">{formatINR(row.interest, masked)}</td>
                      <td className="num">{formatINR(row.closingBalance, masked)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="લોન કાઢી નાખો"
        message={`શું તમે "${deleteTarget?.loanName}" અને તેના EMI ઇતિહાસને કાઢી નાખવા માંગો છો?`}
        confirmLabel="કાઢી નાખો"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await db.loans.delete(deleteTarget.id);
            showToast('લોન કાઢી નાખી.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
