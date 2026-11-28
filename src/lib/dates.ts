export const RD_TIMEZONE = 'America/Santo_Domingo';

const SHORT_DAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;
const MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

const rdDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: RD_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function getTodayRD(now: Date = new Date()): string {
  return rdDateFormatter.format(now);
}

export function parseDateISO(dateISO: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateISO.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function addDaysISO(dateISO: string, days: number): string {
  const { year, month, day } = parseDateISO(dateISO);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utc.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function compareDatesISO(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function enumerateDatesISO(startISO: string, endISO: string): string[] {
  if (startISO > endISO) return [];
  const result: string[] = [];
  let current = startISO;
  while (current <= endISO) {
    result.push(current);
    current = addDaysISO(current, 1);
  }
  return result;
}

export function formatShortDayES(dateISO: string): string {
  const { year, month, day } = parseDateISO(dateISO);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return `${SHORT_DAYS_ES[dow]} ${day}`;
}

export function formatMonthYearES(year: number, monthIndex0: number): string {
  return `${MONTHS_ES[monthIndex0]} ${year}`;
}

export function getMonthGridDates(year: number, monthIndex0: number): Array<string | null> {
  const firstDayDow = new Date(Date.UTC(year, monthIndex0, 1)).getUTCDay(); // 0=Sun..6=Sat
  const leadingBlanks = (firstDayDow + 6) % 7; // Monday-first: Mon=0..Sun=6
  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();

  const cells: Array<string | null> = Array(leadingBlanks).fill(null);
  const monthStr = String(monthIndex0 + 1).padStart(2, '0');
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${year}-${monthStr}-${String(d).padStart(2, '0')}`);
  }
  return cells;
}
