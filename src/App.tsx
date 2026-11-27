import { useEffect, useMemo, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { BackofficeView } from './components/BackofficeView';
import { EmployeePWAView } from './components/EmployeePWAView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/PWAControls';
import {
  bootstrapCompanyDefaults,
  DEFAULT_WORK_SCHEDULE,
  subscribeAllEmployees,
  subscribePositions,
  subscribeWorkSchedule,
} from './lib/hrmService';
import { AppWorkspaceMode, Employee, Position, WorkSchedule } from './types/hrm';

interface DemoSession {
  mode: AppWorkspaceMode;
  employeeId: string;
}

const SESSION_KEY = 'yahya_corp_demo_session';

function AppContent() {
  const [positions, setPositions] = useState<Position[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [schedule, setSchedule] = useState<WorkSchedule>(DEFAULT_WORK_SCHEDULE);
  const [loading, setLoading] = useState(true);

  const [preferredMode, setPreferredMode] = useState<AppWorkspaceMode>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase();
      if (path.startsWith('/backoffice') || path.startsWith('/admin')) return 'backoffice';
      if (path.startsWith('/pwa') || path.startsWith('/presensi')) return 'pwa';
      return window.innerWidth < 768 ? 'pwa' : 'backoffice';
    }
    return 'pwa';
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/');
    }
  }, []);

  const [session, setSession] = useState<DemoSession | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as DemoSession;
      if (parsed && (parsed.mode === 'backoffice' || parsed.mode === 'pwa') && parsed.employeeId) {
        return parsed;
      }
    } catch {
      // ignore invalid storage
    }
    return null;
  });

  useEffect(() => {
    let active = true;
    void bootstrapCompanyDefaults().finally(() => {
      if (active) setLoading(false);
    });

    const unsubPos = subscribePositions(setPositions);
    const unsubSched = subscribeWorkSchedule(setSchedule);
    const unsubEmp = subscribeAllEmployees((list) => {
      setEmployees(list);
      if (list.length > 0) setLoading(false);
    });

    return () => {
      active = false;
      unsubPos();
      unsubSched();
      unsubEmp();
    };
  }, []);

  const persistSession = (next: DemoSession | null) => {
    setSession(next);
    try {
      if (next) {
        window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      } else {
        window.localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const handleEnterDemo = (mode: AppWorkspaceMode, employeeId: string) => {
    setPreferredMode(mode);
    persistSession({ mode, employeeId });
  };

  const handleSwitchMode = (mode: AppWorkspaceMode) => {
    const fallbackEmp =
      employees.find((e) => e.id === session?.employeeId) ||
      employees.find((e) => (mode === 'backoffice' ? e.role === 'admin' : e.role === 'employee')) ||
      employees[0];
    setPreferredMode(mode);
    persistSession({
      mode,
      employeeId: fallbackEmp?.id || session?.employeeId || 'emp_budi_santoso',
    });
  };

  const activeEmployee = useMemo(() => {
    if (!session) return null;
    return (
      employees.find((e) => e.id === session.employeeId) ||
      employees.find((e) => (session.mode === 'backoffice' ? e.role === 'admin' : true)) ||
      employees[0] ||
      null
    );
  }, [employees, session]);

  if (!session || loading) {
    return (
      <>
        <AuthGate
          loading={loading && employees.length === 0}
          employees={employees}
          preferredMode={preferredMode}
          onSelectPreferredMode={setPreferredMode}
          onEnterDemo={handleEnterDemo}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <>
      {session.mode === 'backoffice' ? (
        <BackofficeView
          adminEmail={activeEmployee?.email || 'admin@yahyacorp.id'}
          positions={positions}
          schedule={schedule}
          hasOwnEmployeeRecord={Boolean(activeEmployee)}
          onSwitchMode={handleSwitchMode}
          onLogout={() => persistSession(null)}
        />
      ) : activeEmployee ? (
        <EmployeePWAView
          employee={activeEmployee}
          schedule={schedule}
          isAdmin={true}
          onSwitchMode={handleSwitchMode}
          onLogout={() => persistSession(null)}
        />
      ) : (
        <AuthGate
          loading={loading}
          employees={employees}
          preferredMode={preferredMode}
          onSelectPreferredMode={setPreferredMode}
          onEnterDemo={handleEnterDemo}
        />
      )}
      <OfflineIndicator />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
