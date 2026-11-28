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

function omitUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      clean[k] = v;
    }
  }
  return clean;
}

export async function createMotorcycle(
  db: Firestore,
  input: { name: string; plate?: string; model?: string; color?: string; notes?: string },
): Promise<string> {
  const name = input.name.trim();
  if (!name) throw new Error('El nombre de la moto es obligatorio.');
  const ref = doc(collection(db, 'motorcycles'));
  await setDoc(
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
  );
  return ref.id;
}

export async function updateMotorcycle(
  db: Firestore,
  id: string,
  patch: Partial<Pick<Motorcycle, 'name' | 'plate' | 'model' | 'color' | 'notes' | 'status'>>,
): Promise<void> {
  const ref = doc(db, 'motorcycles', id);
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.name !== undefined) payload.name = patch.name.trim();
  if (patch.plate !== undefined) payload.plate = patch.plate.trim();
  if (patch.model !== undefined) payload.model = patch.model.trim();
  if (patch.color !== undefined) payload.color = patch.color.trim();
  if (patch.notes !== undefined) payload.notes = patch.notes.trim();
  if (patch.status !== undefined) payload.status = patch.status;
  await updateDoc(ref, payload);
}

export async function createRenter(
  db: Firestore,
  input: { name: string; cedula?: string; phone?: string; notes?: string },
): Promise<string> {
  const name = input.name.trim();
  if (!name) throw new Error('El nombre de la persona es obligatorio.');
  const ref = doc(collection(db, 'renters'));
  await setDoc(
    ref,
    omitUndefined({
      name,
      cedula: input.cedula?.trim() || undefined,
      phone: input.phone?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
  return ref.id;
}

export async function updateRenter(
  db: Firestore,
  id: string,
  patch: Partial<Pick<Renter, 'name' | 'cedula' | 'phone' | 'notes'>>,
): Promise<void> {
  const ref = doc(db, 'renters', id);
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.name !== undefined) payload.name = patch.name.trim();
  if (patch.cedula !== undefined) payload.cedula = patch.cedula.trim();
  if (patch.phone !== undefined) payload.phone = patch.phone.trim();
  if (patch.notes !== undefined) payload.notes = patch.notes.trim();
  await updateDoc(ref, payload);
}

export async function assignMotorcycle(
  db: Firestore,
  input: {
    motorcycleId: string;
    motorcycleLabel: string;
    renterId: string;
    renterName: string;
    dailyRate: number;
    startDate: string;
    notes?: string;
  },
): Promise<string> {
  if (!Number.isInteger(input.dailyRate) || input.dailyRate <= 0) {
    throw new Error('La tarifa diaria debe ser un número entero mayor a 0.');
  }
  const assignmentRef = doc(collection(db, 'assignments'));
  const motoRef = doc(db, 'motorcycles', input.motorcycleId);

  const batch = writeBatch(db);
  batch.set(
    assignmentRef,
    omitUndefined({
      motorcycleId: input.motorcycleId,
      renterId: input.renterId,
      motorcycleLabel: input.motorcycleLabel.trim(),
      renterName: input.renterName.trim(),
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
  await batch.commit();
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
  await batch.commit();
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
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    throw new Error('El monto debe ser un número entero mayor a 0.');
  }
  const ref = doc(collection(db, 'payments'));
  await setDoc(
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
  );
  return ref.id;
}

export async function voidPayment(db: Firestore, paymentId: string): Promise<void> {
  const ref = doc(db, 'payments', paymentId);
  await updateDoc(ref, {
    voided: true,
    voidedAt: serverTimestamp(),
  });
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
    await deleteDoc(ref);
  } else {
    await setDoc(
      ref,
      omitUndefined({
        assignmentId: input.assignmentId,
        date: input.date,
        reason: input.reason?.trim() || undefined,
        createdAt: serverTimestamp(),
        recordedBy: input.recordedBy,
      }),
    );
  }
}
