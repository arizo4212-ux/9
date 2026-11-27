import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  computeAttendanceStatus,
  computeWorkHours,
  countDateRangeDays,
  enumerateDateRange,
  getCurrentPeriodISO,
  getPeriodLabel,
  getTodayISO,
  slugifyId,
} from './formatters';
import {
  AttendanceRecord,
  AttendanceStatus,
  Employee,
  LeaveRequest,
  LeaveType,
  PayrollRecord,
  PayrollStatus,
  Position,
  WorkSchedule,
} from '../types/hrm';

export const DEFAULT_WORK_SCHEDULE: WorkSchedule = {
  shiftName: 'Reguler Operasional',
  workDays: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
  startTime: '08:00',
  endTime: '17:00',
  lateToleranceMinutes: 15,
};

let bootstrapPromise: Promise<void> | null = null;

export async function bootstrapCompanyDefaults() {
  if (bootstrapPromise) return bootstrapPromise;
  bootstrapPromise = (async () => {
    try {
      const scheduleRef = doc(db, 'settings', 'workSchedule');
      const scheduleSnap = await getDoc(scheduleRef);
      if (!scheduleSnap.exists()) {
        await setDoc(scheduleRef, {
          ...DEFAULT_WORK_SCHEDULE,
          updatedAt: serverTimestamp(),
        });
      }

      const posSnap = await getDocs(collection(db, 'positions'));
      if (posSnap.empty) {
        const batch = writeBatch(db);
        const starterPositions: Omit<Position, 'createdAt' | 'updatedAt'>[] = [
          {
            id: 'pos_ops_manager',
            title: 'Operational Manager',
            department: 'Manajemen',
            dailyRate: 350000,
            description: 'Mengawasi operasional harian dan performa tim lintas divisi.',
          },
          {
            id: 'pos_software_eng',
            title: 'Software Engineer',
            department: 'Teknologi',
            dailyRate: 400000,
            description: 'Pengembangan sistem internal dan infrastruktur digital Yahya Corp.',
          },
          {
            id: 'pos_hr_admin',
            title: 'HR & Payroll Staff',
            department: 'Human Capital',
            dailyRate: 225000,
            description: 'Pengelolaan administrasi kepegawaian, presensi, dan penggajian harian.',
          },
          {
            id: 'pos_field_staff',
            title: 'Staff Operasional',
            department: 'Operasional',
            dailyRate: 175000,
            description: 'Pelaksana operasional lapangan dan layanan pelanggan harian.',
          },
        ];

        for (const pos of starterPositions) {
          batch.set(doc(db, 'positions', pos.id), {
            ...pos,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }

      const empSnap = await getDocs(collection(db, 'employees'));
      if (empSnap.empty) {
        const batch = writeBatch(db);
        const today = getTodayISO();
        const starterEmployees = [
          {
            id: 'emp_admin_yahya',
            uid: 'emp_admin_yahya',
            nik: 'YC-001',
            fullName: 'Yahya Pratama',
            email: 'admin@yahyacorp.id',
            phone: '081200000001',
            positionId: 'pos_ops_manager',
            positionTitle: 'Operational Manager',
            department: 'Manajemen',
            dailyRate: 350000,
            joinDate: today,
            role: 'admin',
            status: 'active',
            photoUrl: '',
          },
          {
            id: 'emp_budi_santoso',
            uid: 'emp_budi_santoso',
            nik: 'YC-002',
            fullName: 'Budi Santoso',
            email: 'budi@yahyacorp.id',
            phone: '081234567890',
            positionId: 'pos_field_staff',
            positionTitle: 'Staff Operasional',
            department: 'Operasional',
            dailyRate: 175000,
            joinDate: today,
            role: 'employee',
            status: 'active',
            photoUrl: '',
          },
          {
            id: 'emp_siti_rahma',
            uid: 'emp_siti_rahma',
            nik: 'YC-003',
            fullName: 'Siti Rahmawati',
            email: 'siti@yahyacorp.id',
            phone: '081298765432',
            positionId: 'pos_hr_admin',
            positionTitle: 'HR & Payroll Staff',
            department: 'Human Capital',
            dailyRate: 225000,
            joinDate: today,
            role: 'employee',
            status: 'active',
            photoUrl: '',
          },
        ];

        for (const emp of starterEmployees) {
          batch.set(doc(db, 'employees', emp.id), {
            ...emp,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'bootstrap');
    }
  })();
  return bootstrapPromise;
}

export function subscribePositions(
  onData: (positions: Position[]) => void,
  onError?: (err: Error) => void
) {
  return onSnapshot(
    collection(db, 'positions'),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Position);
      list.sort((a, b) => a.title.localeCompare(b.title));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'positions');
      } catch (e) {
        onError?.(e as Error);
      }
    }
  );
}

export function subscribeWorkSchedule(
  onData: (schedule: WorkSchedule) => void,
  onError?: (err: Error) => void
) {
  return onSnapshot(
    doc(db, 'settings', 'workSchedule'),
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as WorkSchedule);
      } else {
        onData(DEFAULT_WORK_SCHEDULE);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, 'settings/workSchedule');
      } catch (e) {
        onError?.(e as Error);
      }
    }
  );
}

