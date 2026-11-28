import { useMemo, useState } from 'react';
import { Pencil, Plus, Unlink, UserCheck, Wrench } from 'lucide-react';
import type { Assignment, Motorcycle, MotorcycleStatus, Renter } from '../types/domain';
import { MotorcycleFormModal } from '../components/MotorcycleFormModal';
import { AssignMotorcycleModal } from '../components/AssignMotorcycleModal';

type MotoFilter = 'all' | MotorcycleStatus;

interface MotosPageProps {
  motorcycles: Motorcycle[];
  renters: Renter[];
  assignmentsById: Record<string, Assignment>;
  today: string;
  onCreateMotorcycle: (data: {
    name: string;
    plate?: string;
    model?: string;
    color?: string;
    notes?: string;
  }) => Promise<void>;
  onUpdateMotorcycle: (
    id: string,
    patch: Partial<Pick<Motorcycle, 'name' | 'plate' | 'model' | 'color' | 'notes' | 'status'>>,
  ) => Promise<void>;
  onAssignMotorcycle: (
    motorcycle: Motorcycle,
    payload: {
      renterId?: string;
      newRenter?: { name: string; cedula?: string; phone?: string };
      dailyRate: number;
      startDate: string;
      notes?: string;
    },
  ) => Promise<void>;
  onUnassignMotorcycle: (assignmentId: string, motorcycleId: string) => Promise<void>;
  onSelectAssignment: (assignmentId: string) => void;
}

export function MotosPage({
  motorcycles,
  renters,
  assignmentsById,
  today,
  onCreateMotorcycle,
  onUpdateMotorcycle,
  onAssignMotorcycle,
  onUnassignMotorcycle,
  onSelectAssignment,
}: MotosPageProps) {
  const [filter, setFilter] = useState<MotoFilter>('all');
  const [creating, setCreating] = useState(false);
  const [editingMoto, setEditingMoto] = useState<Motorcycle | null>(null);
  const [assigningMoto, setAssigningMoto] = useState<Motorcycle | null>(null);
  const [confirmUnassignMoto, setConfirmUnassignMoto] = useState<Motorcycle | null>(null);

  const counts = useMemo(() => {
    let assigned = 0;
    let available = 0;
    let maintenance = 0;
    for (const m of motorcycles) {
      if (m.status === 'assigned') assigned += 1;
      else if (m.status === 'available') available += 1;
      else maintenance += 1;
    }
    return { assigned, available, maintenance };
  }, [motorcycles]);

  const visible = useMemo(() => {
    const list =
      filter === 'all' ? motorcycles : motorcycles.filter((m) => m.status === filter);
    return [...list].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [motorcycles, filter]);

  const chips: Array<{ id: MotoFilter; label: string }> = [
    { id: 'all', label: `Todas (${motorcycles.length})` },
    { id: 'assigned', label: `Ocupadas (${counts.assigned})` },
    { id: 'available', label: `Disponibles (${counts.available})` },
    { id: 'maintenance', label: `En taller (${counts.maintenance})` },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold text-slate-900">Motos</h2>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="min-h-11 px-4 rounded-xl bg-slate-900 text-white text-sm font-bold flex items-center gap-1.5 hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          Nueva moto
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilter(c.id)}
            className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold ${
              filter === c.id
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
          <p className="text-base font-semibold text-slate-700">No hay motos en esta vista</p>
          <p className="text-sm text-slate-500 mt-1">
            Toca "+ Nueva moto" para registrar tu primera motocicleta.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((moto) => {
            const currentAssignment = moto.currentAssignmentId
              ? assignmentsById[moto.currentAssignmentId]
              : undefined;

            const statusBadge =
              moto.status === 'assigned'
                ? 'bg-blue-50 text-blue-800 border-blue-200'
                : moto.status === 'available'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200';

            const statusLabel =
              moto.status === 'assigned'
                ? 'Ocupada'
                : moto.status === 'available'
                  ? 'Disponible'
                  : 'En taller';

            return (
              <div
                key={moto.id}
                className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-bold text-slate-900">{moto.name}</h3>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${statusBadge}`}
                      >
                        {statusLabel}
                      </span>
                    </div>
                    <p className="text-sm text-slate-500">
                      {[moto.plate && `Placa ${moto.plate}`, moto.model, moto.color]
                        .filter(Boolean)
                        .join(' · ') || 'Sin detalles adicionales'}
                    </p>
                    {moto.notes && (
                      <p className="text-xs text-slate-500 mt-0.5 italic">{moto.notes}</p>
                    )}
                    {currentAssignment && (
                      <p className="text-sm font-semibold text-slate-800 mt-1">
                        Conductor: {currentAssignment.renterName}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditingMoto(moto)}
                    aria-label={`Editar ${moto.name}`}
                    className="h-9 w-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-100"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {moto.status === 'available' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setAssigningMoto(moto)}
                        className="flex-1 min-h-10 px-3 rounded-xl bg-slate-900 text-white text-sm font-bold flex items-center justify-center gap-1.5 hover:bg-slate-800"
                      >
                        <UserCheck className="h-4 w-4" />
                        Asignar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateMotorcycle(moto.id, { status: 'maintenance' }).catch(() => {});
                        }}
                        className="min-h-10 px-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-1.5 hover:bg-amber-100"
                      >
                        <Wrench className="h-3.5 w-3.5" />
                        En taller
                      </button>
                    </>
                  )}

                  {moto.status === 'maintenance' && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateMotorcycle(moto.id, { status: 'available' }).catch(() => {});
                      }}
                      className="flex-1 min-h-10 px-3 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700"
                    >
                      Marcar disponible
                    </button>
                  )}

                  {moto.status === 'assigned' && currentAssignment && (
                    <>
                      <button
                        type="button"
                        onClick={() => onSelectAssignment(currentAssignment.id)}
                        className="flex-1 min-h-10 px-3 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800"
                      >
                        Ver cobros
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmUnassignMoto(moto)}
                        className="min-h-10 px-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-1.5 hover:bg-red-100"
                      >
                        <Unlink className="h-3.5 w-3.5" />
                        Quitar
                      </button>
                    </>
                  )}
                </div>

                {confirmUnassignMoto?.id === moto.id && currentAssignment && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3 space-y-2">
                    <p className="text-xs font-bold text-red-900">
                      ¿Quitar {moto.name} a {currentAssignment.renterName}?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await onUnassignMotorcycle(currentAssignment.id, moto.id);
                            setConfirmUnassignMoto(null);
                          } catch {
                            // Error surfaced in App banner
                          }
                        }}
                        className="flex-1 min-h-9 rounded-lg bg-red-700 text-white text-xs font-bold"
                      >
                        Sí, quitar moto
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmUnassignMoto(null)}
                        className="px-3 min-h-9 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {creating && (
        <MotorcycleFormModal onSave={onCreateMotorcycle} onClose={() => setCreating(false)} />
      )}

      {editingMoto && (
        <MotorcycleFormModal
          initial={editingMoto}
          onSave={(patch) => onUpdateMotorcycle(editingMoto.id, patch)}
          onClose={() => setEditingMoto(null)}
        />
      )}

      {assigningMoto && (
        <AssignMotorcycleModal
          motorcycle={assigningMoto}
          renters={renters}
          today={today}
          onAssign={(payload) => onAssignMotorcycle(assigningMoto, payload)}
          onClose={() => setAssigningMoto(null)}
        />
      )}
    </div>
  );
}
