import { useState, type FormEvent } from 'react';
import { UserPlus, X } from 'lucide-react';
import type { Motorcycle, Renter } from '../types/domain';

interface AssignMotorcycleModalProps {
  motorcycle: Motorcycle;
  renters: Renter[];
  today: string;
  onAssign: (payload: {
    renterId?: string;
    newRenter?: { name: string; cedula?: string; phone?: string };
    dailyRate: number;
    startDate: string;
    notes?: string;
  }) => Promise<void>;
  onClose: () => void;
}

export function AssignMotorcycleModal({
  motorcycle,
  renters,
  today,
  onAssign,
  onClose,
}: AssignMotorcycleModalProps) {
  const [mode, setMode] = useState<'existing' | 'new'>(renters.length > 0 ? 'existing' : 'new');
  const [selectedRenterId, setSelectedRenterId] = useState(renters[0]?.id ?? '');
  const [newName, setNewName] = useState('');
  const [newCedula, setNewCedula] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [dailyRateStr, setDailyRateStr] = useState('300');
  const [startDate, setStartDate] = useState(today);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dailyRate = /^\d+$/.test(dailyRateStr.trim()) ? Number.parseInt(dailyRateStr.trim(), 10) : 0;
  const canSubmit =
    dailyRate > 0 &&
    dailyRate <= 100_000 &&
    Boolean(startDate) &&
    (mode === 'existing' ? Boolean(selectedRenterId) : Boolean(newName.trim()));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onAssign({
        renterId: mode === 'existing' ? selectedRenterId : undefined,
        newRenter:
          mode === 'new'
            ? {
                name: newName.trim(),
                cedula: newCedula.trim() || undefined,
                phone: newPhone.trim() || undefined,
              }
            : undefined,
        dailyRate,
        startDate,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo asignar la moto.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl max-h-[92dvh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Asignar moto</h2>
            <p className="text-sm text-slate-500">
              {motorcycle.name}
              {motorcycle.plate ? ` · ${motorcycle.plate}` : ''}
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

        {renters.length > 0 && (
          <div className="grid grid-cols-2 gap-2 mb-4">
            <button
              type="button"
              onClick={() => setMode('existing')}
              className={`min-h-10 rounded-xl text-xs font-bold border ${
                mode === 'existing'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              Persona registrada
            </button>
            <button
              type="button"
              onClick={() => setMode('new')}
              className={`min-h-10 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                mode === 'new'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Persona nueva
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'existing' ? (
            <div>
              <label
                htmlFor="assign-renter"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Persona *
              </label>
              <select
                id="assign-renter"
                value={selectedRenterId}
                onChange={(e) => setSelectedRenterId(e.target.value)}
                className="w-full min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base focus:border-slate-900 focus:outline-none"
              >
                {renters.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                    {r.cedula ? ` (${r.cedula})` : ''}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div>
                <label
                  htmlFor="new-renter-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nombre completo *
                </label>
                <input
                  id="new-renter-name"
                  type="text"
                  required
                  maxLength={120}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ej: José Martínez"
                  className="w-full min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="new-renter-cedula"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Cédula (opcional)
                  </label>
                  <input
                    id="new-renter-cedula"
                    type="text"
                    maxLength={30}
                    value={newCedula}
                    onChange={(e) => setNewCedula(e.target.value)}
                    placeholder="001-0000000-0"
                    className="w-full min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-renter-phone"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Teléfono (opcional)
                  </label>
                  <input
                    id="new-renter-phone"
                    type="tel"
                    maxLength={30}
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="809-000-0000"
                    className="w-full min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="assign-start"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Fecha inicio *
              </label>
              <input
                id="assign-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-h-11 rounded-xl border border-slate-300 px-3 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="assign-rate"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Tarifa diaria (RD$) *
              </label>
              <input
                id="assign-rate"
                type="text"
                inputMode="numeric"
                required
                value={dailyRateStr}
                onChange={(e) => setDailyRateStr(e.target.value.replace(/[^\d]/g, ''))}
                className="w-full min-h-11 rounded-xl border border-slate-300 px-3 text-base font-bold focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="assign-notes" className="block text-sm font-medium text-slate-700 mb-1">
              Notas (opcional)
            </label>
            <input
              id="assign-notes"
              type="text"
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej: Entregada con casco y llaves"
              className="w-full min-h-11 rounded-xl border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          {error && (
            <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!canSubmit || saving}
            className="w-full min-h-12 rounded-xl bg-slate-900 text-white font-bold text-base hover:bg-slate-800 disabled:opacity-40"
          >
            {saving ? 'Asignando...' : 'Confirmar asignación'}
          </button>
        </form>
      </div>
    </div>
  );
}