export function subscribeAllEmployees(
  onData: (employees: Employee[]) => void,
  onError?: (err: Error) => void
) {
  return onSnapshot(
    collection(db, 'employees'),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Employee);
      list.sort((a, b) => a.nik.localeCompare(b.nik));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'employees');
      } catch (e) {
        onError?.(e as Error);
      }
    }
  );
}

export function subscribeAllAttendance(
  onData: (records: AttendanceRecord[]) => void,
  onError?: (err: Error) => void
) {
  return onSnapshot(
    collection(db, 'attendance'),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as AttendanceRecord) }));
      list.sort((a, b) => `${b.date}_${b.clockInTime}`.localeCompare(`${a.date}_${a.clockInTime}`));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'attendance');
      } catch (e) {
        onError?.(e as Error);
      }
    }
  );
}

export function subscribeEmployeeAttendance(
  uid: string,
  email: string,
  onData: (records: AttendanceRecord[]) => void,
  onError?: (err: Error) => void
) {
  const normalizedEmail = email.trim().toLowerCase();
  const q = query(collection(db, 'attendance'), where('employeeEmail', '==', normalizedEmail));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as AttendanceRecord) }));
      list.sort((a, b) => `${b.date}_${b.clockInTime}`.localeCompare(`${a.date}_${a.clockInTime}`));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `attendance?email=${normalizedEmail}&uid=${uid}`);
      } catch (e) {
        onError?.(e as Error);
      }
    }
  );
}

export function subscribeAllPayrolls(
  onData: (records: PayrollRecord[]) => void,
  onError?: (err: Error) => void
) {
  return onSnapshot(
    collection(db, 'payrolls'),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as PayrollRecord) }));
      list.sort((a, b) => `${b.period}_${a.employeeNik}`.localeCompare(`${a.period}_${b.employeeNik}`));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'payrolls');
      } catch (e) {
        onError?.(e as Error);
      }
    }
  );
}

export function subscribeEmployeePayrolls(
  email: string,
  onData: (records: PayrollRecord[]) => void,
  onError?: (err: Error) => void
) {
  const normalizedEmail = email.trim().toLowerCase();
  const q = query(collection(db, 'payrolls'), where('employeeEmail', '==', normalizedEmail));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as PayrollRecord) }));
      list.sort((a, b) => b.period.localeCompare(a.period));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `payrolls?email=${normalizedEmail}`);
      } catch (e) {
        onError?.(e as Error);
      }
    }
  );
}

