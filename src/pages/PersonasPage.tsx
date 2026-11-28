import { useMemo, useState } from 'react';
import { ChevronRight, IdCard, Pencil, Phone, Plus } from 'lucide-react';
import { formatRD } from '../lib/ledger';
import type { Assignment, AssignmentLedger, Renter } from '../types/domain';
import { RenterFormModal } from '../components/RenterFormModal';

interface PersonasPageProps {
  renters: Renter[];
  assignments: Assignment[];
  ledgersByAssignmentId: Record<string, AssignmentLedger>;
  onCreateRenter: (data: {
    name: string;
    cedula?: string;
    phone?: string;
    notes?: string;
  }) => Promise<void>;
  onUpdateRenter: (
    id: string,
    patch: Partial<Pick<Renter, 'name' | 'cedula' | 'phone' | 'notes'>>,
  ) => Promise<void>;
  onSelectAssignment: (assignmentId: string) => void;
}

export function PersonasPage({
  renters,
  assignments,
  ledgersByAssignmentId,
  onCreateRenter,
  onUpdateRenter,
  onSelectAssignment,
}: PersonasPageProps) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Renter | null>(null);

  const assignmentsByRenterId = useMemo(() => {
    const map: Record<string, Assignment[]> = {};
    for (const a of assignments) {
      if (!map[a.renterId]) map[a.renterId] = [];
      map[a.renterId].push(a);
    }
    return map;
  }, [assignments]);

  const sortedRenters = useMemo(
    () => [...renters].sort((a, b) => a.name.localeCompare(b.name, 'es')),
    [renters],
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold text-slate-900">Personas</h2>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="min-h-11 px-4 rounded-xl bg-slate-900 text-white text-sm font-bold flex items-center gap-1.5 hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          Nueva persona
        </button>
      </div>

      {sortedRenters.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
          <p className="text-base font-semibold text-slate-700">No hay personas registradas</p>
          <p className="text-sm text-slate-500 mt-1">
            Agrega conductores aquí o directamente al asignar una moto.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedRenters.map((renter) => {
            const renterAssignments = (assignmentsByRenterId[renter.id] ?? []).sort((a, b) =>
              b.startDate.localeCompare(a.startDate),
            );
            const totalOwed = renterAssignments.reduce(
              (sum, a) => sum + (ledgersByAssignmentId[a.id]?.owedAmount ?? 0),
              0,
            );

            return (
              <div
                key={renter.id}
                className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{renter.name}</h3>
                    <div className="flex flex-wrap gap-2 mt-1 text-xs text-slate-600">
                      {renter.cedula && (
                        <span className="inline-flex items-center gap-1">
                          <IdCard className="h-3.5 w-3.5" />
                          {renter.cedula}
                        </span>
                      )}
                      {renter.phone && (
                        <a
                          href={`tel:${renter.phone}`}
                          className="inline-flex items-center gap-1 font-semibold text-slate-800 underline"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          {renter.phone}
                        </a>
                      )}
                    </div>
                    {renter.notes && (
                      <p className="text-xs text-slate-500 mt-1 italic">{renter.notes}</p>
                    )}
                    {totalOwed > 0 && (
                      <p className="text-xs font-bold text-red-700 mt-1.5">
                        Deuda pendiente total: {formatRD(totalOwed)}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditing(renter)}
                    aria-label={`Editar ${renter.name}`}
                    className="h-9 w-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-100"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>

                {renterAssignments.length > 0 ? (
                  <div className="space-y-1.5 pt-1 border-t border-slate-100">
                    {renterAssignments.map((a) => {
                      const ledger = ledgersByAssignmentId[a.id];
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => onSelectAssignment(a.id)}
                          className="w-full flex items-center justify-between gap-2 rounded-xl bg-slate-50 hover:bg-slate-100 px-3 py-2 text-left text-xs"
                        >
                          <div>
                            <span className="font-bold text-slate-800">{a.motorcycleLabel}</span>
                            <span className="text-slate-500 ml-1.5">
                              ({a.status === 'active' ? 'Activa' : `Retirada ${a.endDate}`})
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {ledger && ledger.owedAmount > 0 ? (
                              <span className="font-bold text-red-700">
                                Debe {formatRD(ledger.owedAmount)}
                              </span>
                            ) : (
                              <span className="font-bold text-emerald-700">Al día</span>
                            )}
                            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">Sin moto asignada todavía.</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {creating && (
        <RenterFormModal onSave={onCreateRenter} onClose={() => setCreating(false)} />
      )}

      {editing && (
        <RenterFormModal
          initial={editing}
          onSave={(patch) => onUpdateRenter(editing.id, patch)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
