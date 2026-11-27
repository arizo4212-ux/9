import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Edit3,
  FileText,
  Home,
  LogIn,
  LogOut,
  Phone,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import {
  countDateRangeDays,
  formatDateDDMMYYYY,
  formatDateIndo,
  formatIDR,
  formatTimeShort,
  getCurrentPeriodISO,
  getDayNameIndo,
  getPeriodLabel,
  getTodayISO,
} from '../lib/formatters';
import {
  ANNUAL_LEAVE_QUOTA,
  cancelPendingLeaveRequest,
  clockInWithSelfie,
  clockOutWithSelfie,
  submitLeaveRequest,
  subscribeEmployeeAttendance,
  subscribeEmployeeLeaveRequests,
  subscribeEmployeePayrolls,
  updateOwnEmployeePhone,
  updatePendingLeaveRequest,
} from '../lib/hrmService';
import {
  AppWorkspaceMode,
  AttendanceRecord,
  Employee,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  PayrollRecord,
  PwaTab,
  WorkSchedule,
} from '../types/hrm';
import { PWAInstallButton } from './PWAControls';
import { SelfieCameraModal } from './SelfieCameraModal';

interface EmployeePWAViewProps {
  employee: Employee;
  schedule: WorkSchedule;
  isAdmin: boolean;
  onSwitchMode: (mode: AppWorkspaceMode) => void;
  onLogout: () => void;
}

const LEAVE_TYPE_OPTIONS: { value: LeaveType; label: string; policy: string }[] = [
  { value: 'annual', label: 'Cuti Tahunan', policy: 'Dibayar penuh' },
  { value: 'sick', label: 'Sakit', policy: 'Dibayar penuh' },
  { value: 'permission', label: 'Izin', policy: 'Tidak dibayar' },
];

