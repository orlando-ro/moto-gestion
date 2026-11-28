import { describe, expect, it } from 'vitest';
import { computeAssignmentLedger, formatRD, previewPayment } from './ledger';

const baseAssignment = {
  id: 'a1',
  startDate: '2026-11-23', // Mon
  endDate: null,
  dailyRate: 300,
};

describe('ledger engine', () => {
  it('formats RD$ integers with comma separators', () => {
    expect(formatRD(1200)).toBe('RD$1,200');
    expect(formatRD(0)).toBe('RD$0');
  });

  it('computes overdue days up to today and allocates RD$900 FIFO in preview', () => {
    // Nov 23..28 = 6 days = RD$1,800 owed
    const ledger = computeAssignmentLedger({
      assignment: baseAssignment,
      payments: [],
      excusedDays: [],
      today: '2026-11-28',
    });
    expect(ledger.status).toBe('overdue');
    expect(ledger.owedAmount).toBe(1800);
    expect(ledger.unpaidDaysCount).toBe(6);
    expect(ledger.todayCovered).toBe(false);

    const preview = previewPayment({
      assignment: baseAssignment,
      payments: [],
      excusedDays: [],
      today: '2026-11-28',
      candidateAmount: 900,
    });
    expect(preview.newlyPaidDates).toEqual(['2026-11-23', '2026-11-24', '2026-11-25']);
    expect(preview.stillUnpaidDates).toEqual(['2026-11-26', '2026-11-27', '2026-11-28']);
    expect(preview.todayCovered).toBe(false);
    expect(preview.resultingOwedAmount).toBe(900);
    expect(preview.summaryText).toContain('Lun 23');
    expect(preview.summaryText).toContain('Todavía debe');
  });

  it('shows up-to-date preview when payment covers today exactly', () => {
    const preview = previewPayment({
      assignment: baseAssignment,
      payments: [{ amount: 900, voided: false }],
      excusedDays: [],
      today: '2026-11-28',
      candidateAmount: 900,
    });
    expect(preview.newlyPaidDates).toEqual(['2026-11-26', '2026-11-27', '2026-11-28']);
    expect(preview.stillUnpaidDates).toEqual([]);
    expect(preview.todayCovered).toBe(true);
    expect(preview.resultingOwedAmount).toBe(0);
    expect(preview.summaryText).toContain('Queda al día');
  });

  it('handles partial payment (RD$450) leaving RD$150 credit on next day', () => {
    const ledger = computeAssignmentLedger({
      assignment: baseAssignment,
      payments: [{ amount: 450, voided: false }],
      excusedDays: [],
      today: '2026-11-25', // 3 days = 900
    });
    expect(ledger.days['2026-11-23'].status).toBe('paid');
    expect(ledger.days['2026-11-24'].status).toBe('partial');
    expect(ledger.days['2026-11-24'].paidAmount).toBe(150);
    expect(ledger.days['2026-11-24'].owedAmount).toBe(150);
    expect(ledger.days['2026-11-25'].status).toBe('unpaid');
    expect(ledger.owedAmount).toBe(450);
  });

  it('shifts prior payment forward when an already-paid day is retroactively excused', () => {
    const ledger = computeAssignmentLedger({
      assignment: baseAssignment,
      payments: [{ amount: 600, voided: false }],
      excusedDays: [{ date: '2026-11-23', reason: 'Taller' }],
      today: '2026-11-25',
    });
    expect(ledger.days['2026-11-23'].status).toBe('excused');
    expect(ledger.days['2026-11-23'].excuseReason).toBe('Taller');
    expect(ledger.days['2026-11-24'].status).toBe('paid');
    expect(ledger.days['2026-11-25'].status).toBe('paid');
    expect(ledger.status).toBe('current');
    expect(ledger.owedAmount).toBe(0);
    expect(ledger.todayCovered).toBe(true);
  });

  it('excludes voided payments and supports advance payments into future days', () => {
    const ledger = computeAssignmentLedger({
      assignment: baseAssignment,
      payments: [
        { amount: 900, voided: true },
        { amount: 1200, voided: false },
      ],
      excusedDays: [],
      today: '2026-11-25', // 3 days = 900 -> 300 ahead
    });
    expect(ledger.status).toBe('ahead');
    expect(ledger.creditAmount).toBe(300);
    expect(ledger.advanceDaysCount).toBe(1);
    expect(ledger.days['2026-11-26'].status).toBe('paid');
  });

  it('stops accruing after endDate and preserves remaining debt for ended assignments', () => {
    const ledger = computeAssignmentLedger({
      assignment: { ...baseAssignment, endDate: '2026-11-25', dailyRate: 400 },
      payments: [{ amount: 400, voided: false }],
      excusedDays: [],
      today: '2026-11-28',
    });
    expect(ledger.totalChargedUpToToday).toBe(1200); // 3 days * 400
    expect(ledger.owedAmount).toBe(800);
    expect(ledger.days['2026-11-26']).toBeUndefined();
  });

  it('handles future startDate without overdue balance', () => {
    const ledger = computeAssignmentLedger({
      assignment: { ...baseAssignment, startDate: '2026-11-30' },
      payments: [],
      excusedDays: [],
      today: '2026-11-28',
    });
    expect(ledger.owedAmount).toBe(0);
    expect(ledger.status).toBe('current');
  });
});
