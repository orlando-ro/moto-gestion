import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Renter } from '../types/domain';

interface RenterFormModalProps {
  initial?: Renter;
  onSave: (data: {
    name: string;
    cedula?: string;
    phone?: string;
    notes?: string;
  }) => Promise<void>;
  onClose: () => void;
}

export function RenterFormModal({ initial, onSave, onClose }: RenterFormModalProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [cedula, setCedula] = useState(initial?.cedula ?? '');
  const [phone, setPhone] = useState(initial?.phone ?? '');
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
        cedula: initial ? cedula.trim() : cedula.trim() || undefined,
        phone: initial ? phone.trim() : phone.trim() || undefined,
        notes: initial ? notes.trim() : notes.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la persona.');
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
            {initial ? 'Editar persona' : 'Nueva persona'}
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
            <label htmlFor="renter-name" className="block text-sm font-semibold text-slate-700 mb-1">
              Nombre completo *
            </label>
            <input
              id="renter-name"
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: José Martínez"
              className="w-full min-h-11 rounded-xl border border-slate-300 px-3.5 text-base focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="renter-cedula"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Cédula (opcional)
            </label>
            <input
              id="renter-cedula"
              type="text"
              maxLength={30}
              value={cedula}
              onChange={(e) => setCedula(e.target.value)}
              placeholder="Ej: 001-0000000-0"
              className="w-full min-h-11 rounded-xl border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="renter-phone"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Teléfono (opcional)
            </label>
            <input
              id="renter-phone"
              type="tel"
              maxLength={30}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Ej: 809-000-0000"
              className="w-full min-h-11 rounded-xl border border-slate-300 px-3.5 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="renter-notes"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Notas (opcional)
            </label>
            <input
              id="renter-notes"
              type="text"
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Dirección, referencia, etc."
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
            {saving ? 'Guardando...' : initial ? 'Guardar cambios' : 'Agregar persona'}
          </button>
        </form>
      </div>
    </div>
  );
}
