import { Sun, Moon } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function ThemeToggle({ showLabel = true, className = '' }) {
  const { theme, toggleTheme } = useApp();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`ff-surface inline-flex items-center justify-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors hover:border-[var(--border-hover)] ${className}`}
      style={{ color: 'var(--text-secondary)' }}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
    >
      {isDark ? (
        <Sun className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <Moon className="w-3.5 h-3.5 shrink-0" />
      )}
      {showLabel && (
        <span className="whitespace-nowrap">{isDark ? 'Light Mode' : 'Dark Mode'}</span>
      )}
    </button>
  );
}
