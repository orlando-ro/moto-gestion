# Moto Gestión Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an offline-capable, real-time mobile-first PWA in Spanish for tracking daily RD$300 motorcycle rentals, overdue balances, interactive calendar grids, motorcycles, and renters using React (Vite) and Firebase (Auth + Firestore).

**Architecture:** A pure TypeScript ledger engine computes daily statuses, overdue balances, partial credits, and live payment previews from local `YYYY-MM-DD` dates in `America/Santo_Domingo`. A React + Vite + Tailwind CSS PWA subscribes to Firestore collections in real time with `persistentLocalCache` enabled for seamless multi-device sync and offline recording, protected by Firebase Auth (Email/Password) and Firestore Security Rules.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS v4, `vite-plugin-pwa`, `lucide-react`, Firebase Web SDK v11+ (Auth + Firestore), Vitest + Testing Library + jsdom.

**Spec:** `docs/superpowers/specs/2026-11-28-moto-gestion-design.md`

## Global Constraints

- Currency is Dominican Pesos (`RD$`), integer amounts only (no cents); default daily rate is `300`.
- All 7 days of the week accrue charges unless explicitly marked as excused (`excusedDays`).
- All business dates are `YYYY-MM-DD` strings computed in `America/Santo_Domingo` (UTC-4, no DST); never derive "today" from UTC.
- UI language is clear, everyday Dominican Spanish (*Al día*, *Atrasado*, *A favor*, *Exonerado*, *Cobrar*, *Moto*, *Placa*, *Cédula*).
- Payments are append-only: corrections mark `voided: true` rather than deleting documents.
- No analytics dashboards, no photo uploads, no public user registration in v1.
- Firestore Security Rules (`firestore.rules`) MUST be authored via the `firestore-rules-author` specialist subagent.

## Review Focus

1. **8:00 PM DR timezone rollover:** At `2026-11-28T23:30:00-04:00` (`2026-11-29T03:30:00Z`), `getTodayRD()` must still return `'2026-11-28'` so no renter is falsely marked late at night (pinned in Task 1).
2. **Retroactively excusing an already-paid day:** Excusing a day that was already covered by prior payments shifts that `dailyRate` forward to the next chargeable day without losing funds (pinned in Task 2).
3. **Unassigning a motorcycle with unpaid debt:** Ending an assignment stops accrual after `endDate`, frees the motorcycle (`status: 'available'`, `currentAssignmentId: null`), and keeps the ended assignment payable under `Retirados con deuda` (pinned in Task 2 & Task 4).
4. **Offline idempotent excused-day toggle:** `excusedDays` uses deterministic document ID `${assignmentId}_${date}` so offline or repeated toggles never create duplicate records (pinned in Task 4).
5. **Invalid payment amounts:** Zero, negative, empty, or non-integer amounts are rejected in both the payment modal UI and repository layer without corrupting balances (pinned in Task 4 & Task 5).

---

## File Structure

- `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `.env.example`, `firebase.json`, `firestore.rules`
- `src/types/domain.ts` — Shared domain types for Firestore records and ledger outputs
- `src/lib/dates.ts` + `src/lib/dates.test.ts` — Pure `America/Santo_Domingo` calendar date helpers
- `src/lib/ledger.ts` + `src/lib/ledger.test.ts` — Pure FIFO day allocation, balance math, and live `previewPayment`
- `src/lib/firebase.ts` — Firebase app, Auth, and Firestore with `persistentLocalCache`
- `src/lib/repositories.ts` + `src/lib/repositories.test.ts` — Typed Firestore CRUD & atomic write batches
- `src/hooks/useAuth.ts`, `src/hooks/useOnlineStatus.ts`, `src/hooks/useAppData.ts`
- `src/components/LoginScreen.tsx` + `src/components/LoginScreen.test.tsx`
- `src/components/OfflineBanner.tsx`, `src/components/BottomNav.tsx`
- `src/components/PaymentModal.tsx` + `src/components/PaymentModal.test.tsx`
- `src/components/CalendarGrid.tsx` + `src/components/CalendarGrid.test.tsx`
- `src/components/MotorcycleFormModal.tsx`, `src/components/AssignMotorcycleModal.tsx`, `src/components/RenterFormModal.tsx`
- `src/pages/CobrosPage.tsx`, `src/pages/AssignmentDetailPage.tsx`, `src/pages/MotosPage.tsx`, `src/pages/PersonasPage.tsx`
- `src/App.tsx`, `src/main.tsx`, `src/index.css`, `README.md`

---

### Task 1: Project Scaffold, Domain Types & DR Date Utilities

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/index.css`, `src/main.tsx`
- Create: `src/types/domain.ts`
- Create: `src/lib/dates.ts`
- Test: `src/lib/dates.test.ts`

