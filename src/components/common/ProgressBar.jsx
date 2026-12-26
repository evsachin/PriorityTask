export function ProgressBar({
  value = 0,
  color = 'var(--unimportant-accent)',
  height = 'h-2.5',
  className = '',
  label = 'Progress',
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));

  return (
    <div
      className={`w-full overflow-hidden rounded-full ${height} ${className}`}
      style={{ backgroundColor: 'var(--pill-bg)', border: '1px solid var(--pill-border)' }}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className="h-full rounded-full transition-all duration-300 ease-out"
        style={{
          width: `${clamped}%`,
          backgroundColor: clamped === 100 ? 'var(--success-accent)' : color,
        }}
      />
    </div>
  );
}
