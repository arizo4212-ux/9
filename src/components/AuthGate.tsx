import React, { useEffect, useState } from 'react';
import { ArrowRight, Building2, ShieldCheck, Smartphone, UserCheck } from 'lucide-react';
import { formatIDR } from '../lib/formatters';
import { AppWorkspaceMode, Employee } from '../types/hrm';
import { PWAInstallButton } from './PWAControls';

interface AuthGateProps {
  loading: boolean;
  employees: Employee[];
  preferredMode: AppWorkspaceMode;
  onSelectPreferredMode: (mode: AppWorkspaceMode) => void;
  onEnterDemo: (mode: AppWorkspaceMode, employeeId: string) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  loading,
  employees,
  preferredMode,
  onSelectPreferredMode,
  onEnterDemo,
}) => {
  const activeEmployees = employees.filter((e) => e.status === 'active');
  const defaultEmp =
    activeEmployees.find((e) => e.role === 'employee') || activeEmployees[0] || employees[0];

  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(defaultEmp?.id || '');
  const [identifierInput, setIdentifierInput] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');

  useEffect(() => {
    if (!selectedEmployeeId && defaultEmp?.id) {
      setSelectedEmployeeId(defaultEmp.id);
    }
  }, [defaultEmp?.id, selectedEmployeeId]);

  useEffect(() => {
    if (preferredMode === 'backoffice') {
      setIdentifierInput('admin@yahyacorp.id');
    } else {
      const emp = employees.find((e) => e.id === selectedEmployeeId) || defaultEmp;
      if (emp) setIdentifierInput(emp.nik);
    }
    setLoginError('');
  }, [preferredMode, selectedEmployeeId, employees, defaultEmp]);

  const handleSubmitLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');

    if (preferredMode === 'backoffice') {
      const adminEmp =
        employees.find((emp) => emp.role === 'admin') || defaultEmp || employees[0];
      onEnterDemo('backoffice', adminEmp?.id || 'emp_admin_yahya');
      return;
    }

    const raw = identifierInput.trim().toLowerCase();
    const matched =
      employees.find(
        (emp) =>
          emp.id === selectedEmployeeId &&
          (!raw || emp.nik.toLowerCase() === raw || emp.email.toLowerCase() === raw)
      ) ||
      employees.find(
        (emp) => emp.nik.toLowerCase() === raw || emp.email.toLowerCase() === raw
      ) ||
      employees.find((emp) => emp.id === selectedEmployeeId) ||
      defaultEmp;

    if (!matched) {
      setLoginError('Data karyawan belum tersedia. Silakan masuk sebagai Admin Backoffice dulu.');
      return;
    }
    onEnterDemo('pwa', matched.id);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center animate-pulse">
            <Building2 className="w-5 h-5 text-emerald-400" />
          </div>
          <p className="text-sm font-medium text-slate-600">
            Menghubungkan ke database Yahya Corp...
          </p>
        </div>
      </div>
    );
  }

  const chosenEmp = employees.find((e) => e.id === selectedEmployeeId) || defaultEmp;

  return (
    <div className="min-h-screen bg-slate-50 grid grid-cols-1 lg:grid-cols-2 items-stretch">
      {/* Left Brand Showcase */}
      <div className="relative hidden lg:flex flex-col justify-between bg-slate-900 text-white p-12 overflow-hidden">
        <img
          src="/src/assets/images/corporate_office_hero_1795760994220.jpg"
          alt="Kantor modern Yahya Corp"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/75 to-slate-900/50" />

        <div className="relative z-10 flex items-center gap-3">
          <img
            src="/src/assets/images/yahya_corp_emblem_1795760994089.jpg"
            alt="Emblem Yahya Corp"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-xl object-cover border border-white/15"
          />
          <span className="text-xl font-bold tracking-tight font-display">Yahya Corp</span>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <h1 className="text-4xl font-bold leading-tight tracking-tight font-display text-balance">
            Manajemen SDM, Presensi Selfie, dan Payroll Harian dalam Satu Sumber Kebenaran.
          </h1>
          <p className="text-slate-300 text-base leading-relaxed">
            Terhubung langsung dengan database real-time lintas perangkat. Karyawan mencatat
            clock-in dan clock-out lewat Mobile PWA, manajemen memantau kehadiran dan menggaji
            otomatis dari Backoffice.
          </p>

          <div className="grid grid-cols-2 gap-6 pt-4 border-t border-white/15">
            <div>
              <p className="text-xs text-slate-400">Mobile PWA Karyawan</p>
              <p className="text-sm font-semibold text-white mt-1">
                Selfie Clock-In/Out · Slip Gaji
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Panel Backoffice</p>
              <p className="text-sm font-semibold text-white mt-1">
                Karyawan · Shift · Payroll Harian
              </p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          © {new Date().getFullYear()} Yahya Corp Human Resource Management
        </p>
      </div>

      {/* Right Direct Demo Login Form */}
      <div className="flex flex-col justify-between p-6 sm:p-12 lg:p-16 bg-white">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 lg:hidden">
            <img
              src="/src/assets/images/yahya_corp_emblem_1795760994089.jpg"
              alt="Emblem Yahya Corp"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover"
            />
            <span className="text-lg font-bold tracking-tight text-slate-900 font-display">
              Yahya Corp
            </span>
          </div>
          <div className="ml-auto">
            <PWAInstallButton variant="compact" />
          </div>
        </div>

        <div className="max-w-md w-full mx-auto my-auto py-8">
          <span className="text-xs font-semibold text-emerald-700 tracking-wide">
            Akses Langsung Demo HRM
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 font-display mt-2 text-balance">
            Masuk ke Yahya Corp
          </h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Pilih portal di bawah untuk langsung masuk tanpa ribet. Semua perubahan tersimpan
            real-time ke database Cloud Firestore.
          </p>

          {/* Portal Selection */}
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onSelectPreferredMode('pwa')}
              className={`flex flex-col items-start p-4 rounded-xl border text-left transition-colors min-h-[44px] ${
                preferredMode === 'pwa'
                  ? 'border-emerald-600 bg-emerald-50/50 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Smartphone
                className={`w-5 h-5 mb-2 ${
                  preferredMode === 'pwa' ? 'text-emerald-600' : 'text-slate-400'
                }`}
              />
              <span className="text-sm font-semibold">Mobile PWA</span>
              <span className="text-xs text-slate-500 mt-0.5">Presensi & Gaji Karyawan</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectPreferredMode('backoffice')}
              className={`flex flex-col items-start p-4 rounded-xl border text-left transition-colors min-h-[44px] ${
                preferredMode === 'backoffice'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <ShieldCheck
                className={`w-5 h-5 mb-2 ${
                  preferredMode === 'backoffice' ? 'text-emerald-400' : 'text-slate-400'
                }`}
              />
              <span className="text-sm font-semibold">Admin Backoffice</span>
              <span
                className={`text-xs mt-0.5 ${
                  preferredMode === 'backoffice' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                Kelola SDM & Payroll
              </span>
            </button>
          </div>

          <form onSubmit={handleSubmitLogin} className="mt-6 space-y-4">
            {preferredMode === 'pwa' && employees.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Pilih Akun Karyawan (dari Database)
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={selectedEmployeeId}
                    onChange={(e) => setSelectedEmployeeId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.nik} · {emp.fullName} ({emp.positionTitle})
                      </option>
                    ))}
                  </select>
                </div>
                {chosenEmp && (
                  <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                    Tarif Harian: <strong className="text-slate-900">{formatIDR(chosenEmp.dailyRate)}</strong> / hari · {chosenEmp.department}
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {preferredMode === 'backoffice' ? 'Akun Demo Admin' : 'NIK / Email Karyawan'}
              </label>
              <input
                type="text"
                value={identifierInput}
                onChange={(e) => setIdentifierInput(e.target.value)}
                placeholder={
                  preferredMode === 'backoffice' ? 'admin@yahyacorp.id' : 'Contoh: YC-002'
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            {loginError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              className={`w-full min-h-[50px] inline-flex items-center justify-center gap-3 rounded-xl px-5 py-3 text-sm font-semibold transition-colors shadow-sm ${
                preferredMode === 'pwa'
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              <span>
                {preferredMode === 'backoffice'
                  ? 'Masuk Langsung ke Admin Backoffice'
                  : 'Masuk Langsung ke Mobile PWA'}
              </span>
              <ArrowRight className="w-4 h-4 ml-auto opacity-85" />
            </button>
          </form>

          {/* 1-Click Quick Alternate Shortcut */}
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
            <span>Akses cepat lainnya:</span>
            {preferredMode === 'pwa' ? (
              <button
                type="button"
                onClick={() => {
                  const adminEmp =
                    employees.find((emp) => emp.role === 'admin') || defaultEmp;
                  onEnterDemo('backoffice', adminEmp?.id || 'emp_admin_yahya');
                }}
                className="font-semibold text-slate-900 hover:underline"
              >
                Langsung Buka Admin Backoffice →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onEnterDemo('pwa', chosenEmp?.id || 'emp_budi_santoso');
                }}
                className="font-semibold text-emerald-700 hover:underline"
              >
                Langsung Buka Mobile PWA →
              </button>
            )}
          </div>
        </div>

        <div className="text-xs text-slate-400 flex items-center justify-between">
          <span>Yahya Corp HRM</span>
          <span>Single Source of Truth</span>
        </div>
      </div>
    </div>
  );
};