export const EmployeePWAView: React.FC<EmployeePWAViewProps> = ({
  employee,
  schedule,
  isAdmin,
  onSwitchMode,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<PwaTab>('beranda');
  const [attendanceList, setAttendanceList] = useState<AttendanceRecord[]>([]);
  const [payrolls, setPayrolls] = useState<PayrollRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [now, setNow] = useState(() => new Date());

  // Camera modal state
  const [cameraModalMode, setCameraModalMode] = useState<'clock-in' | 'clock-out' | null>(null);
  const [previewSelfie, setPreviewSelfie] = useState<{ src: string; title: string } | null>(null);

  // Leave management state
  const [leaveManagerOpen, setLeaveManagerOpen] = useState(false);
  const [leaveFilter, setLeaveFilter] = useState<'all' | LeaveStatus>('all');
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [editingLeave, setEditingLeave] = useState<LeaveRequest | null>(null);
  const [cancellingLeave, setCancellingLeave] = useState<LeaveRequest | null>(null);
  const [cancellingSubmitting, setCancellingSubmitting] = useState(false);
  const [leaveType, setLeaveType] = useState<LeaveType>('annual');
  const [leaveStartDate, setLeaveStartDate] = useState(() => getTodayISO());
  const [leaveEndDate, setLeaveEndDate] = useState(() => getTodayISO());
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveSubmitting, setLeaveSubmitting] = useState(false);
  const [leaveError, setLeaveError] = useState('');
  const [leaveSuccessMsg, setLeaveSuccessMsg] = useState('');

  // Laporan filter
  const [selectedPeriod, setSelectedPeriod] = useState(() => getCurrentPeriodISO());

  // Profil sub-tab & phone edit
  const [profileSection, setProfileSection] = useState<'biodata' | 'gaji'>('biodata');
  const [phoneDraft, setPhoneDraft] = useState(employee.phone || '');
  const [savingPhone, setSavingPhone] = useState(false);
  const [phoneSavedMsg, setPhoneSavedMsg] = useState('');

  useEffect(() => {
    setPhoneDraft(employee.phone || '');
  }, [employee.phone]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setLoadingData(true);
    const unsubAtt = subscribeEmployeeAttendance(employee.uid, employee.email, (records) => {
      setAttendanceList(records);
      setLoadingData(false);
    });
    const unsubPay = subscribeEmployeePayrolls(employee.email, (slips) => {
      setPayrolls(slips);
    });
    const unsubLeave = subscribeEmployeeLeaveRequests(employee.email, (reqs) => {
      setLeaveRequests(reqs);
    });
    return () => {
      unsubAtt();
      unsubPay();
      unsubLeave();
    };
  }, [employee.uid, employee.email]);

  const todayISO = getTodayISO(now);
  const currentPeriod = getCurrentPeriodISO(now);
  const todayRecord = useMemo(
    () => attendanceList.find((r) => r.date === todayISO) || null,
    [attendanceList, todayISO]
  );

  const hasClockedIn = Boolean(todayRecord?.clockInTime);
  const hasClockedOut = Boolean(todayRecord?.clockOutTime);
  const isTodayApprovedLeave = todayRecord?.status === 'leave';

  const monthRecords = useMemo(
    () => attendanceList.filter((r) => r.date.startsWith(selectedPeriod)),
    [attendanceList, selectedPeriod]
  );

  const currentMonthRecords = useMemo(
    () => attendanceList.filter((r) => r.date.startsWith(currentPeriod)),
    [attendanceList, currentPeriod]
  );

  const currentMonthStats = useMemo(() => {
    const paidDays = currentMonthRecords.filter(
      (r) =>
        r.status === 'present' ||
        r.status === 'late' ||
        (r.status === 'leave' && (r.earnedAmount || 0) > 0)
    );
    const earned = paidDays.reduce((sum, r) => sum + (r.earnedAmount ?? 0), 0);
    const hours = paidDays.reduce((sum, r) => sum + (r.workHours || 0), 0);
    return {
      daysWorked: paidDays.length,
      daysLate: paidDays.filter((r) => r.status === 'late').length,
      estimatedPay: earned,
      totalHours: Math.round(hours * 10) / 10,
    };
  }, [currentMonthRecords]);

  const selectedMonthStats = useMemo(() => {
    const paidDays = monthRecords.filter(
      (r) =>
        r.status === 'present' ||
        r.status === 'late' ||
        (r.status === 'leave' && (r.earnedAmount || 0) > 0)
    );
    const earned = paidDays.reduce((sum, r) => sum + (r.earnedAmount ?? 0), 0);
    const hours = paidDays.reduce((sum, r) => sum + (r.workHours || 0), 0);
    return {
      daysWorked: paidDays.length,
      onTime: paidDays.filter((r) => r.status === 'present').length,
      late: paidDays.filter((r) => r.status === 'late').length,
      earned,
      totalHours: Math.round(hours * 10) / 10,
    };
  }, [monthRecords]);

  const liveTimeStr = now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const leaveDurationDays = useMemo(
    () => countDateRangeDays(leaveStartDate, leaveEndDate),
    [leaveStartDate, leaveEndDate]
  );

  const currentYear = String(now.getFullYear());

  const leaveQuotaStats = useMemo(() => {
    const approvedAnnualDays = leaveRequests
      .filter(
        (r) =>
          r.status === 'approved' &&
          r.leaveType === 'annual' &&
          r.startDate.startsWith(currentYear)
      )
      .reduce((sum, r) => sum + (r.totalDays || 0), 0);

    const pendingAnnualDays = leaveRequests
      .filter(
        (r) =>
          r.status === 'pending' &&
          r.leaveType === 'annual' &&
          r.startDate.startsWith(currentYear)
      )
      .reduce((sum, r) => sum + (r.totalDays || 0), 0);

    const remainingAnnualDays = Math.max(0, ANNUAL_LEAVE_QUOTA - approvedAnnualDays);
    const pendingCount = leaveRequests.filter((r) => r.status === 'pending').length;
    const approvedCount = leaveRequests.filter((r) => r.status === 'approved').length;
    const rejectedCount = leaveRequests.filter((r) => r.status === 'rejected').length;

    return {
      totalQuota: ANNUAL_LEAVE_QUOTA,
      usedAnnualDays: approvedAnnualDays,
      pendingAnnualDays,
      remainingAnnualDays,
      pendingCount,
      approvedCount,
      rejectedCount,
    };
  }, [leaveRequests, currentYear]);

  const filteredLeaveRequests = useMemo(() => {
    if (leaveFilter === 'all') return leaveRequests;
    return leaveRequests.filter((r) => r.status === leaveFilter);
  }, [leaveRequests, leaveFilter]);

  const handleConfirmSelfie = async (selfieDataUrl: string, notes: string) => {
    if (cameraModalMode === 'clock-in') {
      await clockInWithSelfie({
        employee,
        selfieDataUrl,
        schedule,
        notes,
      });
    } else if (cameraModalMode === 'clock-out' && todayRecord) {
      await clockOutWithSelfie({
        attendance: todayRecord,
        selfieDataUrl,
        notes,
      });
    }
  };

  const handleOpenLeaveModal = (existing?: LeaveRequest) => {
    if (existing) {
      setEditingLeave(existing);
      setLeaveType(existing.leaveType);
      setLeaveStartDate(existing.startDate);
      setLeaveEndDate(existing.endDate);
      setLeaveReason(existing.reason);
    } else {
      setEditingLeave(null);
      setLeaveType('annual');
      setLeaveStartDate(todayISO);
      setLeaveEndDate(todayISO);
      setLeaveReason('');
    }
    setLeaveError('');
    setLeaveModalOpen(true);
  };

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeaveError('');
    if (leaveDurationDays < 1 || leaveDurationDays > 31) {
      setLeaveError('Tanggal selesai harus sama atau setelah tanggal mulai (maksimal 31 hari).');
      return;
    }
    if (
      leaveType === 'annual' &&
      leaveStartDate.startsWith(currentYear) &&
      leaveDurationDays > leaveQuotaStats.remainingAnnualDays
    ) {
      setLeaveError(
        `Sisa kuota cuti tahunan ${currentYear} Anda tinggal ${leaveQuotaStats.remainingAnnualDays} hari.`
      );
      return;
    }
    if (leaveReason.trim().length < 2) {
      setLeaveError('Isi alasan pengajuan cuti/izin terlebih dahulu.');
      return;
    }

    setLeaveSubmitting(true);
    try {
      if (editingLeave) {
        await updatePendingLeaveRequest({
          leaveId: editingLeave.id,
          leaveType,
          startDate: leaveStartDate,
          endDate: leaveEndDate,
          reason: leaveReason,
        });
        setLeaveSuccessMsg('Perubahan pengajuan cuti berhasil disimpan.');
      } else {
        await submitLeaveRequest({
          employee,
          leaveType,
          startDate: leaveStartDate,
          endDate: leaveEndDate,
          reason: leaveReason,
        });
        setLeaveSuccessMsg('Pengajuan cuti berhasil dikirim dan menunggu persetujuan Backoffice.');
      }
      setLeaveModalOpen(false);
      setEditingLeave(null);
      window.setTimeout(() => setLeaveSuccessMsg(''), 4000);
    } catch (err) {
      setLeaveError(err instanceof Error ? err.message : 'Gagal menyimpan pengajuan cuti.');
    } finally {
      setLeaveSubmitting(false);
    }
  };

  const handleConfirmCancelLeave = async () => {
    if (!cancellingLeave) return;
    setCancellingSubmitting(true);
    try {
      await cancelPendingLeaveRequest(cancellingLeave.id);
      setCancellingLeave(null);
      setLeaveSuccessMsg('Pengajuan cuti berhasil dibatalkan.');
      window.setTimeout(() => setLeaveSuccessMsg(''), 4000);
    } finally {
      setCancellingSubmitting(false);
    }
  };

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPhone(true);
    setPhoneSavedMsg('');
    try {
      await updateOwnEmployeePhone(employee.id, phoneDraft, employee.photoUrl);
      setPhoneSavedMsg('Nomor telepon berhasil diperbarui.');
      window.setTimeout(() => setPhoneSavedMsg(''), 3000);
    } finally {
      setSavingPhone(false);
    }
  };

  const todayIsWorkDay = schedule.workDays.includes(getDayNameIndo(now) as never);

  const statusBadge = (status: AttendanceRecord['status'], earnedAmount?: number) => {
    switch (status) {
      case 'present':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Tepat Waktu
          </span>
        );
      case 'late':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
            <Clock className="w-3.5 h-3.5" />
            Terlambat
          </span>
        );
      case 'leave':
        return (
          <span className="text-xs font-semibold text-sky-700">
            {earnedAmount && earnedAmount > 0 ? 'Cuti / Sakit (Dibayar)' : 'Izin (Tidak Dibayar)'}
          </span>
        );
      default:
        return <span className="text-xs font-semibold text-rose-700">Tidak Hadir</span>;
    }
  };

  const leaveTypeLabel = (type: LeaveType) => {
    if (type === 'annual') return 'Cuti Tahunan';
    if (type === 'sick') return 'Sakit';
    return 'Izin';
  };

  const leaveStatusTag = (status: LeaveStatus) => {
    if (status === 'approved') {
      return (
        <span className="px-2 py-0.5 rounded-md border border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-emerald-700">
          Disetujui
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="px-2 py-0.5 rounded-md border border-rose-200 bg-rose-50 text-[11px] font-semibold text-rose-700">
          Ditolak
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-md border border-amber-200 bg-amber-50 text-[11px] font-semibold text-amber-700">
        Menunggu
      </span>
    );
  };

  const payrollStatusText = (status: PayrollRecord['status']) => {
    if (status === 'paid') {
      return { label: 'Sudah Dibayar', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
    }
    if (status === 'approved') {
      return { label: 'Disetujui', cls: 'text-sky-700 bg-sky-50 border-sky-200' };
    }
    return { label: 'Draft Perhitungan', cls: 'text-slate-700 bg-slate-100 border-slate-200' };
  };

  const navItems: { id: PwaTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'beranda', label: 'Beranda', icon: Home },
    { id: 'presensi', label: 'Presensi', icon: Camera },
    { id: 'laporan', label: 'Laporan', icon: FileText },
    { id: 'profil', label: 'Profil', icon: UserIcon },
  ];

  return (
    <div className="min-h-[100dvh] bg-slate-50 md:bg-slate-200/80 md:py-5 md:px-4 md:flex md:items-center md:justify-center">
      {/* Centered Smartphone Frame on Desktop / Full Viewport on Mobile */}
      <div className="w-full h-[100dvh] md:max-w-[430px] md:h-[min(860px,calc(100vh-2.5rem))] bg-slate-50 md:rounded-[2rem] md:border md:border-slate-300 md:shadow-2xl flex flex-col overflow-hidden relative">
        {/* Compact Sticky Mobile App Bar */}
        <header className="shrink-0 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 flex items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/src/assets/images/yahya_corp_emblem_1795760994089.jpg"
              alt="Yahya Corp"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-lg object-cover shrink-0"
            />
            <div className="min-w-0">
              <span className="font-bold text-slate-900 text-sm tracking-tight font-display block leading-tight truncate">
                Yahya Corp
              </span>
              <span className="text-[11px] text-slate-500 block leading-tight truncate">
                Portal Karyawan
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton variant="compact" />
            {isAdmin && (
              <button
                type="button"
                onClick={() => onSwitchMode('backoffice')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap min-h-[36px]"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Admin</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
              title="Ganti Akun / Keluar"
              aria-label="Ganti Akun / Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Mobile Viewport Body */}
        <main className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {employee.status === 'inactive' && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-800">
              Status akun karyawan Anda saat ini <strong>Non-Aktif</strong>. Hubungi HR / Admin
              Yahya Corp jika terdapat kekeliruan.
            </div>
          )}

          {/* TAB A: BERANDA */}
          {activeTab === 'beranda' && (
            <div className="space-y-4">
              {/* Mobile Hero Card */}
              <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-emerald-400 font-medium">
                      {formatDateIndo(todayISO)}
                    </p>
                    <h1 className="text-lg font-bold font-display mt-0.5 truncate">
                      Halo, {employee.fullName}
                    </h1>
                    <p className="text-xs text-slate-300 mt-0.5 truncate">
                      {employee.nik} · {employee.positionTitle}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono text-xl font-bold tabular-nums tracking-tight">
                      {liveTimeStr}
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {schedule.startTime}–{schedule.endTime}
                    </p>
                  </div>
                </div>

                {/* Primary Clock-In / Clock-Out CTA Zone */}
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div>
                    <p className="text-[11px] text-slate-400">Status Kehadiran Hari Ini</p>
                    <p className="text-xs font-semibold mt-0.5">
                      {isTodayApprovedLeave
                        ? todayRecord?.notes || 'Sedang dalam masa cuti / izin disetujui'
                        : !hasClockedIn
                          ? todayIsWorkDay
                            ? 'Belum Clock-In — Ambil selfie masuk'
                            : 'Hari ini di luar jadwal kerja reguler'
                          : !hasClockedOut
                            ? `Sudah Clock-In pukul ${formatTimeShort(todayRecord!.clockInTime)}`
                            : `Shift selesai (${formatTimeShort(todayRecord!.clockInTime)} – ${formatTimeShort(todayRecord!.clockOutTime)})`}
                    </p>
                  </div>

                  {isTodayApprovedLeave ? (
                    <div className="min-h-[46px] px-4 py-2.5 rounded-xl bg-sky-500/15 border border-sky-400/30 text-sky-200 text-xs font-semibold flex items-center justify-center gap-2">
                      <Calendar className="w-4 h-4" />
                      <span>Cuti / Izin Disetujui</span>
                    </div>
                  ) : !hasClockedIn ? (
                    <button
                      type="button"
                      disabled={employee.status !== 'active'}
                      onClick={() => setCameraModalMode('clock-in')}
                      className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40"
                    >
                      <LogIn className="w-4 h-4" />
                      Clock-In Selfie
                    </button>
                  ) : !hasClockedOut ? (
                    <button
                      type="button"
                      disabled={employee.status !== 'active'}
                      onClick={() => setCameraModalMode('clock-out')}
                      className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40"
                    >
                      <LogOut className="w-4 h-4" />
                      Clock-Out Selfie
                    </button>
                  ) : (
                    <div className="min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      Presensi Lengkap Hari Ini
                    </div>
                  )}
                </div>
              </div>

              {/* Monthly Earnings Card */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500">
                    Ringkasan {getPeriodLabel(currentPeriod)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileSection('gaji');
                      setActiveTab('profil');
                    }}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Slip Gaji
                  </button>
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                    {formatIDR(currentMonthStats.estimatedPay)}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {currentMonthStats.daysWorked} hari dibayar × {formatIDR(employee.dailyRate)}/hari
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100">
                  <div>
                    <p className="text-[11px] text-slate-500">Hari Dibayar</p>
                    <p className="text-base font-bold text-slate-900 font-mono tabular-nums">
                      {currentMonthStats.daysWorked}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Terlambat</p>
                    <p className="text-base font-bold text-amber-600 font-mono tabular-nums">
                      {currentMonthStats.daysLate}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Jam Kerja</p>
                    <p className="text-base font-bold text-slate-900 font-mono tabular-nums">
                      {currentMonthStats.totalHours}j
                    </p>
                  </div>
                </div>
              </div>

              {/* MANAJEMEN CUTI & KUOTA TAHUNAN */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 font-display">
                      Manajemen Cuti & Izin
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Kuota tahun {currentYear} · {leaveQuotaStats.pendingCount} menunggu ·{' '}
                      {leaveQuotaStats.approvedCount} disetujui
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLeaveFilter('all');
                      setLeaveManagerOpen(true);
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                    <span>Kelola ({leaveRequests.length})</span>
                  </button>
                </div>

                {/* Annual 12-day Quota Progress Card */}
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600">
                      Sisa Kuota Cuti Tahunan
                    </span>
                    <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                      {leaveQuotaStats.remainingAnnualDays} / {leaveQuotaStats.totalQuota} hari
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (leaveQuotaStats.remainingAnnualDays / leaveQuotaStats.totalQuota) * 100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>Terpakai: {leaveQuotaStats.usedAnnualDays} hari</span>
                    <span>Menunggu: {leaveQuotaStats.pendingAnnualDays} hari</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={employee.status !== 'active'}
                    onClick={() => handleOpenLeaveModal()}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40"
                  >
                    <CalendarPlus className="w-4 h-4 text-emerald-400" />
                    <span>Ajukan Cuti</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLeaveFilter('pending');
                      setLeaveManagerOpen(true);
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Clock className="w-4 h-4 text-amber-600" />
                    <span>Antrean ({leaveQuotaStats.pendingCount})</span>
                  </button>
                </div>

                {leaveSuccessMsg && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-medium text-emerald-800">
                    {leaveSuccessMsg}
                  </div>
                )}

                {leaveRequests.length === 0 ? (
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-center text-xs text-slate-500">
                    Belum ada pengajuan cuti atau izin. Tekan tombol <strong>Ajukan Cuti</strong>{' '}
                    untuk membuat formulir baru.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border-t border-slate-100">
                    {leaveRequests.slice(0, 3).map((req) => (
                      <div key={req.id} className="py-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-bold text-slate-900">
                              {leaveTypeLabel(req.leaveType)}
                            </span>
                            <span className="text-[11px] text-slate-400">·</span>
                            <span className="text-[11px] text-slate-500">
                              {req.isPaidLeave ? 'Dibayar' : 'Tidak dibayar'}
                            </span>
                          </div>
                          {leaveStatusTag(req.status)}
                        </div>
                        <p className="text-xs font-mono text-slate-700 tabular-nums">
                          {formatDateDDMMYYYY(req.startDate)}
                          {req.endDate !== req.startDate
                            ? ` s/d ${formatDateDDMMYYYY(req.endDate)}`
                            : ''}{' '}
                          ({req.totalDays} hari)
                        </p>
                        <p className="text-xs text-slate-600 line-clamp-2">{req.reason}</p>
                        {req.adminNotes && (
                          <p className="text-[11px] text-slate-500 bg-slate-50 rounded-lg px-2.5 py-1.5">
                            Catatan HR: {req.adminNotes}
                          </p>
                        )}
                        {req.status === 'pending' && (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleOpenLeaveModal(req)}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Ubah</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setCancellingLeave(req)}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Batalkan</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Today's Attendance Photos */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                  <h2 className="text-sm font-bold text-slate-900 font-display">
                    Catatan Presensi Hari Ini
                  </h2>
                  {todayRecord && statusBadge(todayRecord.status, todayRecord.earnedAmount)}
                </div>

                {loadingData ? (
                  <div className="py-6 text-center text-xs text-slate-500">
                    Memuat data presensi...
                  </div>
                ) : !todayRecord ? (
                  <div className="py-5 text-center space-y-1.5">
                    <p className="text-xs font-medium text-slate-600">
                      Anda belum melakukan clock-in hari ini.
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Jadwal masuk: {schedule.startTime} WIB (toleransi{' '}
                      {schedule.lateToleranceMinutes} menit)
                    </p>
                  </div>
                ) : todayRecord.status === 'leave' ? (
                  <div className="py-3 text-xs text-slate-600 space-y-1">
                    <p className="font-semibold text-slate-900">Status: Cuti / Izin Disetujui</p>
                    <p>{todayRecord.notes}</p>
                    <p className="font-mono font-semibold text-emerald-700 tabular-nums">
                      Upah hari ini: {formatIDR(todayRecord.earnedAmount)}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <p className="text-[11px] text-slate-500">
                        Clock-In ·{' '}
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatTimeShort(todayRecord.clockInTime)}
                        </span>
                      </p>
                      {todayRecord.clockInSelfie ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewSelfie({
                              src: todayRecord.clockInSelfie,
                              title: `Selfie Clock-In (${formatTimeShort(todayRecord.clockInTime)})`,
                            })
                          }
                          className="block w-full aspect-[4/3] rounded-xl overflow-hidden border border-slate-200"
                        >
                          <img
                            src={todayRecord.clockInSelfie}
                            alt="Selfie Clock-In"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="w-full aspect-[4/3] rounded-xl bg-slate-100 flex items-center justify-center text-[11px] text-slate-400">
                          Tanpa foto
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[11px] text-slate-500">
                        Clock-Out ·{' '}
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {todayRecord.clockOutTime
                            ? formatTimeShort(todayRecord.clockOutTime)
                            : 'Belum'}
                        </span>
                      </p>
                      {todayRecord.clockOutSelfie ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewSelfie({
                              src: todayRecord.clockOutSelfie,
                              title: `Selfie Clock-Out (${formatTimeShort(todayRecord.clockOutTime)})`,
                            })
                          }
                          className="block w-full aspect-[4/3] rounded-xl overflow-hidden border border-slate-200"
                        >
                          <img
                            src={todayRecord.clockOutSelfie}
                            alt="Selfie Clock-Out"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="w-full aspect-[4/3] rounded-xl bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-[11px] text-slate-400 text-center px-2">
                          {hasClockedIn ? 'Ambil selfie pulang' : 'Menunggu Clock-In'}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Active Work Schedule & Install Card */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
                <h2 className="text-sm font-bold text-slate-900 font-display">
                  Jadwal Kerja Aktif
                </h2>
                <div className="text-xs text-slate-600 space-y-1.5">
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-500">Shift</span>
                    <span className="font-semibold text-slate-900">{schedule.shiftName}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-500">Jam Operasional</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {schedule.startTime} – {schedule.endTime}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-500">Toleransi Telat</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {schedule.lateToleranceMinutes} menit
                    </span>
                  </div>
                  <div className="pt-1">
                    <span className="text-slate-500 block mb-0.5">Hari Kerja</span>
                    <span className="font-medium text-slate-900">
                      {schedule.workDays.join(' · ')}
                    </span>
                  </div>
                </div>
              </div>

              <PWAInstallButton variant="card" />
            </div>
          )}

          {/* TAB B: PRESENSI */}
          {activeTab === 'presensi' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <h1 className="text-base font-bold text-slate-900 font-display">
                      Presensi Selfie Harian
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {formatDateIndo(todayISO)} · {schedule.startTime}–{schedule.endTime}
                    </p>
                  </div>
                  <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {liveTimeStr}
                  </span>
                </div>

                {/* Action Button */}
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-center space-y-3.5">
                  {isTodayApprovedLeave ? (
                    <>
                      <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center mx-auto">
                        <Calendar className="w-6 h-6" />
                      </div>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900 font-display">
                          Cuti / Izin Disetujui Hari Ini
                        </h2>
                        <p className="text-xs text-slate-600 mt-1">{todayRecord?.notes}</p>
                      </div>
                    </>
                  ) : !hasClockedIn ? (
                    <>
                      <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                        <Camera className="w-6 h-6" />
                      </div>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900 font-display">
                          Siap Memulai Kerja Hari Ini?
                        </h2>
                        <p className="text-xs text-slate-500 mt-1">
                          Ambil foto selfie untuk mencatat kehadiran dan mengaktifkan upah harian{' '}
                          <strong className="text-slate-900 tabular-nums">
                            {formatIDR(employee.dailyRate)}
                          </strong>
                          .
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={employee.status !== 'active'}
                        onClick={() => setCameraModalMode('clock-in')}
                        className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40"
                      >
                        <LogIn className="w-4 h-4" />
                        Clock-In Sekarang (Selfie)
                      </button>
                    </>
                  ) : !hasClockedOut ? (
                    <>
                      <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center mx-auto">
                        <LogOut className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900 font-display">
                          Sudah Clock-In pukul {formatTimeShort(todayRecord!.clockInTime)}
                        </h2>
                        <p className="text-xs text-slate-500 mt-1">
                          Lakukan Clock-Out dengan foto selfie saat jam kerja selesai.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={employee.status !== 'active'}
                        onClick={() => setCameraModalMode('clock-out')}
                        className="w-full min-h-[48px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40"
                      >
                        <LogOut className="w-4 h-4" />
                        Clock-Out Sekarang (Selfie)
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900 font-display">
                          Presensi Hari Ini Selesai
                        </h2>
                        <p className="text-xs text-slate-600 mt-1 tabular-nums">
                          Masuk {formatTimeShort(todayRecord!.clockInTime)} · Pulang{' '}
                          {formatTimeShort(todayRecord!.clockOutTime)} · {todayRecord!.workHours} jam
                        </p>
                      </div>
                    </>
                  )}
                </div>

                {todayRecord && todayRecord.status !== 'leave' && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 mb-1">
                        Clock-In ({formatTimeShort(todayRecord.clockInTime)})
                      </p>
                      {todayRecord.clockInSelfie && (
                        <img
                          src={todayRecord.clockInSelfie}
                          alt="Selfie Clock-In"
                          onClick={() =>
                            setPreviewSelfie({
                              src: todayRecord.clockInSelfie,
                              title: 'Foto Selfie Clock-In',
                            })
                          }
                          className="w-full aspect-[4/3] object-cover rounded-xl border border-slate-200 cursor-pointer"
                        />
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 mb-1">
                        Clock-Out (
                        {todayRecord.clockOutTime ? formatTimeShort(todayRecord.clockOutTime) : '-'})
                      </p>
                      {todayRecord.clockOutSelfie ? (
                        <img
                          src={todayRecord.clockOutSelfie}
                          alt="Selfie Clock-Out"
                          onClick={() =>
                            setPreviewSelfie({
                              src: todayRecord.clockOutSelfie,
                              title: 'Foto Selfie Clock-Out',
                            })
                          }
                          className="w-full aspect-[4/3] object-cover rounded-xl border border-slate-200 cursor-pointer"
                        />
                      ) : (
                        <div className="w-full aspect-[4/3] rounded-xl bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-[11px] text-slate-400">
                          Belum Clock-Out
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB C: LAPORAN */}
          {activeTab === 'laporan' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div>
                  <h1 className="text-base font-bold text-slate-900 font-display">
                    Laporan Kehadiran Pribadi
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Riwayat clock-in, cuti, dan akumulasi upah harian.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="month"
                    value={selectedPeriod}
                    onChange={(e) => setSelectedPeriod(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              </div>

              {/* Period Summary Strip */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
                  <p className="text-[11px] text-slate-500">Hari Dibayar</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {selectedMonthStats.daysWorked} hari
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
                  <p className="text-[11px] text-slate-500">Tepat / Telat</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {selectedMonthStats.onTime} /{' '}
                    <span className="text-amber-600">{selectedMonthStats.late}</span>
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
                  <p className="text-[11px] text-slate-500">Total Jam Kerja</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {selectedMonthStats.totalHours} jam
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-3.5">
                  <p className="text-[11px] text-slate-500">Akumulasi Upah</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                    {formatIDR(selectedMonthStats.earned)}
                  </p>
                </div>
              </div>

              {/* Attendance Records List */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                {monthRecords.length === 0 ? (
                  <div className="py-10 px-4 text-center text-xs text-slate-500">
                    Belum ada catatan presensi pada periode {getPeriodLabel(selectedPeriod)}.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {monthRecords.map((rec) => (
                      <div key={rec.id || rec.date} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            {rec.clockInSelfie ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewSelfie({
                                    src: rec.clockInSelfie,
                                    title: `Selfie ${formatDateIndo(rec.date)}`,
                                  })
                                }
                                className="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 shrink-0"
                              >
                                <img
                                  src={rec.clockInSelfie}
                                  alt="Selfie"
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            ) : (
                              <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                                {rec.status === 'leave' ? (
                                  <Calendar className="w-4 h-4 text-sky-600" />
                                ) : (
                                  <Camera className="w-4 h-4" />
                                )}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900">
                                {formatDateIndo(rec.date)}
                              </p>
                              <div className="mt-0.5">{statusBadge(rec.status, rec.earnedAmount)}</div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-[11px] text-slate-400">Upah</p>
                            <p className="text-xs font-bold font-mono tabular-nums text-slate-900">
                              {formatIDR(rec.earnedAmount)}
                            </p>
                          </div>
                        </div>

                        {rec.status !== 'leave' && (
                          <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                            Masuk {formatTimeShort(rec.clockInTime)} · Pulang{' '}
                            {rec.clockOutTime ? formatTimeShort(rec.clockOutTime) : '--:--'}
                            {rec.workHours > 0 ? ` · ${rec.workHours} jam` : ''}
                          </p>
                        )}

                        {rec.notes && <p className="text-xs text-slate-600">{rec.notes}</p>}

                        {rec.clockOutSelfie && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewSelfie({
                                src: rec.clockOutSelfie,
                                title: `Selfie Pulang ${formatDateIndo(rec.date)}`,
                              })
                            }
                            className="text-xs font-medium text-emerald-700 hover:underline"
                          >
                            Lihat Foto Clock-Out
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB D: PROFIL (BIODATA & GAJI) */}
          {activeTab === 'profil' && (
            <div className="space-y-4">
              <div className="space-y-2.5">
                <h1 className="text-base font-bold text-slate-900 font-display">
                  Profil & Informasi Gaji
                </h1>
                <div className="grid grid-cols-2 p-1 bg-slate-200/70 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setProfileSection('biodata')}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[40px] ${
                      profileSection === 'biodata'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Biodata Karyawan
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfileSection('gaji')}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[40px] ${
                      profileSection === 'gaji'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Gaji & Slip Harian
                  </button>
                </div>
              </div>

              {profileSection === 'biodata' ? (
                <div className="space-y-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
                    <div className="flex items-center gap-3.5">
                      {employee.photoUrl ? (
                        <img
                          src={employee.photoUrl}
                          alt={employee.fullName}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 rounded-2xl object-cover border border-slate-200"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center text-lg font-bold font-display">
                          {employee.fullName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-slate-900 font-display truncate">
                          {employee.fullName}
                        </h2>
                        <p className="text-xs text-slate-600 truncate">{employee.positionTitle}</p>
                        <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                          {employee.nik} · {employee.department}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 pt-3 border-t border-slate-100 text-xs">
                      <div className="flex justify-between py-1">
                        <span className="text-slate-500">Email</span>
                        <span className="font-medium text-slate-900 truncate ml-2">
                          {employee.email}
                        </span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-slate-500">Tanggal Bergabung</span>
                        <span className="font-mono text-slate-900 tabular-nums">
                          {formatDateDDMMYYYY(employee.joinDate)}
                        </span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-slate-500">Status</span>
                        <span className="font-semibold text-emerald-700">
                          {employee.status === 'active' ? 'Aktif' : 'Non-Aktif'}
                        </span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-slate-500">Tarif Gaji Harian</span>
                        <span className="font-mono font-bold text-slate-900 tabular-nums">
                          {formatIDR(employee.dailyRate)} / hari
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 font-display">
                        Perbarui Kontak Pribadi
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Tersimpan langsung ke database pusat Yahya Corp.
                      </p>
                    </div>

                    <form onSubmit={handleSavePhone} className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Nomor Telepon / WhatsApp
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="tel"
                            value={phoneDraft}
                            onChange={(e) => setPhoneDraft(e.target.value)}
                            maxLength={30}
                            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                          />
                        </div>
                      </div>

                      {phoneSavedMsg && (
                        <p className="text-xs font-medium text-emerald-700">{phoneSavedMsg}</p>
                      )}

                      <button
                        type="submit"
                        disabled={savingPhone}
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                      >
                        <Save className="w-4 h-4" />
                        {savingPhone ? 'Menyimpan...' : 'Simpan Nomor Telepon'}
                      </button>
                    </form>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Daily Rate Formula Banner */}
                  <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-3">
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <p className="text-[11px] text-slate-400">Tarif Harian</p>
                        <p className="text-lg font-bold font-mono tabular-nums mt-0.5">
                          {formatIDR(employee.dailyRate)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] text-slate-400">
                          {getPeriodLabel(currentPeriod)}
                        </p>
                        <p className="text-lg font-bold font-mono tabular-nums mt-0.5">
                          {currentMonthStats.daysWorked} hari
                        </p>
                      </div>
                    </div>
                    <div className="pt-3 border-t border-white/10">
                      <p className="text-[11px] text-emerald-400">Estimasi Pendapatan Berjalan</p>
                      <p className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-0.5">
                        {formatIDR(currentMonthStats.estimatedPay)}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                        {currentMonthStats.daysWorked} hari dibayar × {formatIDR(employee.dailyRate)}
                      </p>
                    </div>
                  </div>

                  {/* Official Payroll Slips */}
                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="px-4 py-3.5 border-b border-slate-100 flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-emerald-600" />
                      <h2 className="text-sm font-bold text-slate-900 font-display">
                        Riwayat Slip Gaji Resmi
                      </h2>
                    </div>

                    {payrolls.length === 0 ? (
                      <div className="py-8 px-4 text-center text-xs text-slate-500">
                        Belum ada slip gaji yang diterbitkan oleh Backoffice. Estimasi gaji harian
                        Anda tetap terhitung otomatis di atas.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {payrolls.map((slip) => {
                          const st = payrollStatusText(slip.status);
                          return (
                            <div key={slip.id || slip.period} className="p-4 space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <h3 className="text-sm font-bold text-slate-900 font-display">
                                    Periode {slip.periodLabel}
                                  </h3>
                                  <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                                    {slip.daysWorked} hari × {formatIDR(slip.dailyRate)}
                                    {slip.daysLate > 0 ? ` · ${slip.daysLate}x terlambat` : ''}
                                  </p>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold ${st.cls}`}
                                >
                                  {st.label}
                                </span>
                              </div>

                              <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                                <div>
                                  <span className="text-slate-500 block text-[11px]">
                                    Gaji Pokok
                                  </span>
                                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                    {formatIDR(slip.grossPay)}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-slate-500 block text-[11px]">Bonus</span>
                                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                                    +{formatIDR(slip.bonus)}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-slate-500 block text-[11px]">Potongan</span>
                                  <span className="font-mono font-semibold text-rose-700 tabular-nums">
                                    -{formatIDR(slip.deduction)}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-slate-500 block text-[11px]">
                                    Total Diterima
                                  </span>
                                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                                    {formatIDR(slip.netPay)}
                                  </span>
                                </div>
                              </div>
                              {slip.paidAt && (
                                <p className="text-[11px] text-emerald-700 font-mono tabular-nums">
                                  Dibayar tanggal {formatDateDDMMYYYY(slip.paidAt)}
                                </p>
                              )}
                              {slip.notes && (
                                <p className="text-[11px] text-slate-500">{slip.notes}</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>

        {/* Pinned Mobile Bottom Navigation Bar */}
        <nav className="shrink-0 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe z-20">
          <div className="grid grid-cols-4 h-16 items-center">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                    active ? 'text-emerald-600' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[11px] font-semibold tracking-tight mt-1">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* FULL LEAVE MANAGEMENT PANEL INSIDE MOBILE SHELL */}
        {leaveManagerOpen && (
          <div className="absolute inset-0 z-30 bg-slate-50 flex flex-col">
            <header className="shrink-0 h-14 bg-white border-b border-slate-200 px-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setLeaveManagerOpen(false)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100"
                  aria-label="Kembali ke Beranda"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 font-display truncate">
                    Kelola Pengajuan Cuti
                  </h2>
                  <p className="text-[11px] text-slate-500 truncate">
                    Tahun {currentYear} · {leaveRequests.length} pengajuan
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={employee.status !== 'active'}
                onClick={() => handleOpenLeaveModal()}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>Ajukan</span>
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {/* Quota Summary Banner */}
              <div className="bg-slate-900 text-white rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] text-slate-400">
                      Sisa Kuota Cuti Tahunan ({currentYear})
                    </p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-0.5">
                      {leaveQuotaStats.remainingAnnualDays} hari
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-400">Jatah Tahunan</p>
                    <p className="text-base font-bold font-mono tabular-nums mt-0.5">
                      {leaveQuotaStats.totalQuota} hari
                    </p>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (leaveQuotaStats.remainingAnnualDays / leaveQuotaStats.totalQuota) * 100
                        )
                      )}%`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-300 tabular-nums">
                  <span>Cuti Tahunan Terpakai: {leaveQuotaStats.usedAnnualDays} hari</span>
                  <span>Menunggu: {leaveQuotaStats.pendingAnnualDays} hari</span>
                </div>
              </div>

              {leaveSuccessMsg && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-medium text-emerald-800">
                  {leaveSuccessMsg}
                </div>
              )}

              {/* Segmented Status Filter */}
              <div className="grid grid-cols-4 gap-1 p-1 bg-slate-200/70 rounded-xl">
                {(
                  [
                    { id: 'all', label: `Semua (${leaveRequests.length})` },
                    { id: 'pending', label: `Tunggu (${leaveQuotaStats.pendingCount})` },
                    { id: 'approved', label: `Setuju (${leaveQuotaStats.approvedCount})` },
                    { id: 'rejected', label: `Tolak (${leaveQuotaStats.rejectedCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLeaveFilter(tab.id)}
                    className={`min-h-[38px] px-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors truncate ${
                      leaveFilter === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Filtered Leave Requests List */}
              {filteredLeaveRequests.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    Tidak ada pengajuan cuti pada kategori ini.
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Pilih kategori lain atau buat pengajuan baru lewat tombol Ajukan di atas.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredLeaveRequests.map((req) => (
                    <div
                      key={req.id}
                      className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {leaveTypeLabel(req.leaveType)}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {req.isPaidLeave
                              ? `Dibayar penuh (${formatIDR(employee.dailyRate)}/hari)`
                              : 'Izin tidak dibayar (Rp 0/hari)'}
                          </p>
                        </div>
                        {leaveStatusTag(req.status)}
                      </div>

                      <div className="rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2 flex items-center justify-between text-xs">
                        <span className="font-mono text-slate-800 tabular-nums">
                          {formatDateDDMMYYYY(req.startDate)}
                          {req.endDate !== req.startDate
                            ? ` s/d ${formatDateDDMMYYYY(req.endDate)}`
                            : ''}
                        </span>
                        <span className="font-mono font-bold text-slate-900 tabular-nums">
                          {req.totalDays} hari
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed">{req.reason}</p>

                      {req.adminNotes && (
                        <p className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-3 py-2">
                          Catatan HR: {req.adminNotes}
                        </p>
                      )}

                      {req.reviewedAt && (
                        <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                          Ditinjau tanggal {formatDateDDMMYYYY(req.reviewedAt)}
                        </p>
                      )}

                      {req.status === 'pending' && (
                        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => handleOpenLeaveModal(req)}
                            className="min-h-[44px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Ubah Pengajuan</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setCancellingLeave(req)}
                            className="min-h-[44px] rounded-xl border border-rose-200 bg-rose-50/50 hover:bg-rose-50 text-xs font-semibold text-rose-700 inline-flex items-center justify-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Batalkan</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Leave Request Bottom Sheet / Modal (Create or Edit Pending) */}
        {leaveModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4"
            onClick={() => {
              setLeaveModalOpen(false);
              setEditingLeave(null);
            }}
          >
            <div
              className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-display">
                    {editingLeave ? 'Ubah Pengajuan Cuti / Izin' : 'Formulir Pengajuan Cuti / Izin'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {employee.fullName} · Sisa Cuti Tahunan: {leaveQuotaStats.remainingAnnualDays}{' '}
                    hari
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLeaveModalOpen(false);
                    setEditingLeave(null);
                  }}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitLeave} className="p-5 overflow-y-auto space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Jenis Pengajuan
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {LEAVE_TYPE_OPTIONS.map((opt) => {
                      const active = leaveType === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setLeaveType(opt.value)}
                          className={`p-2.5 rounded-xl border text-left transition-colors min-h-[56px] ${
                            active
                              ? 'border-emerald-600 bg-emerald-50/70 text-slate-900'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <span className="text-xs font-bold block leading-tight">{opt.label}</span>
                          <span
                            className={`text-[10px] mt-1 block ${
                              opt.value === 'permission' ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            {opt.policy}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tanggal Mulai
                    </label>
                    <input
                      type="date"
                      required
                      value={leaveStartDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setLeaveStartDate(val);
                        if (val > leaveEndDate) setLeaveEndDate(val);
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-mono text-slate-900"
                    />
                    <p className="text-[11px] font-mono text-slate-500 mt-1">
                      {formatDateDDMMYYYY(leaveStartDate)}
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tanggal Selesai
                    </label>
                    <input
                      type="date"
                      required
                      min={leaveStartDate}
                      value={leaveEndDate}
                      onChange={(e) => setLeaveEndDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-mono text-slate-900"
                    />
                    <p className="text-[11px] font-mono text-slate-500 mt-1">
                      {formatDateDDMMYYYY(leaveEndDate)}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="text-slate-600">Durasi & Ketentuan Upah</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {leaveDurationDays} hari ·{' '}
                    {leaveType === 'permission'
                      ? 'Rp 0 / hari'
                      : `${formatIDR(employee.dailyRate)} / hari`}
                  </span>
                </div>

                {leaveType === 'annual' &&
                  leaveStartDate.startsWith(currentYear) &&
                  leaveDurationDays > leaveQuotaStats.remainingAnnualDays && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                      Durasi ({leaveDurationDays} hari) melebihi sisa kuota cuti tahunan Anda (
                      {leaveQuotaStats.remainingAnnualDays} hari).
                    </div>
                  )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Alasan Pengajuan
                  </label>
                  <textarea
                    rows={3}
                    required
                    minLength={2}
                    maxLength={300}
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    placeholder="Contoh: Keperluan keluarga / sakit demam dengan surat dokter..."
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                {leaveError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                    {leaveError}
                  </div>
                )}

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setLeaveModalOpen(false);
                      setEditingLeave(null);
                    }}
                    className="flex-1 min-h-[46px] rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={leaveSubmitting}
                    className="flex-1 min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {leaveSubmitting
                      ? 'Menyimpan...'
                      : editingLeave
                        ? 'Simpan Perubahan'
                        : 'Kirim Pengajuan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Cancel Pending Leave Confirmation Modal */}
        {cancellingLeave && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
            onClick={() => setCancellingLeave(null)}
          >
            <div
              className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-5 space-y-3">
                <h3 className="text-base font-bold text-slate-900 font-display">
                  Batalkan Pengajuan Cuti?
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Pengajuan <strong>{leaveTypeLabel(cancellingLeave.leaveType)}</strong> pada
                  tanggal{' '}
                  <span className="font-mono">
                    {formatDateDDMMYYYY(cancellingLeave.startDate)}
                    {cancellingLeave.endDate !== cancellingLeave.startDate
                      ? ` s/d ${formatDateDDMMYYYY(cancellingLeave.endDate)}`
                      : ''}
                  </span>{' '}
                  ({cancellingLeave.totalDays} hari) akan dihapus dari antrean persetujuan.
                </p>
                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setCancellingLeave(null)}
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    Kembali
                  </button>
                  <button
                    type="button"
                    disabled={cancellingSubmitting}
                    onClick={handleConfirmCancelLeave}
                    className="flex-1 min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {cancellingSubmitting ? 'Membatalkan...' : 'Ya, Batalkan'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Selfie Capture Modal */}
        <SelfieCameraModal
          isOpen={cameraModalMode !== null}
          mode={cameraModalMode || 'clock-in'}
          employeeName={employee.fullName}
          onClose={() => setCameraModalMode(null)}
          onConfirm={handleConfirmSelfie}
        />

        {/* Selfie Lightbox Preview */}
        {previewSelfie && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4"
            onClick={() => setPreviewSelfie(null)}
          >
            <div
              className="max-w-md w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                <span className="text-sm font-semibold text-slate-900">{previewSelfie.title}</span>
                <button
                  type="button"
                  onClick={() => setPreviewSelfie(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <img
                src={previewSelfie.src}
                alt={previewSelfie.title}
                className="w-full max-h-[70vh] object-contain bg-slate-950"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
