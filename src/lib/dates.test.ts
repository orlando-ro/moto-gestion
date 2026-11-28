import { describe, expect, it } from 'vitest';
import { addDaysISO, enumerateDatesISO, formatShortDayES, getMonthGridDates, getTodayRD } from './dates';

describe('dates (America/Santo_Domingo)', () => {
  it('returns DR local date even after 8 PM when UTC is next day', () => {
    const lateNightDR = new Date('2026-11-29T03:30:00Z'); // 11:30 PM on Nov 28 in DR
    expect(getTodayRD(lateNightDR)).toBe('2026-11-28');
  });

  it('adds days across month and leap-year boundaries', () => {
    expect(addDaysISO('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDaysISO('2026-11-30', 1)).toBe('2026-12-01');
  });

  it('enumerates inclusive date ranges and returns empty when start > end', () => {
    expect(enumerateDatesISO('2026-11-26', '2026-11-28')).toEqual([
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
    ]);
    expect(enumerateDatesISO('2026-11-29', '2026-11-28')).toEqual([]);
  });

  it('formats short Spanish day labels', () => {
    expect(formatShortDayES('2026-11-28')).toBe('Sáb 28');
  });

  it('builds a Monday-first 7-column month grid', () => {
    // Nov 2026 starts on Sunday (index 6 in Mon-first grid) and has 30 days
    const grid = getMonthGridDates(2026, 10);
    expect(grid.slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(grid[6]).toBe('2026-11-01');
    expect(grid[grid.length - 1]).toBe('2026-11-30');
    expect(grid.filter(Boolean)).toHaveLength(30);
  });
});
