import { GUJARATI_MONTHS, GUJARATI_MONTHS_SHORT } from '../db/defaults';
import type { YearMode } from '../types/finance';

export const APP_TIMEZONE = 'Asia/Kolkata';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const inrCompactFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function roundMoney(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function formatINR(amount: number | null | undefined, masked = false, showDecimals = true): string {
  if (masked) return '₹ •••••';
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '₹0';
  const rounded = roundMoney(amount);
  const abs = Math.abs(rounded);
  const formatted = showDecimals && !Number.isInteger(rounded)
    ? inrFormatter.format(abs)
    : inrCompactFormatter.format(abs);
  return `${rounded < 0 ? '-' : ''}₹${formatted}`;
}

export function formatNumberIN(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '0';
  return inrFormatter.format(roundMoney(value));
}

export function formatPercent(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '0%';
  return `${value.toFixed(decimals)}%`;
}

// Current date in Asia/Kolkata as YYYY-MM-DD
export function getTodayIST(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthIST(): string {
  return getTodayIST().slice(0, 7);
}

// Convert YYYY-MM-DD to DD/MM/YYYY
export function formatDateDDMMYYYY(dateStr: string | undefined | null): string {
  if (!dateStr) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!m) return dateStr;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function formatMonthGujarati(monthStr: string, short = false): string {
  const m = /^(\d{4})-(\d{2})$/.exec(monthStr);
  if (!m) return monthStr;
  const idx = parseInt(m[2], 10) - 1;
  const label = short ? GUJARATI_MONTHS_SHORT[idx] : GUJARATI_MONTHS[idx];
  return `${label || m[2]} ${m[1]}`;
}

export function getFinancialYearLabel(startYear: number, mode: YearMode = 'financial'): string {
  if (mode === 'calendar') return `${startYear}`;
  return `FY ${startYear}-${String(startYear + 1).slice(-2)}`;
}

// Returns array of 12 YYYY-MM strings for the selected year
export function getMonthsInYear(startYear: number, mode: YearMode): string[] {
  const months: string[] = [];
  if (mode === 'calendar') {
    for (let m = 1; m <= 12; m++) {
      months.push(`${startYear}-${String(m).padStart(2, '0')}`);
    }
    return months;
  }
  // Indian financial year: April (startYear) to March (startYear + 1)
  for (let m = 4; m <= 12; m++) {
    months.push(`${startYear}-${String(m).padStart(2, '0')}`);
  }
  for (let m = 1; m <= 3; m++) {
    months.push(`${startYear + 1}-${String(m).padStart(2, '0')}`);
  }
  return months;
}

export function getYearRangeDates(startYear: number, mode: YearMode): { start: string; end: string } {
  if (mode === 'calendar') {
    return { start: `${startYear}-01-01`, end: `${startYear}-12-31` };
  }
  return { start: `${startYear}-04-01`, end: `${startYear + 1}-03-31` };
}

export function isDateInRange(dateStr: string, start: string, end: string): boolean {
  if (!dateStr) return false;
  const d = dateStr.slice(0, 10);
  return d >= start && d <= end;
}

export function getMonthDateRange(monthStr: string): { start: string; end: string } {
  const [y, m] = monthStr.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${monthStr}-01`,
    end: `${monthStr}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function getDaysInMonth(monthStr: string): number {
  const [y, m] = monthStr.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function getStartWeekdayOfMonth(monthStr: string): number {
  const [y, m] = monthStr.split('-').map(Number);
  return new Date(y, m - 1, 1).getDay(); // 0 = Sun
}

export function addMonths(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function clampDay(year: number, month: number, day: number): string {
  const lastDay = new Date(year, month, 0).getDate();
  const safeDay = Math.max(1, Math.min(day, lastDay));
  return `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function getWeekStartEnd(dateStr: string): { start: string; end: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay(); // 0=Sun
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const startDt = new Date(dt);
  startDt.setDate(dt.getDate() + diffToMonday);
  const endDt = new Date(startDt);
  endDt.setDate(startDt.getDate() + 6);
  const fmt = (x: Date) =>
    `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  return { start: fmt(startDt), end: fmt(endDt) };
}

export function daysUntil(dateStr: string, fromDate = getTodayIST()): number {
  const [y1, m1, d1] = fromDate.split('-').map(Number);
  const [y2, m2, d2] = dateStr.slice(0, 10).split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

// Simple SHA-256 hash for local app lock PIN (client-side only; limitations documented in UI)
export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`gffe-salt-v1:${pin}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function getFinancialYearStartForDate(dateStr: string): number {
  const [y, m] = dateStr.split('-').map(Number);
  return m >= 4 ? y : y - 1;
}

export function getCSVCell(v: unknown): string {
  const s = String(v ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}
