import React, { useMemo, useState } from 'react';
import { Bell, ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { EmptyState } from '../components/Common/EmptyState';
import { useApp } from '../context/AppContext';
import { GUJARATI_WEEKDAYS_SHORT } from '../db/defaults';
import { getAnnualRemainingAmount, getBillRemainingAmount } from '../utils/calculations';
import {
  addMonths,
  clampDay,
  daysUntil,
  formatDateDDMMYYYY,
  formatINR,
  formatMonthGujarati,
  getDaysInMonth,
  getStartWeekdayOfMonth,
  getTodayIST,
} from '../utils/format';

interface CalendarEvent {
  id: string;
  date: string;
  title: string;
  kind: 'income' | 'emi' | 'bill' | 'annual' | 'goal';
  kindLabel: string;
  amount: number;
  overdue?: boolean;
}

export const CalendarPage: React.FC = () => {
  const {
    incomes,
    incomeTemplates,
    monthlyBills,
    annualExpenses,
    loans,
    savingsGoals,
    activeMonth,
    setActiveMonth,
    settings,
    showToast,
  } = useApp();

  const masked = settings.hideBalances;
  const today = getTodayIST();
  const [selectedDate, setSelectedDate] = useState<string>(today);

  const events = useMemo(() => {
    const list: CalendarEvent[] = [];
    const [y, m] = activeMonth.split('-').map(Number);

    // Salary / Income dates
    for (const i of incomes) {
      if (i.date.startsWith(activeMonth)) {
        list.push({
          id: `inc-${i.id}`,
          date: i.date,
          title: i.sourceName,
          kind: 'income',
          kindLabel: i.isReceived ? 'મળેલ આવક' : 'પગાર / અપેક્ષિત આવક',
          amount: (i.isReceived ? i.receivedAmount : i.expectedAmount) || 0,
        });
      }
    }
    for (const t of incomeTemplates.filter((x) => x.active)) {
      const d = clampDay(y, m, t.dayOfMonth);
      if (!incomes.some((i) => i.templateId === t.id && i.month === activeMonth)) {
        list.push({
          id: `itpl-${t.id}`,
          date: d,
          title: `${t.sourceName} (અપેક્ષિત)`,
          kind: 'income',
          kindLabel: 'પગાર તારીખ',
          amount: t.expectedAmount || 0,
        });
      }
    }

    // EMI dates
    for (const l of loans.filter((x) => !x.isClosed)) {
      const d = clampDay(y, m, l.emiDay || 5);
      const paid = l.emiPayments.some((p) => !p.isPrepayment && p.date.startsWith(activeMonth));
      list.push({
        id: `emi-${l.id}`,
        date: d,
        title: `${l.loanName} EMI${paid ? ' ✓' : ''}`,
        kind: 'emi',
        kindLabel: 'EMI તારીખ',
        amount: l.monthlyEmi || 0,
        overdue: !paid && d < today,
      });
    }

    // Monthly bills
    for (const b of monthlyBills) {
      if (b.dueDate.startsWith(activeMonth)) {
        const rem = getBillRemainingAmount(b);
        list.push({
          id: `bill-${b.id}`,
          date: b.dueDate,
          title: `${b.name}${rem <= 0 ? ' ✓' : ''}`,
          kind: 'bill',
          kindLabel: b.category,
          amount: rem > 0 ? rem : b.paidAmount,
          overdue: rem > 0 && b.dueDate < today,
        });
      }
    }

    // Annual expenses & insurance renewals
    for (const a of annualExpenses) {
      if (a.dueDate.startsWith(activeMonth)) {
        const rem = getAnnualRemainingAmount(a);
        list.push({
          id: `ann-${a.id}`,
          date: a.dueDate,
          title: a.name,
          kind: 'annual',
          kindLabel: a.category,
          amount: rem > 0 ? rem : a.expectedAmount || 0,
          overdue: rem > 0 && a.dueDate < today,
        });
      }
    }

    // Savings goals target date
    for (const g of savingsGoals) {
      if (g.targetDate && g.targetDate.startsWith(activeMonth)) {
        list.push({
          id: `goal-${g.id}`,
          date: g.targetDate,
          title: `${g.name} લક્ષ્યાંક`,
          kind: 'goal',
          kindLabel: 'બચત લક્ષ્યાંક',
          amount: g.targetAmount || 0,
        });
      }
    }

    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [incomes, incomeTemplates, monthlyBills, annualExpenses, loans, savingsGoals, activeMonth, today]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const arr = map.get(ev.date) ?? [];
      arr.push(ev);
      map.set(ev.date, arr);
    }
    return map;
  }, [events]);

  const daysInMonth = getDaysInMonth(activeMonth);
  const startWeekday = getStartWeekdayOfMonth(activeMonth);
  const cells: Array<number | null> = [
    ...Array.from({ length: startWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const selectedEvents = eventsByDate.get(selectedDate) ?? [];
  const upcomingAndOverdue = events.filter((e) => e.overdue || daysUntil(e.date, today) >= 0);

  const handleRequestReminder = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('આ બ્રાઉઝર/ઉપકરણમાં લોકલ નોટિફિકેશન સપોર્ટેડ નથી.', 'info');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification('પરિવાર નાણાં વ્યવસ્થાપન', {
        body: `આ મહિને ${upcomingAndOverdue.length} આગામી / બાકી ઇવેન્ટ છે.`,
      });
      showToast('લોકલ નોટિફિકેશન પરવાનગી મળી ગઈ છે.');
    } else {
      showToast('નોટિફિકેશન પરવાનગી નકારવામાં આવી છે.', 'info');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-block">
          <h2>કેલેન્ડર અને રિમાઇન્ડર</h2>
          <p>પગાર, EMI, બિલ, વીમો રિન્યુઅલ, વાર્ષિક ખર્ચ અને બચત લક્ષ્યાંક</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleRequestReminder}>
            <Bell size={15} /> લોકલ રિમાઇન્ડર
          </button>
        </div>
      </div>

      <div className="callout info">
        <Info size={17} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          બેકગ્રાઉન્ડ પુશ નોટિફિકેશન સર્વર વિના બધા મોબાઇલ બ્રાઉઝરમાં ચાલતા નથી; તેથી એપ ખોલતા જ બધા આગામી અને સમયમર્યાદા વીતેલા બિલ અહીં દેખાય છે.
        </span>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <button type="button" className="icon-btn-sm" onClick={() => setActiveMonth(addMonths(activeMonth, -1))}>
              <ChevronLeft size={16} />
            </button>
            <h3 className="card-title">{formatMonthGujarati(activeMonth)}</h3>
            <button type="button" className="icon-btn-sm" onClick={() => setActiveMonth(addMonths(activeMonth, 1))}>
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="calendar-grid">
            {GUJARATI_WEEKDAYS_SHORT.map((w) => (
              <div key={w} className="calendar-weekday">{w}</div>
            ))}
            {cells.map((day, idx) => {
              if (day === null) return <div key={`empty-${idx}`} className="calendar-day is-empty" />;
              const dStr = `${activeMonth}-${String(day).padStart(2, '0')}`;
              const dayEvents = eventsByDate.get(dStr) ?? [];
              return (
                <button
                  key={dStr}
                  type="button"
                  className={`calendar-day ${dStr === today ? 'is-today' : ''} ${dStr === selectedDate ? 'is-selected' : ''}`}
                  onClick={() => setSelectedDate(dStr)}
                >
                  <span className="calendar-day-num">{day}</span>
                  {dayEvents.length > 0 && (
                    <div className="calendar-dots">
                      {dayEvents.slice(0, 4).map((ev) => (
                        <span key={ev.id} className={`cal-dot ${ev.kind}`} />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12, fontSize: 11.5 }} className="text-muted">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span className="cal-dot income" /> આવક</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span className="cal-dot emi" /> EMI</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span className="cal-dot bill" /> બિલ</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span className="cal-dot annual" /> વાર્ષિક</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><span className="cal-dot goal" /> લક્ષ્યાંક</span>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">પસંદ કરેલ તારીખ: {formatDateDDMMYYYY(selectedDate)}</h3>
          </div>
          {selectedEvents.length === 0 ? (
            <EmptyState title="આ તારીખે કોઈ ઇવેન્ટ નથી" description="અન્ય તારીખ પસંદ કરો અથવા બિલ / EMI ઉમેરો." />
          ) : (
            <div className="list-stack" style={{ marginBottom: 16 }}>
              {selectedEvents.map((ev) => (
                <div key={ev.id} className="list-row">
                  <div className="list-row-left">
                    <div className="list-row-title">{ev.title}</div>
                    <div className="list-row-meta">{ev.kindLabel}</div>
                  </div>
                  <div className="list-row-right">
                    <div className="font-mono-num" style={{ fontWeight: 700 }}>{formatINR(ev.amount, masked)}</div>
                    {ev.overdue && <span className="badge badge-rose">વીતી ગઈ</span>}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="card-header" style={{ marginTop: 12 }}>
            <h3 className="card-title">આગામી અને બાકી ({upcomingAndOverdue.length})</h3>
          </div>
          {upcomingAndOverdue.length === 0 ? (
            <div className="text-muted" style={{ fontSize: 13 }}>આ મહિને કોઈ આગામી કે બાકી રિમાઇન્ડર નથી.</div>
          ) : (
            <div className="list-stack" style={{ maxHeight: 280, overflowY: 'auto' }}>
              {upcomingAndOverdue.map((ev) => (
                <div key={ev.id} className="list-row">
                  <div className="list-row-left">
                    <div className="list-row-title">{ev.title}</div>
                    <div className="list-row-meta">{formatDateDDMMYYYY(ev.date)} • {ev.kindLabel}</div>
                  </div>
                  <div className="list-row-right">
                    <div className="font-mono-num" style={{ fontWeight: 700 }}>{formatINR(ev.amount, masked)}</div>
                    <span className={`badge ${ev.overdue ? 'badge-rose' : 'badge-amber'}`}>
                      {ev.overdue ? 'સમયમર્યાદા વીતી ગઈ' : 'આગામી'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
