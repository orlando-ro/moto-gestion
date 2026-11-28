import { useState } from 'react';
import { ArrowLeft, IdCard, Phone, Trash2, Unlink, Wallet } from 'lucide-react';
import { formatRD } from '../lib/ledger';
import type { Assignment, AssignmentLedger, Motorcycle, Payment, Renter } from '../types/domain';
import { CalendarGrid } from '../components/CalendarGrid';

interface AssignmentDetailPageProps {
  assignment: Assignment;
  renter?: Renter;
  motorcycle?: Motorcycle;
  ledger: AssignmentLedger;
  payments: Payment[];
  onBack: () => void;
  onOpenPayment: () => void;
  onToggleExcuse: (payload: {
    date: string;
    currentlyExcused: boolean;
    reason?: string;
  }) => Promise<void>;
  onVoidPayment: (paymentId: string) => Promise<void>;
  onUnassign: () => Promise<void>;
}

export function AssignmentDetailPage({
  assignment,
  renter,
  motorcycle,
  ledger,
  payments,
  onBack,
  onOpenPayment,
  onToggleExcuse,
  onVoidPayment,
  onUnassign,
}: AssignmentDetailPageProps) {
  const [confirmVoidId, setConfirmVoidId] = useState<string | null>(null);
  const [confirmUnassign, setConfirmUnassign] = useState(false);
  const [busy, setBusy] = useState(false);

  const sortedPayments = [...payments].sort((a, b) =>
    b.businessDate.localeCompare(a.businessDate),
  );

  async function handleVoid(paymentId: string) {
    setBusy(true);
    try {
      await onVoidPayment(paymentId);
      setConfirmVoidId(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleUnassign() {
    setBusy(true);
    try {
      await onUnassign();
      setConfirmUnassign(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900 min-h-10 px-2 -ml-2 rounded-xl"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver
        </button>

        {assignment.status === 'active' && (
          <button
            type="button"
            onClick={() => setConfirmUnassign(true)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-xl hover:bg-red-100"
          >
            <Unlink className="h-3.5 w-3.5" />
            Quitar moto
          </button>
        )}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">{assignment.renterName}</h2>
          <p className="text-sm text-slate-600">
            {assignment.motorcycleLabel}
            {motorcycle?.plate ? ` · Placa ${motorcycle.plate}` : ''} ·{' '}
            {formatRD(assignment.dailyRate)}/día
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            Desde {assignment.startDate}
            {assignment.endDate ? ` hasta ${assignment.endDate} (Retirado)` : ''}
          </p>
          {assignment.notes && (
            <p className="text-xs text-slate-500 mt-1 italic">{assignment.notes}</p>
          )}
        </div>

        {(renter?.phone || renter?.cedula) && (
          <div className="flex flex-wrap gap-2 text-xs">
            {renter.cedula && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-slate-700 font-medium">
                <IdCard className="h-3.5 w-3.5" />
                Cédula: {renter.cedula}
              </span>
            )}
            {renter.phone && (
              <a
                href={`tel:${renter.phone}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-slate-800 font-semibold hover:bg-slate-200"
              >
                <Phone className="h-3.5 w-3.5" />
                {renter.phone}
              </a>
            )}
          </div>
        )}

        <div className="pt-1 flex items-center justify-between gap-3">
          <div>
            {ledger.owedAmount > 0 ? (
              <p className="text-base font-extrabold text-red-700">
                Debe {ledger.unpaidDaysCount}{' '}
                {ledger.unpaidDaysCount === 1 ? 'día' : 'días'} · {formatRD(ledger.owedAmount)}
              </p>
            ) : ledger.creditAmount > 0 ? (
              <p className="text-base font-extrabold text-emerald-700">
                Al día · A favor {formatRD(ledger.creditAmount)}
              </p>
            ) : (
              <p className="text-base font-extrabold text-emerald-700">Al día hasta hoy</p>
            )}
            <p className="text-xs text-slate-500">Total pagado: {formatRD(ledger.totalPaid)}</p>
          </div>

          <button
            type="button"
            onClick={onOpenPayment}
            className="min-h-12 px-4 rounded-xl bg-slate-900 text-white text-sm font-bold flex items-center gap-2 hover:bg-slate-800 active:scale-[0.98]"
          >
            <Wallet className="h-4 w-4" />
            Registrar pago
          </button>
        </div>
      </div>

      {confirmUnassign && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 space-y-2.5">
          <p className="text-sm font-bold text-red-900">
            ¿Quitar {assignment.motorcycleLabel} a {assignment.renterName}?
          </p>
          <p className="text-xs text-red-800">
            Dejarán de correr los {formatRD(assignment.dailyRate)} diarios a partir de hoy y la moto
            quedará disponible. Si queda deuda pendiente, seguirá visible en "Retirados con deuda".
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleUnassign}
              className="flex-1 min-h-10 rounded-xl bg-red-700 text-white text-sm font-bold hover:bg-red-800 disabled:opacity-50"
            >
              {busy ? 'Quitando...' : 'Sí, quitar moto'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmUnassign(false)}
              className="px-4 min-h-10 rounded-xl bg-white border border-slate-300 text-sm font-semibold text-slate-700"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      <CalendarGrid
        ledger={ledger}
        startDate={assignment.startDate}
        endDate={assignment.endDate}
        onToggleExcuse={onToggleExcuse}
      />

      <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
        <h3 className="text-base font-bold text-slate-900 mb-3">Historial de pagos</h3>
        {sortedPayments.length === 0 ? (
          <p className="text-sm text-slate-500">Todavía no hay pagos registrados.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {sortedPayments.map((payment) => (
              <div key={payment.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <div className={payment.voided ? 'opacity-50 line-through' : ''}>
                    <p className="text-base font-bold text-slate-900">
                      {formatRD(payment.amount)}
                      {payment.voided && (
                        <span className="ml-2 text-xs font-semibold text-red-600 no-underline">
                          ANULADO
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">
                      {payment.businessDate}
                      {payment.note ? ` · ${payment.note}` : ''}
                    </p>
                  </div>

                  {!payment.voided && (
                    <button
                      type="button"
                      onClick={() => setConfirmVoidId(payment.id)}
                      aria-label={`Anular pago de ${payment.amount}`}
                      className="text-xs font-semibold text-slate-500 hover:text-red-700 px-2.5 py-1.5 rounded-lg hover:bg-red-50 flex items-center gap-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Anular
                    </button>
                  )}
                </div>

                {confirmVoidId === payment.id && (
                  <div className="mt-2 rounded-xl bg-red-50 border border-red-200 p-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-red-800">
                      ¿Anular este cobro de {formatRD(payment.amount)}?
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleVoid(payment.id)}
                        className="px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-bold"
                      >
                        Sí, anular
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmVoidId(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700"
                      >
                        No
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
