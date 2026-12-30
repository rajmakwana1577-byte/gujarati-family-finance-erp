import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit2,
  Plus,
  Repeat,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from '../components/Common/ConfirmModal';
import { EmptyState } from '../components/Common/EmptyState';
import { Modal } from '../components/Common/Modal';
import { StatCard } from '../components/Common/StatCard';
import { useApp } from '../context/AppContext';
import { db } from '../db/database';
import { INCOME_CATEGORIES, PAYMENT_METHODS } from '../db/defaults';
import type { IncomeEntry, IncomeTemplate, PaymentMethod } from '../types/finance';
import {
  clampDay,
  formatDateDDMMYYYY,
  formatINR,
  formatMonthGujarati,
  getTodayIST,
} from '../utils/format';
import { generateDocCode, generateUid } from '../utils/id';

export const IncomePage: React.FC = () => {
  const {
    incomes,
    incomeTemplates,
    categories,
    accounts,
    familyMembers,
    activeMonth,
    setActiveMonth,
    settings,
    showToast,
  } = useApp();

  const masked = settings.hideBalances;
  const incomeSources = useMemo(() => categories.filter((c) => c.type === 'income'), [categories]);

  const [tab, setTab] = useState<'entries' | 'sources' | 'templates'>('entries');
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'received' | 'expected'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<IncomeEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<IncomeEntry | null>(null);

  // Entry form state — amounts & member names blank by default
  const [sourceId, setSourceId] = useState('');
  const [category, setCategory] = useState(INCOME_CATEGORIES[0]);
  const [memberName, setMemberName] = useState('');
  const [date, setDate] = useState(getTodayIST());
  const [month, setMonth] = useState(activeMonth);
  const [expectedAmount, setExpectedAmount] = useState('');
  const [receivedAmount, setReceivedAmount] = useState('');
  const [isReceived, setIsReceived] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('બેંક');
  const [accountId, setAccountId] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  // Source management
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [editingSourceId, setEditingSourceId] = useState<string | null>(null);
  const [sourceNameInput, setSourceNameInput] = useState('');

  // Template management
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [tplSourceId, setTplSourceId] = useState('');
  const [tplCategory, setTplCategory] = useState(INCOME_CATEGORIES[0]);
  const [tplMember, setTplMember] = useState('');
  const [tplAmount, setTplAmount] = useState('');
  const [tplDay, setTplDay] = useState('1');
  const [tplMethod, setTplMethod] = useState<PaymentMethod>('બેંક');
  const [tplAccountId, setTplAccountId] = useState('');
  const [tplNote, setTplNote] = useState('');

  const filtered = useMemo(() => {
    return incomes
      .filter((i) => i.month === activeMonth)
      .filter((i) => sourceFilter === 'all' || i.sourceId === sourceFilter)
      .filter((i) =>
        statusFilter === 'all' ? true : statusFilter === 'received' ? i.isReceived : !i.isReceived
      )
      .filter((i) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          i.sourceName.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q) ||
          i.memberName.toLowerCase().includes(q) ||
          i.code.toLowerCase().includes(q) ||
          (i.note ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [incomes, activeMonth, sourceFilter, statusFilter, search]);

  const totalReceived = useMemo(
    () => filtered.filter((i) => i.isReceived).reduce((s, i) => s + (i.receivedAmount || 0), 0),
    [filtered]
  );
  const totalExpected = useMemo(
    () => filtered.reduce((s, i) => s + (i.expectedAmount ?? 0), 0),
    [filtered]
  );
  const pendingExpected = useMemo(
    () => filtered.filter((i) => !i.isReceived).reduce((s, i) => s + (i.expectedAmount ?? 0), 0),
    [filtered]
  );

  const openAdd = () => {
    setEditing(null);
    setSourceId(incomeSources[0]?.id ?? '');
    setCategory(INCOME_CATEGORIES[0]);
    setMemberName('');
    setDate(getTodayIST());
    setMonth(activeMonth);
    setExpectedAmount('');
    setReceivedAmount('');
    setIsReceived(false);
    setPaymentMethod('બેંક');
    setAccountId(accounts.find((a) => a.type === 'બેંક ખાતું')?.id ?? accounts[0]?.id ?? '');
    setReference('');
    setNote('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (item: IncomeEntry) => {
    setEditing(item);
    setSourceId(item.sourceId);
    setCategory(item.category);
    setMemberName(item.memberName);
    setDate(item.date);
    setMonth(item.month);
    setExpectedAmount(item.expectedAmount !== null ? String(item.expectedAmount) : '');
    setReceivedAmount(item.receivedAmount !== null ? String(item.receivedAmount) : '');
    setIsReceived(item.isReceived);
    setPaymentMethod(item.paymentMethod);
    setAccountId(item.accountId);
    setReference(item.reference ?? '');
    setNote(item.note ?? '');
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const exp = expectedAmount.trim() === '' ? null : parseFloat(expectedAmount);
    const rec = receivedAmount.trim() === '' ? null : parseFloat(receivedAmount);

    if (exp !== null && (!Number.isFinite(exp) || exp < 0)) {
      setFormError('માન્ય અપેક્ષિત આવક દાખલ કરો.');
      return;
    }
    if (isReceived && (rec === null || !Number.isFinite(rec) || rec <= 0)) {
      setFormError('મળેલ આવકની માન્ય રકમ (0 થી વધુ) દાખલ કરો.');
      return;
    }
    if (!isReceived && exp === null && rec === null) {
      setFormError('કૃપા કરીને અપેક્ષિત અથવા મળેલ રકમ દાખલ કરો.');
      return;
    }

    const src = incomeSources.find((s) => s.id === sourceId);
    const now = new Date().toISOString();
    const entry: IncomeEntry = {
      id: editing?.id ?? generateUid('inc'),
      code: editing?.code ?? generateDocCode('INC', date, incomes.map((i) => i.code)),
      sourceId: src?.id ?? sourceId,
      sourceName: src?.name ?? editing?.sourceName ?? 'અન્ય આવક',
      category,
      memberName: memberName.trim(),
      date,
      month: month || date.slice(0, 7),
      expectedAmount: exp,
      receivedAmount: isReceived ? rec : null,
      isReceived,
      paymentMethod,
      accountId: accountId || accounts[0]?.id || 'acc-bank-1',
      reference: reference.trim() || undefined,
      note: note.trim() || undefined,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };

    await db.incomes.put(entry);
    showToast(editing ? 'આવકની વિગત અપડેટ થઈ.' : 'આવક સફળતાપૂર્વક નોંધાઈ.');
    setModalOpen(false);
  };

  const markAsReceived = async (item: IncomeEntry) => {
    const amt = item.receivedAmount ?? item.expectedAmount ?? 0;
    if (amt <= 0) {
      openEdit({ ...item, isReceived: true });
      return;
    }
    await db.incomes.update(item.id, {
      isReceived: true,
      receivedAmount: amt,
      updatedAt: new Date().toISOString(),
    });
    showToast(`"${item.sourceName}" મળેલ આવક તરીકે નોંધાઈ.`);
  };

  const handleSaveSource = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = sourceNameInput.trim();
    if (!name) return;
    if (editingSourceId) {
      await db.categories.update(editingSourceId, { name });
      // Keep historical entries synchronized with renamed source label
      const matching = incomes.filter((i) => i.sourceId === editingSourceId);
      for (const m of matching) {
        await db.incomes.update(m.id, { sourceName: name });
      }
      showToast('આવક સ્ત્રોતનું નામ બદલાઈ ગયું.');
    } else {
      await db.categories.put({
        id: generateUid('inc-src'),
        type: 'income',
        name,
        isDefault: false,
        sortOrder: incomeSources.length + 1,
      });
      showToast('નવો આવક સ્ત્રોત ઉમેરાયો.');
    }
    setSourceModalOpen(false);
    setEditingSourceId(null);
    setSourceNameInput('');
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    const src = incomeSources.find((s) => s.id === tplSourceId) ?? incomeSources[0];
    if (!src) return;
    const tpl: IncomeTemplate = {
      id: generateUid('itpl'),
      sourceId: src.id,
      sourceName: src.name,
      category: tplCategory,
      memberName: tplMember.trim(),
      expectedAmount: tplAmount.trim() === '' ? null : parseFloat(tplAmount),
      paymentMethod: tplMethod,
      accountId: tplAccountId || accounts[0]?.id || 'acc-bank-1',
      dayOfMonth: Math.max(1, Math.min(31, parseInt(tplDay, 10) || 1)),
      note: tplNote.trim() || undefined,
      active: true,
    };
    await db.incomeTemplates.put(tpl);
    showToast('રિકરિંગ પગાર ટેમ્પલેટ સેવ થયું.');
    setTplModalOpen(false);
  };

  const generateFromTemplates = async () => {
    const active = incomeTemplates.filter((t) => t.active);
    if (!active.length) {
      showToast('કોઈ સક્રિય ટેમ્પલેટ નથી.', 'info');
      return;
    }
    const [y, m] = activeMonth.split('-').map(Number);
    let created = 0;
    const codes = incomes.map((i) => i.code);
    for (const t of active) {
      const exists = incomes.some((i) => i.templateId === t.id && i.month === activeMonth);
      if (exists) continue;
      const d = clampDay(y, m, t.dayOfMonth);
      const code = generateDocCode('INC', d, codes);
      codes.push(code);
      const now = new Date().toISOString();
      await db.incomes.put({
        id: generateUid('inc'),
        code,
        sourceId: t.sourceId,
        sourceName: t.sourceName,
        category: t.category,
        memberName: t.memberName,
        date: d,
        month: activeMonth,
        expectedAmount: t.expectedAmount,
        receivedAmount: null,
        isReceived: false, // NEVER auto-count expected as received!
        paymentMethod: t.paymentMethod,
        accountId: t.accountId,
        note: t.note,
        isRecurring: true,
        recurringDay: t.dayOfMonth,
        templateId: t.id,
        createdAt: now,
        updatedAt: now,
      });
      created += 1;
    }
    showToast(
      created > 0
        ? `${created} અપેક્ષિત આવક એન્ટ્રી ઉમેરાઈ (મળેલ તરીકે માર્ક કરો).`
        : 'આ મહિના માટે બધા ટેમ્પલેટ પહેલેથી ઉમેરાયેલા છે.',
      created > 0 ? 'success' : 'info'
    );
  };

  const accName = (id: string) => accounts.find((a) => a.id === id)?.name ?? 'ખાતું';

  return (
    <div>
      <div className="page-header">
        <div className="page-title-block">
          <h2>આવક વ્યવસ્થાપન</h2>
          <p>પગાર, વ્યવસાય અને અન્ય આવકનો અપેક્ષિત વિરુદ્ધ ખરેખર મળેલ હિસાબ</p>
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
            <Plus size={16} /> આવક ઉમેરો
          </button>
        </div>
      </div>

      <div className="kpi-grid cols-4">
        <StatCard
          label="ખરેખર મળેલ આવક"
          value={formatINR(totalReceived, masked)}
          valueTone="emerald"
          tone="emerald"
          icon={<CheckCircle2 size={16} />}
          hint="ખાતા બેલેન્સમાં ગણાય છે"
        />
        <StatCard
          label="કુલ અપેક્ષિત આવક"
          value={formatINR(totalExpected, masked)}
          tone="blue"
          icon={<Clock size={16} />}
          hint={formatMonthGujarati(activeMonth)}
        />
        <StatCard
          label="મળવાની બાકી આવક"
          value={formatINR(pendingExpected, masked)}
          valueTone="gold"
          tone="amber"
          icon={<Clock size={16} />}
          hint="બેલેન્સમાં ગણાતી નથી"
        />
        <StatCard
          label="કુલ આવક સ્ત્રોત"
          value={String(incomeSources.length)}
          tone="gold"
          icon={<Repeat size={16} />}
        />
      </div>

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'entries' ? 'is-active' : ''}`} onClick={() => setTab('entries')}>
          આવકની એન્ટ્રીઓ
        </button>
        <button type="button" className={`tab-btn ${tab === 'sources' ? 'is-active' : ''}`} onClick={() => setTab('sources')}>
          આવક સ્ત્રોત ({incomeSources.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'templates' ? 'is-active' : ''}`} onClick={() => setTab('templates')}>
          રિકરિંગ પગાર ટેમ્પલેટ ({incomeTemplates.length})
        </button>
      </div>

      {tab === 'entries' && (
        <>
          <div className="filter-bar">
            <div className="search-box">
              <Search size={16} />
              <input
                className="input"
                placeholder="સ્ત્રોત, સભ્ય, ID અથવા નોંધ શોધો..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select className="select" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
              <option value="all">બધા સ્ત્રોત</option>
              {incomeSources.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              className="select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'received' | 'expected')}
            >
              <option value="all">બધી સ્થિતિ</option>
              <option value="received">મળેલ આવક</option>
              <option value="expected">અપેક્ષિત (બાકી)</option>
            </select>
          </div>

          <div className="card">
            {filtered.length === 0 ? (
              <EmptyState
                title="આ મહિને કોઈ આવકની એન્ટ્રી નથી"
                description="અપેક્ષિત કે મળેલ આવક ઉમેરો. અપેક્ષિત આવક જ્યાં સુધી 'મળેલ' તરીકે માર્ક ન થાય ત્યાં સુધી બેલેન્સમાં ઉમેરાશે નહીં."
                actionLabel="આવક ઉમેરો"
                onAction={openAdd}
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>ID / તારીખ</th>
                      <th>સ્ત્રોત / કેટેગરી</th>
                      <th>સભ્ય</th>
                      <th>ખાતું / પદ્ધતિ</th>
                      <th className="num">અપેક્ષિત</th>
                      <th className="num">મળેલ રકમ</th>
                      <th>સ્થિતિ</th>
                      <th className="actions-cell">ક્રિયા</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{item.code}</div>
                          <div className="text-muted" style={{ fontSize: 11.5 }}>{formatDateDDMMYYYY(item.date)}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{item.sourceName}</div>
                          <div className="text-muted" style={{ fontSize: 11.5 }}>{item.category}</div>
                        </td>
                        <td>{item.memberName || '—'}</td>
                        <td>
                          <div>{accName(item.accountId)}</div>
                          <div className="text-muted" style={{ fontSize: 11.5 }}>{item.paymentMethod}</div>
                        </td>
                        <td className="num">{item.expectedAmount !== null ? formatINR(item.expectedAmount, masked) : '—'}</td>
                        <td className="num text-emerald" style={{ fontWeight: 700 }}>
                          {item.isReceived && item.receivedAmount !== null ? formatINR(item.receivedAmount, masked) : '—'}
                        </td>
                        <td>
                          {item.isReceived ? (
                            <span className="badge badge-emerald">મળેલ</span>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => markAsReceived(item)}
                            >
                              મળેલ માર્ક કરો
                            </button>
                          )}
                        </td>
                        <td className="actions-cell">
                          <div className="row-actions">
                            <button type="button" className="icon-btn-sm" onClick={() => openEdit(item)} aria-label="ફેરફાર">
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn-sm danger"
                              onClick={() => setDeleteTarget(item)}
                              aria-label="કાઢી નાખો"
                            >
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
        </>
      )}

      {tab === 'sources' && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">આવકના સ્ત્રોત (નામ બદલી કે ઉમેરી શકાય)</h3>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingSourceId(null);
                setSourceNameInput('');
                setSourceModalOpen(true);
              }}
            >
              <Plus size={14} /> નવો સ્ત્રોત
            </button>
          </div>
          <div className="list-stack">
            {incomeSources.map((src) => {
              const total = incomes
                .filter((i) => i.sourceId === src.id && i.isReceived)
                .reduce((s, i) => s + (i.receivedAmount || 0), 0);
              return (
                <div key={src.id} className="list-row">
                  <div className="list-row-left">
                    <div className="list-row-title">{src.name}</div>
                    <div className="list-row-meta">કુલ મળેલ: {formatINR(total, masked)}</div>
                  </div>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setEditingSourceId(src.id);
                        setSourceNameInput(src.name);
                        setSourceModalOpen(true);
                      }}
                    >
                      <Edit2 size={13} /> નામ બદલો
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'templates' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">માસિક રિકરિંગ પગાર ટેમ્પલેટ</h3>
              <p className="card-subtitle">બટન દબાવવાથી માત્ર 'અપેક્ષિત' એન્ટ્રી બનશે — મળેલ તરીકે જાતે પુષ્ટિ કરવી પડશે.</p>
            </div>
            <div className="page-actions">
              <button type="button" className="btn btn-secondary btn-sm" onClick={generateFromTemplates}>
                <Repeat size={14} /> {formatMonthGujarati(activeMonth, true)} માં બનાવો
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setTplSourceId(incomeSources[0]?.id ?? '');
                  setTplCategory(INCOME_CATEGORIES[0]);
                  setTplMember('');
                  setTplAmount('');
                  setTplDay('1');
                  setTplAccountId(accounts.find((a) => a.type === 'બેંક ખાતું')?.id ?? accounts[0]?.id ?? '');
                  setTplNote('');
                  setTplModalOpen(true);
                }}
              >
                <Plus size={14} /> ટેમ્પલેટ ઉમેરો
              </button>
            </div>
          </div>

          {incomeTemplates.length === 0 ? (
            <EmptyState
              title="કોઈ રિકરિંગ ટેમ્પલેટ નથી"
              description="નિયમિત પગાર અથવા ભાડાની આવક માટે ટેમ્પલેટ બનાવો."
            />
          ) : (
            <div className="list-stack">
              {incomeTemplates.map((t) => (
                <div key={t.id} className="list-row">
                  <div className="list-row-left">
                    <div className="list-row-title">{t.sourceName} — {t.category}</div>
                    <div className="list-row-meta">
                      દર મહિને {t.dayOfMonth} તારીખ • {t.memberName || 'સભ્ય નક્કી નથી'} • {accName(t.accountId)}
                    </div>
                  </div>
                  <div className="row-actions">
                    <span className="font-mono-num" style={{ fontWeight: 700, marginRight: 8 }}>
                      {t.expectedAmount ? formatINR(t.expectedAmount, masked) : 'રકમ બાકી'}
                    </span>
                    <button
                      type="button"
                      className="icon-btn-sm danger"
                      onClick={async () => {
                        await db.incomeTemplates.delete(t.id);
                        showToast('ટેમ્પલેટ દૂર કરાયું.');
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

      {/* Add/Edit Income Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'આવકમાં ફેરફાર કરો' : 'નવી આવક ઉમેરો'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              રદ કરો
            </button>
            <button type="submit" form="income-form" className="btn btn-primary">
              સેવ કરો
            </button>
          </>
        }
      >
        <form id="income-form" onSubmit={handleSave} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">આવકનો સ્ત્રોત</label>
            <select className="select" value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
              {incomeSources.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">આવકનો પ્રકાર</label>
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              {INCOME_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">કમાણી કરનાર સભ્યનું નામ</label>
            <input
              className="input"
              list="member-options-inc"
              placeholder="સભ્યનું નામ (ખાલી રાખી શકાય)"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
            />
            <datalist id="member-options-inc">
              {familyMembers.map((m) => (
                <option key={m.id} value={m.name} />
              ))}
            </datalist>
          </div>

          <div className="form-field">
            <label className="form-label">આવકની તારીખ</label>
            <input
              type="date"
              className="input"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (e.target.value) setMonth(e.target.value.slice(0, 7));
              }}
              required
            />
          </div>

          <div className="form-field">
            <label className="form-label">આવકનો મહિનો</label>
            <input type="month" className="input" value={month} onChange={(e) => setMonth(e.target.value)} required />
          </div>

          <div className="form-field">
            <label className="form-label">અપેક્ષિત આવક (₹)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              className="input"
              placeholder="દા.ત. ખાલી રાખી શકાય"
              value={expectedAmount}
              onChange={(e) => setExpectedAmount(e.target.value)}
            />
          </div>

          <div className="form-field span-full">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={isReceived}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIsReceived(checked);
                  if (checked && !receivedAmount && expectedAmount) {
                    setReceivedAmount(expectedAmount);
                  }
                }}
              />
              <span>આ આવક ખરેખર મળી ગઈ છે (માત્ર આથી ખાતા બેલેન્સ વધશે)</span>
            </label>
          </div>

          {isReceived && (
            <div className="form-field">
              <label className="form-label">ખરેખર મળેલ આવક (₹) <span className="req">*</span></label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                className="input"
                value={receivedAmount}
                onChange={(e) => setReceivedAmount(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-field">
            <label className="form-label">ચુકવણી પદ્ધતિ</label>
            <select
              className="select"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            >
              {PAYMENT_METHODS.filter((m) => m !== 'ક્રેડિટ કાર્ડ').map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">જમા થયેલ ખાતું</label>
            <select className="select" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">ટ્રાન્ઝેક્શન રેફરન્સ</label>
            <input className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="વૈકલ્પિક" />
          </div>

          <div className="form-field span-full">
            <label className="form-label">નોંધ</label>
            <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="વૈકલ્પિક નોંધ..." />
          </div>

          {formError && <div className="form-error span-full">{formError}</div>}
        </form>
      </Modal>

      {/* Source Modal */}
      <Modal
        open={sourceModalOpen}
        onClose={() => setSourceModalOpen(false)}
        title={editingSourceId ? 'આવક સ્ત્રોતનું નામ બદલો' : 'નવો આવક સ્ત્રોત ઉમેરો'}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setSourceModalOpen(false)}>રદ કરો</button>
            <button type="submit" form="src-form" className="btn btn-primary">સેવ કરો</button>
          </>
        }
      >
        <form id="src-form" onSubmit={handleSaveSource} className="form-field">
          <label className="form-label">સ્ત્રોતનું નામ</label>
          <input
            className="input"
            value={sourceNameInput}
            onChange={(e) => setSourceNameInput(e.target.value)}
            placeholder="દા.ત. દુકાન ભાડું આવક"
            required
            autoFocus
          />
        </form>
      </Modal>

      {/* Template Modal */}
      <Modal
        open={tplModalOpen}
        onClose={() => setTplModalOpen(false)}
        title="રિકરિંગ પગાર ટેમ્પલેટ ઉમેરો"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setTplModalOpen(false)}>રદ કરો</button>
            <button type="submit" form="tpl-inc-form" className="btn btn-primary">સેવ કરો</button>
          </>
        }
      >
        <form id="tpl-inc-form" onSubmit={handleSaveTemplate} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">આવકનો સ્ત્રોત</label>
            <select className="select" value={tplSourceId} onChange={(e) => setTplSourceId(e.target.value)}>
              {incomeSources.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">કેટેગરી</label>
            <select className="select" value={tplCategory} onChange={(e) => setTplCategory(e.target.value)}>
              {INCOME_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">સભ્યનું નામ</label>
            <input className="input" value={tplMember} onChange={(e) => setTplMember(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">અપેક્ષિત રકમ (₹)</label>
            <input type="number" step="0.01" min="0" className="input" value={tplAmount} onChange={(e) => setTplAmount(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">મહિનાની તારીખ (1-31)</label>
            <input type="number" min="1" max="31" className="input" value={tplDay} onChange={(e) => setTplDay(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">ખાતું</label>
            <select className="select" value={tplAccountId} onChange={(e) => setTplAccountId(e.target.value)}>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">પદ્ધતિ</label>
            <select className="select" value={tplMethod} onChange={(e) => setTplMethod(e.target.value as PaymentMethod)}>
              {PAYMENT_METHODS.filter((m) => m !== 'ક્રેડિટ કાર્ડ').map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label">નોંધ</label>
            <input className="input" value={tplNote} onChange={(e) => setTplNote(e.target.value)} />
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="આવકની એન્ટ્રી કાઢી નાખો"
        message={`શું તમે ખરેખર "${deleteTarget?.sourceName}" (${deleteTarget?.code}) ની એન્ટ્રી કાઢી નાખવા માંગો છો?`}
        confirmLabel="કાઢી નાખો"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await db.incomes.delete(deleteTarget.id);
            showToast('આવકની એન્ટ્રી કાઢી નાખી.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
