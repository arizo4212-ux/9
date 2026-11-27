import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarCheck,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  formatDateDDMMYYYY,
  formatDateIndo,
  formatIDR,
  formatTimeShort,
  getCurrentPeriodISO,
  getPeriodLabel,
  getTodayISO,
} from '../lib/formatters';
import {
  adminCreateManualAttendance,
  adminUpdateAttendance,
  deleteAttendance,
  deleteEmployee,
  deletePosition,
  generateAllPayrollsForPeriod,
  reviewLeaveRequest,
  saveEmployee,
  savePayrollRecord,
  savePosition,
  saveWorkSchedule,
  subscribeAllAttendance,
  subscribeAllEmployees,
  subscribeAllLeaveRequests,
  subscribeAllPayrolls,
} from '../lib/hrmService';
import {
  AdminSection,
  AppWorkspaceMode,
  AttendanceRecord,
  AttendanceStatus,
  Employee,
  IndonesianDay,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  PayrollRecord,
  PayrollStatus,
  Position,
  UserRole,
  WorkSchedule,
} from '../types/hrm';
import { PWAInstallButton } from './PWAControls';

interface BackofficeViewProps {
  adminEmail: string;
  positions: Position[];
  schedule: WorkSchedule;
  hasOwnEmployeeRecord: boolean;
  onSwitchMode: (mode: AppWorkspaceMode) => void;
  onLogout: () => void;
}

const ALL_DAYS: IndonesianDay[] = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
];

