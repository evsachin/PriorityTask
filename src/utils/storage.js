export const STORAGE_KEYS = {
  THEME: 'focusflow_theme',
  PRIORITY_TASKS: 'focusflow_priority_tasks',
  DAILY_CHECKLIST: 'focusflow_daily_checklist',
  DAILY_HISTORY: 'focusflow_daily_history',
  SETTINGS: 'focusflow_settings',
};

// Legacy keys from the original standalone HTML app for seamless migration
export const LEGACY_KEYS = {
  THEME: 'priority_tasks_theme_v1',
  PRIORITY_TASKS: 'priority_tasks_v1',
};

/**
 * Safely read and parse a JSON value from localStorage.
 */
export function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null || raw === undefined || raw === '') {
      return fallback;
    }
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

/**
 * Safely read a raw string value from localStorage (useful for theme strings).
 */
export function readRawStorage(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw !== null ? raw : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Safely serialize and write a value to localStorage.
 */
export function writeStorage(key, value) {
  try {
    const serialized = typeof value === 'string' && key === STORAGE_KEYS.THEME
      ? value
      : JSON.stringify(value);
    window.localStorage.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely remove a key from localStorage.
 */
export function removeStorage(key) {
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/**
 * One-time safe migration from legacy Priority Tasks HTML keys if new keys are empty.
 */
export function migrateLegacyData() {
  try {
    if (!window.localStorage.getItem(STORAGE_KEYS.PRIORITY_TASKS)) {
      const legacyTasks = readStorage(LEGACY_KEYS.PRIORITY_TASKS, null);
      if (Array.isArray(legacyTasks) && legacyTasks.length > 0) {
        writeStorage(STORAGE_KEYS.PRIORITY_TASKS, legacyTasks);
      }
    }

    if (!window.localStorage.getItem(STORAGE_KEYS.THEME)) {
      const legacyTheme = readRawStorage(LEGACY_KEYS.THEME, null);
      if (legacyTheme === 'light' || legacyTheme === 'dark') {
        writeStorage(STORAGE_KEYS.THEME, legacyTheme);
      }
    }
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Clear all FocusFlow keys from localStorage.
 */
export function clearAllFocusFlowData() {
  Object.values(STORAGE_KEYS).forEach((key) => removeStorage(key));
}

/**
 * Collect all FocusFlow data for JSON export.
 * Accepts live state snapshot (from Supabase/React state); falls back to localStorage.
 */
export function buildExportPayload(snapshot) {
  if (snapshot && typeof snapshot === 'object') {
    return {
      app: 'FocusFlow',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        [STORAGE_KEYS.THEME]: snapshot.theme === 'light' ? 'light' : 'dark',
        [STORAGE_KEYS.PRIORITY_TASKS]: snapshot.tasks ?? [],
        [STORAGE_KEYS.DAILY_CHECKLIST]: snapshot.checklist ?? null,
        [STORAGE_KEYS.DAILY_HISTORY]: snapshot.history ?? {},
        [STORAGE_KEYS.SETTINGS]: snapshot.settings ?? {},
      },
    };
  }

  const rawTheme = readRawStorage(STORAGE_KEYS.THEME, 'dark');
  const theme = rawTheme === 'light' ? 'light' : 'dark';

  return {
    app: 'FocusFlow',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      [STORAGE_KEYS.THEME]: theme,
      [STORAGE_KEYS.PRIORITY_TASKS]: readStorage(STORAGE_KEYS.PRIORITY_TASKS, []),
      [STORAGE_KEYS.DAILY_CHECKLIST]: readStorage(STORAGE_KEYS.DAILY_CHECKLIST, null),
      [STORAGE_KEYS.DAILY_HISTORY]: readStorage(STORAGE_KEYS.DAILY_HISTORY, {}),
      [STORAGE_KEYS.SETTINGS]: readStorage(STORAGE_KEYS.SETTINGS, {}),
    },
  };
}
