import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { supabase, isSupabaseConfigured, formatSupabaseError } from '../lib/supabase';

const AuthContext = createContext(null);

function extractUrlAuthError() {
  try {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const searchParams = new URLSearchParams(window.location.search);
    const errorDesc =
      hashParams.get('error_description') ||
      searchParams.get('error_description') ||
      hashParams.get('error') ||
      searchParams.get('error');

    if (errorDesc) {
      // Clean sensitive OAuth error params from the URL bar
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, document.title, cleanUrl);
      return decodeURIComponent(errorDesc.replace(/\+/g, ' '));
    }
  } catch {
    // Ignore URL parsing issues
  }
  return null;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [authActionLoading, setAuthActionLoading] = useState(false);
  const [authError, setAuthError] = useState(() => extractUrlAuthError());

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return undefined;
    }

    let active = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setAuthError(formatSupabaseError(error, 'Unable to restore your session.'));
        }
        setSession(data?.session ?? null);
      })
      .catch((err) => {
        if (!active) return;
        setAuthError(formatSupabaseError(err, 'Unable to restore your session.'));
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    const { data: subscriptionData } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? null);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscriptionData?.subscription?.unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) {
      setAuthError(
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local.'
      );
      return;
    }

    if (!navigator.onLine) {
      setAuthError('You appear to be offline. Connect to the internet to sign in with Google.');
      return;
    }

    setAuthError(null);
    setAuthActionLoading(true);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/`,
        },
      });
      if (error) throw error;
    } catch (err) {
      setAuthError(formatSupabaseError(err, 'Could not start Google sign-in. Please try again.'));
      setAuthActionLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    setAuthError(null);
    setAuthActionLoading(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setSession(null);
    } catch (err) {
      setAuthError(formatSupabaseError(err, 'Failed to sign out. Please try again.'));
    } finally {
      setAuthActionLoading(false);
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const user = session?.user ?? null;

  const value = useMemo(
    () => ({
      user,
      session,
      authLoading,
      authActionLoading,
      authError,
      isConfigured: isSupabaseConfigured,
      signInWithGoogle,
      signOut,
      clearAuthError,
    }),
    [
      user,
      session,
      authLoading,
      authActionLoading,
      authError,
      signInWithGoogle,
      signOut,
      clearAuthError,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
