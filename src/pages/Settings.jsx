import { useState, useRef } from 'react';
import {
  Sun,
  Moon,
  Download,
  Upload,
  Trash2,
  Info,
  CheckCircle2,
  AlertCircle,
  Cloud,
  LogOut,
  RefreshCw,
  WifiOff,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { Header } from '../components/layout/Header';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { getLocalDateKey } from '../utils/dateUtils';

export function Settings() {
  const { user, signOut, authActionLoading } = useAuth();
  const {
    theme,
    setTheme,
    tasks,
    checklist,
    exportData,
    importData,
    clearAllData,
    isOnline,
    syncState,
    lastSyncedAt,
    retrySync,
  } = useApp();

  const fileInputRef = useRef(null);
  const [status, setStatus] = useState(null); // { type: 'success' | 'error', message: string }
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split('@')[0] ||
    'User';
  const avatarUrl = user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '';
  const initial = displayName.charAt(0).toUpperCase();

  const handleExport = () => {
    try {
      const payload = exportData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `focusflow-backup-${getLocalDateKey()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatus({ type: 'success', message: 'Backup exported successfully as JSON.' });
    } catch {
      setStatus({ type: 'error', message: 'Failed to export data.' });
    }
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        await importData(parsed);
        setStatus({ type: 'success', message: 'Data imported and synced to Supabase.' });
      } catch (err) {
        setStatus({
          type: 'error',
          message: err?.message || 'Could not import JSON file. Please check the file format.',
        });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.onerror = () => {
      setStatus({ type: 'error', message: 'Failed to read the selected file.' });
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const handleClearAll = async () => {
    setShowClearConfirm(false);
    try {
      await clearAllData();
      setStatus({ type: 'success', message: 'All FocusFlow cloud data has been cleared.' });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err?.message || 'Failed to clear cloud data. Please try again.',
      });
    }
  };

  return (
    <div className="max-w-2xl">
      <Header
        title="Settings"
        subtitle="Manage your appearance, backups, and application preferences."
      />

      {status && (
        <div
          className="mb-5 flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor:
              status.type === 'success' ? 'var(--success-soft)' : 'var(--important-soft)',
            color:
              status.type === 'success' ? 'var(--success-accent)' : 'var(--important-accent)',
            border: `1px solid ${
              status.type === 'success'
                ? 'rgba(16, 185, 129, 0.25)'
                : 'var(--important-border)'
            }`,
          }}
          role="status"
        >
          {status.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{status.message}</span>
        </div>
      )}

      <div className="flex flex-col gap-5">
        {/* Account & Cloud Sync Section */}
        <section className="ff-surface rounded-2xl p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Cloud className="h-4 w-4" style={{ color: 'var(--unimportant-accent)' }} />
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Account &amp; Cloud Sync
              </h2>
            </div>

            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: !isOnline
                  ? 'var(--warning-soft)'
                  : syncState === 'error'
                    ? 'var(--important-soft)'
                    : syncState === 'syncing' || syncState === 'loading' || syncState === 'migrating'
                      ? 'var(--unimportant-soft)'
                      : 'var(--success-soft)',
                color: !isOnline
                  ? 'var(--warning-accent)'
                  : syncState === 'error'
                    ? 'var(--important-accent)'
                    : syncState === 'syncing' || syncState === 'loading' || syncState === 'migrating'
                      ? 'var(--unimportant-accent)'
                      : 'var(--success-accent)',
              }}
            >
              {!isOnline ? (
                <>
                  <WifiOff className="h-3 w-3" />
                  <span>Offline</span>
                </>
              ) : syncState === 'syncing' || syncState === 'loading' || syncState === 'migrating' ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span>Syncing</span>
                </>
              ) : syncState === 'error' ? (
                <>
                  <AlertCircle className="h-3 w-3" />
                  <span>Sync error</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Synced</span>
                </>
              )}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-10 w-10 rounded-full shrink-0 object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
                  style={{
                    backgroundColor: 'var(--unimportant-soft)',
                    color: 'var(--unimportant-accent)',
                  }}
                >
                  {initial}
                </span>
              )}
              <div className="min-w-0">
                <p
                  className="text-sm font-semibold truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {displayName}
                </p>
                {user?.email && (
                  <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                    {user.email}
                  </p>
                )}
                {lastSyncedAt && (
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Last synced at{' '}
                    {lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={retrySync}
                disabled={!isOnline || syncState === 'loading' || syncState === 'syncing'}
                className="ff-btn-secondary inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    syncState === 'loading' || syncState === 'syncing' ? 'animate-spin' : ''
                  }`}
                />
                <span>Sync Now</span>
              </button>
              <button
                type="button"
                onClick={signOut}
                disabled={authActionLoading}
                className="ff-btn-secondary inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </section>

        {/* Theme Section */}
        <section className="ff-surface rounded-2xl p-5">
          <h2 className="text-sm font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
            Appearance
          </h2>
          <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
            Choose your preferred theme. Applied across both Priority Tasks and Daily Checklist.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className="flex items-center justify-center gap-2 rounded-[11px] px-4 py-3 text-sm font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  theme === 'dark' ? 'var(--unimportant-soft)' : 'var(--bg-input)',
                border:
                  theme === 'dark'
                    ? '1px solid var(--unimportant-accent)'
                    : '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Moon className="h-4 w-4" />
              <span>Dark Theme</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme('light')}
              className="flex items-center justify-center gap-2 rounded-[11px] px-4 py-3 text-sm font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  theme === 'light' ? 'var(--unimportant-soft)' : 'var(--bg-input)',
                border:
                  theme === 'light'
                    ? '1px solid var(--unimportant-accent)'
                    : '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Sun className="h-4 w-4" />
              <span>Light Theme</span>
            </button>
          </div>
        </section>

        {/* Data Management Section */}
        <section className="ff-surface rounded-2xl p-5">
          <h2 className="text-sm font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
            Data Backup &amp; Storage
          </h2>
          <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
            All data is securely stored in Supabase PostgreSQL and synced across your devices. Export a JSON backup anytime for an extra copy.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <button
              type="button"
              onClick={handleExport}
              className="ff-btn-secondary flex-1 inline-flex items-center justify-center gap-2 rounded-[11px] px-4 py-2.5 text-sm font-medium cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Export JSON Backup</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="ff-btn-secondary flex-1 inline-flex items-center justify-center gap-2 rounded-[11px] px-4 py-2.5 text-sm font-medium cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>Import JSON Backup</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
              aria-label="Import JSON file"
            />
          </div>

          <div
            className="pt-4 mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            style={{ borderTop: '1px solid var(--divider-subtle)' }}
          >
            <div>
              <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                Clear all data
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Permanently remove all tasks, checklist items, and daily history.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-[10px] px-3.5 py-2 text-xs font-semibold cursor-pointer transition-opacity hover:opacity-90 shrink-0"
              style={{
                backgroundColor: 'var(--important-soft)',
                color: 'var(--important-accent)',
                border: '1px solid var(--important-border)',
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear All Data</span>
            </button>
          </div>
        </section>

        {/* App Information */}
        <section className="ff-surface rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <Info className="h-4 w-4" style={{ color: 'var(--unimportant-accent)' }} />
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              App Information
            </h2>
          </div>

          <div className="flex items-center gap-3 mb-4">
            <img src="/icon.svg" alt="FocusFlow logo" className="h-11 w-11 rounded-xl" />
            <div>
              <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                FocusFlow
              </p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Priority Tasks &amp; Daily Checklist · Version 1.0.0
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-2.5 text-center">
            <div
              className="rounded-[10px] p-2.5"
              style={{ backgroundColor: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}
            >
              <dt className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Priority Tasks
              </dt>
              <dd className="text-base font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {tasks.length}
              </dd>
            </div>
            <div
              className="rounded-[10px] p-2.5"
              style={{ backgroundColor: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}
            >
              <dt className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Checklist Items
              </dt>
              <dd className="text-base font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {checklist.items.length}
              </dd>
            </div>
            <div
              className="rounded-[10px] p-2.5"
              style={{ backgroundColor: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}
            >
              <dt className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                History Days
              </dt>
              <dd className="text-base font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {checklist.sortedHistoryDates.length}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <ConfirmDialog
        open={showClearConfirm}
        title="Clear all FocusFlow data?"
        description="This action permanently deletes all priority tasks, checklist items, categories, and history records from your cloud account across all devices. Export a backup first if you might need them."
        confirmLabel="Yes, clear everything"
        danger
        onConfirm={handleClearAll}
        onCancel={() => setShowClearConfirm(false)}
      />
    </div>
  );
}
