import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type { Motorcycle, Renter } from '../types/domain';

const MAX_DAILY_RATE = 100_000;
const MAX_PAYMENT_AMOUNT = 1_000_000;

function omitUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      clean[k] = v;
    }
  }
  return clean;
}

/**
 * Firestore Web SDK write promises only resolve after server ACK, so awaiting them
 * while offline hangs the UI indefinitely even though local cache writes happen synchronously.
 */
async function settleWrite(promise: Promise<unknown>): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    promise.catch(() => {
      // Sync errors will surface through Firestore snapshots/listeners once back online.
    });
    return;
  }
  await promise;
}

export async function createMotorcycle(
  db: Firestore,
  input: { name: string; plate?: string; model?: string; color?: string; notes?: string },
): Promise<string> {
  const name = input.name.trim();
  if (!name) throw new Error('El nombre de la moto es obligatorio.');
  const ref = doc(collection(db, 'motorcycles'));
  await settleWrite(
    setDoc(
      ref,
      omitUndefined({
        name,
        plate: input.plate?.trim() || undefined,
        model: input.model?.trim() || undefined,
        color: input.color?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        status: 'available',
        currentAssignmentId: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    ),
  );
  return ref.id;
}

export async function updateMotorcycle(
  db: Firestore,
  id: string,
  patch: Partial<Pick<Motorcycle, 'name' | 'plate' | 'model' | 'color' | 'notes' | 'status'>>,
  relatedAssignmentIds: string[] = [],
): Promise<void> {
  const ref = doc(db, 'motorcycles', id);
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.name !== undefined) {
    const trimmed = patch.name.trim();
    if (!trimmed) throw new Error('El nombre de la moto es obligatorio.');
    payload.name = trimmed;
  }
  if (patch.plate !== undefined) payload.plate = patch.plate.trim();
  if (patch.model !== undefined) payload.model = patch.model.trim();
  if (patch.color !== undefined) payload.color = patch.color.trim();
  if (patch.notes !== undefined) payload.notes = patch.notes.trim();
  if (patch.status !== undefined) payload.status = patch.status;

  if (payload.name && relatedAssignmentIds.length > 0) {
    const batch = writeBatch(db);
    batch.update(ref, payload);
    for (const assignmentId of relatedAssignmentIds) {
      batch.update(doc(db, 'assignments', assignmentId), {
        motorcycleLabel: payload.name,
        updatedAt: serverTimestamp(),
      });
    }
    await settleWrite(batch.commit());
    return;
  }

  await settleWrite(updateDoc(ref, payload));
}

export async function createRenter(
  db: Firestore,
  input: { name: string; cedula?: string; phone?: string; notes?: string },
): Promise<string> {
  const name = input.name.trim();
  if (!name) throw new Error('El nombre de la persona es obligatorio.');
  const ref = doc(collection(db, 'renters'));
  await settleWrite(
    setDoc(
      ref,
      omitUndefined({
        name,
        cedula: input.cedula?.trim() || undefined,
        phone: input.phone?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    ),
  );
  return ref.id;
}

export async function updateRenter(
  db: Firestore,
  id: string,
  patch: Partial<Pick<Renter, 'name' | 'cedula' | 'phone' | 'notes'>>,
  relatedAssignmentIds: string[] = [],
): Promise<void> {
  const ref = doc(db, 'renters', id);
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.name !== undefined) {
    const trimmed = patch.name.trim();
    if (!trimmed) throw new Error('El nombre de la persona es obligatorio.');
    payload.name = trimmed;
  }
  if (patch.cedula !== undefined) payload.cedula = patch.cedula.trim();
  if (patch.phone !== undefined) payload.phone = patch.phone.trim();
  if (patch.notes !== undefined) payload.notes = patch.notes.trim();

  if (payload.name && relatedAssignmentIds.length > 0) {
    const batch = writeBatch(db);
    batch.update(ref, payload);
    for (const assignmentId of relatedAssignmentIds) {
      batch.update(doc(db, 'assignments', assignmentId), {
        renterName: payload.name,
        updatedAt: serverTimestamp(),
      });
    }
    await settleWrite(batch.commit());
    return;
  }

  await settleWrite(updateDoc(ref, payload));
}

export async function assignMotorcycle(
  db: Firestore,
  input: {
    motorcycleId: string;
    motorcycleLabel: string;
    renterId?: string;
    renterName?: string;
    newRenter?: { name: string; cedula?: string; phone?: string };
    dailyRate: number;
    startDate: string;
    notes?: string;
  },
): Promise<string> {
  if (!Number.isInteger(input.dailyRate) || input.dailyRate <= 0 || input.dailyRate > MAX_DAILY_RATE) {
    throw new Error(`La tarifa diaria debe ser un número entero entre 1 y ${MAX_DAILY_RATE.toLocaleString('en-US')}.`);
  }

  const batch = writeBatch(db);
  let renterId = input.renterId;
  let renterName = input.renterName?.trim() ?? '';

  if (!renterId && input.newRenter) {
    const newName = input.newRenter.name.trim();
    if (!newName) throw new Error('El nombre de la persona es obligatorio.');
    const renterRef = doc(collection(db, 'renters'));
    renterId = renterRef.id;
    renterName = newName;
    batch.set(
      renterRef,
      omitUndefined({
        name: newName,
        cedula: input.newRenter.cedula?.trim() || undefined,
        phone: input.newRenter.phone?.trim() || undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  }

  if (!renterId || !renterName) {
    throw new Error('Selecciona o crea una persona para asignar la moto.');
  }

  const assignmentRef = doc(collection(db, 'assignments'));
  const motoRef = doc(db, 'motorcycles', input.motorcycleId);

  batch.set(
    assignmentRef,
    omitUndefined({
      motorcycleId: input.motorcycleId,
      renterId,
      motorcycleLabel: input.motorcycleLabel.trim(),
      renterName,
      dailyRate: input.dailyRate,
      startDate: input.startDate,
      endDate: null,
      status: 'active',
      notes: input.notes?.trim() || undefined,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
  batch.update(motoRef, {
    status: 'assigned',
    currentAssignmentId: assignmentRef.id,
    updatedAt: serverTimestamp(),
  });
  await settleWrite(batch.commit());
  return assignmentRef.id;
}

export async function unassignMotorcycle(
  db: Firestore,
  input: { assignmentId: string; motorcycleId: string; endDate: string },
): Promise<void> {
  const assignmentRef = doc(db, 'assignments', input.assignmentId);
  const motoRef = doc(db, 'motorcycles', input.motorcycleId);

  const batch = writeBatch(db);
  batch.update(assignmentRef, {
    status: 'ended',
    endDate: input.endDate,
    updatedAt: serverTimestamp(),
  });
  batch.update(motoRef, {
    status: 'available',
    currentAssignmentId: null,
    updatedAt: serverTimestamp(),
  });
  await settleWrite(batch.commit());
}

export async function recordPayment(
  db: Firestore,
  input: {
    assignmentId: string;
    renterId: string;
    motorcycleId: string;
    amount: number;
    businessDate: string;
    note?: string;
    recordedBy: string;
  },
): Promise<string> {
  if (
    !Number.isInteger(input.amount) ||
    input.amount <= 0 ||
    input.amount > MAX_PAYMENT_AMOUNT
  ) {
    throw new Error(
      `El monto debe ser un número entero entre 1 y ${MAX_PAYMENT_AMOUNT.toLocaleString('en-US')}.`,
    );
  }
  const ref = doc(collection(db, 'payments'));
  await settleWrite(
    setDoc(
      ref,
      omitUndefined({
        assignmentId: input.assignmentId,
        renterId: input.renterId,
        motorcycleId: input.motorcycleId,
        amount: input.amount,
        paidAt: serverTimestamp(),
        businessDate: input.businessDate,
        note: input.note?.trim() || undefined,
        voided: false,
        voidedAt: null,
        recordedBy: input.recordedBy,
      }),
    ),
  );
  return ref.id;
}

export async function voidPayment(db: Firestore, paymentId: string): Promise<void> {
  const ref = doc(db, 'payments', paymentId);
  await settleWrite(
    updateDoc(ref, {
      voided: true,
      voidedAt: serverTimestamp(),
    }),
  );
}

export async function toggleExcusedDay(
  db: Firestore,
  input: {
    assignmentId: string;
    date: string;
    currentlyExcused: boolean;
    reason?: string;
    recordedBy: string;
  },
): Promise<void> {
  const docId = `${input.assignmentId}_${input.date}`;
  const ref = doc(db, 'excusedDays', docId);
  if (input.currentlyExcused) {
    await settleWrite(deleteDoc(ref));
  } else {
    await settleWrite(
      setDoc(
        ref,
        omitUndefined({
          assignmentId: input.assignmentId,
          date: input.date,
          reason: input.reason?.trim() || undefined,
          createdAt: serverTimestamp(),
          recordedBy: input.recordedBy,
        }),
      ),
    );
  }
}
