import { useState } from 'react';
import { ChevronLeft, ChevronRight, Ban, Check } from 'lucide-react';
import {
  formatMonthYearES,
  formatShortDayES,
  getMonthGridDates,
  parseDateISO,
} from '../lib/dates';
import { formatRD } from '../lib/ledger';
import type { AssignmentLedger, DayCell } from '../types/domain';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

interface CalendarGridProps {
  ledger: AssignmentLedger;
  startDate: string;
  endDate: string | null;
  onToggleExcuse: (payload: {
    date: string;
    currentlyExcused: boolean;
    reason?: string;
  }) => Promise<void>;
}

export function CalendarGrid({
  ledger,
  startDate,
  endDate,
  onToggleExcuse,
}: CalendarGridProps) {
  const initialDate = parseDateISO(ledger.today);
  const [year, setYear] = useState(initialDate.year);
  const [monthIndex0, setMonthIndex0] = useState(initialDate.month - 1);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const cells = getMonthGridDates(year, monthIndex0);

  function prevMonth() {
    if (monthIndex0 === 0) {
      setYear((y) => y - 1);
      setMonthIndex0(11);
    } else {
      setMonthIndex0((m) => m - 1);
    }
  }

  function nextMonth() {
    if (monthIndex0 === 11) {
      setYear((y) => y + 1);
      setMonthIndex0(0);
    } else {
      setMonthIndex0((m) => m + 1);
    }
  }

  function getCellMeta(date: string): {
    inRange: boolean;
    cell?: DayCell;
    label: string;
    className: string;
  } {
    const inRange = date >= startDate && (!endDate || date <= endDate);
    if (!inRange) {
      return {
        inRange: false,
        label: `${date} fuera de rango`,
        className: 'bg-slate-50 text-slate-300 border-slate-100 cursor-default',
      };
    }

    const cell = ledger.days[date];
    const isToday = date === ledger.today;
    const todayRing = isToday ? 'ring-2 ring-slate-900 ring-offset-1' : '';

    if (!cell) {
      return {
        inRange: true,
        label: `${date} futuro`,
        className: `bg-white text-slate-500 border-slate-200 hover:bg-slate-50 ${todayRing}`,
      };
    }

    switch (cell.status) {
      case 'paid':
        return {
          inRange: true,
          cell,
          label: `${date} pagado`,
          className: `bg-emerald-100 text-emerald-950 border-emerald-300 font-bold ${todayRing}`,
        };
      case 'partial':
        return {
          inRange: true,
          cell,
          label: `${date} abono parcial ${cell.paidAmount}`,
          className: `bg-amber-100 text-amber-950 border-amber-300 font-bold ${todayRing}`,
        };
      case 'unpaid':
        return {
          inRange: true,
          cell,
          label: `${date} atrasado`,
          className: `bg-red-100 text-red-900 border-red-300 font-bold ${todayRing}`,
        };
      case 'excused':
        return {
          inRange: true,
          cell,
          label: `${date} exonerado`,
          className: `bg-slate-200 text-slate-600 border-slate-300 line-through ${todayRing}`,
        };
      default:
        return {
          inRange: true,
          cell,
          label: `${date} futuro`,
          className: `bg-white text-slate-500 border-slate-200 ${todayRing}`,
        };
    }
  }

  const selectedCell = selectedDate ? ledger.days[selectedDate] : undefined;
  const selectedIsExcused = selectedCell?.status === 'excused';

  async function handleConfirmToggle() {
    if (!selectedDate || saving) return;
    setSaving(true);
    try {
      await onToggleExcuse({
        date: selectedDate,
        currentlyExcused: selectedIsExcused,
        reason: selectedIsExcused ? undefined : reason.trim() || undefined,
      });
      setSelectedDate(null);
      setReason('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={prevMonth}
          aria-label="Mes anterior"
          className="h-10 w-10 rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h3 className="text-base font-bold text-slate-900">
          {formatMonthYearES(year, monthIndex0)}
        </h3>
        <button
          type="button"
          onClick={nextMonth}
          aria-label="Mes siguiente"
          className="h-10 w-10 rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 mb-1">
        {WEEKDAYS.map((day) => (
          <div key={day} className="text-center text-[11px] font-semibold text-slate-400 py-1">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((date, idx) => {
          if (!date) return <div key={`blank-${idx}`} className="h-12" />;
          const { inRange, cell, label, className } = getCellMeta(date);
          const dayNum = Number(date.slice(8, 10));
          return (
            <button
              key={date}
              type="button"
              disabled={!inRange}
              aria-label={label}
              onClick={() => {
                setSelectedDate(date);
                setReason(cell?.excuseReason ?? '');
              }}
              className={`h-12 rounded-xl border flex flex-col items-center justify-center text-xs transition-transform active:scale-95 ${className}`}
            >
              <span>{dayNum}</span>
              {cell?.status === 'partial' && (
                <span className="text-[9px] leading-none mt-0.5 font-semibold">
                  +{cell.paidAmount}
                </span>
              )}
              {cell?.status === 'paid' && <Check className="h-3 w-3 mt-0.5" />}
              {cell?.status === 'excused' && <Ban className="h-3 w-3 mt-0.5" />}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3 mt-3 pt-3 border-t border-slate-100 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded bg-emerald-200 border border-emerald-400" /> Pagado
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded bg-amber-200 border border-amber-400" /> Abono
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded bg-red-200 border border-red-400" /> Atrasado
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded bg-slate-200 border border-slate-400" /> Exonerado
        </span>
      </div>

      <p className="text-[11px] text-slate-400 mt-2">
        Toca cualquier día para marcarlo o desmarcarlo como no cobrado (ej. moto en taller).
      </p>

      {selectedDate && (
        <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-slate-900">
              {formatShortDayES(selectedDate)} ({selectedDate})
            </p>
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancelar
            </button>
          </div>

          {selectedCell?.status === 'partial' && (
            <p className="text-xs text-amber-800">
              Abonado: {formatRD(selectedCell.paidAmount)} · Falta:{' '}
              {formatRD(selectedCell.owedAmount)}
            </p>
          )}

          {selectedIsExcused ? (
            <div className="space-y-2">
              {selectedCell?.excuseReason && (
                <p className="text-xs text-slate-600">Motivo: {selectedCell.excuseReason}</p>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmToggle}
                className="w-full min-h-10 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
              >
                {saving ? 'Guardando...' : 'Volver a cobrar este día'}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div>
                <label
                  htmlFor="excuse-reason"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Motivo (opcional)
                </label>
                <input
                  id="excuse-reason"
                  type="text"
                  maxLength={200}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Ej: En taller, día libre..."
                  className="w-full min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmToggle}
                className="w-full min-h-10 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
              >
                {saving ? 'Guardando...' : 'Exonerar día (no cobrar)'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
