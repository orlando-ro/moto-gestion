import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Motorcycle } from '../types/domain';

interface MotorcycleFormModalProps {
  initial?: Motorcycle;
  onSave: (data: {
    name: string;
    plate?: string;
    model?: string;
    color?: string;
    notes?: string;
  }) => Promise<void>;
  onClose: () => void;
}

export function MotorcycleFormModal({ initial, onSave, onClose }: MotorcycleFormModalProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [plate, setPlate] = useState(initial?.plate ?? '');
  const [model, setModel] = useState(initial?.model ?? '');
  const [color, setColor] = useState(initial?.color ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        plate: initial ? plate.trim() : plate.trim() || undefined,
        model: initial ? model.trim() : model.trim() || undefined,
        color: initial ? color.trim() : color.trim() || undefined,
        notes: initial ? notes.trim() : notes.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la moto.');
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
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900">
            {initial ? 'Editar moto' : 'Nueva moto'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="h-10 w-10 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="moto-name" className="block text-sm font-semibold text-slate-700 mb-1">
              Nombre / Apodo *
            </label>
            <input
              id="moto-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: CG Roja #1"
              className="w-full min-h-11 rounded-xl border border-slate-300 px-3.5 text-base focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="moto-plate" className="block text-sm font-medium text-slate-700 mb-1">
                Placa
              </label>
              <input
                id="moto-plate"
                type="text"
                maxLength={200}
                value={plate}
                onChange={(e) => setPlate(e.target.value)}
                placeholder="Ej: K1234567"
                className="w-full min-h-11 rounded-xl border border-slate-300 px-3 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="moto-color" className="block text-sm font-medium text-slate-700 mb-1">
                Color
              </label>
              <input
                id="moto-color"
                type="text"
                maxLength={200}
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Ej: Rojo"
                className="w-full min-h-11 rounded-xl border border-slate-300 px-3 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="moto-model" className="block text-sm font-medium text-slate-700 mb-1">
              Modelo
            </label>
            <input
              id="moto-model"
              type="text"
              maxLength={200}
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="Ej: Loncin CG 150"
              className="w-full min-h-11 rounded-xl border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="moto-notes" className="block text-sm font-medium text-slate-700 mb-1">
              Notas
            </label>
            <input
              id="moto-notes"
              type="text"
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Opcional"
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
            disabled={!name.trim() || saving}
            className="w-full min-h-12 rounded-xl bg-slate-900 text-white font-bold text-base hover:bg-slate-800 disabled:opacity-40"
          >
            {saving ? 'Guardando...' : initial ? 'Guardar cambios' : 'Agregar moto'}
          </button>
        </form>
      </div>
    </div>
  );
}
