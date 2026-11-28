import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getTodayRD } from '../lib/dates';
import { computeAssignmentLedger } from '../lib/ledger';
import type {
  Assignment,
  AssignmentLedger,
  ExcusedDay,
  Motorcycle,
  Payment,
  Renter,
} from '../types/domain';

export function useAppData(enabled: boolean) {
  const [motorcycles, setMotorcycles] = useState<Motorcycle[]>([]);
  const [renters, setRenters] = useState<Renter[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [excusedDays, setExcusedDays] = useState<ExcusedDay[]>([]);
  const [loadedFlags, setLoadedFlags] = useState({
    motorcycles: false,
    renters: false,
    assignments: false,
    payments: false,
    excusedDays: false,
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !db) return;

    const handleErr = (err: Error) => {
      setError(`Error sincronizando datos: ${err.message}`);
    };

    const unsubMotos = onSnapshot(
      collection(db, 'motorcycles'),
      (snap) => {
        setMotorcycles(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Motorcycle, 'id'>) })),
        );
        setLoadedFlags((f) => ({ ...f, motorcycles: true }));
      },
      handleErr,
    );

    const unsubRenters = onSnapshot(
      collection(db, 'renters'),
      (snap) => {
        setRenters(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Renter, 'id'>) })));
        setLoadedFlags((f) => ({ ...f, renters: true }));
      },
      handleErr,
    );

    const unsubAssignments = onSnapshot(
      collection(db, 'assignments'),
      (snap) => {
        setAssignments(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Assignment, 'id'>) })),
        );
        setLoadedFlags((f) => ({ ...f, assignments: true }));
      },
      handleErr,
    );

    const unsubPayments = onSnapshot(
      collection(db, 'payments'),
      (snap) => {
        setPayments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Payment, 'id'>) })));
        setLoadedFlags((f) => ({ ...f, payments: true }));
      },
      handleErr,
    );

    const unsubExcused = onSnapshot(
      collection(db, 'excusedDays'),
      (snap) => {
        setExcusedDays(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExcusedDay, 'id'>) })),
        );
        setLoadedFlags((f) => ({ ...f, excusedDays: true }));
      },
      handleErr,
    );

    return () => {
      unsubMotos();
      unsubRenters();
      unsubAssignments();
      unsubPayments();
      unsubExcused();
    };
  }, [enabled]);

  const [today, setToday] = useState<string>(() => getTodayRD());

  useEffect(() => {
    const syncToday = () => {
      const next = getTodayRD();
      setToday((prev) => (prev === next ? prev : next));
    };
    const intervalId = window.setInterval(syncToday, 60_000);
    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', syncToday);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', syncToday);
    };
  }, []);

  const paymentsByAssignmentId = useMemo(() => {
    const map: Record<string, Payment[]> = {};
    for (const p of payments) {
      if (!map[p.assignmentId]) map[p.assignmentId] = [];
      map[p.assignmentId].push(p);
    }
    return map;
  }, [payments]);

  const excusedByAssignmentId = useMemo(() => {
    const map: Record<string, ExcusedDay[]> = {};
    for (const ex of excusedDays) {
      if (!map[ex.assignmentId]) map[ex.assignmentId] = [];
      map[ex.assignmentId].push(ex);
    }
    return map;
  }, [excusedDays]);

  const ledgersByAssignmentId = useMemo(() => {
    const map: Record<string, AssignmentLedger> = {};
    for (const assignment of assignments) {
      map[assignment.id] = computeAssignmentLedger({
        assignment,
        payments: paymentsByAssignmentId[assignment.id] ?? [],
        excusedDays: excusedByAssignmentId[assignment.id] ?? [],
        today,
      });
    }
    return map;
  }, [assignments, paymentsByAssignmentId, excusedByAssignmentId, today]);

  const loading =
    enabled &&
    Boolean(db) &&
    !(
      loadedFlags.motorcycles &&
      loadedFlags.renters &&
      loadedFlags.assignments &&
      loadedFlags.payments &&
      loadedFlags.excusedDays
    );

  return {
    motorcycles,
    renters,
    assignments,
    payments,
    excusedDays,
    paymentsByAssignmentId,
    excusedByAssignmentId,
    ledgersByAssignmentId,
    today,
    loading,
    error,
  };
}