export async function savePosition(
  input: Omit<Position, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
) {
  const id = existingId || slugifyId('pos');
  const path = `positions/${id}`;
  try {
    const payload = {
      title: input.title.trim().slice(0, 80),
      department: input.department.trim().slice(0, 60),
      dailyRate: Math.max(0, Math.min(100000000, Math.round(Number(input.dailyRate) || 0))),
      description: input.description.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    };
    if (existingId) {
      await updateDoc(doc(db, 'positions', id), payload);
    } else {
      await setDoc(doc(db, 'positions', id), {
        id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deletePosition(positionId: string) {
  const path = `positions/${positionId}`;
  try {
    await deleteDoc(doc(db, 'positions', positionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveWorkSchedule(schedule: WorkSchedule) {
  const path = 'settings/workSchedule';
  try {
    const payload = {
      shiftName: schedule.shiftName.trim().slice(0, 80),
      workDays: schedule.workDays.length > 0 ? schedule.workDays : ['Senin'],
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      lateToleranceMinutes: Math.max(0, Math.min(180, Math.round(Number(schedule.lateToleranceMinutes) || 0))),
      updatedAt: serverTimestamp(),
    };
    const existing = await getDoc(doc(db, 'settings', 'workSchedule'));
    if (existing.exists()) {
      await updateDoc(doc(db, 'settings', 'workSchedule'), payload);
    } else {
      await setDoc(doc(db, 'settings', 'workSchedule'), payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveEmployee(
  input: Omit<Employee, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string
) {
  const id = existingId || slugifyId('emp');
  const path = `employees/${id}`;
  try {
    const payload = {
      uid: (input.uid.trim() || id).slice(0, 128),
      nik: input.nik.trim().slice(0, 32),
      fullName: input.fullName.trim().slice(0, 100),
      email: input.email.trim().toLowerCase().slice(0, 120),
      phone: input.phone.trim().slice(0, 30),
      positionId: input.positionId.trim(),
      positionTitle: input.positionTitle.trim().slice(0, 80),
      department: input.department.trim().slice(0, 60),
      dailyRate: Math.max(0, Math.min(100000000, Math.round(Number(input.dailyRate) || 0))),
      joinDate: input.joinDate,
      role: input.role,
      status: input.status,
      photoUrl: input.photoUrl.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    };
    if (existingId) {
      await updateDoc(doc(db, 'employees', id), payload);
    } else {
      await setDoc(doc(db, 'employees', id), {
        id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateOwnEmployeePhone(employeeId: string, phone: string, photoUrl: string) {
  const path = `employees/${employeeId}`;
  try {
    await updateDoc(doc(db, 'employees', employeeId), {
      phone: phone.trim().slice(0, 30),
      photoUrl: photoUrl.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEmployee(employeeId: string) {
  const path = `employees/${employeeId}`;
  try {
    await deleteDoc(doc(db, 'employees', employeeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clockInWithSelfie(params: {
  employee: Employee;
  selfieDataUrl: string;
  schedule: WorkSchedule;
  notes?: string;
}) {
  const { employee, selfieDataUrl, schedule, notes = '' } = params;
  const now = new Date();
  const date = getTodayISO(now);
  const docId = `${employee.id}_${date}`;
  const path = `attendance/${docId}`;

  if (selfieDataUrl.length < 20 || selfieDataUrl.length > 180000) {
    throw new Error('Foto selfie tidak valid atau ukuran melebihi batas (180KB).');
  }

  const status = computeAttendanceStatus(now, schedule);
  const clockInTime = now.toISOString();

  try {
    await setDoc(doc(db, 'attendance', docId), {
      employeeId: employee.id,
      uid: employee.uid,
      employeeEmail: employee.email.trim().toLowerCase(),
      employeeName: employee.fullName.slice(0, 100),
      employeeNik: employee.nik.slice(0, 32),
      positionTitle: employee.positionTitle.slice(0, 80),
      date,
      clockInTime,
      clockInSelfie: selfieDataUrl,
      clockOutTime: '',
      clockOutSelfie: '',
      status,
      workHours: 0,
      dailyRate: employee.dailyRate,
      earnedAmount: employee.dailyRate,
      notes: notes.trim().slice(0, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function clockOutWithSelfie(params: {
  attendance: AttendanceRecord;
  selfieDataUrl: string;
  notes?: string;
}) {
  const { attendance, selfieDataUrl, notes } = params;
  const docId = attendance.id || `${attendance.employeeId}_${attendance.date}`;
  const path = `attendance/${docId}`;

  if (selfieDataUrl.length < 20 || selfieDataUrl.length > 180000) {
    throw new Error('Foto selfie tidak valid atau ukuran melebihi batas (180KB).');
  }

  const clockOutTime = new Date().toISOString();
  const workHours = computeWorkHours(attendance.clockInTime, clockOutTime);

  try {
    await updateDoc(doc(db, 'attendance', docId), {
      clockOutTime,
      clockOutSelfie: selfieDataUrl,
      workHours,
      notes: (notes !== undefined ? notes : attendance.notes).trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateAttendance(
  docId: string,
  updates: {
    status: AttendanceStatus;
    clockInTime: string;
    clockOutTime: string;
    dailyRate: number;
    earnedAmount: number;
    notes: string;
  }
) {
  const path = `attendance/${docId}`;
  try {
    const workHours = computeWorkHours(updates.clockInTime, updates.clockOutTime);
    await updateDoc(doc(db, 'attendance', docId), {
      status: updates.status,
      clockInTime: updates.clockInTime.slice(0, 40),
      clockOutTime: updates.clockOutTime.slice(0, 40),
      workHours,
      dailyRate: Math.max(0, Math.round(updates.dailyRate)),
      earnedAmount: updates.status === 'absent' ? 0 : Math.max(0, Math.round(updates.earnedAmount)),
      notes: updates.notes.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminCreateManualAttendance(params: {
  employee: Employee;
  date: string;
  clockInTime: string;
  clockOutTime: string;
  status: AttendanceStatus;
  notes: string;
}) {
  const { employee, date, clockInTime, clockOutTime, status, notes } = params;
  const docId = `${employee.id}_${date}`;
  const path = `attendance/${docId}`;
  const earnedAmount = status === 'absent' ? 0 : employee.dailyRate;
  const workHours = computeWorkHours(clockInTime, clockOutTime);

  try {
    await setDoc(doc(db, 'attendance', docId), {
      employeeId: employee.id,
      uid: employee.uid,
      employeeEmail: employee.email.trim().toLowerCase(),
      employeeName: employee.fullName.slice(0, 100),
      employeeNik: employee.nik.slice(0, 32),
      positionTitle: employee.positionTitle.slice(0, 80),
      date,
      clockInTime: clockInTime.slice(0, 40),
      clockInSelfie: '',
      clockOutTime: clockOutTime.slice(0, 40),
      clockOutSelfie: '',
      status,
      workHours,
      dailyRate: employee.dailyRate,
      earnedAmount,
      notes: notes.trim().slice(0, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAttendance(docId: string) {
  const path = `attendance/${docId}`;
  try {
    await deleteDoc(doc(db, 'attendance', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePayrollRecord(params: {
  employee: Employee;
  period: string;
  daysWorked: number;
  daysLate: number;
  dailyRate: number;
  bonus: number;
  deduction: number;
  status: PayrollStatus;
  notes?: string;
}) {
  const {
    employee,
    period,
    daysWorked,
    daysLate,
    dailyRate,
    bonus,
    deduction,
    status,
    notes = '',
  } = params;
  const docId = `${employee.id}_${period}`;
  const path = `payrolls/${docId}`;
  const grossPay = Math.max(0, Math.round(daysWorked * dailyRate));
  const safeBonus = Math.max(0, Math.round(bonus));
  const safeDeduction = Math.max(0, Math.round(deduction));
  const netPay = Math.max(0, grossPay + safeBonus - safeDeduction);
  const paidAt = status === 'paid' ? new Date().toISOString() : '';

  try {
    const existing = await getDoc(doc(db, 'payrolls', docId));
    const commonFields = {
      uid: employee.uid,
      employeeEmail: employee.email.trim().toLowerCase(),
      employeeName: employee.fullName.slice(0, 100),
      employeeNik: employee.nik.slice(0, 32),
      positionTitle: employee.positionTitle.slice(0, 80),
      daysWorked: Math.min(31, Math.max(0, daysWorked)),
      daysLate: Math.min(31, Math.max(0, daysLate)),
      dailyRate: Math.max(0, Math.round(dailyRate)),
      grossPay,
      bonus: safeBonus,
      deduction: safeDeduction,
      netPay,
      status,
      paidAt,
      notes: notes.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    };

    if (existing.exists()) {
      await updateDoc(doc(db, 'payrolls', docId), commonFields);
    } else {
      await setDoc(doc(db, 'payrolls', docId), {
        employeeId: employee.id,
        period,
        periodLabel: getPeriodLabel(period),
        ...commonFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function generateAllPayrollsForPeriod(params: {
  employees: Employee[];
  attendance: AttendanceRecord[];
  existingPayrolls: PayrollRecord[];
  period?: string;
}) {
  const period = params.period || getCurrentPeriodISO();
  const periodLabel = getPeriodLabel(period);
  const batch = writeBatch(db);

  try {
    for (const emp of params.employees) {
      if (emp.status !== 'active') continue;
      const empAttendance = params.attendance.filter(
        (a) =>
          a.employeeId === emp.id &&
          a.date.startsWith(period) &&
          (a.status === 'present' ||
            a.status === 'late' ||
            (a.status === 'leave' && (a.earnedAmount || 0) > 0))
      );
      const daysWorked = empAttendance.length;
      const daysLate = empAttendance.filter((a) => a.status === 'late').length;
      const grossPay = empAttendance.reduce((sum, a) => sum + (a.earnedAmount || 0), 0);

      const docId = `${emp.id}_${period}`;
      const existing = params.existingPayrolls.find((p) => p.id === docId);
      const bonus = existing?.bonus ?? 0;
      const deduction = existing?.deduction ?? 0;
      const netPay = Math.max(0, grossPay + bonus - deduction);

      if (existing) {
        batch.update(doc(db, 'payrolls', docId), {
          uid: emp.uid,
          employeeEmail: emp.email.trim().toLowerCase(),
          employeeName: emp.fullName.slice(0, 100),
          employeeNik: emp.nik.slice(0, 32),
          positionTitle: emp.positionTitle.slice(0, 80),
          daysWorked,
          daysLate,
          dailyRate: emp.dailyRate,
          grossPay,
          bonus,
          deduction,
          netPay,
          status: existing.status,
          paidAt: existing.paidAt || '',
          notes: existing.notes || '',
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'payrolls', docId), {
          employeeId: emp.id,
          uid: emp.uid,
          employeeEmail: emp.email.trim().toLowerCase(),
          employeeName: emp.fullName.slice(0, 100),
          employeeNik: emp.nik.slice(0, 32),
          positionTitle: emp.positionTitle.slice(0, 80),
          period,
          periodLabel,
          daysWorked,
          daysLate,
          dailyRate: emp.dailyRate,
          grossPay,
          bonus,
          deduction,
          netPay,
          status: 'draft',
          paidAt: '',
          notes: `Perhitungan otomatis (${daysWorked} hari dibayar x Rp ${emp.dailyRate.toLocaleString('id-ID')})`,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `payrolls/${period}`);
  }
}

export function subscribeAllLeaveRequests(
  onData: (requests: LeaveRequest[]) => void,
  onError?: (err: Error) => void
) {
  return onSnapshot(
    collection(db, 'leaveRequests'),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LeaveRequest, 'id'>) }));
      list.sort((a, b) => `${b.startDate}_${b.id}`.localeCompare(`${a.startDate}_${a.id}`));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'leaveRequests');
      } catch (e) {
        onError?.(e as Error);
      }
    }
  );
}

export function subscribeEmployeeLeaveRequests(
  email: string,
  onData: (requests: LeaveRequest[]) => void,
  onError?: (err: Error) => void
) {
  const normalizedEmail = email.trim().toLowerCase();
  const q = query(collection(db, 'leaveRequests'), where('employeeEmail', '==', normalizedEmail));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LeaveRequest, 'id'>) }));
      list.sort((a, b) => `${b.startDate}_${b.id}`.localeCompare(`${a.startDate}_${a.id}`));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `leaveRequests?email=${normalizedEmail}`);
      } catch (e) {
        onError?.(e as Error);
      }
    }
  );
}

export const ANNUAL_LEAVE_QUOTA = 12;

export async function submitLeaveRequest(params: {
  employee: Employee;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
}) {
  const { employee, leaveType, startDate, endDate, reason } = params;
  const totalDays = countDateRangeDays(startDate, endDate);
  if (totalDays < 1 || totalDays > 31) {
    throw new Error('Rentang tanggal cuti harus antara 1 hingga 31 hari.');
  }
  const trimmedReason = reason.trim().slice(0, 300);
  if (trimmedReason.length < 2) {
    throw new Error('Mohon isi alasan pengajuan cuti/izin minimal 2 karakter.');
  }

  const id = slugifyId('leave');
  const path = `leaveRequests/${id}`;
  const isPaidLeave = leaveType !== 'permission';

  try {
    await setDoc(doc(db, 'leaveRequests', id), {
      id,
      employeeId: employee.id,
      employeeNik: employee.nik.slice(0, 32),
      employeeName: employee.fullName.slice(0, 100),
      employeeEmail: employee.email.trim().toLowerCase(),
      positionTitle: employee.positionTitle.slice(0, 80),
      leaveType,
      isPaidLeave,
      startDate,
      endDate,
      totalDays,
      reason: trimmedReason,
      status: 'pending',
      adminNotes: '',
      reviewedAt: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePendingLeaveRequest(params: {
  leaveId: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
}) {
  const { leaveId, leaveType, startDate, endDate, reason } = params;
  const totalDays = countDateRangeDays(startDate, endDate);
  if (totalDays < 1 || totalDays > 31) {
    throw new Error('Rentang tanggal cuti harus antara 1 hingga 31 hari.');
  }
  const trimmedReason = reason.trim().slice(0, 300);
  if (trimmedReason.length < 2) {
    throw new Error('Mohon isi alasan pengajuan cuti/izin minimal 2 karakter.');
  }

  const path = `leaveRequests/${leaveId}`;
  const isPaidLeave = leaveType !== 'permission';

  try {
    await updateDoc(doc(db, 'leaveRequests', leaveId), {
      leaveType,
      isPaidLeave,
      startDate,
      endDate,
      totalDays,
      reason: trimmedReason,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelPendingLeaveRequest(leaveId: string) {
  const path = `leaveRequests/${leaveId}`;
  try {
    await deleteDoc(doc(db, 'leaveRequests', leaveId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reviewLeaveRequest(params: {
  leave: LeaveRequest;
  decision: 'approved' | 'rejected';
  adminNotes?: string;
  employee?: Employee;
}) {
  const { leave, decision, adminNotes = '', employee } = params;
  const path = `leaveRequests/${leave.id}`;
  const reviewedAt = new Date().toISOString();
  const leaveTypeLabel =
    leave.leaveType === 'annual' ? 'Cuti Tahunan' : leave.leaveType === 'sick' ? 'Sakit' : 'Izin';

  try {
    const dates = decision === 'approved' && employee ? enumerateDateRange(leave.startDate, leave.endDate, 31) : [];
    const existingFlags = await Promise.all(
      dates.map(async (date) => {
        const docId = `${employee!.id}_${date}`;
        const snap = await getDoc(doc(db, 'attendance', docId));
        return { date, docId, exists: snap.exists() };
      })
    );

    const batch = writeBatch(db);
    batch.update(doc(db, 'leaveRequests', leave.id), {
      status: decision,
      adminNotes: adminNotes.trim().slice(0, 300),
      reviewedAt,
      updatedAt: serverTimestamp(),
    });

    if (decision === 'approved' && employee) {
      const earnedAmount = leave.isPaidLeave ? employee.dailyRate : 0;
      const noteText = `${leaveTypeLabel} disetujui (${leave.isPaidLeave ? 'Dibayar penuh' : 'Tidak dibayar'}): ${leave.reason}`.slice(
        0,
        300
      );

      for (const item of existingFlags) {
        const attRef = doc(db, 'attendance', item.docId);
        if (item.exists) {
          batch.update(attRef, {
            clockInTime: '',
            clockOutTime: '',
            clockOutSelfie: '',
            status: 'leave',
            workHours: 0,
            dailyRate: employee.dailyRate,
            earnedAmount,
            notes: noteText,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(attRef, {
            employeeId: employee.id,
            uid: employee.uid,
            employeeEmail: employee.email.trim().toLowerCase(),
            employeeName: employee.fullName.slice(0, 100),
            employeeNik: employee.nik.slice(0, 32),
            positionTitle: employee.positionTitle.slice(0, 80),
            date: item.date,
            clockInTime: '',
            clockInSelfie: '',
            clockOutTime: '',
            clockOutSelfie: '',
            status: 'leave',
            workHours: 0,
            dailyRate: employee.dailyRate,
            earnedAmount,
            notes: noteText,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
