import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Firestore } from 'firebase/firestore';

const mockBatchSet = vi.fn();
const mockBatchUpdate = vi.fn();
const mockBatchCommit = vi.fn().mockResolvedValue(undefined);
const mockSetDoc = vi.fn().mockResolvedValue(undefined);
const mockUpdateDoc = vi.fn().mockResolvedValue(undefined);
const mockDeleteDoc = vi.fn().mockResolvedValue(undefined);

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db, name: string) => ({ __collection: name })),
  doc: vi.fn((...args: unknown[]) => {
    if (args.length === 1 && typeof args[0] === 'object' && args[0] !== null) {
      const col = args[0] as { __collection: string };
      return { id: `auto_${col.__collection}_1`, path: `${col.__collection}/auto_${col.__collection}_1` };
    }
    const [, colName, id] = args as [unknown, string, string];
    return { id, path: `${colName}/${id}` };
  }),
  setDoc: (...args: unknown[]) => mockSetDoc(...args),
  updateDoc: (...args: unknown[]) => mockUpdateDoc(...args),
  deleteDoc: (...args: unknown[]) => mockDeleteDoc(...args),
  writeBatch: vi.fn(() => ({
    set: mockBatchSet,
    update: mockBatchUpdate,
    commit: mockBatchCommit,
  })),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
}));

import {
  assignMotorcycle,
  recordPayment,
  toggleExcusedDay,
  unassignMotorcycle,
  updateMotorcycle,
  updateRenter,
  voidPayment,
} from './repositories';

const fakeDb = {} as Firestore;

