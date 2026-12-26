import { ThemeToggle } from '../common/ThemeToggle';

export function Header({ title, subtitle, eyebrow, actions, centered = false }) {
  return (
    <header className="mb-6">
      {/* Compact mobile brand strip */}
      <div className="flex md:hidden items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <img src="/icon.svg" alt="FocusFlow" className="h-7 w-7 rounded-md" />
          <span
            className="text-sm font-bold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            FocusFlow
          </span>
        </div>
        <ThemeToggle showLabel={false} className="h-8 w-8 !p-0" />
      </div>

      <div
        className={`flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between ${
          centered ? 'sm:flex-col sm:items-center text-center' : ''
        }`}
      >
        <div className={centered ? 'text-center' : 'min-w-0'}>
          {eyebrow && (
            <p
              className="text-xs font-medium mb-1"
              style={{ color: 'var(--text-muted)' }}
            >
              {eyebrow}
            </p>
          )}
          <h1
            className="text-2xl sm:text-[1.8rem] font-bold tracking-tight leading-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            {title}
          </h1>
          {subtitle && (
            <p
              className="mt-1 text-sm sm:text-[0.95rem]"
              style={{ color: 'var(--text-secondary)' }}
            >
              {subtitle}
            </p>
          )}
        </div>

        {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
      </div>
    </header>
  );
}
