import { useState, useEffect, useCallback } from 'react';
import { STORAGE_KEYS, readRawStorage, writeStorage } from '../utils/storage';

/**
 * Manage FocusFlow dark / light theme persisted in focusflow_theme.
 */
export function useTheme() {
  const [theme, setThemeState] = useState(() => {
    const saved = readRawStorage(STORAGE_KEYS.THEME, 'dark');
    return saved === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    writeStorage(STORAGE_KEYS.THEME, theme);

    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#0b0f19' : '#f8fafc');
    }
  }, [theme]);

  const setTheme = useCallback((nextTheme) => {
    setThemeState(nextTheme === 'light' ? 'light' : 'dark');
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  return { theme, setTheme, toggleTheme };
}
