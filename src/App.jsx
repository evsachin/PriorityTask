import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider, useApp } from './context/AppContext';
import { AuthScreen } from './components/auth/AuthScreen';
import { Sidebar } from './components/layout/Sidebar';
import { BottomNavigation } from './components/layout/BottomNavigation';
import { SyncStatusBanner } from './components/common/SyncStatusBanner';
import { Dashboard } from './pages/Dashboard';
import { PriorityTasks } from './pages/PriorityTasks';
import { DailyChecklist } from './pages/DailyChecklist';
import { ChecklistHistory } from './pages/ChecklistHistory';
import { Settings } from './pages/Settings';

function FullPageLoader({ message }) {
  return (
    <div
      className="flex min-h-[100dvh] w-full flex-col items-center justify-center gap-3 px-4"
      style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}
    >
      <img src="/icon.svg" alt="FocusFlow" className="h-11 w-11 rounded-xl" />
      <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
        <Loader2 className="h-4 w-4 animate-spin" style={{ color: 'var(--unimportant-accent)' }} />
        <span>{message}</span>
      </div>
    </div>
  );
}

function AppShell() {
  const { user, authLoading } = useAuth();
  const { isHydrated, syncState } = useApp();

  if (authLoading) {
    return <FullPageLoader message="Checking your session..." />;
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (!isHydrated && (syncState === 'loading' || syncState === 'migrating')) {
    return (
      <FullPageLoader
        message={
          syncState === 'migrating'
            ? 'Migrating your local tasks to Supabase...'
            : 'Loading your tasks...'
        }
      />
    );
  }

  return (
    <BrowserRouter>
      <div
        className="flex min-h-[100dvh] w-full overflow-x-hidden"
        style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}
      >
        {/* Desktop / Tablet Collapsible Sidebar */}
        <Sidebar />

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 px-4 pt-5 sm:px-6 md:px-8 md:py-8 pb-safe-nav md:pb-10">
          <div className="mx-auto w-full max-w-[1100px]">
            <SyncStatusBanner />
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/priority" element={<PriorityTasks />} />
              <Route path="/checklist" element={<DailyChecklist />} />
              <Route path="/history" element={<ChecklistHistory />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>

        {/* Mobile Fixed Bottom Navigation */}
        <BottomNavigation />
      </div>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </AuthProvider>
  );
}
