import { useMemo, useState } from 'react';
import { Bike, LogOut } from 'lucide-react';
import { db, isFirebaseConfigured } from './lib/firebase';
import {
  assignMotorcycle,
  createMotorcycle,
  createRenter,
  recordPayment,
  toggleExcusedDay,
  unassignMotorcycle,
  updateMotorcycle,
  updateRenter,
  voidPayment,
} from './lib/repositories';
import { useAuth } from './hooks/useAuth';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useAppData } from './hooks/useAppData';
import type { Assignment, Motorcycle, Renter } from './types/domain';
import { LoginScreen } from './components/LoginScreen';
import { OfflineBanner } from './components/OfflineBanner';
import { BottomNav, type NavTab } from './components/BottomNav';
import { PaymentModal } from './components/PaymentModal';
import { CobrosPage } from './pages/CobrosPage';
import { AssignmentDetailPage } from './pages/AssignmentDetailPage';
import { MotosPage } from './pages/MotosPage';
import { PersonasPage } from './pages/PersonasPage';

export default function App() {
  const {
    user,
    loading: authLoading,
    error: authError,
    signIn,
    signInWithGoogle,
    signOut,
  } = useAuth();
  const online = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<NavTab>('cobros');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [paymentModalAssignmentId, setPaymentModalAssignmentId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const appData = useAppData(Boolean(user) && isFirebaseConfigured);

  const motorcyclesById = useMemo(() => {
    const map: Record<string, Motorcycle> = {};
    for (const m of appData.motorcycles) map[m.id] = m;
    return map;
  }, [appData.motorcycles]);

  const rentersById = useMemo(() => {
    const map: Record<string, Renter> = {};
    for (const r of appData.renters) map[r.id] = r;
    return map;
  }, [appData.renters]);

  const assignmentsById = useMemo(() => {
    const map: Record<string, Assignment> = {};
    for (const a of appData.assignments) map[a.id] = a;
    return map;
  }, [appData.assignments]);

  if (!isFirebaseConfigured || !db) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-900 px-4">
        <div className="max-w-md w-full rounded-2xl bg-white p-6 shadow-xl space-y-3">
          <div className="flex items-center gap-2 text-slate-900">
            <Bike className="h-6 w-6" />
            <h1 className="text-xl font-bold">Falta configurar Firebase</h1>
          </div>
          <p className="text-sm text-slate-600">
            Copia el archivo <code className="bg-slate-100 px-1.5 py-0.5 rounded">.env.example</code>{' '}
            a <code className="bg-slate-100 px-1.5 py-0.5 rounded">.env</code> y pega las
            credenciales de tu proyecto de Firebase. Consulta{' '}
            <code className="bg-slate-100 px-1.5 py-0.5 rounded">README.md</code> para los pasos.
          </p>
        </div>
      </div>
    );
  }

  const firestore = db;

  if (authLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-50 text-slate-500 text-sm font-medium">
        Cargando Moto Gestión...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onSignIn={signIn}
        onGoogleSignIn={signInWithGoogle}
        error={authError}
      />
    );
  }

  const recordedBy = user.email || user.uid;

  async function runAction(fn: () => Promise<unknown>) {
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ocurrió un error al guardar.';
      setActionError(msg);
      throw err;
    }
  }

  const selectedAssignment = selectedAssignmentId
    ? assignmentsById[selectedAssignmentId]
    : undefined;
  const selectedLedger = selectedAssignment
    ? appData.ledgersByAssignmentId[selectedAssignment.id]
    : undefined;

  const paymentAssignment = paymentModalAssignmentId
    ? assignmentsById[paymentModalAssignmentId]
    : undefined;
  const paymentLedger = paymentAssignment
    ? appData.ledgersByAssignmentId[paymentAssignment.id]
    : undefined;

  return (
    <div className="min-h-dvh bg-slate-50 pb-24">
      <OfflineBanner online={online} />

      <header className="sticky top-0 z-20 bg-slate-900 text-white px-4 py-3 shadow-xs">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bike className="h-5 w-5" />
            <span className="font-extrabold text-base tracking-tight">Moto Gestión</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-300 hidden sm:inline">{user.email}</span>
            <button
              type="button"
              onClick={signOut}
              aria-label="Cerrar sesión"
              className="h-9 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-4">
        {(appData.error || actionError) && (
          <div
            role="alert"
            className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700"
          >
            {actionError || appData.error}
          </div>
        )}

        {appData.loading ? (
          <div className="py-12 text-center text-sm text-slate-500">Cargando datos...</div>
        ) : selectedAssignment && selectedLedger ? (
          <AssignmentDetailPage
            assignment={selectedAssignment}
            renter={rentersById[selectedAssignment.renterId]}
            motorcycle={motorcyclesById[selectedAssignment.motorcycleId]}
            ledger={selectedLedger}
            payments={appData.paymentsByAssignmentId[selectedAssignment.id] ?? []}
            onBack={() => setSelectedAssignmentId(null)}
            onOpenPayment={() => setPaymentModalAssignmentId(selectedAssignment.id)}
            onToggleExcuse={async ({ date, currentlyExcused, reason }) => {
              await runAction(() =>
                toggleExcusedDay(firestore, {
                  assignmentId: selectedAssignment.id,
                  date,
                  currentlyExcused,
                  reason,
                  recordedBy,
                }),
              );
            }}
            onVoidPayment={async (paymentId) => {
              await runAction(() => voidPayment(firestore, paymentId));
            }}
            onUnassign={async () => {
              await runAction(() =>
                unassignMotorcycle(firestore, {
                  assignmentId: selectedAssignment.id,
                  motorcycleId: selectedAssignment.motorcycleId,
                  endDate: appData.today,
                }),
              );
            }}
          />
        ) : activeTab === 'cobros' ? (
          <CobrosPage
            assignments={appData.assignments}
            ledgersByAssignmentId={appData.ledgersByAssignmentId}
            motorcyclesById={motorcyclesById}
            rentersById={rentersById}
            onSelectAssignment={(id) => setSelectedAssignmentId(id)}
            onOpenPayment={(assignment) => setPaymentModalAssignmentId(assignment.id)}
          />
        ) : activeTab === 'motos' ? (
          <MotosPage
            motorcycles={appData.motorcycles}
            renters={appData.renters}
            assignmentsById={assignmentsById}
            today={appData.today}
            onCreateMotorcycle={async (data) => {
              await runAction(() => createMotorcycle(firestore, data));
            }}
            onUpdateMotorcycle={async (id, patch) => {
              const relatedIds = appData.assignments
                .filter((a) => a.motorcycleId === id)
                .map((a) => a.id);
              await runAction(() => updateMotorcycle(firestore, id, patch, relatedIds));
            }}
            onAssignMotorcycle={async (motorcycle, payload) => {
              await runAction(() =>
                assignMotorcycle(firestore, {
                  motorcycleId: motorcycle.id,
                  motorcycleLabel: motorcycle.name,
                  renterId: payload.renterId,
                  renterName: payload.renterId ? rentersById[payload.renterId]?.name : undefined,
                  newRenter: payload.newRenter,
                  dailyRate: payload.dailyRate,
                  startDate: payload.startDate,
                  notes: payload.notes,
                }),
              );
            }}
            onUnassignMotorcycle={async (assignmentId, motorcycleId) => {
              await runAction(() =>
                unassignMotorcycle(firestore, {
                  assignmentId,
                  motorcycleId,
                  endDate: appData.today,
                }),
              );
            }}
            onSelectAssignment={(id) => setSelectedAssignmentId(id)}
          />
        ) : (
          <PersonasPage
            renters={appData.renters}
            assignments={appData.assignments}
            ledgersByAssignmentId={appData.ledgersByAssignmentId}
            onCreateRenter={async (data) => {
              await runAction(() => createRenter(firestore, data));
            }}
            onUpdateRenter={async (id, patch) => {
              const relatedIds = appData.assignments
                .filter((a) => a.renterId === id)
                .map((a) => a.id);
              await runAction(() => updateRenter(firestore, id, patch, relatedIds));
            }}
            onSelectAssignment={(id) => setSelectedAssignmentId(id)}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onChange={(tab) => {
          setSelectedAssignmentId(null);
          setActiveTab(tab);
        }}
      />

      {paymentAssignment && paymentLedger && (
        <PaymentModal
          assignment={paymentAssignment}
          payments={appData.paymentsByAssignmentId[paymentAssignment.id] ?? []}
          excusedDays={appData.excusedByAssignmentId[paymentAssignment.id] ?? []}
          ledger={paymentLedger}
          today={appData.today}
          onConfirm={async ({ amount, note }) => {
            await runAction(() =>
              recordPayment(firestore, {
                assignmentId: paymentAssignment.id,
                renterId: paymentAssignment.renterId,
                motorcycleId: paymentAssignment.motorcycleId,
                amount,
                businessDate: appData.today,
                note: note || undefined,
                recordedBy,
              }),
            );
          }}
          onClose={() => setPaymentModalAssignmentId(null)}
        />
      )}
    </div>
  );
}
