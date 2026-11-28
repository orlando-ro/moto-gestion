import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { computeAssignmentLedger } from '../lib/ledger';
import type { Assignment } from '../types/domain';
import { PaymentModal } from './PaymentModal';

const assignment: Assignment = {
  id: 'a1',
  motorcycleId: 'm1',
  renterId: 'r1',
  motorcycleLabel: 'CG Roja #1',
  renterName: 'Carlos Méndez',
  dailyRate: 300,
  startDate: '2026-11-23',
  endDate: null,
  status: 'active',
};

describe('PaymentModal', () => {
  it('shows live preview for RD$900, supports quick-fill, and rejects invalid amounts', async () => {
    const user = userEvent.setup();
    const today = '2026-11-28'; // 6 days = RD$1,800 owed
    const ledger = computeAssignmentLedger({
      assignment,
      payments: [],
      excusedDays: [],
      today,
    });
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <PaymentModal
        assignment={assignment}
        payments={[]}
        excusedDays={[]}
        ledger={ledger}
        today={today}
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    );

    const confirmBtn = screen.getByRole('button', { name: /confirmar cobro/i });
    expect(confirmBtn).toBeDisabled();

    const amountInput = screen.getByLabelText(/monto recibido/i);
    await user.type(amountInput, '900');

    expect(screen.getByText(/Con RD\$900 cubre: Lun 23, Mar 24 y Mié 25/i)).toBeInTheDocument();
    expect(screen.getByText(/Todavía debe 3 días/i)).toBeInTheDocument();
    expect(confirmBtn).toBeEnabled();

    // Quick-fill "Poner al día"
    await user.click(screen.getByRole('button', { name: /poner al día/i }));
    expect(amountInput).toHaveValue('1800');
    expect(screen.getByText(/Queda al día\./i)).toBeInTheDocument();

    // Reject 0, negative, decimals, and > 1,000,000 (must NOT silently strip - or .)
    await user.clear(amountInput);
    await user.type(amountInput, '0');
    expect(confirmBtn).toBeDisabled();

    await user.clear(amountInput);
    await user.type(amountInput, '-300');
    expect(confirmBtn).toBeDisabled();

    await user.clear(amountInput);
    await user.type(amountInput, '150.5');
    expect(confirmBtn).toBeDisabled();

    await user.clear(amountInput);
    await user.type(amountInput, '1000001');
    expect(confirmBtn).toBeDisabled();

    // Submit valid 900
    await user.clear(amountInput);
    await user.type(amountInput, '900');
    await user.click(confirmBtn);

    expect(onConfirm).toHaveBeenCalledWith({ amount: 900, note: '' });
  });

  it('displays inline error inside modal when confirmation fails', async () => {
    const user = userEvent.setup();
    const today = '2026-11-28';
    const ledger = computeAssignmentLedger({
      assignment,
      payments: [],
      excusedDays: [],
      today,
    });
    const onConfirm = vi.fn().mockRejectedValue(new Error('Sin permisos para guardar'));

    render(
      <PaymentModal
        assignment={assignment}
        payments={[]}
        excusedDays={[]}
        ledger={ledger}
        today={today}
        onConfirm={onConfirm}
        onClose={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText(/monto recibido/i), '300');
    await user.click(screen.getByRole('button', { name: /confirmar cobro/i }));

    expect(await screen.findByText('Sin permisos para guardar')).toBeInTheDocument();
  });
});
