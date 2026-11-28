import { useMemo, useState } from 'react';
import { ChevronRight, Search, Wallet } from 'lucide-react';
import { formatRD } from '../lib/ledger';
import type { Assignment, AssignmentLedger, Motorcycle, Renter } from '../types/domain';

type FilterKind = 'all' | 'overdue' | 'current' | 'ended_debt';

interface CobrosPageProps {
  assignments: Assignment[];
  ledgersByAssignmentId: Record<string, AssignmentLedger>;
  motorcyclesById: Record<string, Motorcycle>;
  rentersById: Record<string, Renter>;
  onSelectAssignment: (assignmentId: string) => void;
  onOpenPayment: (assignment: Assignment) => void;
}

export function CobrosPage({
  assignments,
  ledgersByAssignmentId,
  motorcyclesById,
  rentersById,
  onSelectAssignment,
  onOpenPayment,
}: CobrosPageProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKind>('all');

  const activeAssignments = useMemo(
    () => assignments.filter((a) => a.status === 'active'),
    [assignments],
  );

  const endedWithDebt = useMemo(
    () =>
      assignments.filter((a) => {
        if (a.status !== 'ended') return false;
        const ledger = ledgersByAssignmentId[a.id];
        return ledger && ledger.owedAmount > 0;
      }),
    [assignments, ledgersByAssignmentId],
  );

  const summary = useMemo(() => {
    let overdueCount = 0;
    let currentCount = 0;
    let totalPending = 0;
    for (const a of activeAssignments) {
      const l = ledgersByAssignmentId[a.id];
      if (!l) continue;
      if (l.owedAmount > 0) {
        overdueCount += 1;
        totalPending += l.owedAmount;
      } else {
        currentCount += 1;
      }
    }
    for (const a of endedWithDebt) {
      const l = ledgersByAssignmentId[a.id];
      if (l) totalPending += l.owedAmount;
    }
    return { overdueCount, currentCount, totalPending };
  }, [activeAssignments, endedWithDebt, ledgersByAssignmentId]);

  const visibleAssignments = useMemo(() => {
    const base =
      filter === 'ended_debt'
        ? endedWithDebt
        : activeAssignments.filter((a) => {
            const l = ledgersByAssignmentId[a.id];
            if (!l) return true;
            if (filter === 'overdue') return l.owedAmount > 0;
            if (filter === 'current') return l.owedAmount === 0;
            return true;
          });

    const q = query.trim().toLowerCase();
    const filtered = q
      ? base.filter((a) => {
          const moto = motorcyclesById[a.motorcycleId];
          const renter = rentersById[a.renterId];
          return (
            a.renterName.toLowerCase().includes(q) ||
            a.motorcycleLabel.toLowerCase().includes(q) ||
            (moto?.plate?.toLowerCase().includes(q) ?? false) ||
            (renter?.cedula?.toLowerCase().includes(q) ?? false)
          );
        })
      : base;

    return [...filtered].sort((a, b) => {
      const la = ledgersByAssignmentId[a.id]?.owedAmount ?? 0;
      const lb = ledgersByAssignmentId[b.id]?.owedAmount ?? 0;
      if (lb !== la) return lb - la;
      return a.renterName.localeCompare(b.renterName, 'es');
    });
  }, [
    filter,
    endedWithDebt,
    activeAssignments,
    ledgersByAssignmentId,
    query,
    motorcyclesById,
    rentersById,
  ]);

  const filterChips: Array<{ id: FilterKind; label: string }> = [
    { id: 'all', label: `Todos (${activeAssignments.length})` },
    { id: 'overdue', label: `Atrasados (${summary.overdueCount})` },
    { id: 'current', label: `Al día (${summary.currentCount})` },
    ...(endedWithDebt.length > 0
      ? [{ id: 'ended_debt' as const, label: `Retirados con deuda (${endedWithDebt.length})` }]
      : []),
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-red-50 border border-red-200 p-3">
          <p className="text-xs font-medium text-red-700">Atrasados</p>
          <p className="text-2xl font-extrabold text-red-800">{summary.overdueCount}</p>
        </div>
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3">
          <p className="text-xs font-medium text-emerald-700">Al día</p>
          <p className="text-2xl font-extrabold text-emerald-800">{summary.currentCount}</p>
        </div>
        <div className="rounded-2xl bg-slate-900 text-white p-3">
          <p className="text-xs font-medium text-slate-300">Por cobrar</p>
          <p className="text-lg font-extrabold leading-8 truncate">
            {formatRD(summary.totalPending)}
          </p>
        </div>
      </div>

      <div className="relative">
        <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por persona, moto, placa o cédula..."
          className="w-full min-h-11 rounded-xl bg-white border border-slate-200 pl-10 pr-3.5 text-sm focus:border-slate-900 focus:outline-none"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {filterChips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilter(chip.id)}
            className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors ${
              filter === chip.id
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {visibleAssignments.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
          <p className="text-base font-semibold text-slate-700">No hay cobros para mostrar</p>
          <p className="text-sm text-slate-500 mt-1">
            {activeAssignments.length === 0
              ? 'Ve a la pestaña Motos para agregar una moto y asignarla a una persona.'
              : 'Prueba con otro filtro o búsqueda.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleAssignments.map((assignment) => {
            const ledger = ledgersByAssignmentId[assignment.id];
            const isOverdue = (ledger?.owedAmount ?? 0) > 0;
            const isAhead = (ledger?.creditAmount ?? 0) > 0;
            const moto = motorcyclesById[assignment.motorcycleId];

            return (
              <div
                key={assignment.id}
                className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectAssignment(assignment.id)}
                    className="text-left flex-1 min-w-0"
                  >
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-lg font-bold text-slate-900 truncate">
                        {assignment.renterName}
                      </h3>
                      <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </div>
                    <p className="text-sm text-slate-500 truncate">
                      {assignment.motorcycleLabel}
                      {moto?.plate ? ` · ${moto.plate}` : ''}
                      {assignment.status === 'ended' ? ' · Retirado' : ''}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenPayment(assignment)}
                    className="shrink-0 min-h-11 px-4 rounded-xl bg-slate-900 text-white text-sm font-bold flex items-center gap-1.5 hover:bg-slate-800 active:scale-[0.98]"
                  >
                    <Wallet className="h-4 w-4" />
                    Cobrar
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectAssignment(assignment.id)}
                  className="mt-3 w-full text-left"
                >
                  {isOverdue ? (
                    <div className="inline-flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-1.5 text-sm font-bold text-red-700">
                      <span>
                        Debe {ledger.unpaidDaysCount}{' '}
                        {ledger.unpaidDaysCount === 1 ? 'día' : 'días'} ·{' '}
                        {formatRD(ledger.owedAmount)}
                      </span>
                    </div>
                  ) : isAhead ? (
                    <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-sm font-bold text-emerald-700">
                      <span>Al día · A favor {formatRD(ledger.creditAmount)}</span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-sm font-bold text-emerald-700">
                      <span>Al día hasta hoy</span>
                    </div>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