describe('Firestore repositories', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects zero, negative, and non-integer payment amounts', async () => {
    const base = {
      assignmentId: 'a1',
      renterId: 'r1',
      motorcycleId: 'm1',
      businessDate: '2026-11-28',
      recordedBy: 'uid1',
    };
    await expect(recordPayment(fakeDb, { ...base, amount: 0 })).rejects.toThrow();
    await expect(recordPayment(fakeDb, { ...base, amount: -300 })).rejects.toThrow();
    await expect(recordPayment(fakeDb, { ...base, amount: 150.5 })).rejects.toThrow();
    await expect(recordPayment(fakeDb, { ...base, amount: 1_000_001 })).rejects.toThrow();
    expect(mockSetDoc).not.toHaveBeenCalled();
  });

  it('rejects dailyRate above 100000 and atomically creates a new renter + assignment in one writeBatch', async () => {
    await expect(
      assignMotorcycle(fakeDb, {
        motorcycleId: 'm1',
        motorcycleLabel: 'CG Roja #1',
        renterId: 'r1',
        renterName: 'Juan Pérez',
        dailyRate: 100_001,
        startDate: '2026-11-28',
      }),
    ).rejects.toThrow();

    const assignmentId = await assignMotorcycle(fakeDb, {
      motorcycleId: 'm1',
      motorcycleLabel: 'CG Roja #1',
      newRenter: { name: 'Pedro Nuevo', cedula: '001-1234567-8' },
      dailyRate: 300,
      startDate: '2026-11-28',
    });

    expect(assignmentId).toBe('auto_assignments_1');
    expect(mockBatchSet).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'renters/auto_renters_1' }),
      expect.objectContaining({ name: 'Pedro Nuevo', cedula: '001-1234567-8' }),
    );
    expect(mockBatchSet).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'assignments/auto_assignments_1' }),
      expect.objectContaining({ renterId: 'auto_renters_1', renterName: 'Pedro Nuevo' }),
    );
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it('updates denormalized assignment labels when editing motorcycle or renter name, and allows clearing optional fields', async () => {
    await updateMotorcycle(
      fakeDb,
      'm1',
      { name: 'CG Azul #2', plate: '' },
      ['a1', 'a2'],
    );
    expect(mockBatchUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'motorcycles/m1' }),
      expect.objectContaining({ name: 'CG Azul #2', plate: '' }),
    );
    expect(mockBatchUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'assignments/a1' }),
      expect.objectContaining({ motorcycleLabel: 'CG Azul #2' }),
    );
    expect(mockBatchUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'assignments/a2' }),
      expect.objectContaining({ motorcycleLabel: 'CG Azul #2' }),
    );

    vi.clearAllMocks();
    await updateRenter(fakeDb, 'r1', { name: 'Carlos Nuevo', cedula: '' }, ['a1']);
    expect(mockBatchUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'renters/r1' }),
      expect.objectContaining({ name: 'Carlos Nuevo', cedula: '' }),
    );
    expect(mockBatchUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'assignments/a1' }),
      expect.objectContaining({ renterName: 'Carlos Nuevo' }),
    );
  });

  it('resolves immediately when offline without hanging on server ACK', async () => {
    const originalOnLine = navigator.onLine;
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    mockSetDoc.mockImplementationOnce(() => new Promise(() => {})); // never resolves while offline

    try {
      const id = await recordPayment(fakeDb, {
        assignmentId: 'a1',
        renterId: 'r1',
        motorcycleId: 'm1',
        amount: 300,
        businessDate: '2026-11-28',
        recordedBy: 'uid1',
      });
      expect(id).toBe('auto_payments_1');
    } finally {
      Object.defineProperty(navigator, 'onLine', { value: originalOnLine, configurable: true });
    }
  });

  it('records valid payment with voided=false and voidedAt=null', async () => {
    const id = await recordPayment(fakeDb, {
      assignmentId: 'a1',
      renterId: 'r1',
      motorcycleId: 'm1',
      amount: 900,
      businessDate: '2026-11-28',
      note: 'Efectivo',
      recordedBy: 'uid1',
    });
    expect(id).toBe('auto_payments_1');
    expect(mockSetDoc).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'payments/auto_payments_1' }),
      expect.objectContaining({
        amount: 900,
        voided: false,
        voidedAt: null,
        note: 'Efectivo',
      }),
    );
  });

  it('uses deterministic ID ${assignmentId}_${date} when toggling excusedDays', async () => {
    await toggleExcusedDay(fakeDb, {
      assignmentId: 'a1',
      date: '2026-11-25',
      currentlyExcused: false,
      reason: 'Taller',
      recordedBy: 'uid1',
    });
    expect(mockSetDoc).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'excusedDays/a1_2026-11-25' }),
      expect.objectContaining({
        assignmentId: 'a1',
        date: '2026-11-25',
        reason: 'Taller',
      }),
    );

    await toggleExcusedDay(fakeDb, {
      assignmentId: 'a1',
      date: '2026-11-25',
      currentlyExcused: true,
      recordedBy: 'uid1',
    });
    expect(mockDeleteDoc).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'excusedDays/a1_2026-11-25' }),
    );
  });

  it('atomically assigns a motorcycle in a single writeBatch', async () => {
    const assignmentId = await assignMotorcycle(fakeDb, {
      motorcycleId: 'm1',
      motorcycleLabel: 'CG Roja #1',
      renterId: 'r1',
      renterName: 'Juan Pérez',
      dailyRate: 300,
      startDate: '2026-11-28',
    });

    expect(assignmentId).toBe('auto_assignments_1');
    expect(mockBatchSet).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'assignments/auto_assignments_1' }),
      expect.objectContaining({
        motorcycleId: 'm1',
        renterId: 'r1',
        status: 'active',
        endDate: null,
        dailyRate: 300,
      }),
    );
    expect(mockBatchUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'motorcycles/m1' }),
      expect.objectContaining({
        status: 'assigned',
        currentAssignmentId: 'auto_assignments_1',
      }),
    );
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it('atomically unassigns a motorcycle and ends the assignment', async () => {
    await unassignMotorcycle(fakeDb, {
      assignmentId: 'a1',
      motorcycleId: 'm1',
      endDate: '2026-11-28',
    });

    expect(mockBatchUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'assignments/a1' }),
      expect.objectContaining({
        status: 'ended',
        endDate: '2026-11-28',
      }),
    );
    expect(mockBatchUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'motorcycles/m1' }),
      expect.objectContaining({
        status: 'available',
        currentAssignmentId: null,
      }),
    );
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it('voids a payment by setting voided=true without deleting', async () => {
    await voidPayment(fakeDb, 'p1');
    expect(mockUpdateDoc).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'payments/p1' }),
      expect.objectContaining({
        voided: true,
        voidedAt: 'SERVER_TS',
      }),
    );
    expect(mockDeleteDoc).not.toHaveBeenCalled();
  });
});
