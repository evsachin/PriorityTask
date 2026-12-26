import { ChevronLeft, ChevronRight } from 'lucide-react';
import { buildCalendarMonth, formatMonthYear } from '../../utils/dateUtils';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarView({
  year,
  month,
  todayKey,
  selectedDateKey,
  history,
  onPrevMonth,
  onNextMonth,
  onSelectDate,
}) {
  const cells = buildCalendarMonth(year, month);

  const getIndicatorColor = (record) => {
    if (!record || record.totalCount === 0) return null;
    if (record.percentage === 100) return 'var(--success-accent)';
    if (record.percentage >= 50) return 'var(--unimportant-accent)';
    if (record.completedCount > 0) return 'var(--warning-accent)';
    return 'var(--text-muted)';
  };

  return (
    <div className="ff-surface rounded-2xl p-4 sm:p-5">
      {/* Month header */}
      <div className="flex items-center justify-between mb-4">
        <h2
          className="text-base font-semibold"
          style={{ color: 'var(--text-primary)' }}
        >
          {formatMonthYear(year, month)}
        </h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPrevMonth}
            className="ff-icon-btn h-8 w-8"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            className="ff-icon-btn h-8 w-8"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 mb-1.5">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="text-center text-[11px] font-medium py-1"
            style={{ color: 'var(--text-muted)' }}
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar days */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="h-11 sm:h-12" />;
          }

          const record = history[cell.dateKey];
          const isSelected = cell.dateKey === selectedDateKey;
          const isToday = cell.dateKey === todayKey;
          const isFuture = cell.dateKey > todayKey;
          const dotColor = getIndicatorColor(record);

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => onSelectDate(cell.dateKey)}
              className="relative flex flex-col items-center justify-center h-11 sm:h-12 rounded-[10px] text-sm transition-colors cursor-pointer"
              style={{
                backgroundColor: isSelected
                  ? 'var(--unimportant-soft)'
                  : 'transparent',
                border: isSelected
                  ? '1px solid var(--unimportant-accent)'
                  : isToday
                  ? '1px solid var(--border-hover)'
                  : '1px solid transparent',
                color: isSelected
                  ? 'var(--text-primary)'
                  : isFuture
                  ? 'var(--text-muted)'
                  : 'var(--text-primary)',
                fontWeight: isSelected || isToday ? 600 : 400,
              }}
              aria-label={`${cell.dateKey}${
                record ? `, ${record.percentage}% complete` : ''
              }`}
            >
              <span className="leading-none tabular-nums">{cell.day}</span>
              <span className="h-1.5 mt-1 flex items-center justify-center">
                {dotColor && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: dotColor }}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div
        className="mt-4 pt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px]"
        style={{
          borderTop: '1px solid var(--divider-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--success-accent)' }} />
          100%
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--unimportant-accent)' }} />
          50–99%
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--warning-accent)' }} />
          1–49%
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--text-muted)' }} />
          0%
        </span>
      </div>
    </div>
  );
}
