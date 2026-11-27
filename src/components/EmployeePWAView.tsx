import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  Home,
  LogIn,
  LogOut,
  Phone,
  Save,
  ShieldCheck,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import {
  formatDateIndo,
  formatIDR,
  formatTimeShort,
  getCurrentPeriodISO,
  getDayNameIndo,
  getPeriodLabel,
  getTodayISO,
} from '../lib/formatters';
import {
  clockInWithSelfie,
  clockOutWithSelfie,
  subscribeEmployeeAttendance,
  subscribeEmployeePayrolls,
  updateOwnEmployeePhone,
} from '../lib/hrmService';
import {
  AppWorkspaceMode,
  AttendanceRecord,
  Employee,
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
  const [loadingData, setLoadingData] = useState(true);
  const [now, setNow] = useState(() => new Date());

  // Camera modal state
  const [cameraModalMode, setCameraModalMode] = useState<'clock-in' | 'clock-out' | null>(null);
  const [previewSelfie, setPreviewSelfie] = useState<{ src: string; title: string } | null>(null);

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
    return () => {
      unsubAtt();
      unsubPay();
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

  const monthRecords = useMemo(
    () => attendanceList.filter((r) => r.date.startsWith(selectedPeriod)),
    [attendanceList, selectedPeriod]
  );

  const currentMonthRecords = useMemo(
    () => attendanceList.filter((r) => r.date.startsWith(currentPeriod)),
    [attendanceList, currentPeriod]
  );

  const currentMonthStats = useMemo(() => {
    const validDays = currentMonthRecords.filter(
      (r) => r.status === 'present' || r.status === 'late'
    );
    const earned = validDays.reduce((sum, r) => sum + (r.earnedAmount || employee.dailyRate), 0);
    const hours = validDays.reduce((sum, r) => sum + (r.workHours || 0), 0);
    return {
      daysWorked: validDays.length,
      daysLate: validDays.filter((r) => r.status === 'late').length,
      estimatedPay: earned,
      totalHours: Math.round(hours * 10) / 10,
    };
  }, [currentMonthRecords, employee.dailyRate]);

  const selectedMonthStats = useMemo(() => {
    const validDays = monthRecords.filter((r) => r.status === 'present' || r.status === 'late');
    const earned = validDays.reduce((sum, r) => sum + (r.earnedAmount || employee.dailyRate), 0);
    const hours = validDays.reduce((sum, r) => sum + (r.workHours || 0), 0);
    return {
      daysWorked: validDays.length,
      onTime: validDays.filter((r) => r.status === 'present').length,
      late: validDays.filter((r) => r.status === 'late').length,
      earned,
      totalHours: Math.round(hours * 10) / 10,
    };
  }, [monthRecords, employee.dailyRate]);

  const liveTimeStr = now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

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

  const statusBadge = (status: AttendanceRecord['status']) => {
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
        return <span className="text-xs font-semibold text-sky-700">Izin / Cuti</span>;
      default:
        return <span className="text-xs font-semibold text-rose-700">Tidak Hadir</span>;
    }
  };

  const payrollStatusText = (status: PayrollRecord['status']) => {
    if (status === 'paid') return { label: 'Sudah Dibayar', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
    if (status === 'approved') return { label: 'Disetujui', cls: 'text-sky-700 bg-sky-50 border-sky-200' };
    return { label: 'Draft Perhitungan', cls: 'text-slate-700 bg-slate-100 border-slate-200' };
  };

  const navItems: { id: PwaTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'beranda', label: 'Beranda', icon: Home },
    { id: 'presensi', label: 'Presensi', icon: Camera },
    { id: 'laporan', label: 'Laporan', icon: FileText },
    { id: 'profil', label: 'Profil', icon: UserIcon },
  ];

  return (
    <div className="min-h-screen bg-slate-50 pb-24 md:pb-12">
      {/* Compact Sticky Top App Bar (<= 56px) */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/src/assets/images/yahya_corp_emblem_1795760994089.jpg"
              alt="Yahya Corp"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-lg object-cover shrink-0"
            />
            <span className="font-bold text-slate-900 text-base tracking-tight font-display whitespace-nowrap">
              Yahya Corp
            </span>
          </div>

          {/* Desktop Inline Tabs */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton variant="compact" />
            </div>
            {isAdmin && (
              <button
                onClick={() => onSwitchMode('backoffice')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Backoffice</span>
              </button>
            )}
            <button
              onClick={onLogout}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
              title="Ganti Akun / Keluar"
              aria-label="Ganti Akun / Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        {employee.status === 'inactive' && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
            Status akun karyawan Anda saat ini <strong>Non-Aktif</strong>. Hubungi HR / Admin
            Yahya Corp jika terdapat kekeliruan.
          </div>
        )}

        {/* TAB A: BERANDA */}
        {activeTab === 'beranda' && (
          <div className="space-y-6">
            {/* Greeting & Live Shift Hero Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-7 bg-slate-900 text-white rounded-2xl p-6 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-emerald-400 font-medium">
                      {formatDateIndo(todayISO)} · {schedule.shiftName}
                    </p>
                    <h1 className="text-xl sm:text-2xl font-bold font-display mt-1 text-balance">
                      Halo, {employee.fullName}
                    </h1>
                    <p className="text-xs text-slate-300 mt-1">
                      {employee.nik} · {employee.positionTitle} · {employee.department}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums tracking-tight">
                      {liveTimeStr}
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Jam Kerja {schedule.startTime} – {schedule.endTime}
                    </p>
                  </div>
                </div>

                {/* Primary Clock-In / Clock-Out CTA Zone */}
                <div className="mt-6 pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-400">Status Kehadiran Hari Ini</p>
                    <p className="text-sm font-semibold mt-0.5">
                      {!hasClockedIn
                        ? todayIsWorkDay
                          ? 'Belum Clock-In — Silakan ambil selfie masuk'
                          : 'Hari ini di luar jadwal kerja reguler'
                        : !hasClockedOut
                          ? `Sudah Clock-In pukul ${formatTimeShort(todayRecord!.clockInTime)}`
                          : `Shift selesai (${formatTimeShort(todayRecord!.clockInTime)} – ${formatTimeShort(todayRecord!.clockOutTime)})`}
                    </p>
                  </div>

                  {!hasClockedIn ? (
                    <button
                      type="button"
                      disabled={employee.status !== 'active'}
                      onClick={() => setCameraModalMode('clock-in')}
                      className="min-h-[48px] px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      <LogIn className="w-4 h-4" />
                      Clock-In Selfie
                    </button>
                  ) : !hasClockedOut ? (
                    <button
                      type="button"
                      disabled={employee.status !== 'active'}
                      onClick={() => setCameraModalMode('clock-out')}
                      className="min-h-[48px] px-6 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      <LogOut className="w-4 h-4" />
                      Clock-Out Selfie
                    </button>
                  ) : (
                    <div className="min-h-[48px] px-5 py-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      Presensi Lengkap
                    </div>
                  )}
                </div>
              </div>

              {/* Monthly Daily-Rate Summary Card */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">
                      Ringkasan {getPeriodLabel(currentPeriod)}
                    </span>
                    <button
                      onClick={() => {
                        setProfileSection('gaji');
                        setActiveTab('profil');
                      }}
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      Lihat Slip Gaji
                    </button>
                  </div>
                  <p className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums mt-2">
                    {formatIDR(currentMonthStats.estimatedPay)}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {currentMonthStats.daysWorked} hari masuk × {formatIDR(employee.dailyRate)}/hari
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-5 mt-5 border-t border-slate-100">
                  <div>
                    <p className="text-xs text-slate-500">Hari Masuk</p>
                    <p className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {currentMonthStats.daysWorked}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Terlambat</p>
                    <p className="text-lg font-bold text-amber-600 font-mono tabular-nums mt-0.5">
                      {currentMonthStats.daysLate}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Jam Kerja</p>
                    <p className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                      {currentMonthStats.totalHours}j
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Today's Selfie Timeline & Quick Install */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h2 className="text-sm font-bold text-slate-900 font-display">
                    Catatan Presensi Hari Ini
                  </h2>
                  {todayRecord && statusBadge(todayRecord.status)}
                </div>

                {loadingData ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    Memuat data presensi...
                  </div>
                ) : !todayRecord ? (
                  <div className="py-8 text-center space-y-2">
                    <p className="text-sm text-slate-600">
                      Anda belum melakukan clock-in hari ini.
                    </p>
                    <p className="text-xs text-slate-400">
                      Jadwal masuk: {schedule.startTime} WIB (toleransi{' '}
                      {schedule.lateToleranceMinutes} menit)
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4 pt-4">
                    <div className="space-y-2">
                      <p className="text-xs text-slate-500">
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
                          className="block w-full aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 hover:opacity-90 transition-opacity"
                        >
                          <img
                            src={todayRecord.clockInSelfie}
                            alt="Selfie Clock-In"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="w-full aspect-[4/3] rounded-xl bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                          Tanpa foto
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs text-slate-500">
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
                          className="block w-full aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 hover:opacity-90 transition-opacity"
                        >
                          <img
                            src={todayRecord.clockOutSelfie}
                            alt="Selfie Clock-Out"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="w-full aspect-[4/3] rounded-xl bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-400 text-center px-3">
                          {hasClockedIn ? 'Ambil selfie saat pulang' : 'Menunggu Clock-In'}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <h2 className="text-sm font-bold text-slate-900 font-display">
                    Jadwal Kerja Aktif
                  </h2>
                  <div className="text-xs text-slate-600 space-y-2">
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-500">Shift</span>
                      <span className="font-semibold text-slate-900">{schedule.shiftName}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-500">Jam Operasional</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {schedule.startTime} – {schedule.endTime}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-500">Toleransi Telat</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {schedule.lateToleranceMinutes} menit
                      </span>
                    </div>
                    <div className="pt-1">
                      <span className="text-slate-500 block mb-1">Hari Kerja</span>
                      <span className="font-medium text-slate-900">
                        {schedule.workDays.join(' · ')}
                      </span>
                    </div>
                  </div>
                </div>

                <PWAInstallButton variant="card" />
              </div>
            </div>
          </div>
        )}

        {/* TAB B: PRESENSI */}
        {activeTab === 'presensi' && (
          <div className="max-w-2xl mx-auto space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h1 className="text-lg font-bold text-slate-900 font-display">
                    Presensi Selfie Harian
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {formatDateIndo(todayISO)} · {schedule.startTime} – {schedule.endTime}
                  </p>
                </div>
                <span className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                  {liveTimeStr}
                </span>
              </div>

              {/* Action Button */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 text-center space-y-4">
                {!hasClockedIn ? (
                  <>
                    <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                      <Camera className="w-7 h-7" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900 font-display">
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
                      className="w-full min-h-[52px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40"
                    >
                      <LogIn className="w-5 h-5" />
                      Clock-In Sekarang (Selfie)
                    </button>
                  </>
                ) : !hasClockedOut ? (
                  <>
                    <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center mx-auto">
                      <LogOut className="w-6 h-6" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900 font-display">
                        Sudah Clock-In pukul {formatTimeShort(todayRecord!.clockInTime)}
                      </h2>
                      <p className="text-xs text-slate-500 mt-1">
                        Jangan lupa lakukan Clock-Out dengan foto selfie saat jam kerja selesai.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={employee.status !== 'active'}
                      onClick={() => setCameraModalMode('clock-out')}
                      className="w-full min-h-[52px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40"
                    >
                      <LogOut className="w-5 h-5" />
                      Clock-Out Sekarang (Selfie)
                    </button>
                  </>
                ) : (
                  <>
                    <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-7 h-7" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900 font-display">
                        Presensi Hari Ini Selesai
                      </h2>
                      <p className="text-xs text-slate-600 mt-1 tabular-nums">
                        Masuk {formatTimeShort(todayRecord!.clockInTime)} · Pulang{' '}
                        {formatTimeShort(todayRecord!.clockOutTime)} · Durasi{' '}
                        {todayRecord!.workHours} jam
                      </p>
                    </div>
                  </>
                )}
              </div>

              {/* Today's Captured Photos */}
              {todayRecord && (
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-1.5">
                      Bukti Clock-In ({formatTimeShort(todayRecord.clockInTime)})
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
                    <p className="text-xs font-medium text-slate-500 mb-1.5">
                      Bukti Clock-Out (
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
                      <div className="w-full aspect-[4/3] rounded-xl bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-400">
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
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-5">
              <div>
                <h1 className="text-lg font-bold text-slate-900 font-display">
                  Laporan Kehadiran Pribadi
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Riwayat clock-in, clock-out, dan akumulasi upah harian tercatat.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-slate-400" />
                <input
                  type="month"
                  value={selectedPeriod}
                  onChange={(e) => setSelectedPeriod(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </div>

            {/* Period Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <p className="text-xs text-slate-500">Total Hari Masuk</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {selectedMonthStats.daysWorked} hari
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <p className="text-xs text-slate-500">Tepat Waktu / Telat</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {selectedMonthStats.onTime} /{' '}
                  <span className="text-amber-600">{selectedMonthStats.late}</span>
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <p className="text-xs text-slate-500">Total Jam Kerja</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {selectedMonthStats.totalHours} jam
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <p className="text-xs text-slate-500">Akumulasi Upah</p>
                <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                  {formatIDR(selectedMonthStats.earned)}
                </p>
              </div>
            </div>

            {/* Attendance Records List */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              {monthRecords.length === 0 ? (
                <div className="py-12 px-6 text-center text-sm text-slate-500">
                  Belum ada catatan presensi pada periode {getPeriodLabel(selectedPeriod)}.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {monthRecords.map((rec) => (
                    <div
                      key={rec.id || rec.date}
                      className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="flex items-start gap-3.5">
                        {rec.clockInSelfie ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewSelfie({
                                src: rec.clockInSelfie,
                                title: `Selfie ${formatDateIndo(rec.date)}`,
                              })
                            }
                            className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 shrink-0"
                          >
                            <img
                              src={rec.clockInSelfie}
                              alt="Selfie"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                            <Camera className="w-5 h-5" />
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-slate-900">
                              {formatDateIndo(rec.date)}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            {statusBadge(rec.status)}
                          </div>
                          <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                            Masuk {formatTimeShort(rec.clockInTime)} · Pulang{' '}
                            {rec.clockOutTime ? formatTimeShort(rec.clockOutTime) : '--:--'}
                            {rec.workHours > 0 ? ` · ${rec.workHours} jam` : ''}
                          </p>
                          {rec.notes && (
                            <p className="text-xs text-slate-500 mt-1">{rec.notes}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 pl-15 sm:pl-0">
                        <div className="text-left sm:text-right">
                          <p className="text-xs text-slate-400">Upah Harian</p>
                          <p className="text-sm font-bold font-mono tabular-nums text-slate-900">
                            {formatIDR(rec.earnedAmount)}
                          </p>
                        </div>
                        {rec.clockOutSelfie && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewSelfie({
                                src: rec.clockOutSelfie,
                                title: `Selfie Pulang ${formatDateIndo(rec.date)}`,
                              })
                            }
                            className="text-xs font-medium text-emerald-700 hover:underline whitespace-nowrap"
                          >
                            Foto Pulang
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB D: PROFIL (BIODATA & GAJI) */}
        {activeTab === 'profil' && (
          <div className="space-y-5">
            {/* Sub-tab switch */}
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h1 className="text-lg font-bold text-slate-900 font-display">
                Profil & Informasi Gaji
              </h1>
              <div className="inline-flex p-1 bg-slate-200/70 rounded-xl">
                <button
                  type="button"
                  onClick={() => setProfileSection('biodata')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[36px] ${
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
                  className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[36px] ${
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
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                  <div className="flex items-center gap-4">
                    {employee.photoUrl ? (
                      <img
                        src={employee.photoUrl}
                        alt={employee.fullName}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-2xl object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-2xl bg-slate-900 text-white flex items-center justify-center text-xl font-bold font-display">
                        {employee.fullName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 font-display">
                        {employee.fullName}
                      </h2>
                      <p className="text-sm text-slate-600">{employee.positionTitle}</p>
                      <p className="text-xs text-slate-400 font-mono mt-0.5">
                        {employee.nik} · {employee.department}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-4 border-t border-slate-100 text-sm">
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">Email Terdaftar</span>
                      <span className="font-medium text-slate-900">{employee.email}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">Tanggal Bergabung</span>
                      <span className="font-mono text-slate-900 tabular-nums">
                        {formatDateIndo(employee.joinDate)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">Status Karyawan</span>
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

                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 font-display">
                      Perbarui Kontak Pribadi
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Perubahan tersimpan langsung ke database pusat Yahya Corp.
                    </p>
                  </div>

                  <form onSubmit={handleSavePhone} className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Nomor Telepon / WhatsApp
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          value={phoneDraft}
                          onChange={(e) => setPhoneDraft(e.target.value)}
                          maxLength={30}
                          className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                        />
                      </div>
                    </div>

                    {phoneSavedMsg && (
                      <p className="text-xs font-medium text-emerald-700">{phoneSavedMsg}</p>
                    )}

                    <button
                      type="submit"
                      disabled={savingPhone}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 inline-flex items-center gap-2 transition-colors disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      {savingPhone ? 'Menyimpan...' : 'Simpan Nomor Telepon'}
                    </button>
                  </form>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Daily Rate Formula Banner */}
                <div className="bg-slate-900 text-white rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <div>
                    <p className="text-xs text-slate-400">Tarif Gaji Harian</p>
                    <p className="text-2xl font-bold font-mono tabular-nums mt-1">
                      {formatIDR(employee.dailyRate)}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">Per hari tercatat masuk</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">
                      Masuk Bulan {getPeriodLabel(currentPeriod)}
                    </p>
                    <p className="text-2xl font-bold font-mono tabular-nums mt-1">
                      {currentMonthStats.daysWorked} hari
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Otomatis dari presensi selfie
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-emerald-400">Estimasi Pendapatan Berjalan</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
                      {formatIDR(currentMonthStats.estimatedPay)}
                    </p>
                    <p className="text-xs text-slate-400 mt-1 tabular-nums">
                      {currentMonthStats.daysWorked} × {formatIDR(employee.dailyRate)}
                    </p>
                  </div>
                </div>

                {/* Official Payroll Slips */}
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-emerald-600" />
                      <h2 className="text-sm font-bold text-slate-900 font-display">
                        Riwayat Slip Gaji Resmi (Payroll Harian)
                      </h2>
                    </div>
                  </div>

                  {payrolls.length === 0 ? (
                    <div className="py-12 px-6 text-center text-sm text-slate-500">
                      Belum ada slip gaji yang diterbitkan oleh Manajemen Backoffice. Estimasi gaji
                      harian Anda tetap dihitung otomatis di atas setiap kali Anda clock-in.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {payrolls.map((slip) => {
                        const st = payrollStatusText(slip.status);
                        return (
                          <div key={slip.id || slip.period} className="p-5 sm:px-6 space-y-3">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                              <div>
                                <h3 className="text-base font-bold text-slate-900 font-display">
                                  Periode {slip.periodLabel}
                                </h3>
                                <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                                  {slip.daysWorked} hari masuk × {formatIDR(slip.dailyRate)}/hari
                                  {slip.daysLate > 0 ? ` · ${slip.daysLate}x terlambat` : ''}
                                </p>
                              </div>
                              <span
                                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${st.cls}`}
                              >
                                {st.label}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                              <div>
                                <span className="text-slate-500 block">Gaji Pokok Harian</span>
                                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                  {formatIDR(slip.grossPay)}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500 block">Bonus / Tunjangan</span>
                                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                                  +{formatIDR(slip.bonus)}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500 block">Potongan</span>
                                <span className="font-mono font-semibold text-rose-700 tabular-nums">
                                  -{formatIDR(slip.deduction)}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500 block">Total Diterima</span>
                                <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                                  {formatIDR(slip.netPay)}
                                </span>
                              </div>
                            </div>
                            {slip.notes && (
                              <p className="text-xs text-slate-500 pt-1">{slip.notes}</p>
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

      {/* Fixed Bottom Tab Bar for Mobile Thumb Zone (<= 64px height) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe">
        <div className="grid grid-cols-4 h-16 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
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
  );
};
