export function EmptyState({ icon: Icon, title, description, action, compact = false }) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center rounded-[11px] border border-dashed ${
        compact ? 'px-4 py-8' : 'px-6 py-12'
      }`}
      style={{
        borderColor: 'var(--empty-border)',
        color: 'var(--text-muted)',
      }}
    >
      {Icon && (
        <div
          className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: 'var(--pill-bg)', color: 'var(--text-muted)' }}
        >
          <Icon className="h-5 w-5" />
        </div>
      )}
      <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
        {title}
      </p>
      {description && (
        <p className="mt-1 max-w-xs text-xs" style={{ color: 'var(--text-muted)' }}>
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
