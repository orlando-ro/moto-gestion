export type MotorcycleStatus = 'available' | 'assigned' | 'maintenance';

export interface Motorcycle {
  id: string;
  name: string;
  plate?: string;
  model?: string;
  color?: string;
  notes?: string;
  status: MotorcycleStatus;
  currentAssignmentId: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Renter {
  id: string;
  name: string;
  cedula?: string;
  phone?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AssignmentStatus = 'active' | 'ended';

export interface Assignment {
  id: string;
  motorcycleId: string;
  renterId: string;
  motorcycleLabel: string;
  renterName: string;
  dailyRate: number;
  startDate: string; // YYYY-MM-DD in America/Santo_Domingo
  endDate: string | null; // YYYY-MM-DD or null if active
  status: AssignmentStatus;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Payment {
  id: string;
  assignmentId: string;
  renterId: string;
  motorcycleId: string;
  amount: number;
  paidAt?: unknown;
  businessDate: string; // YYYY-MM-DD in America/Santo_Domingo
  note?: string;
  voided: boolean;
  voidedAt?: unknown;
  recordedBy: string;
}

export interface ExcusedDay {
  id: string; // deterministic: `${assignmentId}_${date}`
  assignmentId: string;
  date: string; // YYYY-MM-DD
  reason?: string;
  createdAt?: unknown;
  recordedBy: string;
}

export type DayCellStatus = 'paid' | 'partial' | 'unpaid' | 'excused' | 'future' | 'outside';

export interface DayCell {
  date: string;
  status: DayCellStatus;
  paidAmount: number;
  owedAmount: number;
  isToday: boolean;
  excuseReason?: string;
}

export interface AssignmentLedger {
  assignmentId: string;
  today: string;
  effectiveEndDate: string;
  dailyRate: number;
  totalPaid: number;
  totalChargedUpToToday: number;
  balance: number;
  owedAmount: number;
  creditAmount: number;
  unpaidDaysCount: number;
  advanceDaysCount: number;
  todayCovered: boolean;
  days: Record<string, DayCell>;
  unpaidDates: string[];
  status: 'overdue' | 'current' | 'ahead';
}

export interface PaymentPreview {
  amount: number;
  newlyPaidDates: string[];
  partialDate: { date: string; paidAmount: number; remainingAmount: number } | null;
  stillUnpaidDates: string[];
  todayCovered: boolean;
  resultingBalance: number;
  resultingOwedAmount: number;
  resultingCreditAmount: number;
  summaryText: string;
}
