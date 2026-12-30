import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Trash2, Users } from 'lucide-react';
import { ConfirmModal } from '../components/Common/ConfirmModal';
import { EmptyState } from '../components/Common/EmptyState';
import { Modal } from '../components/Common/Modal';
import { useApp } from '../context/AppContext';
import { db } from '../db/database';
import type { FamilyMember } from '../types/finance';
import { formatINR, roundMoney } from '../utils/format';
import { generateUid } from '../utils/id';

export const FamilyMembersPage: React.FC = () => {
  const { familyMembers, incomes, dailyExpenses, monthlyBills, settings, showToast } = useApp();
  const masked = settings.hideBalances;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FamilyMember | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FamilyMember | null>(null);

  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [incomeSource, setIncomeSource] = useState('');
  const [personalNote, setPersonalNote] = useState('');
  const [note, setNote] = useState('');

  const memberStats = useMemo(() => {
    return familyMembers.map((m) => {
      const mKey = m.name.trim().toLowerCase();
      const inc = roundMoney(
        incomes
          .filter((i) => i.isReceived && (i.memberId === m.id || i.memberName.trim().toLowerCase() === mKey))
          .reduce((s, i) => s + (i.receivedAmount || 0), 0)
      );
      const dailyExp = roundMoney(
        dailyExpenses
          .filter((e) => e.memberId === m.id || (e.memberName ?? '').trim().toLowerCase() === mKey)
          .reduce((s, e) => s + e.totalAmount, 0)
      );
      const billExp = roundMoney(
        monthlyBills
          .filter((b) => !b.linkedLoanId && (b.memberId === m.id || (b.memberName ?? '').trim().toLowerCase() === mKey))
          .reduce((s, b) => s + (b.paidAmount || 0), 0)
      );
      return { member: m, income: inc, expense: roundMoney(dailyExp + billExp) };
    });
  }, [familyMembers, incomes, dailyExpenses, monthlyBills]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setRelation('');
    setIncomeSource('');
    setPersonalNote('');
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (m: FamilyMember) => {
    setEditing(m);
    setName(m.name);
    setRelation(m.relation);
    setIncomeSource(m.defaultIncomeSource ?? '');
    setPersonalNote(m.personalExpenseNote ?? '');
    setNote(m.note ?? '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const now = new Date().toISOString();
    await db.familyMembers.put({
      id: editing?.id ?? generateUid('fam'),
      name: name.trim(),
      relation: relation.trim(),
      defaultIncomeSource: incomeSource.trim() || undefined,
      personalExpenseNote: personalNote.trim() || undefined,
      note: note.trim() || undefined,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    });
    showToast(editing ? 'સભ્યની વિગત અપડેટ થઈ.' : 'નવો સભ્ય ઉમેરાયો.');
    setModalOpen(false);
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-block">
          <h2>પરિવારના સભ્યો</h2>
          <p>સભ્ય પ્રમાણે આવક અને વ્યક્તિગત ખર્ચનો હિસાબ</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            <Plus size={16} /> સભ્ય ઉમેરો
          </button>
        </div>
      </div>

      {familyMembers.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Users size={26} />}
            title="હજુ કોઈ સભ્ય ઉમેરાયો નથી"
            description="અહીં કોઈ નકલી નામો નથી. તમારા પરિવારના સભ્યોની વિગતો જાતે ઉમેરો."
            actionLabel="સભ્ય ઉમેરો"
            onAction={openAdd}
          />
        </div>
      ) : (
        <div className="grid-2">
          {memberStats.map(({ member, income, expense }) => (
            <div key={member.id} className="card">
              <div className="card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className="avatar-circle">{member.name.slice(0, 1)}</div>
                  <div>
                    <h3 className="card-title">{member.name}</h3>
                    <p className="card-subtitle">
                      {member.relation || 'સંબંધ'} {member.defaultIncomeSource ? `• ${member.defaultIncomeSource}` : ''}
                    </p>
                  </div>
                </div>
                <div className="row-actions">
                  <button type="button" className="icon-btn-sm" onClick={() => openEdit(member)}><Edit2 size={14} /></button>
                  <button type="button" className="icon-btn-sm danger" onClick={() => setDeleteTarget(member)}><Trash2 size={14} /></button>
                </div>
              </div>
              <div className="summary-strip" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginBottom: 0 }}>
                <div>
                  <div className="stat-label">મળેલ આવક</div>
                  <div className="font-mono-num text-emerald" style={{ fontWeight: 700 }}>{formatINR(income, masked)}</div>
                </div>
                <div>
                  <div className="stat-label">કુલ ખર્ચ</div>
                  <div className="font-mono-num text-rose" style={{ fontWeight: 700 }}>{formatINR(expense, masked)}</div>
                </div>
                <div>
                  <div className="stat-label">ચોખ્ખો ફાળો</div>
                  <div className={`font-mono-num ${income - expense >= 0 ? 'text-gold' : 'text-rose'}`} style={{ fontWeight: 700 }}>
                    {formatINR(income - expense, masked)}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'સભ્યની વિગત ફેરફાર' : 'નવો સભ્ય ઉમેરો'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>રદ કરો</button>
            <button type="submit" form="fam-form" className="btn btn-primary">સેવ કરો</button>
          </>
        }
      >
        <form id="fam-form" onSubmit={handleSave} className="form-grid cols-2">
          <div className="form-field">
            <label className="form-label">સભ્યનું નામ <span className="req">*</span></label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="form-field">
            <label className="form-label">સંબંધ</label>
            <input className="input" placeholder="દા.ત. સ્વયં, પત્ની, પિતા..." value={relation} onChange={(e) => setRelation(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">આવકનો સ્ત્રોત</label>
            <input className="input" value={incomeSource} onChange={(e) => setIncomeSource(e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label">વ્યક્તિગત ખર્ચ નોંધ</label>
            <input className="input" value={personalNote} onChange={(e) => setPersonalNote(e.target.value)} />
          </div>
          <div className="form-field span-full">
            <label className="form-label">નોંધ</label>
            <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="સભ્ય કાઢી નાખો"
        message={`શું તમે "${deleteTarget?.name}" ને યાદીમાંથી દૂર કરવા માંગો છો?`}
        confirmLabel="કાઢી નાખો"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await db.familyMembers.delete(deleteTarget.id);
            showToast('સભ્ય દૂર કરાયા.');
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
