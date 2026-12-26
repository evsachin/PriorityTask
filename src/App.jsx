import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Sidebar } from './components/layout/Sidebar';
import { BottomNavigation } from './components/layout/BottomNavigation';
import { Dashboard } from './pages/Dashboard';
import { PriorityTasks } from './pages/PriorityTasks';
import { DailyChecklist } from './pages/DailyChecklist';
import { ChecklistHistory } from './pages/ChecklistHistory';
import { Settings } from './pages/Settings';

export default function App() {
  return (
    <AppProvider>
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
    </AppProvider>
  );
}
