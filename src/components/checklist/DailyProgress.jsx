import { CheckCircle2 } from 'lucide-react';
import { ProgressBar } from '../common/ProgressBar';

export function DailyProgress({ completed, total, percentage }) {
  const isComplete = total > 0 && completed === total;

  return (
    <div
      className="ff-surface rounded-2xl p-5 mb-6"
      style={{
        borderTop: `3px solid ${isComplete ? 'var(--success-accent)' : 'var(--unimportant-accent)'}`,
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <p
            className="text-xs font-medium uppercase tracking-wider"
            style={{ color: 'var(--text-muted)' }}
          >
            Today&apos;s Progress
          </p>
          <div className="flex items-baseline gap-2.5 mt-0.5">
            <span
              className="text-3xl font-bold tabular-nums tracking-tight"
              style={{
                color: isComplete ? 'var(--success-accent)' : 'var(--text-primary)',
              }}
            >
              {percentage}%
            </span>
            <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {completed} of {total} tasks completed
            </span>
          </div>
        </div>

        {isComplete && (
          <div
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--success-soft)',
              color: 'var(--success-accent)',
            }}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>All done today!</span>
          </div>
        )}
      </div>

      <ProgressBar
        value={percentage}
        height="h-2.5"
        label={`Today's progress: ${percentage}%`}
      />
    </div>
  );
}
