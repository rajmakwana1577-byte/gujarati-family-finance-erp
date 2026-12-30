import React, { useMemo, useRef, useState } from 'react';
import {
  FileDown,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  buildAccountLedger,
  calculateDashboardMetrics,
  calculateMonthlyMetrics,
  getAccountSummaries,
  getBillDueAmount,
  getBillRemainingAmount,
  getBillStatus,
  getInvestmentStats,
  getLoanStats,
  getSavingsGoalStats,
} from '../utils/calculations';
import {
  exportElementToGujaratiPDF,
  exportToCSV,
  exportToExcel,
} from '../utils/exportUtils';
import {
  formatDateDDMMYYYY,
  formatINR,
  formatMonthGujarati,
  formatPercent,
  getFinancialYearLabel,
  getMonthsInYear,
  getTodayIST,
  getYearRangeDates,
  isDateInRange,
  roundMoney,
} from '../utils/format';

type ReportType =
  | 'daily'
  | 'weekly'
  | 'monthly-pl'
  | 'annual'
  | 'category'
  | 'income-source'
  | 'member'
  | 'loans'
  | 'pending-bills'
  | 'savings'
  | 'investments'
  | 'ledger'
  | 'yoy';

const REPORT_TYPES: Array<{ id: ReportType; label: string }> = [
  { id: 'daily', label: 'રોજિંદો ખર્ચ રિપોર્ટ' },
  { id: 'weekly', label: 'સાપ્તાહિક ખર્ચ રિપોર્ટ' },
  { id: 'monthly-pl', label: 'માસિક આવક-ખર્ચ રિપોર્ટ' },
  { id: 'annual', label: 'વાર્ષિક નાણાકીય રિપોર્ટ' },
  { id: 'category', label: 'કેટેગરી પ્રમાણે ખર્ચ' },
  { id: 'income-source', label: 'આવકના સ્ત્રોત પ્રમાણે' },
  { id: 'member', label: 'સભ્ય પ્રમાણે ખર્ચ' },
  { id: 'loans', label: 'EMI અને લોન રિપોર્ટ' },
  { id: 'pending-bills', label: 'બાકી બિલ રિપોર્ટ' },
  { id: 'savings', label: 'બચત રિપોર્ટ' },
  { id: 'investments', label: 'રોકાણ રિપોર્ટ' },
  { id: 'ledger', label: 'બેંક અને રોકડ ખાતાવહી' },
  { id: 'yoy', label: 'વર્ષ પ્રમાણે સરખામણી' },
];

