import { useMemo } from 'react';
import { AlertCircle, Cloud, Loader2, WifiOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { getPendingLocalData } from '../../services/migration';
import { ThemeToggle } from '../common/ThemeToggle';

function GoogleIcon({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthScreen() {
  const { isConfigured, authActionLoading, authError, signInWithGoogle, clearAuthError } = useAuth();
  const isOnline = useOnlineStatus();

  const localSummary = useMemo(() => {
    const pending = getPendingLocalData();
    return {
      hasData: pending.hasData,
      taskCount: pending.tasks.length,
      checklistCount: pending.checklist?.items?.length || 0,
    };
  }, []);

  return (
    <div
      className="min-h-[100dvh] w-full flex flex-col items-center justify-center px-4 py-10 relative"
      style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}
    >
      <div className="absolute top-4 right-4">
        <ThemeToggle showLabel={false} className="h-9 w-9 !p-0" />
      </div>

      <div className="ff-surface w-full max-w-md rounded-2xl p-7 sm:p-8 text-center">
        <img
          src="/icon.svg"
          alt="FocusFlow logo"
          className="h-12 w-12 rounded-xl mx-auto mb-4"
        />

        <h1
          className="text-2xl font-bold tracking-tight"
          style={{ color: 'var(--text-primary)' }}
        >
          FocusFlow
        </h1>
        <p
          className="mt-1.5 text-sm"
          style={{ color: 'var(--text-secondary)' }}
        >
          Organize your day. Focus on what matters.
        </p>

        {!isOnline && (
          <div
            className="mt-5 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium text-left"
            style={{
              backgroundColor: 'var(--warning-soft)',
              color: 'var(--warning-accent)',
              border: '1px solid rgba(245, 158, 11, 0.25)',
            }}
            role="status"
          >
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>You are currently offline. Connect to the internet to sign in.</span>
          </div>
        )}

        {!isConfigured && (
          <div
            className="mt-5 rounded-xl px-4 py-3 text-xs text-left leading-relaxed"
            style={{
              backgroundColor: 'var(--important-soft)',
              color: 'var(--important-accent)',
              border: '1px solid var(--important-border)',
            }}
            role="alert"
          >
            <p className="font-semibold mb-1">Supabase configuration required</p>
            <p>
              Add <code>VITE_SUPABASE_URL</code> and{' '}
              <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to <code>.env.local</code>, then
              restart the dev server.
            </p>
          </div>
        )}

        {authError && (
          <div
            className="mt-5 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium text-left"
            style={{
              backgroundColor: 'var(--important-soft)',
              color: 'var(--important-accent)',
              border: '1px solid var(--important-border)',
            }}
            role="alert"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <span>{authError}</span>
              <button
                type="button"
                onClick={clearAuthError}
                className="ml-2 underline opacity-80 hover:opacity-100 cursor-pointer bg-transparent border-none p-0 text-inherit"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={signInWithGoogle}
          disabled={!isConfigured || !isOnline || authActionLoading}
          className="ff-btn-primary mt-6 w-full inline-flex items-center justify-center gap-2.5 rounded-[11px] px-4 py-3 text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {authActionLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Redirecting to Google...</span>
            </>
          ) : (
            <>
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white">
                <GoogleIcon className="h-3.5 w-3.5" />
              </span>
              <span>Continue with Google</span>
            </>
          )}
        </button>

        {localSummary.hasData && (
          <div
            className="mt-5 flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-xs text-left"
            style={{
              backgroundColor: 'var(--unimportant-soft)',
              color: 'var(--text-primary)',
              border: '1px solid var(--unimportant-border)',
            }}
          >
            <Cloud
              className="h-4 w-4 shrink-0 mt-0.5"
              style={{ color: 'var(--unimportant-accent)' }}
            />
            <span style={{ color: 'var(--text-secondary)' }}>
              Existing local data detected
              {localSummary.taskCount > 0 || localSummary.checklistCount > 0
                ? ` (${localSummary.taskCount} tasks, ${localSummary.checklistCount} checklist items)`
                : ''}
              . It will be safely migrated to your cloud account after you sign in.
            </span>
          </div>
        )}

        <p
          className="mt-5 text-[11px] leading-relaxed"
          style={{ color: 'var(--text-muted)' }}
        >
          Your tasks and daily checklist sync securely across all your devices with
          private row-level security.
        </p>
      </div>
    </div>
  );
}
