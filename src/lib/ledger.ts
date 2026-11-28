import type {
  Assignment,
  AssignmentLedger,
  DayCell,
  ExcusedDay,
  Payment,
  PaymentPreview,
} from '../types/domain';
import { addDaysISO, enumerateDatesISO, formatShortDayES } from './dates';

export function formatRD(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = Math.abs(rounded).toLocaleString('en-US');
  return rounded < 0 ? `-RD$${absFormatted}` : `RD$${absFormatted}`;
}

export interface LedgerInput {
  assignment: Pick<Assignment, 'id' | 'startDate' | 'endDate' | 'dailyRate'>;
  payments: Array<Pick<Payment, 'amount' | 'voided'>>;
  excusedDays: Array<Pick<ExcusedDay, 'date' | 'reason'>>;
  today: string;
}

export function computeAssignmentLedger({
  assignment,
  payments,
  excusedDays,
  today,
}: LedgerInput): AssignmentLedger {
  const dailyRate = Math.max(1, Math.round(assignment.dailyRate));
  const totalPaid = payments
    .filter((p) => !p.voided && Number.isFinite(p.amount) && p.amount > 0)
    .reduce((sum, p) => sum + Math.round(p.amount), 0);

  const excusedMap = new Map<string, string | undefined>();
  for (const ex of excusedDays) {
    excusedMap.set(ex.date, ex.reason);
  }

  const effectiveEndDate =
    assignment.endDate && assignment.endDate < today ? assignment.endDate : today;

  const days: Record<string, DayCell> = {};
  const unpaidDates: string[] = [];

  let remainingFunds = totalPaid;
  let chargeableUpToTodayCount = 0;

  if (assignment.startDate <= effectiveEndDate) {
    const datesToDate = enumerateDatesISO(assignment.startDate, effectiveEndDate);
    for (const date of datesToDate) {
      const isToday = date === today;
      if (excusedMap.has(date)) {
        days[date] = {
          date,
          status: 'excused',
          paidAmount: 0,
          owedAmount: 0,
          isToday,
          excuseReason: excusedMap.get(date),
        };
        continue;
      }

      chargeableUpToTodayCount += 1;

      if (remainingFunds >= dailyRate) {
        remainingFunds -= dailyRate;
        days[date] = {
          date,
          status: 'paid',
          paidAmount: dailyRate,
          owedAmount: 0,
          isToday,
        };
      } else if (remainingFunds > 0) {
        const paidAmount = remainingFunds;
        remainingFunds = 0;
        days[date] = {
          date,
          status: 'partial',
          paidAmount,
          owedAmount: dailyRate - paidAmount,
          isToday,
        };
        unpaidDates.push(date);
      } else {
        days[date] = {
          date,
          status: 'unpaid',
          paidAmount: 0,
          owedAmount: dailyRate,
          isToday,
        };
        unpaidDates.push(date);
      }
    }
  }

  // Allocate any surplus into future days if the assignment is still active (no endDate)
  let advanceDaysCount = 0;
  if (!assignment.endDate && remainingFunds > 0) {
    let cursor =
      assignment.startDate > effectiveEndDate
        ? assignment.startDate
        : addDaysISO(effectiveEndDate, 1);

    // Safety cap: 3650 days (~10 years) prevents infinite loops on extreme values
    for (let steps = 0; steps < 3650 && remainingFunds > 0; steps++) {
      if (excusedMap.has(cursor)) {
        days[cursor] = {
          date: cursor,
          status: 'excused',
          paidAmount: 0,
          owedAmount: 0,
          isToday: cursor === today,
          excuseReason: excusedMap.get(cursor),
        };
      } else if (remainingFunds >= dailyRate) {
        remainingFunds -= dailyRate;
        advanceDaysCount += 1;
        days[cursor] = {
          date: cursor,
          status: 'paid',
          paidAmount: dailyRate,
          owedAmount: 0,
          isToday: cursor === today,
        };
      } else {
        const paidAmount = remainingFunds;
        remainingFunds = 0;
        days[cursor] = {
          date: cursor,
          status: 'partial',
          paidAmount,
          owedAmount: dailyRate - paidAmount,
          isToday: cursor === today,
        };
      }
      cursor = addDaysISO(cursor, 1);
    }
  }

  // Also include any excused days in the future so the calendar can display them
  for (const [date, reason] of excusedMap.entries()) {
    if (!days[date] && date >= assignment.startDate && (!assignment.endDate || date <= assignment.endDate)) {
      days[date] = {
        date,
        status: 'excused',
        paidAmount: 0,
        owedAmount: 0,
        isToday: date === today,
        excuseReason: reason,
      };
    }
  }

  const totalChargedUpToToday = chargeableUpToTodayCount * dailyRate;
  const balance = totalPaid - totalChargedUpToToday;
  const owedAmount = balance < 0 ? -balance : 0;
  const creditAmount = balance > 0 ? balance : 0;

  const todayCell = days[today];
  const todayCovered =
    assignment.startDate > today
      ? true
      : assignment.endDate !== null && assignment.endDate < today
        ? owedAmount === 0
        : todayCell?.status === 'paid' || todayCell?.status === 'excused';

  const status: AssignmentLedger['status'] =
    balance < 0 ? 'overdue' : balance > 0 ? 'ahead' : 'current';

  return {
    assignmentId: assignment.id,
    today,
    effectiveEndDate,
    dailyRate,
    totalPaid,
    totalChargedUpToToday,
    balance,
    owedAmount,
    creditAmount,
    unpaidDaysCount: unpaidDates.length,
    advanceDaysCount,
    todayCovered,
    days,
    unpaidDates,
    status,
  };
}