**Interfaces:**
- Produces in `src/types/domain.ts`:
  - `MotorcycleStatus = 'available' | 'assigned' | 'maintenance'`
  - `Motorcycle`, `Renter` (includes optional `cedula`), `Assignment`, `Payment`, `ExcusedDay`
  - `DayCellStatus = 'paid' | 'partial' | 'unpaid' | 'excused' | 'future' | 'outside'`
  - `DayCell = { date: string; status: DayCellStatus; paidAmount: number; owedAmount: number; isToday: boolean; excuseReason?: string }`
  - `AssignmentLedger = { assignmentId: string; today: string; effectiveEndDate: string; dailyRate: number; totalPaid: number; totalChargedUpToToday: number; balance: number; owedAmount: number; creditAmount: number; unpaidDaysCount: number; advanceDaysCount: number; todayCovered: boolean; days: Record<string, DayCell>; unpaidDates: string[]; status: 'overdue' | 'current' | 'ahead' }`
  - `PaymentPreview = { amount: number; newlyPaidDates: string[]; partialDate: { date: string; paidAmount: number; remainingAmount: number } | null; stillUnpaidDates: string[]; todayCovered: boolean; resultingBalance: number; resultingOwedAmount: number; resultingCreditAmount: number; summaryText: string }`
- Produces in `src/lib/dates.ts`:
  - `RD_TIMEZONE = 'America/Santo_Domingo'`
  - `getTodayRD(now?: Date): string`
  - `addDaysISO(dateISO: string, days: number): string`
  - `compareDatesISO(a: string, b: string): number`
  - `enumerateDatesISO(startISO: string, endISO: string): string[]`
  - `formatShortDayES(dateISO: string): string` (e.g. `"Lun 23"` or `"Sáb 28"`)
  - `getMonthGridDates(year: number, monthIndex0: number): Array<string | null>` (Monday-first 7-column calendar cells)

