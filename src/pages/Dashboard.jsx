import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ListTodo,
  CalendarCheck2,
  AlertCircle,
  CircleDot,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Header } from '../components/layout/Header';
import { ProgressBar } from '../components/common/ProgressBar';
import { getGreeting, formatDisplayDate } from '../utils/dateUtils';

export function Dashboard() {
  const { priorityStats, importantTasks, checklist } = useApp();
  const { todayKey, todayItems, todayCompletedIds, todayStats, categoryNameMap } = checklist;

  const completedChecklistItems = useMemo(() => {
    const doneSet = new Set(todayCompletedIds);
    return todayItems.filter((item) => doneSet.has(item.id));
  }, [todayItems, todayCompletedIds]);

  const topImportantRemaining = useMemo(
    () => importantTasks.filter((t) => !t.completed).slice(0, 4),
    [importantTasks]
  );

  return (
    <div>
      <Header
        eyebrow={`${getGreeting()} · ${formatDisplayDate(todayKey)}`}
        title="Overview"
        subtitle="A calm snapshot of your priorities and daily habits."
      />

      {/* Minimal 4-card metrics row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Link
          to="/priority"
          className="ff-surface rounded-2xl p-4 sm:p-5 no-underline transition-colors hover:border-[var(--important-border)]"
          style={{ borderTop: '3px solid var(--important-accent)' }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Important Remaining
            </span>
            <AlertCircle className="h-4 w-4" style={{ color: 'var(--important-accent)' }} />
          </div>
          <p
            className="text-3xl font-bold tabular-nums tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            {priorityStats.importantRemaining}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            of {priorityStats.importantTotal} important
          </p>
        </Link>

        <Link
          to="/priority"
          className="ff-surface rounded-2xl p-4 sm:p-5 no-underline transition-colors hover:border-[var(--unimportant-border)]"
          style={{ borderTop: '3px solid var(--unimportant-accent)' }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Unimportant Remaining
            </span>
            <CircleDot className="h-4 w-4" style={{ color: 'var(--unimportant-accent)' }} />
          </div>
          <p
            className="text-3xl font-bold tabular-nums tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            {priorityStats.unimportantRemaining}
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            of {priorityStats.unimportantTotal} unimportant
          </p>
        </Link>

        <Link
          to="/checklist"
          className="ff-surface rounded-2xl p-4 sm:p-5 no-underline transition-colors hover:border-[var(--border-hover)] sm:col-span-2"
          style={{
            borderTop: `3px solid ${
              todayStats.percentage === 100 && todayStats.total > 0
                ? 'var(--success-accent)'
                : 'var(--unimportant-accent)'
            }`,
          }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Today&apos;s Checklist Progress
            </span>
            <CalendarCheck2 className="h-4 w-4" style={{ color: 'var(--success-accent)' }} />
          </div>
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <span
              className="text-3xl font-bold tabular-nums tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {todayStats.percentage}%
            </span>
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {todayStats.completed} of {todayStats.total} completed
            </span>
          </div>
          <ProgressBar value={todayStats.percentage} height="h-2" />
        </Link>
      </div>

      {/* Two balanced focus panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        {/* Top Important Tasks */}
        <section className="ff-surface rounded-2xl p-5">
          <div
            className="flex items-center justify-between pb-3 mb-3"
            style={{ borderBottom: '1px solid var(--divider-subtle)' }}
          >
            <div className="flex items-center gap-2">
              <ListTodo className="h-4 w-4" style={{ color: 'var(--important-accent)' }} />
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Focus Next (Important)
              </h2>
            </div>
            <Link
              to="/priority"
              className="inline-flex items-center gap-1 text-xs font-medium no-underline hover:underline"
              style={{ color: 'var(--unimportant-accent)' }}
            >
              <span>Open</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {topImportantRemaining.length === 0 ? (
            <p className="text-sm py-6 text-center" style={{ color: 'var(--text-muted)' }}>
              No remaining important tasks. Great focus!
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {topImportantRemaining.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--important-accent)' }}
                  />
                  <span className="truncate">{task.title}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Completed Today Checklist Items */}
        <section className="ff-surface rounded-2xl p-5">
          <div
            className="flex items-center justify-between pb-3 mb-3"
            style={{ borderBottom: '1px solid var(--divider-subtle)' }}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--success-accent)' }} />
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Completed Today
              </h2>
            </div>
            <Link
              to="/checklist"
              className="inline-flex items-center gap-1 text-xs font-medium no-underline hover:underline"
              style={{ color: 'var(--unimportant-accent)' }}
            >
              <span>Checklist</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {completedChecklistItems.length === 0 ? (
            <p className="text-sm py-6 text-center" style={{ color: 'var(--text-muted)' }}>
              No checklist items completed yet today.
            </p>
          ) : (
            <ul className="flex flex-col gap-2 max-h-64 overflow-y-auto pr-1">
              {completedChecklistItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-[10px] px-3 py-2.5 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0"
                      style={{ color: 'var(--success-accent)' }}
                    />
                    <span className="truncate" style={{ color: 'var(--text-primary)' }}>
                      {item.title}
                    </span>
                  </span>
                  <span
                    className="text-[11px] shrink-0"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {categoryNameMap[item.categoryId] || ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
