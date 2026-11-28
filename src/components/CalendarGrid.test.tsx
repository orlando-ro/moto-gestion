import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { computeAssignmentLedger } from '../lib/ledger';
import { CalendarGrid } from './CalendarGrid';

describe('CalendarGrid', () => {
  it('renders day statuses and toggles an excused day with an optional reason', async () => {
    const user = userEvent.setup();
    const ledger = computeAssignmentLedger({
      assignment: {
        id: 'a1',
        startDate: '2026-11-23',
        endDate: null,
        dailyRate: 300,
      },
      payments: [{ amount: 450, voided: false }], // 23 paid, 24 partial (150), 25 unpaid
      excusedDays: [{ date: '2026-11-26', reason: 'Taller' }],
      today: '2026-11-26',
    });

    const onToggleExcuse = vi.fn().mockResolvedValue(undefined);

    render(
      <CalendarGrid
        ledger={ledger}
        startDate="2026-11-23"
        endDate={null}
        onToggleExcuse={onToggleExcuse}
      />,
    );

    expect(screen.getByText('Noviembre 2026')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /2026-11-23.*pagado/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /2026-11-24.*abono/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /2026-11-26.*exonerado/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /2026-11-25.*atrasado/i }));
    await user.type(screen.getByLabelText(/motivo/i), 'Cambio de aceite');
    await user.click(screen.getByRole('button', { name: /exonerar día/i }));

    expect(onToggleExcuse).toHaveBeenCalledWith({
      date: '2026-11-25',
      currentlyExcused: false,
      reason: 'Cambio de aceite',
    });
  });
});
