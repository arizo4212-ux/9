export type UserRole = 'admin' | 'employee';
export type EmployeeStatus = 'active' | 'inactive';
export type AttendanceStatus = 'present' | 'late' | 'absent' | 'leave';
export type PayrollStatus = 'draft' | 'approved' | 'paid';

export type LeaveType = 'annual' | 'sick' | 'permission';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';

export type AppWorkspaceMode = 'backoffice' | 'pwa';
export type PwaTab = 'beranda' | 'presensi' | 'laporan' | 'profil';
export type AdminSection = 'ringkasan' | 'karyawan' | 'jadwal' | 'kehadiran' | 'cuti' | 'payroll';

export interface Position {
  id: string;
  title: string;
  department: string;
  dailyRate: number;
  description: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type IndonesianDay =
  | 'Senin'
  | 'Selasa'
  | 'Rabu'
  | 'Kamis'
  | 'Jumat'
  | 'Sabtu'
  | 'Minggu';

export interface WorkSchedule {
  shiftName: string;
  workDays: IndonesianDay[];
  startTime: string;
  endTime: string;
  lateToleranceMinutes: number;
  updatedAt?: unknown;
}

export interface Employee {
  id: string;
  uid: string;
  nik: string;
  fullName: string;
  email: string;
  phone: string;
  positionId: string;
  positionTitle: string;
  department: string;
  dailyRate: number;
  joinDate: string;
  role: UserRole;
  status: EmployeeStatus;
  photoUrl: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id?: string;
  employeeId: string;
  uid: string;
  employeeEmail: string;
  employeeName: string;
  employeeNik: string;
  positionTitle: string;
  date: string;
  clockInTime: string;
  clockInSelfie: string;
  clockOutTime: string;
  clockOutSelfie: string;
  status: AttendanceStatus;
  workHours: number;
  dailyRate: number;
  earnedAmount: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PayrollRecord {
  id?: string;
  employeeId: string;
  uid: string;
  employeeEmail: string;
  employeeName: string;
  employeeNik: string;
  positionTitle: string;
  period: string;
  periodLabel: string;
  daysWorked: number;
  daysLate: number;
  dailyRate: number;
  grossPay: number;
  bonus: number;
  deduction: number;
  netPay: number;
  status: PayrollStatus;
  paidAt: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeNik: string;
  employeeName: string;
  employeeEmail: string;
  positionTitle: string;
  leaveType: LeaveType;
  isPaidLeave: boolean;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  adminNotes: string;
  reviewedAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