export const ReportsPage: React.FC = () => {
  const {
    settings,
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
    showToast,
  } = useApp();

  const reportRef = useRef<HTMLDivElement | null>(null);
  const [reportType, setReportType] = useState<ReportType>('monthly-pl');
  const [yearMode, setYearMode] = useState<'financial' | 'calendar'>(settings.yearMode);
  const [yearStart, setYearStart] = useState<number>(settings.financialYearStart);
  const [dateFrom, setDateFrom] = useState<string>(getYearRangeDates(settings.financialYearStart, settings.yearMode).start);
  const [dateTo, setDateTo] = useState<string>(getYearRangeDates(settings.financialYearStart, settings.yearMode).end);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [exportingPdf, setExportingPdf] = useState(false);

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

  const handleYearChange = (nextYear: number, nextMode: 'financial' | 'calendar') => {
    setYearStart(nextYear);
    setYearMode(nextMode);
    const range = getYearRangeDates(nextYear, nextMode);
    setDateFrom(range.start);
    setDateTo(range.end);
  };

  // Build tabular report payload uniformly for UI, PDF, Print, Excel & CSV!
  const report = useMemo(() => {
    const title = REPORT_TYPES.find((r) => r.id === reportType)?.label ?? 'રિપોર્ટ';
    let headers: string[] = [];
    let rows: Array<Array<string | number>> = [];
    let summaryLine = '';

    const applySearch = (rawRows: Array<Array<string | number>>) => {
      const q = search.trim().toLowerCase();
      const filtered = q
        ? rawRows.filter((r) => r.some((cell) => String(cell).toLowerCase().includes(q)))
        : rawRows;
      return sortDir === 'asc' ? filtered : [...filtered].reverse();
    };

    if (reportType === 'daily') {
      headers = ['તારીખ', 'ID', 'કેટેગરી', 'વસ્તુ', 'પદ્ધતિ', 'સભ્ય', 'રકમ (₹)'];
      const items = dailyExpenses
        .filter((e) => isDateInRange(e.date, dateFrom, dateTo))
        .filter((e) => categoryFilter === 'all' || e.category === categoryFilter)
        .sort((a, b) => a.date.localeCompare(b.date));
      const total = roundMoney(items.reduce((s, e) => s + e.totalAmount, 0));
      rows = applySearch(
        items.map((e) => [
          formatDateDDMMYYYY(e.date),
          e.code,
          e.category,
          e.itemName,
          e.paymentMethod,
          e.memberName || '—',
          e.totalAmount,
        ])
      );
      summaryLine = `કુલ રોજિંદો ખર્ચ: ${formatINR(total)} (${items.length} એન્ટ્રી)`;
    } else if (reportType === 'weekly') {
      headers = ['અઠવાડિયું (શરૂઆત તારીખ)', 'એન્ટ્રી સંખ્યા', 'કુલ ખર્ચ (₹)'];
      const buckets = new Map<string, { count: number; total: number }>();
      for (const e of dailyExpenses.filter((x) => isDateInRange(x.date, dateFrom, dateTo))) {
        const dt = new Date(e.date + 'T00:00:00');
        const day = dt.getDay();
        const diff = day === 0 ? -6 : 1 - day;
        dt.setDate(dt.getDate() + diff);
        const wk = dt.toISOString().slice(0, 10);
        const cur = buckets.get(wk) ?? { count: 0, total: 0 };
        cur.count += 1;
        cur.total = roundMoney(cur.total + e.totalAmount);
        buckets.set(wk, cur);
      }
      const list = Array.from(buckets.entries()).sort((a, b) => a[0].localeCompare(b[0]));
      const total = roundMoney(list.reduce((s, [, v]) => s + v.total, 0));
      rows = applySearch(list.map(([wk, v]) => [formatDateDDMMYYYY(wk), v.count, v.total]));
      summaryLine = `કુલ સાપ્તાહિક રોજિંદો ખર્ચ: ${formatINR(total)}`;
    } else if (reportType === 'monthly-pl') {
      headers = ['મહિનો', 'મળેલ આવક (₹)', 'રોજિંદો ખર્ચ (₹)', 'માસિક બિલ (₹)', 'વાર્ષિક ખર્ચ (₹)', 'EMI (₹)', 'કુલ ખર્ચ (₹)', 'બચત (₹)', 'બચત %'];
      const months = getMonthsInYear(yearStart, yearMode);
      const list = months.map((m) => calculateMonthlyMetrics(dataset, m));
      rows = list.map((m) => [
        formatMonthGujarati(m.month),
        m.receivedIncome,
        m.dailyExpense,
        m.monthlyBillPaid,
        m.annualExpensePaid,
        m.emiPaid,
        m.totalCashExpense,
        m.netSurplus,
        `${m.savingsRate.toFixed(1)}%`,
      ]);
      const tInc = roundMoney(list.reduce((s, m) => s + m.receivedIncome, 0));
      const tExp = roundMoney(list.reduce((s, m) => s + m.totalCashExpense, 0));
      summaryLine = `કુલ આવક: ${formatINR(tInc)} • કુલ ખર્ચ: ${formatINR(tExp)} • ચોખ્ખી બચત: ${formatINR(tInc - tExp)}`;
    } else if (reportType === 'annual') {
      const m = calculateDashboardMetrics(dataset, `${yearStart}-04`, yearStart, yearMode);
      headers = ['વિગત', 'રકમ (₹)'];
      rows = [
        ['કુલ મળેલ આવક', m.yearlyReceivedIncome],
        ['કુલ ચૂકવેલ ખર્ચ (રોકડ પ્રવાહ)', m.yearlyCashExpense],
        ['ચોખ્ખી વાર્ષિક બચત / વધારો', roundMoney(m.yearlyReceivedIncome - m.yearlyCashExpense)],
        ['વાર્ષિક ખર્ચ (ખરેખર ચૂકવેલ)', m.yearlyAnnualExpensePaid],
        ['વાર્ષિક આયોજન જોગવાઈ (અલગ)', m.yearlyProvisionAnnual],
        ['રોકડ બેલેન્સ', m.totalCashBalance],
        ['બેંક બેલેન્સ', m.totalBankBalance],
        ['UPI બેલેન્સ', m.totalUpiBalance],
        ['કુલ બચત', m.totalSavingsBalance],
        ['કુલ બાકી લોન', m.totalOutstandingLoans],
        ['કુલ રોકાણ (રોકેલ)', m.totalInvestmentsInvested],
        ['કુલ રોકાણ (હાલની કિંમત)', m.totalInvestmentsCurrent],
      ];
      summaryLine = `સમયગાળો: ${getFinancialYearLabel(yearStart, yearMode)}`;
    } else if (reportType === 'category') {
      headers = ['કેટેગરી', 'કુલ ખર્ચ (₹)', 'ટકાવારી (%)'];
      const map = new Map<string, number>();
      const add = (c: string, amt: number) => {
        if (amt > 0) map.set(c, roundMoney((map.get(c) || 0) + amt));
      };
      dailyExpenses.filter((e) => isDateInRange(e.date, dateFrom, dateTo)).forEach((e) => add(e.category, e.totalAmount));
      monthlyBills.filter((b) => !b.linkedLoanId).forEach((b) => (b.payments || []).filter((p) => isDateInRange(p.date, dateFrom, dateTo)).forEach((p) => add(b.category, p.amount)));
      annualExpenses.forEach((a) => (a.payments || []).filter((p) => isDateInRange(p.date, dateFrom, dateTo)).forEach((p) => add(a.category, p.amount)));
      loans.forEach((l) => (l.emiPayments || []).filter((p) => isDateInRange(p.date, dateFrom, dateTo)).forEach((p) => add('લોન EMI', p.amount)));
      const total = roundMoney(Array.from(map.values()).reduce((s, v) => s + v, 0));
      const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
      rows = applySearch(
        sorted.map(([cat, val]) => [cat, val, total > 0 ? `${((val / total) * 100).toFixed(1)}%` : '0%'])
      );
      summaryLine = `કુલ ખર્ચ: ${formatINR(total)}`;
    } else if (reportType === 'income-source') {
      headers = ['આવકનો સ્ત્રોત', 'એન્ટ્રી સંખ્યા', 'અપેક્ષિત (₹)', 'ખરેખર મળેલ (₹)'];
      const map = new Map<string, { count: number; exp: number; rec: number }>();
      for (const i of incomes.filter((x) => isDateInRange(x.date, dateFrom, dateTo))) {
        const cur = map.get(i.sourceName) ?? { count: 0, exp: 0, rec: 0 };
        cur.count += 1;
        cur.exp = roundMoney(cur.exp + (i.expectedAmount || 0));
        if (i.isReceived) cur.rec = roundMoney(cur.rec + (i.receivedAmount || 0));
        map.set(i.sourceName, cur);
      }
      const list = Array.from(map.entries());
      const totalRec = roundMoney(list.reduce((s, [, v]) => s + v.rec, 0));
      rows = applySearch(list.map(([src, v]) => [src, v.count, v.exp, v.rec]));
      summaryLine = `કુલ મળેલ આવક: ${formatINR(totalRec)}`;
    } else if (reportType === 'member') {
      headers = ['સભ્યનું નામ', 'મળેલ આવક (₹)', 'રોજિંદો ખર્ચ (₹)', 'માસિક બિલ (₹)', 'કુલ ખર્ચ (₹)'];
      const map = new Map<string, { inc: number; daily: number; bill: number }>();
      const ensure = (n: string) => {
        const k = n.trim() || 'અનામી / સામાન્ય';
        if (!map.has(k)) map.set(k, { inc: 0, daily: 0, bill: 0 });
        return map.get(k)!;
      };
      incomes.filter((i) => i.isReceived && isDateInRange(i.date, dateFrom, dateTo)).forEach((i) => {
        ensure(i.memberName).inc = roundMoney(ensure(i.memberName).inc + (i.receivedAmount || 0));
      });
      dailyExpenses.filter((e) => isDateInRange(e.date, dateFrom, dateTo)).forEach((e) => {
        ensure(e.memberName || '').daily = roundMoney(ensure(e.memberName || '').daily + e.totalAmount);
      });
      monthlyBills.filter((b) => !b.linkedLoanId && isDateInRange(b.billDate, dateFrom, dateTo)).forEach((b) => {
        ensure(b.memberName || '').bill = roundMoney(ensure(b.memberName || '').bill + (b.paidAmount || 0));
      });
      rows = applySearch(
        Array.from(map.entries()).map(([m, v]) => [m, v.inc, v.daily, v.bill, roundMoney(v.daily + v.bill)])
      );
      summaryLine = `કુલ સભ્યો/જૂથો: ${rows.length}`;
    } else if (reportType === 'loans') {
      headers = ['લોન', 'બેંક/કંપની', 'મૂળ રકમ (₹)', 'વ્યાજ દર', 'EMI (₹)', 'ચૂકવેલ/કુલ હપ્તા', 'બાકી મૂળ (₹)', 'સ્થિતિ'];
      rows = loans.map((l) => {
        const st = getLoanStats(l);
        return [
          l.loanName,
          l.lenderName || '—',
          l.principalAmount || 0,
          l.interestRate != null ? `${l.interestRate}%` : '—',
          l.monthlyEmi || 0,
          `${st.paidInstallments} / ${st.totalInstallments || '—'}`,
          st.outstandingPrincipal,
          l.isClosed ? 'બંધ' : 'સક્રિય',
        ];
      });
      const totalOut = roundMoney(loans.filter((l) => !l.isClosed).reduce((s, l) => s + getLoanStats(l).outstandingPrincipal, 0));
      summaryLine = `કુલ બાકી લોન: ${formatINR(totalOut)}`;
    } else if (reportType === 'pending-bills') {
      headers = ['બિલ', 'કેટેગરી', 'નિયત તારીખ', 'કુલ રકમ (₹)', 'ચૂકવેલ (₹)', 'બાકી (₹)', 'સ્થિતિ'];
      const pending = monthlyBills
        .filter((b) => getBillRemainingAmount(b) > 0)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      rows = applySearch(
        pending.map((b) => [
          b.name,
          b.category,
          formatDateDDMMYYYY(b.dueDate),
          getBillDueAmount(b),
          b.paidAmount || 0,
          getBillRemainingAmount(b),
          getBillStatus(b),
        ])
      );
      const totalPend = roundMoney(pending.reduce((s, b) => s + getBillRemainingAmount(b), 0));
      summaryLine = `કુલ બાકી બિલ: ${formatINR(totalPend)} (${pending.length} બિલ)`;
    } else if (reportType === 'savings') {
      headers = ['લક્ષ્યાંક', 'પ્રકાર', 'લક્ષ્ય રકમ (₹)', 'હાલની બચત (₹)', 'બાકી (₹)', 'પ્રગતિ %'];
      rows = savingsGoals.map((g) => {
        const st = getSavingsGoalStats(g);
        return [g.name, g.category, st.target, st.currentSaved, st.remaining, formatPercent(st.progressPercent)];
      });
      const tSaved = roundMoney(savingsGoals.reduce((s, g) => s + getSavingsGoalStats(g).currentSaved, 0));
      summaryLine = `કુલ લક્ષ્યાંક બચત: ${formatINR(tSaved)}`;
    } else if (reportType === 'investments') {
      headers = ['રોકાણ', 'પ્રકાર', 'રોકેલ રકમ (₹)', 'હાલની કિંમત (₹)', 'નફો / નુકસાન (₹)', 'વ્યાજ/ડિવિડન્ડ (₹)'];
      rows = investments.map((inv) => {
        const st = getInvestmentStats(inv);
        return [inv.name, inv.type, st.invested, st.hasCurrentValue ? st.current : st.invested, st.gainLoss, st.totalIncomeReceived];
      });
      const tInv = roundMoney(investments.reduce((s, i) => s + (i.investedAmount || 0), 0));
      summaryLine = `કુલ રોકાણ કરેલ રકમ: ${formatINR(tInv)}`;
    } else if (reportType === 'ledger') {
      headers = ['તારીખ', 'પ્રકાર', 'ખાતું', 'વિગત', 'જમા (₹)', 'ઉપાડ (₹)'];
      const entries = buildAccountLedger(dataset).filter((e) => isDateInRange(e.date, dateFrom, dateTo));
      rows = applySearch(
        entries.map((e) => [
          formatDateDDMMYYYY(e.date),
          e.typeLabel,
          e.accountName,
          e.title,
          e.credit,
          e.debit,
        ])
      );
      const sumAcc = getAccountSummaries(dataset);
      summaryLine = `કુલ ખાતા: ${sumAcc.length} • વ્યવહારો: ${entries.length}`;
    } else {
      // YoY comparison (3 years)
      headers = ['વર્ષ', 'મળેલ આવક (₹)', 'કુલ ખર્ચ (₹)', 'ચોખ્ખી બચત (₹)', 'બચત %'];
      const yrs = [yearStart - 2, yearStart - 1, yearStart];
      rows = yrs.map((yr) => {
        const ms = getMonthsInYear(yr, yearMode).map((m) => calculateMonthlyMetrics(dataset, m));
        const inc = roundMoney(ms.reduce((s, m) => s + m.receivedIncome, 0));
        const exp = roundMoney(ms.reduce((s, m) => s + m.totalCashExpense, 0));
        const sav = roundMoney(inc - exp);
        return [getFinancialYearLabel(yr, yearMode), inc, exp, sav, inc > 0 ? `${((sav / inc) * 100).toFixed(1)}%` : '0%'];
      });
      summaryLine = 'છેલ્લા 3 વર્ષની સરખામણી';
    }

    return { title, headers, rows, summaryLine };
  }, [reportType, dataset, dailyExpenses, monthlyBills, annualExpenses, loans, savingsGoals, investments, incomes, dateFrom, dateTo, categoryFilter, search, sortDir, yearStart, yearMode]);

  const dailyCategoryOptions = useMemo(() => {
    const s = new Set(dailyExpenses.map((e) => e.category));
    return Array.from(s);
  }, [dailyExpenses]);

  const handleExportCSV = () => {
    exportToCSV(report.headers, report.rows, `${reportType}-${getTodayIST()}.csv`);
    showToast('CSV ફાઇલ ડાઉનલોડ થઈ.');
  };

  const handleExportExcel = () => {
    exportToExcel(
      [{ name: report.title, headers: report.headers, rows: report.rows }],
      `Family-Finance-${reportType}-${getTodayIST()}.xlsx`
    );
    showToast('Excel (.xlsx) ફાઇલ ડાઉનલોડ થઈ.');
  };

  const handleExportPDF = async () => {
    if (!reportRef.current) return;
    setExportingPdf(true);
    try {
      await exportElementToGujaratiPDF(
        reportRef.current,
        `Family-Finance-${reportType}-${getTodayIST()}.pdf`
      );
      showToast('ગુજરાતી A4 PDF ડાઉનલોડ થઈ.');
    } catch {
      showToast('PDF બનાવવામાં મુશ્કેલી આવી. કૃપા કરીને "પ્રિન્ટ / Save PDF" વાપરો.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const curYr = new Date().getFullYear();
  const yrOptions = [curYr - 4, curYr - 3, curYr - 2, curYr - 1, curYr, curYr + 1];

  return (
    <div>
      <div className="page-header no-print">
        <div className="page-title-block">
          <h2>રિપોર્ટ અને વિશ્લેષણ</h2>
          <p>ગુજરાતી A4 PDF, પ્રિન્ટ, Excel (.xlsx) અને CSV નિકાસ</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCSV}>
            <FileText size={14} /> CSV
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportExcel}>
            <FileSpreadsheet size={14} /> Excel
          </button>
          <button type="button" className="btn btn-gold btn-sm" onClick={handleExportPDF} disabled={exportingPdf}>
            <FileDown size={14} /> {exportingPdf ? 'બની રહ્યું છે...' : 'PDF ડાઉનલોડ'}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handlePrint}>
            <Printer size={14} /> પ્રિન્ટ
          </button>
        </div>
      </div>

      {/* Report Controls */}
      <div className="filter-bar no-print">
        <select className="select" value={reportType} onChange={(e) => setReportType(e.target.value as ReportType)}>
          {REPORT_TYPES.map((r) => (
            <option key={r.id} value={r.id}>{r.label}</option>
          ))}
        </select>

        <select
          className="select"
          value={yearMode}
          onChange={(e) => handleYearChange(yearStart, e.target.value as 'financial' | 'calendar')}
        >
          <option value="financial">નાણાકીય વર્ષ (એપ્રિલ-માર્ચ)</option>
          <option value="calendar">કેલેન્ડર વર્ષ (જાન્યુ-ડિસે)</option>
        </select>

        <select className="select" value={yearStart} onChange={(e) => handleYearChange(Number(e.target.value), yearMode)}>
          {yrOptions.map((y) => (
            <option key={y} value={y}>{getFinancialYearLabel(y, yearMode)}</option>
          ))}
        </select>

        <input type="date" className="input" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="શરૂઆત તારીખ" />
        <input type="date" className="input" value={dateTo} onChange={(e) => setDateTo(e.target.value)} aria-label="અંતિમ તારીખ" />

        {reportType === 'daily' && dailyCategoryOptions.length > 0 && (
          <select className="select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="all">બધી કેટેગરી</option>
            {dailyCategoryOptions.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        )}

        <div className="search-box">
          <Search size={15} />
          <input className="input" placeholder="રિપોર્ટમાં શોધો..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
        >
          ક્રમ: {sortDir === 'desc' ? 'નવું પહેલા' : 'જૂનું પહેલા'}
        </button>
      </div>

      {/* Printable A4 Gujarati Paper */}
      <div ref={reportRef} className="report-paper">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 10,
            paddingBottom: 12,
            borderBottom: '2px solid #0F172A',
            marginBottom: 12,
          }}
        >
          <div>
            <h2 style={{ fontSize: 19, color: '#0F172A' }}>{settings.appName}</h2>
            <div style={{ fontSize: 12.5, color: '#475569' }}>
              {settings.familyName ? `${settings.familyName} • ` : ''}
              {settings.tagline}
            </div>
          </div>
          <div style={{ textAlign: 'right', fontSize: 12, color: '#334155' }}>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#0F172A' }}>{report.title}</div>
            <div>
              {formatDateDDMMYYYY(dateFrom)} થી {formatDateDDMMYYYY(dateTo)}
            </div>
            <div>તૈયાર તારીખ: {formatDateDDMMYYYY(getTodayIST())}</div>
          </div>
        </div>

        {report.summaryLine && (
          <div
            style={{
              padding: '8px 12px',
              background: '#f1f5f9',
              borderRadius: 6,
              fontSize: 12.5,
              fontWeight: 600,
              color: '#0f172a',
              marginBottom: 12,
            }}
          >
            {report.summaryLine}
          </div>
        )}

        {report.rows.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
            પસંદ કરેલ સમયગાળા માટે કોઈ ડેટા મળ્યો નથી.
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                {report.headers.map((h) => (
                  <th key={h} className={h.includes('₹') || h.includes('%') ? 'num' : ''}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.rows.map((r, ri) => (
                <tr key={ri}>
                  {r.map((cell, ci) => {
                    const hdr = report.headers[ci] ?? '';
                    const isMoney = hdr.includes('₹') && typeof cell === 'number';
                    return (
                      <td key={ci} className={hdr.includes('₹') || hdr.includes('%') ? 'num' : ''}>
                        {isMoney ? formatINR(cell) : String(cell)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div
          style={{
            marginTop: 18,
            paddingTop: 10,
            borderTop: '1px solid #cbd5e1',
            fontSize: 10.5,
            color: '#64748b',
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <span>{settings.appName} • IndexedDB સ્થાનિક હિસાબ</span>
          <span>તમામ રકમ ભારતીય રૂપિયા (₹) માં</span>
        </div>
      </div>
    </div>
  );
};