export const BackofficeView: React.FC<BackofficeViewProps> = ({
  adminEmail,
  positions,
  schedule,
  hasOwnEmployeeRecord,
  onSwitchMode,
  onLogout,
}) => {
  const [section, setSection] = useState<AdminSection>('ringkasan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [payrolls, setPayrolls] = useState<PayrollRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Sub-tab in Karyawan & Jabatan
  const [peopleTab, setPeopleTab] = useState<'employees' | 'positions'>('employees');
  const [empSearch, setEmpSearch] = useState('');

  // Employee Modal
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<Employee | null>(null);
  const [empForm, setEmpForm] = useState({
    nik: '',
    fullName: '',
    email: '',
    phone: '',
    positionId: '',
    dailyRate: 0,
    joinDate: getTodayISO(),
    role: 'employee' as UserRole,
    status: 'active' as 'active' | 'inactive',
  });
  const [empSaving, setEmpSaving] = useState(false);
  const [empError, setEmpError] = useState('');

  // Position Modal
  const [posModalOpen, setPosModalOpen] = useState(false);
  const [editingPos, setEditingPos] = useState<Position | null>(null);
  const [posForm, setPosForm] = useState({
    title: '',
    department: '',
    dailyRate: 200000,
    description: '',
  });
  const [posSaving, setPosSaving] = useState(false);

  // Schedule Form
  const [scheduleDraft, setScheduleDraft] = useState<WorkSchedule>(schedule);
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [scheduleSavedMsg, setScheduleSavedMsg] = useState('');

  // Attendance filters & modals
  const [attDateFilter, setAttDateFilter] = useState(getTodayISO());
  const [attShowAllDates, setAttShowAllDates] = useState(false);
  const [attStatusFilter, setAttStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [attSearch, setAttSearch] = useState('');
  const [selfiePreview, setSelfiePreview] = useState<{
    name: string;
    date: string;
    inImg: string;
    outImg: string;
    inTime: string;
    outTime: string;
  } | null>(null);

  const [manualAttOpen, setManualAttOpen] = useState(false);
  const [manualAttForm, setManualAttForm] = useState({
    employeeId: '',
    date: getTodayISO(),
    clockInTime: '08:00',
    clockOutTime: '17:00',
    status: 'present' as AttendanceStatus,
    notes: '',
  });
  const [editingAtt, setEditingAtt] = useState<AttendanceRecord | null>(null);
  const [editAttForm, setEditAttForm] = useState({
    status: 'present' as AttendanceStatus,
    clockInTime: '',
    clockOutTime: '',
    dailyRate: 0,
    earnedAmount: 0,
    notes: '',
  });

  // Payroll state
  const [payrollPeriod, setPayrollPeriod] = useState(getCurrentPeriodISO());
  const [syncingPayroll, setSyncingPayroll] = useState(false);
  const [editingPayroll, setEditingPayroll] = useState<PayrollRecord | null>(null);
  const [payrollAdjForm, setPayrollAdjForm] = useState({
    bonus: 0,
    deduction: 0,
    status: 'draft' as PayrollStatus,
    notes: '',
  });

  // Leave request management state
  const [leaveStatusFilter, setLeaveStatusFilter] = useState<'all' | LeaveStatus>('all');
  const [reviewingLeave, setReviewingLeave] = useState<{
    leave: LeaveRequest;
    decision: 'approved' | 'rejected';
  } | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  useEffect(() => {
    setScheduleDraft(schedule);
  }, [schedule]);

  useEffect(() => {
    setLoading(true);
    const unsubEmp = subscribeAllEmployees((list) => {
      setEmployees(list);
      setLoading(false);
    });
    const unsubAtt = subscribeAllAttendance((list) => {
      setAttendance(list);
    });
    const unsubPay = subscribeAllPayrolls((list) => {
      setPayrolls(list);
    });
    const unsubLeave = subscribeAllLeaveRequests((list) => {
      setLeaveRequests(list);
    });
    return () => {
      unsubEmp();
      unsubAtt();
      unsubPay();
      unsubLeave();
    };
  }, []);

  const todayISO = getTodayISO();
  const currentPeriod = getCurrentPeriodISO();

  const todayAttendance = useMemo(
    () => attendance.filter((a) => a.date === todayISO),
    [attendance, todayISO]
  );

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === 'active'),
    [employees]
  );

  const currentMonthEstimatedPayroll = useMemo(() => {
    return attendance
      .filter(
        (a) =>
          a.date.startsWith(currentPeriod) &&
          (a.status === 'present' ||
            a.status === 'late' ||
            (a.status === 'leave' && (a.earnedAmount || 0) > 0))
      )
      .reduce((sum, a) => sum + (a.earnedAmount || 0), 0);
  }, [attendance, currentPeriod]);

  const pendingLeaveCount = useMemo(
    () => leaveRequests.filter((l) => l.status === 'pending').length,
    [leaveRequests]
  );

  const filteredLeaveRequests = useMemo(() => {
    if (leaveStatusFilter === 'all') return leaveRequests;
    return leaveRequests.filter((l) => l.status === leaveStatusFilter);
  }, [leaveRequests, leaveStatusFilter]);

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.fullName.toLowerCase().includes(q) ||
        e.nik.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        e.positionTitle.toLowerCase().includes(q)
    );
  }, [employees, empSearch]);

  const filteredAttendance = useMemo(() => {
    return attendance.filter((a) => {
      if (!attShowAllDates && attDateFilter && a.date !== attDateFilter) return false;
      if (attStatusFilter !== 'all' && a.status !== attStatusFilter) return false;
      if (attSearch.trim()) {
        const q = attSearch.trim().toLowerCase();
        if (
          !a.employeeName.toLowerCase().includes(q) &&
          !a.employeeNik.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [attendance, attShowAllDates, attDateFilter, attStatusFilter, attSearch]);

  // Live Payroll Calculation for selected payrollPeriod
  const payrollPreviewRows = useMemo(() => {
    return activeEmployees.map((emp) => {
      const empAtt = attendance.filter(
        (a) =>
          a.employeeId === emp.id &&
          a.date.startsWith(payrollPeriod) &&
          (a.status === 'present' ||
            a.status === 'late' ||
            (a.status === 'leave' && (a.earnedAmount || 0) > 0))
      );
      const daysWorked = empAtt.length;
      const daysLate = empAtt.filter((a) => a.status === 'late').length;
      const grossPay = empAtt.reduce((sum, a) => sum + (a.earnedAmount || 0), 0);
      const savedSlip = payrolls.find(
        (p) => p.employeeId === emp.id && p.period === payrollPeriod
      );
      const bonus = savedSlip?.bonus ?? 0;
      const deduction = savedSlip?.deduction ?? 0;
      const netPay = Math.max(0, grossPay + bonus - deduction);
      return {
        employee: emp,
        daysWorked,
        daysLate,
        dailyRate: emp.dailyRate,
        grossPay,
        bonus,
        deduction,
        netPay,
        savedSlip: savedSlip || null,
      };
    });
  }, [activeEmployees, attendance, payrolls, payrollPeriod]);

  const payrollTotals = useMemo(() => {
    return payrollPreviewRows.reduce(
      (acc, r) => {
        acc.days += r.daysWorked;
        acc.gross += r.grossPay;
        acc.net += r.netPay;
        if (r.savedSlip?.status === 'paid') acc.paidCount += 1;
        return acc;
      },
      { days: 0, gross: 0, net: 0, paidCount: 0 }
    );
  }, [payrollPreviewRows]);

  // Handlers
  const openAddEmployee = () => {
    const firstPos = positions[0];
    setEditingEmp(null);
    setEmpError('');
    setEmpForm({
      nik: `YC-${String(employees.length + 1).padStart(3, '0')}`,
      fullName: '',
      email: '',
      phone: '',
      positionId: firstPos?.id || '',
      dailyRate: firstPos?.dailyRate || 200000,
      joinDate: getTodayISO(),
      role: 'employee',
      status: 'active',
    });
    setEmpModalOpen(true);
  };

  const openEditEmployee = (emp: Employee) => {
    setEditingEmp(emp);
    setEmpError('');
    setEmpForm({
      nik: emp.nik,
      fullName: emp.fullName,
      email: emp.email,
      phone: emp.phone,
      positionId: emp.positionId,
      dailyRate: emp.dailyRate,
      joinDate: emp.joinDate,
      role: emp.role,
      status: emp.status,
    });
    setEmpModalOpen(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    const pos = positions.find((p) => p.id === empForm.positionId);
    if (!pos) {
      setEmpError('Pilih jabatan terlebih dahulu.');
      return;
    }
    setEmpSaving(true);
    setEmpError('');
    try {
      await saveEmployee(
        {
          uid: editingEmp?.uid || '',
          nik: empForm.nik,
          fullName: empForm.fullName,
          email: empForm.email,
          phone: empForm.phone || '-',
          positionId: pos.id,
          positionTitle: pos.title,
          department: pos.department,
          dailyRate: empForm.dailyRate,
          joinDate: empForm.joinDate,
          role: empForm.role,
          status: empForm.status,
          photoUrl: editingEmp?.photoUrl || '',
        },
        editingEmp?.id
      );
      setEmpModalOpen(false);
    } catch (err) {
      setEmpError(err instanceof Error ? err.message : 'Gagal menyimpan karyawan.');
    } finally {
      setEmpSaving(false);
    }
  };

  const openAddPosition = () => {
    setEditingPos(null);
    setPosForm({ title: '', department: '', dailyRate: 200000, description: '' });
    setPosModalOpen(true);
  };

  const openEditPosition = (pos: Position) => {
    setEditingPos(pos);
    setPosForm({
      title: pos.title,
      department: pos.department,
      dailyRate: pos.dailyRate,
      description: pos.description,
    });
    setPosModalOpen(true);
  };

  const handleSavePosition = async (e: React.FormEvent) => {
    e.preventDefault();
    setPosSaving(true);
    try {
      await savePosition(posForm, editingPos?.id);
      setPosModalOpen(false);
    } finally {
      setPosSaving(false);
    }
  };

  const toggleWorkDay = (day: IndonesianDay) => {
    setScheduleDraft((prev) => {
      const exists = prev.workDays.includes(day);
      const nextDays = exists
        ? prev.workDays.filter((d) => d !== day)
        : ALL_DAYS.filter((d) => prev.workDays.includes(d) || d === day);
      return { ...prev, workDays: nextDays.length > 0 ? nextDays : [day] };
    });
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setScheduleSaving(true);
    setScheduleSavedMsg('');
    try {
      await saveWorkSchedule(scheduleDraft);
      setScheduleSavedMsg('Pengaturan hari dan jam kerja berhasil disimpan ke database.');
      window.setTimeout(() => setScheduleSavedMsg(''), 3500);
    } finally {
      setScheduleSaving(false);
    }
  };

  const handleManualAttSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((item) => item.id === manualAttForm.employeeId);
    if (!emp) return;
    const inIso = `${manualAttForm.date}T${manualAttForm.clockInTime}:00`;
    const outIso = manualAttForm.clockOutTime
      ? `${manualAttForm.date}T${manualAttForm.clockOutTime}:00`
      : '';
    await adminCreateManualAttendance({
      employee: emp,
      date: manualAttForm.date,
      clockInTime: inIso,
      clockOutTime: outIso,
      status: manualAttForm.status,
      notes: manualAttForm.notes || 'Dicatat manual oleh Admin Backoffice',
    });
    setManualAttOpen(false);
  };

  const handleEditAttSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAtt?.id) return;
    await adminUpdateAttendance(editingAtt.id, editAttForm);
    setEditingAtt(null);
  };

  const handleSyncAllPayroll = async () => {
    setSyncingPayroll(true);
    try {
      await generateAllPayrollsForPeriod({
        employees,
        attendance,
        existingPayrolls: payrolls,
        period: payrollPeriod,
      });
    } finally {
      setSyncingPayroll(false);
    }
  };

  const handleQuickPayrollStatus = async (
    row: (typeof payrollPreviewRows)[number],
    nextStatus: PayrollStatus
  ) => {
    await savePayrollRecord({
      employee: row.employee,
      period: payrollPeriod,
      daysWorked: row.daysWorked,
      daysLate: row.daysLate,
      dailyRate: row.dailyRate,
      bonus: row.bonus,
      deduction: row.deduction,
      status: nextStatus,
      notes:
        row.savedSlip?.notes ||
        `Slip gaji harian ${row.daysWorked} hari masuk × ${formatIDR(row.dailyRate)}`,
    });
  };

  const handleSavePayrollAdj = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPayroll) return;
    const emp = employees.find((item) => item.id === editingPayroll.employeeId);
    if (!emp) return;
    await savePayrollRecord({
      employee: emp,
      period: payrollPeriod,
      daysWorked: editingPayroll.daysWorked,
      daysLate: editingPayroll.daysLate,
      dailyRate: editingPayroll.dailyRate,
      bonus: payrollAdjForm.bonus,
      deduction: payrollAdjForm.deduction,
      status: payrollAdjForm.status,
      notes: payrollAdjForm.notes,
    });
    setEditingPayroll(null);
  };

  const handleExportPayrollCSV = () => {
    const header = [
      'NIK',
      'Nama Karyawan',
      'Jabatan',
      'Periode',
      'Hari Masuk',
      'Terlambat',
      'Tarif Harian (IDR)',
      'Gaji Pokok Harian (IDR)',
      'Bonus (IDR)',
      'Potongan (IDR)',
      'Total Gaji Bersih (IDR)',
      'Status',
    ];
    const rows = payrollPreviewRows.map((r) => [
      r.employee.nik,
      `"${r.employee.fullName}"`,
      `"${r.employee.positionTitle}"`,
      payrollPeriod,
      r.daysWorked,
      r.daysLate,
      r.dailyRate,
      r.grossPay,
      r.bonus,
      r.deduction,
      r.netPay,
      r.savedSlip?.status || 'draft',
    ]);
    const csv = [header.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yahya-corp-payroll-${payrollPeriod}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmLeaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingLeave) return;
    setReviewSubmitting(true);
    try {
      const emp = employees.find((item) => item.id === reviewingLeave.leave.employeeId);
      await reviewLeaveRequest({
        leave: reviewingLeave.leave,
        decision: reviewingLeave.decision,
        adminNotes: reviewNotes,
        employee: emp,
      });
      setReviewingLeave(null);
      setReviewNotes('');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const leaveTypeLabel = (type: LeaveType) => {
    if (type === 'annual') return 'Cuti Tahunan';
    if (type === 'sick') return 'Sakit';
    return 'Izin';
  };

  const navLinks: {
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'ringkasan', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'karyawan', label: 'Karyawan & Jabatan', icon: Users },
    { id: 'jadwal', label: 'Hari & Jam Kerja', icon: CalendarClock },
    { id: 'kehadiran', label: 'Data Kehadiran', icon: ClipboardCheck },
    { id: 'cuti', label: 'Cuti & Izin', icon: CalendarCheck, badge: pendingLeaveCount },
    { id: 'payroll', label: 'Payroll Harian', icon: Wallet },
  ];

  const sectionLabel = navLinks.find((n) => n.id === section)?.label || 'Ringkasan';

  const attendanceStatusLabel = (status: AttendanceStatus) => {
    if (status === 'present') return <span className="text-xs font-semibold text-emerald-700">Hadir</span>;
    if (status === 'late') return <span className="text-xs font-semibold text-amber-700">Terlambat</span>;
    if (status === 'leave') return <span className="text-xs font-semibold text-sky-700">Cuti / Izin</span>;
    return <span className="text-xs font-semibold text-rose-700">Alpha</span>;
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-slate-900 text-white shrink-0 border-r border-slate-800">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-800">
          <img
            src="/src/assets/images/yahya_corp_emblem_1795760994089.jpg"
            alt="Yahya Corp"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover"
          />
          <div>
            <span className="font-bold text-base tracking-tight font-display block leading-none">
              Yahya Corp
            </span>
            <span className="text-[11px] text-slate-400">Backoffice HRM</span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1 text-left">{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-slate-950 font-mono text-[11px] font-bold tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2.5">
          {hasOwnEmployeeRecord && (
            <button
              onClick={() => onSwitchMode('pwa')}
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-emerald-300 transition-colors"
            >
              <Smartphone className="w-4 h-4" />
              <span>Buka Mobile PWA Karyawan</span>
            </button>
          )}
          <div className="text-xs text-slate-400 px-1 truncate">{adminEmail}</div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-slate-900 text-white flex flex-col h-full z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
              <span className="font-bold text-base font-display">Yahya Corp</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="flex-1 text-left">{item.label}</span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-slate-950 font-mono text-[11px] font-bold tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            {hasOwnEmployeeRecord && (
              <div className="p-4 border-t border-slate-800">
                <button
                  onClick={() => onSwitchMode('pwa')}
                  className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 text-xs font-semibold text-emerald-300"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Buka Mobile PWA</span>
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-700"
              aria-label="Menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-400 hidden sm:inline">Yahya Corp / Backoffice /</span>
              <span className="font-bold text-slate-900 font-display truncate">
                {sectionLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="compact" />
            {hasOwnEmployeeRecord && (
              <button
                onClick={() => onSwitchMode('pwa')}
                className="hidden sm:inline-flex lg:hidden items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
                <span>PWA Karyawan</span>
              </button>
            )}
            <button
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap min-h-[36px]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Ganti Akun</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* SECTION 1: RINGKASAN */}
          {section === 'ringkasan' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">
                  Ringkasan Operasional SDM
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  {formatDateIndo(todayISO)} · Jam Kerja {schedule.startTime} – {schedule.endTime} ·
                  Sinkronisasi real-time multi-perangkat
                </p>
              </div>

              {/* 4-Column KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-medium text-slate-500">Karyawan Aktif</p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-2">
                    {activeEmployees.length}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Dari {employees.length} total terdaftar · {positions.length} jabatan
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-medium text-slate-500">Hadir Hari Ini</p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-emerald-700 mt-2">
                    {todayAttendance.filter((a) => a.status === 'present' || a.status === 'late').length}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {todayAttendance.filter((a) => !a.clockOutTime).length} sedang aktif bekerja
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-medium text-slate-500">Terlambat Hari Ini</p>
                  <p className="text-3xl font-bold font-mono tabular-nums text-amber-600 mt-2">
                    {todayAttendance.filter((a) => a.status === 'late').length}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Batas toleransi {schedule.lateToleranceMinutes} menit
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <p className="text-xs font-medium text-slate-500">
                    Akumulasi Payroll {getPeriodLabel(currentPeriod)}
                  </p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
                    {formatIDR(currentMonthEstimatedPayroll)}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">Berdasarkan kehadiran harian</p>
                </div>
              </div>

              {/* Today's Live Attendance Feed */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 font-display">
                      Kehadiran Hari Ini (Live)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Selfie clock-in karyawan dari Mobile PWA muncul otomatis di sini.
                    </p>
                  </div>
                  <button
                    onClick={() => setSection('kehadiran')}
                    className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap"
                  >
                    Lihat Semua Log
                  </button>
                </div>

                {loading ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Memuat data kehadiran...
                  </div>
                ) : todayAttendance.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-sm font-medium text-slate-700">
                      Belum ada karyawan yang melakukan clock-in hari ini.
                    </p>
                    <p className="text-xs text-slate-500">
                      Anda dapat mencoba Clock-In Selfie lewat tombol{' '}
                      <strong>Buka Mobile PWA Karyawan</strong> di sidebar.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                        <tr>
                          <th className="py-3 px-5 font-medium">Karyawan</th>
                          <th className="py-3 px-4 font-medium">Jabatan</th>
                          <th className="py-3 px-4 font-medium">Clock-In</th>
                          <th className="py-3 px-4 font-medium">Clock-Out</th>
                          <th className="py-3 px-4 font-medium">Selfie</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-5 font-medium text-right">Upah Hari Ini</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {todayAttendance.map((rec) => (
                          <tr key={rec.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-5">
                              <p className="font-semibold text-slate-900">{rec.employeeName}</p>
                              <p className="text-xs text-slate-400 font-mono">{rec.employeeNik}</p>
                            </td>
                            <td className="py-3 px-4 text-slate-600">{rec.positionTitle}</td>
                            <td className="py-3 px-4 font-mono tabular-nums text-slate-900">
                              {formatTimeShort(rec.clockInTime)}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                              {rec.clockOutTime ? formatTimeShort(rec.clockOutTime) : '--:--'}
                            </td>
                            <td className="py-3 px-4">
                              {rec.clockInSelfie ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelfiePreview({
                                      name: rec.employeeName,
                                      date: rec.date,
                                      inImg: rec.clockInSelfie,
                                      outImg: rec.clockOutSelfie,
                                      inTime: rec.clockInTime,
                                      outTime: rec.clockOutTime,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:underline"
                                >
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>Lihat Foto</span>
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400">Manual</span>
                              )}
                            </td>
                            <td className="py-3 px-4">{attendanceStatusLabel(rec.status)}</td>
                            <td className="py-3 px-5 text-right font-mono font-semibold tabular-nums text-slate-900">
                              {formatIDR(rec.earnedAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 2: KARYAWAN & JABATAN */}
          {section === 'karyawan' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 font-display">
                    Data Karyawan & Jabatan
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Kelola master karyawan, email login PWA, jabatan, dan tarif gaji harian.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex p-1 bg-slate-200/70 rounded-xl">
                    <button
                      onClick={() => setPeopleTab('employees')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        peopleTab === 'employees'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Karyawan ({employees.length})
                    </button>
                    <button
                      onClick={() => setPeopleTab('positions')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        peopleTab === 'positions'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Jabatan ({positions.length})
                    </button>
                  </div>
                </div>
              </div>

              {peopleTab === 'employees' ? (
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="p-4 sm:px-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-sm">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={empSearch}
                        onChange={(e) => setEmpSearch(e.target.value)}
                        placeholder="Cari nama, NIK, email, atau jabatan..."
                        className="w-full rounded-xl border border-slate-200 pl-9 pr-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                    <button
                      onClick={openAddEmployee}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      Tambah Karyawan
                    </button>
                  </div>

                  {filteredEmployees.length === 0 ? (
                    <div className="p-10 text-center text-sm text-slate-500">
                      Belum ada data karyawan yang sesuai.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                          <tr>
                            <th className="py-3 px-5 font-medium">NIK & Nama</th>
                            <th className="py-3 px-4 font-medium">Email & Telepon</th>
                            <th className="py-3 px-4 font-medium">Jabatan</th>
                            <th className="py-3 px-4 font-medium text-right">Gaji / Hari</th>
                            <th className="py-3 px-4 font-medium">Akses & Status</th>
                            <th className="py-3 px-5 font-medium text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredEmployees.map((emp) => (
                            <tr key={emp.id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-5">
                                <p className="font-semibold text-slate-900">{emp.fullName}</p>
                                <p className="text-xs text-slate-400 font-mono">
                                  {emp.nik} · Gabung {formatDateDDMMYYYY(emp.joinDate)}
                                </p>
                              </td>
                              <td className="py-3 px-4">
                                <p className="text-slate-700">{emp.email}</p>
                                <p className="text-xs text-slate-400 font-mono">{emp.phone}</p>
                              </td>
                              <td className="py-3 px-4">
                                <p className="text-slate-900 font-medium">{emp.positionTitle}</p>
                                <p className="text-xs text-slate-500">{emp.department}</p>
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                                {formatIDR(emp.dailyRate)}
                              </td>
                              <td className="py-3 px-4 text-xs">
                                <p
                                  className={
                                    emp.status === 'active'
                                      ? 'font-semibold text-emerald-700'
                                      : 'font-semibold text-rose-700'
                                  }
                                >
                                  {emp.status === 'active' ? 'Aktif' : 'Non-Aktif'} ·{' '}
                                  {emp.role === 'admin' ? 'Admin' : 'Karyawan'}
                                </p>
                                <p className="text-slate-400 mt-0.5">
                                  Siap akses PWA
                                </p>
                              </td>
                              <td className="py-3 px-5 text-right whitespace-nowrap">
                                <button
                                  onClick={() => openEditEmployee(emp)}
                                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                                  title="Edit Karyawan"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => {
                                    void deleteEmployee(emp.id);
                                  }}
                                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                  title="Hapus Karyawan"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="p-4 sm:px-6 border-b border-slate-100 flex items-center justify-between">
                    <p className="text-xs text-slate-500">
                      Setiap jabatan menentukan tarif gaji harian default saat karyawan hadir.
                    </p>
                    <button
                      onClick={openAddPosition}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      Tambah Jabatan
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                        <tr>
                          <th className="py-3 px-5 font-medium">Nama Jabatan</th>
                          <th className="py-3 px-4 font-medium">Departemen</th>
                          <th className="py-3 px-4 font-medium">Deskripsi</th>
                          <th className="py-3 px-4 font-medium text-right">Tarif Harian</th>
                          <th className="py-3 px-4 font-medium text-right">Karyawan</th>
                          <th className="py-3 px-5 font-medium text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {positions.map((pos) => {
                          const count = employees.filter((e) => e.positionId === pos.id).length;
                          return (
                            <tr key={pos.id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-5 font-semibold text-slate-900">
                                {pos.title}
                              </td>
                              <td className="py-3 px-4 text-slate-700">{pos.department}</td>
                              <td className="py-3 px-4 text-xs text-slate-500 max-w-xs truncate">
                                {pos.description || '-'}
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                                {formatIDR(pos.dailyRate)} / hari
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                                {count}
                              </td>
                              <td className="py-3 px-5 text-right whitespace-nowrap">
                                <button
                                  onClick={() => openEditPosition(pos)}
                                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => {
                                    void deletePosition(pos.id);
                                  }}
                                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION 3: HARI & JAM KERJA */}
          {section === 'jadwal' && (
            <div className="max-w-3xl space-y-5">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">
                  Pengaturan Hari & Jam Kerja
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Jadwal ini menjadi acuan otomatis status Tepat Waktu / Terlambat pada Mobile PWA
                  karyawan.
                </p>
              </div>

              <form
                onSubmit={handleSaveSchedule}
                className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nama Shift / Kebijakan Kerja
                  </label>
                  <input
                    type="text"
                    required
                    value={scheduleDraft.shiftName}
                    onChange={(e) =>
                      setScheduleDraft({ ...scheduleDraft, shiftName: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Hari Kerja Aktif
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {ALL_DAYS.map((day) => {
                      const active = scheduleDraft.workDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => toggleWorkDay(day)}
                          className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors min-h-[40px] ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Jam Masuk
                    </label>
                    <input
                      type="time"
                      required
                      value={scheduleDraft.startTime}
                      onChange={(e) =>
                        setScheduleDraft({ ...scheduleDraft, startTime: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Jam Pulang
                    </label>
                    <input
                      type="time"
                      required
                      value={scheduleDraft.endTime}
                      onChange={(e) =>
                        setScheduleDraft({ ...scheduleDraft, endTime: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Toleransi Terlambat (Menit)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={180}
                      required
                      value={scheduleDraft.lateToleranceMinutes}
                      onChange={(e) =>
                        setScheduleDraft({
                          ...scheduleDraft,
                          lateToleranceMinutes: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900"
                    />
                  </div>
                </div>

                {scheduleSavedMsg && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {scheduleSavedMsg}
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={scheduleSaving}
                    className="px-6 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50"
                  >
                    {scheduleSaving ? 'Menyimpan...' : 'Simpan Jadwal Kerja'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* SECTION 4: DATA KEHADIRAN */}
          {section === 'kehadiran' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 font-display">
                    Data Kehadiran & Verifikasi Selfie
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Pantau clock-in, clock-out, foto selfie, dan koreksi kehadiran seluruh karyawan.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setManualAttForm({
                      employeeId: employees[0]?.id || '',
                      date: getTodayISO(),
                      clockInTime: schedule.startTime,
                      clockOutTime: schedule.endTime,
                      status: 'present',
                      notes: '',
                    });
                    setManualAttOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Catat Kehadiran Manual
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                {/* Filter Bar */}
                <div className="p-4 sm:px-6 border-b border-slate-100 flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={attSearch}
                      onChange={(e) => setAttSearch(e.target.value)}
                      placeholder="Cari nama atau NIK..."
                      className="w-full rounded-xl border border-slate-200 pl-9 pr-4 py-2 text-sm text-slate-900"
                    />
                  </div>

                  <input
                    type="date"
                    disabled={attShowAllDates}
                    value={attDateFilter}
                    onChange={(e) => setAttDateFilter(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900 disabled:opacity-40"
                  />

                  <button
                    type="button"
                    onClick={() => setAttShowAllDates(!attShowAllDates)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                      attShowAllDates
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {attShowAllDates ? 'Semua Tanggal' : 'Filter per Tanggal'}
                  </button>

                  <select
                    value={attStatusFilter}
                    onChange={(e) => setAttStatusFilter(e.target.value as 'all' | AttendanceStatus)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 bg-white"
                  >
                    <option value="all">Semua Status</option>
                    <option value="present">Hadir Tepat Waktu</option>
                    <option value="late">Terlambat</option>
                    <option value="leave">Izin / Cuti</option>
                    <option value="absent">Alpha</option>
                  </select>
                </div>

                {filteredAttendance.length === 0 ? (
                  <div className="p-12 text-center text-sm text-slate-500">
                    Tidak ada catatan kehadiran untuk filter ini.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                        <tr>
                          <th className="py-3 px-5 font-medium">Tanggal</th>
                          <th className="py-3 px-4 font-medium">Karyawan</th>
                          <th className="py-3 px-4 font-medium">Clock-In</th>
                          <th className="py-3 px-4 font-medium">Clock-Out</th>
                          <th className="py-3 px-4 font-medium">Selfie</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-4 font-medium text-right">Upah Harian</th>
                          <th className="py-3 px-5 font-medium text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredAttendance.map((rec) => (
                          <tr key={rec.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-5 font-mono text-xs text-slate-700 whitespace-nowrap">
                              {formatDateDDMMYYYY(rec.date)}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-semibold text-slate-900">{rec.employeeName}</p>
                              <p className="text-xs text-slate-400">
                                {rec.employeeNik} · {rec.positionTitle}
                              </p>
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-slate-900">
                              {formatTimeShort(rec.clockInTime)}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                              {rec.clockOutTime ? formatTimeShort(rec.clockOutTime) : '--:--'}
                            </td>
                            <td className="py-3 px-4">
                              {rec.clockInSelfie || rec.clockOutSelfie ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelfiePreview({
                                      name: rec.employeeName,
                                      date: rec.date,
                                      inImg: rec.clockInSelfie,
                                      outImg: rec.clockOutSelfie,
                                      inTime: rec.clockInTime,
                                      outTime: rec.clockOutTime,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
                                >
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>Verifikasi</span>
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400">Tanpa foto</span>
                              )}
                            </td>
                            <td className="py-3 px-4">{attendanceStatusLabel(rec.status)}</td>
                            <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                              {formatIDR(rec.earnedAmount)}
                            </td>
                            <td className="py-3 px-5 text-right whitespace-nowrap">
                              <button
                                onClick={() => {
                                  setEditingAtt(rec);
                                  setEditAttForm({
                                    status: rec.status,
                                    clockInTime: rec.clockInTime,
                                    clockOutTime: rec.clockOutTime,
                                    dailyRate: rec.dailyRate,
                                    earnedAmount: rec.earnedAmount,
                                    notes: rec.notes || '',
                                  });
                                }}
                                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => {
                                  if (rec.id) void deleteAttendance(rec.id);
                                }}
                                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 4B: PENGAJUAN CUTI & IZIN */}
          {section === 'cuti' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 font-display">
                    Persetujuan Cuti & Izin Karyawan
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Cuti Tahunan dan Sakit yang disetujui otomatis dibayar penuh dalam payroll
                    harian; Izin dicatat tanpa upah harian.
                  </p>
                </div>

                <div className="inline-flex p-1 bg-slate-200/70 rounded-xl">
                  {(
                    [
                      { id: 'all', label: `Semua (${leaveRequests.length})` },
                      { id: 'pending', label: `Menunggu (${pendingLeaveCount})` },
                      { id: 'approved', label: 'Disetujui' },
                      { id: 'rejected', label: 'Ditolak' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setLeaveStatusFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        leaveStatusFilter === tab.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                {filteredLeaveRequests.length === 0 ? (
                  <div className="p-12 text-center text-sm text-slate-500">
                    Belum ada pengajuan cuti atau izin untuk filter ini.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                        <tr>
                          <th className="py-3 px-5 font-medium">Karyawan</th>
                          <th className="py-3 px-4 font-medium">Jenis & Kebijakan</th>
                          <th className="py-3 px-4 font-medium">Rentang Tanggal</th>
                          <th className="py-3 px-4 font-medium">Alasan</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                          <th className="py-3 px-5 font-medium text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredLeaveRequests.map((req) => (
                          <tr key={req.id} className="hover:bg-slate-50/70">
                            <td className="py-3.5 px-5">
                              <p className="font-semibold text-slate-900">{req.employeeName}</p>
                              <p className="text-xs text-slate-400">
                                {req.employeeNik} · {req.positionTitle}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-slate-900">
                                {leaveTypeLabel(req.leaveType)}
                              </p>
                              <p
                                className={`text-xs ${
                                  req.isPaidLeave ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {req.isPaidLeave ? 'Dibayar penuh' : 'Tidak dibayar'}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                              {formatDateDDMMYYYY(req.startDate)}
                              {req.endDate !== req.startDate
                                ? ` s/d ${formatDateDDMMYYYY(req.endDate)}`
                                : ''}
                              <span className="block text-slate-400 font-sans mt-0.5">
                                {req.totalDays} hari
                              </span>
                            </td>
                            <td className="py-3.5 px-4 max-w-xs">
                              <p className="text-xs text-slate-700">{req.reason}</p>
                              {req.adminNotes && (
                                <p className="text-[11px] text-slate-400 mt-1">
                                  Catatan: {req.adminNotes}
                                </p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {req.status === 'approved' ? (
                                <span className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700">
                                  Disetujui
                                </span>
                              ) : req.status === 'rejected' ? (
                                <span className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700">
                                  Ditolak
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-700">
                                  Menunggu
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-1.5">
                              {req.status === 'pending' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReviewNotes('');
                                      setReviewingLeave({ leave: req, decision: 'approved' });
                                    }}
                                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                                  >
                                    Setujui
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReviewNotes('');
                                      setReviewingLeave({ leave: req, decision: 'rejected' });
                                    }}
                                    className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                                  >
                                    Tolak
                                  </button>
                                </>
                              ) : (
                                <span className="text-xs font-mono text-slate-400">
                                  {req.reviewedAt ? formatDateDDMMYYYY(req.reviewedAt) : 'Selesai'}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 5: PAYROLL HARIAN */}
          {section === 'payroll' && (
            <div className="space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 font-display">
                    Payroll Sistem Harian (Rp / Hari Masuk)
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Setiap kehadiran yang tercatat masuk otomatis dikalikan tarif harian jabatan
                    karyawan.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="month"
                    value={payrollPeriod}
                    onChange={(e) => setPayrollPeriod(e.target.value)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900 bg-white"
                  />
                  <button
                    onClick={handleSyncAllPayroll}
                    disabled={syncingPayroll}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <RefreshCw className={`w-4 h-4 ${syncingPayroll ? 'animate-spin' : ''}`} />
                    {syncingPayroll ? 'Menghitung...' : 'Hitung & Terbitkan Slip'}
                  </button>
                  <button
                    onClick={handleExportPayrollCSV}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    Ekspor CSV
                  </button>
                </div>
              </div>

              {/* Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <p className="text-xs text-slate-500">Periode Payroll</p>
                  <p className="text-lg font-bold text-slate-900 font-display mt-1">
                    {getPeriodLabel(payrollPeriod)}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <p className="text-xs text-slate-500">Total Hari Kerja Tim</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {payrollTotals.days} hari
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <p className="text-xs text-slate-500">Total Net Payroll</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                    {formatIDR(payrollTotals.net)}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <p className="text-xs text-slate-500">Status Pembayaran</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {payrollTotals.paidCount} / {payrollPreviewRows.length} Dibayar
                  </p>
                </div>
              </div>

              {/* Payroll Table */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                      <tr>
                        <th className="py-3 px-5 font-medium">Karyawan</th>
                        <th className="py-3 px-4 font-medium text-right">Hari Masuk</th>
                        <th className="py-3 px-4 font-medium text-right">Tarif / Hari</th>
                        <th className="py-3 px-4 font-medium text-right">Gaji Pokok</th>
                        <th className="py-3 px-4 font-medium text-right">Bonus / Pot.</th>
                        <th className="py-3 px-4 font-medium text-right">Total Bersih</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-5 font-medium text-right">Kelola</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payrollPreviewRows.map((row) => {
                        const status = row.savedSlip?.status || 'draft';
                        return (
                          <tr key={row.employee.id} className="hover:bg-slate-50/70">
                            <td className="py-3.5 px-5">
                              <p className="font-semibold text-slate-900">
                                {row.employee.fullName}
                              </p>
                              <p className="text-xs text-slate-400">
                                {row.employee.nik} · {row.employee.positionTitle}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                              <span className="font-semibold text-slate-900">
                                {row.daysWorked} hari
                              </span>
                              {row.daysLate > 0 && (
                                <span className="block text-[11px] text-amber-600">
                                  {row.daysLate}x telat
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                              {formatIDR(row.dailyRate)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                              {formatIDR(row.grossPay)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums">
                              <span className="text-emerald-700">+{formatIDR(row.bonus)}</span>
                              <span className="block text-rose-600">-{formatIDR(row.deduction)}</span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                              {formatIDR(row.netPay)}
                            </td>
                            <td className="py-3.5 px-4 text-xs font-semibold">
                              {status === 'paid' ? (
                                <span className="text-emerald-700">Dibayar</span>
                              ) : status === 'approved' ? (
                                <span className="text-sky-700">Disetujui</span>
                              ) : (
                                <span className="text-slate-500">Draft</span>
                              )}
                            </td>
                            <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-1.5">
                              <button
                                onClick={() => {
                                  setEditingPayroll({
                                    employeeId: row.employee.id,
                                    uid: row.employee.uid,
                                    employeeEmail: row.employee.email,
                                    employeeName: row.employee.fullName,
                                    employeeNik: row.employee.nik,
                                    positionTitle: row.employee.positionTitle,
                                    period: payrollPeriod,
                                    periodLabel: getPeriodLabel(payrollPeriod),
                                    daysWorked: row.daysWorked,
                                    daysLate: row.daysLate,
                                    dailyRate: row.dailyRate,
                                    grossPay: row.grossPay,
                                    bonus: row.bonus,
                                    deduction: row.deduction,
                                    netPay: row.netPay,
                                    status,
                                    paidAt: row.savedSlip?.paidAt || '',
                                    notes: row.savedSlip?.notes || '',
                                  });
                                  setPayrollAdjForm({
                                    bonus: row.bonus,
                                    deduction: row.deduction,
                                    status,
                                    notes: row.savedSlip?.notes || '',
                                  });
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                Atur
                              </button>
                              {status !== 'paid' && (
                                <button
                                  onClick={() => void handleQuickPayrollStatus(row, 'paid')}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                                >
                                  Tandai Dibayar
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* MODAL: EMPLOYEE CREATE / EDIT */}
      {empModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 font-display">
                {editingEmp ? 'Edit Data Karyawan' : 'Tambah Karyawan Baru'}
              </h3>
              <button
                onClick={() => setEmpModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEmployee} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NIK</label>
                  <input
                    type="text"
                    required
                    value={empForm.nik}
                    onChange={(e) => setEmpForm({ ...empForm, nik: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Bergabung
                  </label>
                  <input
                    type="date"
                    required
                    value={empForm.joinDate}
                    onChange={(e) => setEmpForm({ ...empForm, joinDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={empForm.fullName}
                  onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email Karyawan (Login PWA)
                  </label>
                  <input
                    type="email"
                    required
                    value={empForm.email}
                    onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    No. Telepon
                  </label>
                  <input
                    type="tel"
                    value={empForm.phone}
                    onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jabatan</label>
                  <select
                    value={empForm.positionId}
                    onChange={(e) => {
                      const pos = positions.find((p) => p.id === e.target.value);
                      setEmpForm({
                        ...empForm,
                        positionId: e.target.value,
                        dailyRate: pos ? pos.dailyRate : empForm.dailyRate,
                      });
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    {positions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.department})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tarif Gaji Harian (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={empForm.dailyRate}
                    onChange={(e) => setEmpForm({ ...empForm, dailyRate: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                  <select
                    value={empForm.role}
                    onChange={(e) => setEmpForm({ ...empForm, role: e.target.value as UserRole })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    <option value="employee">Karyawan</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={empForm.status}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, status: e.target.value as 'active' | 'inactive' })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Non-Aktif</option>
                  </select>
                </div>
              </div>

              {empError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                  {empError}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEmpModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={empSaving}
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  {empSaving ? 'Menyimpan...' : 'Simpan Karyawan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: POSITION CREATE / EDIT */}
      {posModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900 font-display">
                  {editingPos ? 'Edit Jabatan' : 'Tambah Jabatan Baru'}
                </h3>
              </div>
              <button
                onClick={() => setPosModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePosition} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Jabatan
                </label>
                <input
                  type="text"
                  required
                  value={posForm.title}
                  onChange={(e) => setPosForm({ ...posForm, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Departemen</label>
                <input
                  type="text"
                  required
                  value={posForm.department}
                  onChange={(e) => setPosForm({ ...posForm, department: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tarif Gaji Harian (Rp / hari)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={posForm.dailyRate}
                  onChange={(e) => setPosForm({ ...posForm, dailyRate: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={posForm.description}
                  onChange={(e) => setPosForm({ ...posForm, description: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setPosModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={posSaving}
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                >
                  {posSaving ? 'Menyimpan...' : 'Simpan Jabatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: SELFIE LIGHTBOX */}
      {selfiePreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
          onClick={() => setSelfiePreview(null)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 font-display">
                  Verifikasi Foto Selfie — {selfiePreview.name}
                </h3>
                <p className="text-xs text-slate-500">{formatDateIndo(selfiePreview.date)}</p>
              </div>
              <button
                onClick={() => setSelfiePreview(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <p className="text-xs font-semibold text-slate-600 mb-2">
                  Clock-In ({formatTimeShort(selfiePreview.inTime)})
                </p>
                {selfiePreview.inImg ? (
                  <img
                    src={selfiePreview.inImg}
                    alt="Selfie Clock-In"
                    className="w-full aspect-[4/3] object-cover rounded-xl border border-slate-200"
                  />
                ) : (
                  <div className="w-full aspect-[4/3] rounded-xl bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                    Tidak ada foto
                  </div>
                )}
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-600 mb-2">
                  Clock-Out (
                  {selfiePreview.outTime ? formatTimeShort(selfiePreview.outTime) : 'Belum'})
                </p>
                {selfiePreview.outImg ? (
                  <img
                    src={selfiePreview.outImg}
                    alt="Selfie Clock-Out"
                    className="w-full aspect-[4/3] object-cover rounded-xl border border-slate-200"
                  />
                ) : (
                  <div className="w-full aspect-[4/3] rounded-xl bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                    Belum ada foto clock-out
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: MANUAL ATTENDANCE CREATE */}
      {manualAttOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 font-display">
                Catat Kehadiran Manual
              </h3>
              <button
                onClick={() => setManualAttOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleManualAttSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Karyawan</label>
                <select
                  required
                  value={manualAttForm.employeeId}
                  onChange={(e) =>
                    setManualAttForm({ ...manualAttForm, employeeId: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.nik} — {emp.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={manualAttForm.date}
                    onChange={(e) => setManualAttForm({ ...manualAttForm, date: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={manualAttForm.status}
                    onChange={(e) =>
                      setManualAttForm({
                        ...manualAttForm,
                        status: e.target.value as AttendanceStatus,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    <option value="present">Hadir</option>
                    <option value="late">Terlambat</option>
                    <option value="leave">Izin / Cuti</option>
                    <option value="absent">Alpha</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jam Masuk</label>
                  <input
                    type="time"
                    value={manualAttForm.clockInTime}
                    onChange={(e) =>
                      setManualAttForm({ ...manualAttForm, clockInTime: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jam Pulang
                  </label>
                  <input
                    type="time"
                    value={manualAttForm.clockOutTime}
                    onChange={(e) =>
                      setManualAttForm({ ...manualAttForm, clockOutTime: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Catatan</label>
                <input
                  type="text"
                  value={manualAttForm.notes}
                  onChange={(e) => setManualAttForm({ ...manualAttForm, notes: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setManualAttOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                >
                  Simpan Presensi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT ATTENDANCE */}
      {editingAtt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 font-display">
                Koreksi Presensi — {editingAtt.employeeName}
              </h3>
              <button
                onClick={() => setEditingAtt(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEditAttSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={editAttForm.status}
                  onChange={(e) => {
                    const st = e.target.value as AttendanceStatus;
                    setEditAttForm({
                      ...editAttForm,
                      status: st,
                      earnedAmount: st === 'absent' ? 0 : editAttForm.dailyRate,
                    });
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                >
                  <option value="present">Hadir</option>
                  <option value="late">Terlambat</option>
                  <option value="leave">Izin / Cuti</option>
                  <option value="absent">Alpha (Upah Rp 0)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Upah Harian Diterima (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editAttForm.earnedAmount}
                  onChange={(e) =>
                    setEditAttForm({ ...editAttForm, earnedAmount: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Catatan</label>
                <input
                  type="text"
                  value={editAttForm.notes}
                  onChange={(e) => setEditAttForm({ ...editAttForm, notes: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAtt(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADJUST PAYROLL SLIP */}
      {editingPayroll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 font-display">
                  Atur Slip Gaji — {editingPayroll.employeeName}
                </h3>
                <p className="text-xs text-slate-500">
                  {editingPayroll.periodLabel} · {editingPayroll.daysWorked} hari ×{' '}
                  {formatIDR(editingPayroll.dailyRate)}
                </p>
              </div>
              <button
                onClick={() => setEditingPayroll(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePayrollAdj} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Bonus / Tunjangan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={payrollAdjForm.bonus}
                    onChange={(e) =>
                      setPayrollAdjForm({ ...payrollAdjForm, bonus: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Potongan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={payrollAdjForm.deduction}
                    onChange={(e) =>
                      setPayrollAdjForm({ ...payrollAdjForm, deduction: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Status Pembayaran
                </label>
                <select
                  value={payrollAdjForm.status}
                  onChange={(e) =>
                    setPayrollAdjForm({
                      ...payrollAdjForm,
                      status: e.target.value as PayrollStatus,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                >
                  <option value="draft">Draft</option>
                  <option value="approved">Disetujui</option>
                  <option value="paid">Dibayar</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Catatan</label>
                <input
                  type="text"
                  value={payrollAdjForm.notes}
                  onChange={(e) => setPayrollAdjForm({ ...payrollAdjForm, notes: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex justify-between items-center text-sm">
                <span className="text-slate-600 font-medium">Total Gaji Bersih</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {formatIDR(
                    Math.max(
                      0,
                      editingPayroll.grossPay + payrollAdjForm.bonus - payrollAdjForm.deduction
                    )
                  )}
                </span>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPayroll(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                >
                  Simpan Slip Gaji
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL: LEAVE REVIEW CONFIRMATION */}
      {reviewingLeave && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 font-display">
                  {reviewingLeave.decision === 'approved'
                    ? 'Setujui Pengajuan Cuti / Izin'
                    : 'Tolak Pengajuan Cuti / Izin'}
                </h3>
                <p className="text-xs text-slate-500">
                  {reviewingLeave.leave.employeeName} ·{' '}
                  {formatDateDDMMYYYY(reviewingLeave.leave.startDate)}
                  {reviewingLeave.leave.endDate !== reviewingLeave.leave.startDate
                    ? ` s/d ${formatDateDDMMYYYY(reviewingLeave.leave.endDate)}`
                    : ''}{' '}
                  ({reviewingLeave.leave.totalDays} hari)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewingLeave(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmLeaveReview} className="p-6 space-y-4">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1">
                <p className="font-semibold text-slate-900">
                  {leaveTypeLabel(reviewingLeave.leave.leaveType)} (
                  {reviewingLeave.leave.isPaidLeave ? 'Dibayar penuh' : 'Tidak dibayar'})
                </p>
                <p className="text-slate-600">{reviewingLeave.leave.reason}</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Admin / HR (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Contoh: Disetujui, tetap koordinasi via grup divisi."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReviewingLeave(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={reviewSubmitting}
                  className={`px-5 py-2 rounded-xl text-white text-xs font-semibold disabled:opacity-50 ${
                    reviewingLeave.decision === 'approved'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {reviewSubmitting
                    ? 'Memproses...'
                    : reviewingLeave.decision === 'approved'
                      ? 'Konfirmasi Setujui'
                      : 'Konfirmasi Tolak'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