- [ ] **Step 1: Initialize git repo and scaffold Vite + React + TypeScript + Tailwind + Vitest + PWA**
  - Run `git init`, create `.gitignore`, commit existing `docs/superpowers/specs/2026-11-28-moto-gestion-design.md`.
  - Initialize `package.json` with dependencies (`react`, `react-dom`, `firebase`, `lucide-react`) and devDependencies (`vite`, `@vitejs/plugin-react`, `vite-plugin-pwa`, `tailwindcss`, `@tailwindcss/vite`, `typescript`, `@types/react`, `@types/react-dom`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`).
  - Configure `vite.config.ts` with `react()`, `tailwindcss()`, `VitePWA` (Spanish app name `"Moto Gestión"`, standalone display, theme color), and Vitest `jsdom` test environment.
  - Install dependencies with `npm install`.

- [ ] **Step 2: Create `src/types/domain.ts`**
  - Define all interfaces listed in Produces above matching the spec's Firestore collections and ledger outputs.

- [ ] **Step 3: Write failing tests in `src/lib/dates.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { addDaysISO, enumerateDatesISO, formatShortDayES, getTodayRD } from './dates';

describe('dates (America/Santo_Domingo)', () => {
  it('returns DR local date even after 8 PM when UTC is next day', () => {
    const lateNightDR = new Date('2026-11-29T03:30:00Z'); // 11:30 PM on Nov 28 in DR
    expect(getTodayRD(lateNightDR)).toBe('2026-11-28');
  });

  it('adds days across month and leap-year boundaries', () => {
    expect(addDaysISO('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDaysISO('2026-11-30', 1)).toBe('2026-12-01');
  });

  it('enumerates inclusive date ranges and returns empty when start > end', () => {
    expect(enumerateDatesISO('2026-11-26', '2026-11-28')).toEqual([
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
    ]);
    expect(enumerateDatesISO('2026-11-29', '2026-11-28')).toEqual([]);
  });

  it('formats short Spanish day labels', () => {
    expect(formatShortDayES('2026-11-28')).toBe('Sáb 28');
  });
});
```

- [ ] **Step 4: Run tests to verify they fail**
  - Run: `npx vitest run src/lib/dates.test.ts`
  - Expected: FAIL (module `./dates` not found).

- [ ] **Step 5: Implement `src/lib/dates.ts`**
  - Use `Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo', year: 'numeric', month: '2-digit', day: '2-digit' })` for `getTodayRD`.
  - Perform `addDaysISO` using `Date.UTC(y, m - 1, d + days)` to avoid host timezone/DST drift.

- [ ] **Step 6: Run tests and verify pass**
  - Run: `npx vitest run src/lib/dates.test.ts`
  - Expected: PASS (4/4 tests).

- [ ] **Step 7: Commit**
  - `git add -A && git commit -m "chore: scaffold Vite PWA project, domain types, and DR date utilities"`

---

### Task 2: Pure Ledger & Payment Preview Engine (TDD)

**Files:**
- Create: `src/lib/ledger.ts`
- Test: `src/lib/ledger.test.ts`

**Interfaces:**
- Consumes: `Assignment`, `Payment`, `ExcusedDay`, `AssignmentLedger`, `PaymentPreview` from `src/types/domain.ts`; `addDaysISO`, `compareDatesISO`, `enumerateDatesISO`, `formatShortDayES` from `src/lib/dates.ts`.
- Produces in `src/lib/ledger.ts`:
  - `formatRD(amount: number): string` (e.g. `formatRD(1200)` -> `'RD$1,200'`)
  - `computeAssignmentLedger(params: { assignment: Pick<Assignment, 'id' | 'startDate' | 'endDate' | 'dailyRate'>; payments: Array<Pick<Payment, 'amount' | 'voided'>>; excusedDays: Array<Pick<ExcusedDay, 'date' | 'reason'>>; today: string }): AssignmentLedger`
  - `previewPayment(params: { assignment: Pick<Assignment, 'id' | 'startDate' | 'endDate' | 'dailyRate'>; payments: Array<Pick<Payment, 'amount' | 'voided'>>; excusedDays: Array<Pick<ExcusedDay, 'date' | 'reason'>>; today: string; candidateAmount: number }): PaymentPreview`

- [ ] **Step 1: Write failing tests in `src/lib/ledger.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { computeAssignmentLedger, formatRD, previewPayment } from './ledger';

const baseAssignment = {
  id: 'a1',
  startDate: '2026-11-23', // Mon
  endDate: null,
  dailyRate: 300,
};

describe('ledger engine', () => {
  it('formats RD$ integers with comma separators', () => {
    expect(formatRD(1200)).toBe('RD$1,200');
  });

  it('computes overdue days up to today and allocates RD$900 FIFO in preview', () => {
    // Nov 23..28 = 6 days = RD$1,800 owed
    const ledger = computeAssignmentLedger({
      assignment: baseAssignment,
      payments: [],
      excusedDays: [],
      today: '2026-11-28',
    });
    expect(ledger.status).toBe('overdue');
    expect(ledger.owedAmount).toBe(1800);
    expect(ledger.unpaidDaysCount).toBe(6);
    expect(ledger.todayCovered).toBe(false);

    const preview = previewPayment({
      assignment: baseAssignment,
      payments: [],
      excusedDays: [],
      today: '2026-11-28',
      candidateAmount: 900,
    });
    expect(preview.newlyPaidDates).toEqual(['2026-11-23', '2026-11-24', '2026-11-25']);
    expect(preview.stillUnpaidDates).toEqual(['2026-11-26', '2026-11-27', '2026-11-28']);
    expect(preview.todayCovered).toBe(false);
    expect(preview.resultingOwedAmount).toBe(900);
    expect(preview.summaryText).toContain('Lun 23');
    expect(preview.summaryText).toContain('Todavía debe');
  });

  it('handles partial payment (RD$450) leaving RD$150 credit on next day', () => {
    const ledger = computeAssignmentLedger({
      assignment: baseAssignment,
      payments: [{ amount: 450, voided: false }],
      excusedDays: [],
      today: '2026-11-25', // 3 days = 900
    });
    expect(ledger.days['2026-11-23'].status).toBe('paid');
    expect(ledger.days['2026-11-24'].status).toBe('partial');
    expect(ledger.days['2026-11-24'].paidAmount).toBe(150);
    expect(ledger.days['2026-11-24'].owedAmount).toBe(150);
    expect(ledger.days['2026-11-25'].status).toBe('unpaid');
    expect(ledger.owedAmount).toBe(450);
  });

  it('shifts prior payment forward when an already-paid day is retroactively excused', () => {
    const ledger = computeAssignmentLedger({
      assignment: baseAssignment,
      payments: [{ amount: 600, voided: false }],
      excusedDays: [{ date: '2026-11-23', reason: 'Taller' }],
      today: '2026-11-25',
    });
    expect(ledger.days['2026-11-23'].status).toBe('excused');
    expect(ledger.days['2026-11-24'].status).toBe('paid');
    expect(ledger.days['2026-11-25'].status).toBe('paid');
    expect(ledger.status).toBe('current');
    expect(ledger.owedAmount).toBe(0);
    expect(ledger.todayCovered).toBe(true);
  });

  it('excludes voided payments and supports advance payments into future days', () => {
    const ledger = computeAssignmentLedger({
      assignment: baseAssignment,
      payments: [
        { amount: 900, voided: true },
        { amount: 1200, voided: false },
      ],
      excusedDays: [],
      today: '2026-11-25', // 3 days = 900 -> 300 ahead
    });
    expect(ledger.status).toBe('ahead');
    expect(ledger.creditAmount).toBe(300);
    expect(ledger.advanceDaysCount).toBe(1);
    expect(ledger.days['2026-11-26'].status).toBe('paid');
  });

  it('stops accruing after endDate and preserves remaining debt for ended assignments', () => {
    const ledger = computeAssignmentLedger({
      assignment: { ...baseAssignment, endDate: '2026-11-25', dailyRate: 400 },
      payments: [{ amount: 400, voided: false }],
      excusedDays: [],
      today: '2026-11-28',
    });
    expect(ledger.totalChargedUpToToday).toBe(1200); // 3 days * 400
    expect(ledger.owedAmount).toBe(800);
    expect(ledger.days['2026-11-26']).toBeUndefined();
  });

  it('handles future startDate without overdue balance', () => {
    const ledger = computeAssignmentLedger({
      assignment: { ...baseAssignment, startDate: '2026-11-30' },
      payments: [],
      excusedDays: [],
      today: '2026-11-28',
    });
    expect(ledger.owedAmount).toBe(0);
    expect(ledger.status).toBe('current');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**
  - Run: `npx vitest run src/lib/ledger.test.ts`
  - Expected: FAIL (module `./ledger` not found).

- [ ] **Step 3: Implement `src/lib/ledger.ts`**
  - Implement `computeAssignmentLedger`, `previewPayment`, and `formatRD` with deterministic FIFO allocation across non-excused dates, allocating any surplus beyond `effectiveEndDate` onto future non-excused dates (unless `endDate` is set, in which case surplus stays as `creditAmount`).
  - Generate clear Spanish `summaryText` in `previewPayment` explicitly stating newly covered dates, partial credit if any, whether today is covered, and remaining debt or advance credit.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/lib/ledger.test.ts`
  - Expected: PASS (all tests).

- [ ] **Step 5: Commit**
  - `git add src/lib/ledger.ts src/lib/ledger.test.ts && git commit -m "feat: add pure FIFO ledger and live payment preview engine"`

---

### Task 3: Firebase Setup, Offline Persistence, Auth & Firestore Rules

**Files:**
- Create: `.env.example`, `firebase.json`, `firestore.rules`
- Create: `src/lib/firebase.ts`
- Create: `src/hooks/useAuth.ts`, `src/hooks/useOnlineStatus.ts`
- Create: `src/components/LoginScreen.tsx`, `src/components/OfflineBanner.tsx`
- Test: `src/components/LoginScreen.test.tsx`

**Interfaces:**
- Produces in `src/lib/firebase.ts`:
  - `isFirebaseConfigured: boolean`
  - `auth: Auth | null`
  - `db: Firestore | null`
- Produces in `src/hooks/useAuth.ts`:
  - `useAuth(): { user: User | null; loading: boolean; error: string | null; signIn: (email: string, password: string) => Promise<void>; signOut: () => Promise<void> }`
- Produces in `src/hooks/useOnlineStatus.ts`:
  - `useOnlineStatus(): boolean`

- [ ] **Step 1: Delegate `firestore.rules` authoring to `firestore-rules-author` subagent**
  - Pass the exact schema of `motorcycles`, `renters`, `assignments`, `payments` (append-only; updates only allowed to set `voided: true` + `voidedAt`, never delete), and `excusedDays` (authenticated family users only, strict field type & integer amount validation).
  - Save the resulting `firestore.rules` and create `firebase.json` pointing to `dist` (SPA rewrites) and `firestore.rules`.

- [ ] **Step 2: Create `.env.example`, `src/lib/firebase.ts`, `src/hooks/useAuth.ts`, `src/hooks/useOnlineStatus.ts`**
  - In `src/lib/firebase.ts`, read `VITE_FIREBASE_*` env vars. When configured, initialize Firestore with `initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })`. When env vars are missing, export `isFirebaseConfigured = false` so the UI shows a friendly setup screen instead of crashing.

- [ ] **Step 3: Write failing test `src/components/LoginScreen.test.tsx`**
  - Verifies email + password inputs, Spanish labels (`Correo`, `Contraseña`, `Entrar`), calls `onSignIn(email, password)` on submit, and displays error message when provided.

- [ ] **Step 4: Run test to verify fail, implement `LoginScreen.tsx` and `OfflineBanner.tsx`, re-run to pass**
  - Run: `npx vitest run src/components/LoginScreen.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add .env.example firebase.json firestore.rules src/lib/firebase.ts src/hooks/useAuth.ts src/hooks/useOnlineStatus.ts src/components/LoginScreen.tsx src/components/LoginScreen.test.tsx src/components/OfflineBanner.tsx && git commit -m "feat: add Firebase offline client, auth login screen, and Firestore security rules"`

---

### Task 4: Firestore Repositories & Real-Time Data Hook

**Files:**
- Create: `src/lib/repositories.ts`
- Create: `src/hooks/useAppData.ts`
- Test: `src/lib/repositories.test.ts`

**Interfaces:**
- Consumes: `db` from `src/lib/firebase.ts`; domain types from `src/types/domain.ts`; `computeAssignmentLedger` from `src/lib/ledger.ts`; `getTodayRD` from `src/lib/dates.ts`.
- Produces in `src/lib/repositories.ts`:
  - `createMotorcycle(db, input: { name: string; plate?: string; model?: string; color?: string; notes?: string }): Promise<string>`
  - `updateMotorcycle(db, id: string, patch: Partial<Pick<Motorcycle, 'name' | 'plate' | 'model' | 'color' | 'notes' | 'status'>>): Promise<void>`
  - `createRenter(db, input: { name: string; cedula?: string; phone?: string; notes?: string }): Promise<string>`
  - `updateRenter(db, id: string, patch: Partial<Pick<Renter, 'name' | 'cedula' | 'phone' | 'notes'>>): Promise<void>`
  - `assignMotorcycle(db, input: { motorcycleId: string; motorcycleLabel: string; renterId: string; renterName: string; dailyRate: number; startDate: string; notes?: string }): Promise<string>` (atomic `writeBatch`: creates assignment + sets motorcycle `status: 'assigned'`, `currentAssignmentId`)
  - `unassignMotorcycle(db, input: { assignmentId: string; motorcycleId: string; endDate: string }): Promise<void>` (atomic `writeBatch`: updates assignment `status: 'ended'`, `endDate` + sets motorcycle `status: 'available'`, `currentAssignmentId: null`)
  - `recordPayment(db, input: { assignmentId: string; renterId: string; motorcycleId: string; amount: number; businessDate: string; note?: string; recordedBy: string }): Promise<string>` (validates positive integer `amount`)
  - `voidPayment(db, paymentId: string): Promise<void>` (sets `voided: true`, `voidedAt`)
  - `toggleExcusedDay(db, input: { assignmentId: string; date: string; currentlyExcused: boolean; reason?: string; recordedBy: string }): Promise<void>` (uses deterministic doc ID `${assignmentId}_${date}`)
- Produces in `src/hooks/useAppData.ts`:
  - `useAppData(enabled: boolean)` returning `{ motorcycles, renters, assignments, payments, excusedDays, ledgersByAssignmentId, loading, error }`

- [ ] **Step 1: Write failing tests in `src/lib/repositories.test.ts`**
  - Mock `firebase/firestore` (`doc`, `collection`, `setDoc`, `updateDoc`, `deleteDoc`, `writeBatch`).
  - Test: `recordPayment` throws on `0`, `-300`, or `150.5`.
  - Test: `toggleExcusedDay` writes/deletes doc with deterministic ID `${assignmentId}_${date}`.
  - Test: `assignMotorcycle` commits a batch updating motorcycle to `assigned` and creating an `active` assignment.
  - Test: `unassignMotorcycle` commits a batch ending the assignment with `endDate` and resetting motorcycle to `available` + `currentAssignmentId: null`.
  - Test: `voidPayment` updates `voided: true` without deleting the document.

- [ ] **Step 2: Run tests to verify fail**
  - Run: `npx vitest run src/lib/repositories.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/repositories.ts` and `src/hooks/useAppData.ts`**
  - In `useAppData.ts`, attach `onSnapshot` listeners to all 5 collections and memoize `ledgersByAssignmentId` using `computeAssignmentLedger` + `getTodayRD()`.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/lib/repositories.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/lib/repositories.ts src/lib/repositories.test.ts src/hooks/useAppData.ts && git commit -m "feat: add Firestore repositories and real-time data subscriptions"`

---

### Task 5: Navigation Shell, `Cobros` Dashboard & Live Payment Modal

**Files:**
- Create: `src/components/BottomNav.tsx`
- Create: `src/components/PaymentModal.tsx`
- Create: `src/pages/CobrosPage.tsx`
- Test: `src/components/PaymentModal.test.tsx`

**Interfaces:**
- Consumes: `Assignment`, `AssignmentLedger`, `Payment`, `ExcusedDay`, `Motorcycle`, `Renter` from `src/types/domain.ts`; `previewPayment`, `formatRD` from `src/lib/ledger.ts`.
- Produces:
  - `BottomNav({ activeTab, onChange })` (`'cobros' | 'motos' | 'personas'`)
  - `PaymentModal({ assignment, payments, excusedDays, ledger, today, onConfirm, onClose })`
  - `CobrosPage({ assignments, ledgersByAssignmentId, motorcyclesById, rentersById, onSelectAssignment, onOpenPayment })`

- [ ] **Step 1: Write failing tests in `src/components/PaymentModal.test.tsx`**
  - Typing `900` updates live preview box to show the exact covered dates and whether today is covered.
  - Clicking quick-fill button `Poner al día` fills `ledger.owedAmount`.
  - Confirm button is disabled for empty, `0`, negative, or decimal amounts.
  - Clicking `Confirmar cobro` calls `onConfirm({ amount: 900, note: '' })`.

- [ ] **Step 2: Run tests to verify fail**
  - Run: `npx vitest run src/components/PaymentModal.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `BottomNav.tsx`, `PaymentModal.tsx`, and `CobrosPage.tsx`**
  - `CobrosPage`: compact summary (atrasados count, al día count, total pendiente RD$), search by renter name / moto name / plate, filter chips (`Todos`, `Atrasados`, `Al día`, `Retirados con deuda`), cards sorted by `owedAmount` descending (most overdue first) with big `Cobrar` button.
  - High-contrast, large tap targets (`min-h-12`) tailored for parents on mobile phones.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/components/PaymentModal.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/components/BottomNav.tsx src/components/PaymentModal.tsx src/components/PaymentModal.test.tsx src/pages/CobrosPage.tsx && git commit -m "feat: add Cobros dashboard, bottom navigation, and live payment modal"`

---

### Task 6: Assignment Detail Page with Interactive Calendar Grid & Payment History

**Files:**
- Create: `src/components/CalendarGrid.tsx`
- Create: `src/pages/AssignmentDetailPage.tsx`
- Test: `src/components/CalendarGrid.test.tsx`

**Interfaces:**
- Consumes: `Assignment`, `AssignmentLedger`, `Payment`, `Renter`, `Motorcycle` from `src/types/domain.ts`; `getMonthGridDates` from `src/lib/dates.ts`; `formatRD` from `src/lib/ledger.ts`.
- Produces:
  - `CalendarGrid({ ledger, startDate, endDate, onToggleExcuse })`
  - `AssignmentDetailPage({ assignment, renter, motorcycle, ledger, payments, onBack, onOpenPayment, onToggleExcuse, onVoidPayment, onUnassign })`

- [ ] **Step 1: Write failing tests in `src/components/CalendarGrid.test.tsx`**
  - Renders paid, partial (with partial RD$ amount), unpaid, and excused cells with distinct accessible labels/styles.
  - Clicking a day cell opens the inline excuse confirmation panel and submits `(date, currentlyExcused, reason)` to `onToggleExcuse`.

- [ ] **Step 2: Run tests to verify fail**
  - Run: `npx vitest run src/components/CalendarGrid.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `CalendarGrid.tsx` and `AssignmentDetailPage.tsx`**
  - `CalendarGrid`: month navigation (prev/next), legend (`Pagado`, `Abono`, `Atrasado`, `Exonerado`), highlights today, tap any date in assignment range to toggle excused status with optional reason (e.g. `"Taller"`).
  - `AssignmentDetailPage`: shows renter name, cédula (if set), phone `tel:` button (if set), moto label, daily rate, prominent `Registrar pago` button, `CalendarGrid`, and chronological payment history with `Anular` confirmation.

- [ ] **Step 4: Run tests to verify pass**
  - Run: `npx vitest run src/components/CalendarGrid.test.tsx`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - `git add src/components/CalendarGrid.tsx src/components/CalendarGrid.test.tsx src/pages/AssignmentDetailPage.tsx && git commit -m "feat: add interactive monthly calendar grid and assignment detail page"`

---

### Task 7: `Motos` & `Personas` Pages, Full App Wiring, Setup Guide & Verification

**Files:**
- Create: `src/components/MotorcycleFormModal.tsx`, `src/components/AssignMotorcycleModal.tsx`, `src/components/RenterFormModal.tsx`
- Create: `src/pages/MotosPage.tsx`, `src/pages/PersonasPage.tsx`
- Create: `public/icon.svg`, `README.md`
- Modify: `src/App.tsx`, `index.html`, `vite.config.ts`

**Interfaces:**
- Consumes all pages, modals, hooks (`useAuth`, `useOnlineStatus`, `useAppData`), and repository functions from Tasks 1–6.

- [ ] **Step 1: Implement `MotorcycleFormModal.tsx`, `AssignMotorcycleModal.tsx`, and `MotosPage.tsx`**
  - `MotosPage`: filter chips (`Todas`, `Ocupadas`, `Disponibles`, `En taller`), `+ Nueva moto`, card actions (`Asignar`, `En taller` / `Disponible`, `Ver cobros`, `Quitar moto` with end-date confirmation).
  - `AssignMotorcycleModal`: choose existing renter or create a new renter inline (name, optional cédula, optional phone), `startDate` defaulting to `getTodayRD()`, `dailyRate` defaulting to `300`.

- [ ] **Step 2: Implement `RenterFormModal.tsx` and `PersonasPage.tsx`**
  - `PersonasPage`: `+ Nueva persona` (name, optional cédula, optional phone, notes), list of renters with current moto or pending debt badge, tap to edit renter or view their current & past assignments.

- [ ] **Step 3: Wire `src/App.tsx`, PWA metadata (`index.html`, `public/icon.svg`), and `README.md`**
  - Handle 3 top-level states cleanly in `App.tsx`: missing Firebase config (clear setup guide), unauthenticated (`LoginScreen`), and authenticated main app with `OfflineBanner`, active page/detail view, `PaymentModal`, and `BottomNav`.
  - Write `README.md` in Spanish with step-by-step instructions to create the Firebase project, enable Auth + Firestore, deploy `firestore.rules`, set `.env`, and install the PWA on Android/iPhone.

- [ ] **Step 4: Run full verification suite**
  - Run: `npx vitest run && npm run build`
  - Expected: All unit/component tests PASS and Vite production + PWA build succeeds with 0 TypeScript or bundle errors.

- [ ] **Step 5: Commit**
  - `git add -A && git commit -m "feat: add Motos and Personas pages, wire full PWA app, and add setup guide"`