function formatDateListES(dates: string[], today: string): string {
  const formatOne = (d: string) => (d === today ? `Hoy ${formatShortDayES(d)}` : formatShortDayES(d));
  if (dates.length === 0) return '';
  if (dates.length === 1) return formatOne(dates[0]);
  if (dates.length <= 4) {
    const head = dates.slice(0, -1).map(formatOne).join(', ');
    return `${head} y ${formatOne(dates[dates.length - 1])}`;
  }
  return `${formatOne(dates[0])} al ${formatOne(dates[dates.length - 1])} (${dates.length} días)`;
}

export function previewPayment(
  params: LedgerInput & { candidateAmount: number },
): PaymentPreview {
  const amount = Math.max(0, Math.round(params.candidateAmount));
  const before = computeAssignmentLedger(params);
  const after = computeAssignmentLedger({
    ...params,
    payments: [...params.payments, { amount, voided: false }],
  });

  const newlyPaidDates: string[] = [];
  let partialDate: PaymentPreview['partialDate'] = null;

  const allAfterDates = Object.keys(after.days).sort();
  for (const date of allAfterDates) {
    const prevCell = before.days[date];
    const nextCell = after.days[date];
    if (nextCell.status === 'paid' && prevCell?.status !== 'paid') {
      newlyPaidDates.push(date);
    } else if (
      nextCell.status === 'partial' &&
      (prevCell?.status !== 'partial' || prevCell.paidAmount !== nextCell.paidAmount)
    ) {
      partialDate = {
        date,
        paidAmount: nextCell.paidAmount,
        remainingAmount: nextCell.owedAmount,
      };
    }
  }

  const parts: string[] = [];
  if (newlyPaidDates.length > 0 && partialDate) {
    parts.push(
      `Con ${formatRD(amount)} cubre: ${formatDateListES(newlyPaidDates, params.today)} y abona ${formatRD(partialDate.paidAmount)} al ${formatShortDayES(partialDate.date)}.`,
    );
  } else if (newlyPaidDates.length > 0) {
    parts.push(`Con ${formatRD(amount)} cubre: ${formatDateListES(newlyPaidDates, params.today)}.`);
  } else if (partialDate) {
    parts.push(
      `Con ${formatRD(amount)} abona ${formatRD(partialDate.paidAmount)} al ${formatShortDayES(partialDate.date)} (le faltan ${formatRD(partialDate.remainingAmount)} para ese día).`,
    );
  } else {
    parts.push(`Abono de ${formatRD(amount)}.`);
  }

  if (after.owedAmount > 0) {
    const daysWord = after.unpaidDates.length === 1 ? 'día' : 'días';
    const remainingList = formatDateListES(after.unpaidDates, params.today);
    parts.push(
      `Todavía debe ${after.unpaidDates.length} ${daysWord} (${remainingList} = ${formatRD(after.owedAmount)}).`,
    );
  } else if (after.creditAmount > 0) {
    parts.push(`Queda al día con ${formatRD(after.creditAmount)} a favor.`);
  } else {
    parts.push('Queda al día.');
  }

  return {
    amount,
    newlyPaidDates,
    partialDate,
    stillUnpaidDates: after.unpaidDates,
    todayCovered: after.todayCovered,
    resultingBalance: after.balance,
    resultingOwedAmount: after.owedAmount,
    resultingCreditAmount: after.creditAmount,
    summaryText: parts.join(' '),
  };
}
