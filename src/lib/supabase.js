import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabasePublishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Format a Supabase/network error into a user-friendly message.
 */
export function formatSupabaseError(error, fallback = 'Something went wrong while syncing.') {
  if (!error) return fallback;

  const message = typeof error === 'string' ? error : error.message || '';

  if (
    !navigator.onLine ||
    /failed to fetch|networkerror|network request failed|load failed/i.test(message)
  ) {
    return 'You appear to be offline or cannot reach the server. Please check your internet connection and try again.';
  }

  if (error.code === '42P01' || /relation .* does not exist/i.test(message)) {
    return 'Database tables are missing. Please run the SQL migration in your Supabase project.';
  }

  if (error.code === '42501' || /row-level security/i.test(message)) {
    return 'Access denied by database security policy. Please sign in again.';
  }

  if (/jwt expired|invalid jwt|not authenticated/i.test(message)) {
    return 'Your session has expired. Please sign in again.';
  }

  return message || fallback;
}
