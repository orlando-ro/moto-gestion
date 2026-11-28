import { useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { formatRD, previewPayment } from '../lib/ledger';
import type { Assignment, AssignmentLedger, ExcusedDay, Payment } from '../types/domain';

interface PaymentModalProps {
  assignment: Assignment;
  payments: Payment[];
  excusedDays: ExcusedDay[];
  ledger: AssignmentLedger;
  today: string;
  onConfirm: (payload: { amount: number; note: string }) => Promise<void>;
  onClose: () => void;
}

export function PaymentModal({
  assignment,
  payments,
  excusedDays,
  ledger,
  today,
  onConfirm,
  onClose,
}: PaymentModalProps) {
  const [amountStr, setAmountStr] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const parsedAmount = useMemo(() => {
    const trimmed = amountStr.trim();
    if (!/^\d+$/.test(trimmed)) return 0;
    return Number.parseInt(trimmed, 10);
  }, [amountStr]);

  const isValidAmount =
    parsedAmount > 0 && parsedAmount <= 1_000_000 && Number.isInteger(parsedAmount);
  const showFormatHint = amountStr.trim().length > 0 && !isValidAmount;

  const preview = useMemo(() => {
    if (!isValidAmount) return null;
    return previewPayment({
      assignment,
      payments,
      excusedDays,
      today,
      candidateAmount: parsedAmount,
    });
  }, [isValidAmount, assignment, payments, excusedDays, today, parsedAmount]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isValidAmount || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onConfirm({ amount: parsedAmount, note: note.trim() });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'No se pudo guardar el cobro.');
    } finally {
      setSubmitting(false);
    }
  }

  const rate = assignment.dailyRate;
  const quickMultiples = [1, 2, 3];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
    >
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl max-h-[92dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 id="payment-modal-title" className="text-xl font-bold text-slate-900">
              Cobrar a {assignment.renterName}
            </h2>
            <p className="text-sm text-slate-500">
              {assignment.motorcycleLabel} · {formatRD(rate)}/día
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="h-10 w-10 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 mb-4 text-sm">
          {ledger.owedAmount > 0 ? (
            <span className="font-semibold text-red-700">
              Debe ahora: {formatRD(ledger.owedAmount)} ({ledger.unpaidDaysCount}{' '}
              {ledger.unpaidDaysCount === 1 ? 'día' : 'días'})
            </span>
          ) : ledger.creditAmount > 0 ? (
            <span className="font-semibold text-emerald-700">
              Al día · Tiene {formatRD(ledger.creditAmount)} a favor
            </span>
          ) : (
            <span className="font-semibold text-emerald-700">Al día hasta hoy</span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="payment-amount"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              Monto recibido (RD$)
            </label>
            <input
              id="payment-amount"
              type="text"
              inputMode="numeric"
              autoFocus
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder="Ej: 900"
              className="w-full min-h-14 rounded-xl border-2 border-slate-300 px-4 text-2xl font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
            />
            {showFormatHint && (
              <p className="text-xs font-medium text-red-600 mt-1">
                Escribe un número entero entre 1 y 1,000,000 (sin decimales ni signos).
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {quickMultiples.map((days) => {
              const val = days * rate;
              return (
                <button
                  key={days}
                  type="button"
                  onClick={() => setAmountStr(String(val))}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-semibold text-slate-800"
                >
                  {days} {days === 1 ? 'día' : 'días'} ({formatRD(val)})
                </button>
              );
            })}
            {ledger.owedAmount > 0 && (
              <button
                type="button"
                onClick={() => setAmountStr(String(ledger.owedAmount))}
                className="px-3.5 py-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-sm font-semibold text-emerald-900"
              >
                Poner al día ({formatRD(ledger.owedAmount)})
              </button>
            )}
          </div>

          {preview && (
            <div
              className={`rounded-xl border p-3.5 text-sm leading-relaxed ${
                preview.resultingOwedAmount === 0
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {preview.resultingOwedAmount === 0 ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="font-semibold">{preview.summaryText}</p>
                  <p className="text-xs mt-1 opacity-80">
                    {preview.todayCovered
                      ? '✓ El día de hoy queda cubierto.'
                      : '✕ El día de hoy todavía queda pendiente.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="payment-note" className="block text-sm font-medium text-slate-700 mb-1">
              Nota (opcional)
            </label>
            <input
              id="payment-note"
              type="text"
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ej: Pagó en efectivo por la tarde"
              className="w-full min-h-11 rounded-xl border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          {submitError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700"
            >
              {submitError}
            </div>
          )}

          <button
            type="submit"
            disabled={!isValidAmount || submitting}
            className="w-full min-h-13 rounded-xl bg-slate-900 text-white font-bold text-base hover:bg-slate-800 active:scale-[0.99] disabled:opacity-40"
          >
            {submitting
              ? 'Guardando...'
              : isValidAmount
                ? `Confirmar cobro (${formatRD(parsedAmount)})`
                : 'Confirmar cobro'}
          </button>
        </form>
      </div>
    </div>
  );
}
