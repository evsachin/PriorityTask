import { AlertCircle, CheckCircle2, Loader2, RefreshCw, WifiOff, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function SyncStatusBanner() {
  const {
    isOnline,
    syncState,
    syncError,
    migrationMessage,
    retrySync,
    dismissSyncError,
    dismissMigrationMessage,
  } = useApp();

  if (!isOnline) {
    return (
      <div
        className="mb-4 flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-xs font-medium"
        style={{
          backgroundColor: 'var(--warning-soft)',
          color: 'var(--warning-accent)',
          border: '1px solid rgba(245, 158, 11, 0.25)',
        }}
        role="status"
      >
        <div className="flex items-center gap-2 min-w-0">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>
            You&apos;re offline. Showing your last loaded data — changes will resume once reconnected.
          </span>
        </div>
      </div>
    );
  }

  if (syncState === 'migrating') {
    return (
      <div
        className="mb-4 flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-xs font-medium"
        style={{
          backgroundColor: 'var(--unimportant-soft)',
          color: 'var(--unimportant-accent)',
          border: '1px solid var(--unimportant-border)',
        }}
        role="status"
      >
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
        <span>Migrating your local tasks securely to Supabase...</span>
      </div>
    );
  }

  if (syncError) {
    return (
      <div
        className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-xs font-medium"
        style={{
          backgroundColor: 'var(--important-soft)',
          color: 'var(--important-accent)',
          border: '1px solid var(--important-border)',
        }}
        role="alert"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="break-words">{syncError}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={retrySync}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <RefreshCw className="h-3 w-3" />
            <span>Retry</span>
          </button>
          <button
            type="button"
            onClick={dismissSyncError}
            className="ff-icon-btn h-6 w-6"
            aria-label="Dismiss error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (migrationMessage) {
    return (
      <div
        className="mb-4 flex items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-xs font-medium"
        style={{
          backgroundColor: 'var(--success-soft)',
          color: 'var(--success-accent)',
          border: '1px solid rgba(16, 185, 129, 0.25)',
        }}
        role="status"
      >
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{migrationMessage}</span>
        </div>
        <button
          type="button"
          onClick={dismissMigrationMessage}
          className="ff-icon-btn h-6 w-6"
          aria-label="Dismiss notice"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return null;
}
