import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarDays, CheckCircle2, Circle, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Header } from '../components/layout/Header';
import { CalendarView } from '../components/checklist/CalendarView';
import { ProgressBar } from '../components/common/ProgressBar';
import { EmptyState } from '../components/common/EmptyState';
import {
  formatDisplayDate,
  formatRelativeDateLabel,
  formatTimeString,
  parseLocalDateKey,
} from '../utils/dateUtils';

export function ChecklistHistory() {
  const { checklist } = useApp();
  const {
    todayKey,
    history,
    sortedHistoryDates,
    getDayRecord,
    toggleItemCompletion,
  } = checklist;

  const todayDate = useMemo(() => parseLocalDateKey(todayKey), [todayKey]);
  const [viewYear, setViewYear] = useState(todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(todayDate.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const selectedRecord = useMemo(
    () => getDayRecord(selectedDateKey),
    [getDayRecord, selectedDateKey]
  );

  const groupedSnapshot = useMemo(() => {
    const items = selectedRecord?.itemsSnapshot || [];
    const groups = [];
    const map = {};
    items.forEach((item) => {
      const name = item.categoryName || 'General';
      if (!map[name]) {
        map[name] = [];
        groups.push(name);
      }
      map[name].push(item);
    });
    return groups.map((name) => ({ name, items: map[name] }));
  }, [selectedRecord]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDate = (dateKey) => {
    setSelectedDateKey(dateKey);
    const parsed = parseLocalDateKey(dateKey);
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
  };

  return (
    <div>
      <Header
        title="Checklist History"
        subtitle="Track your consistency and review any past day."
        actions={
          <Link
            to="/checklist"
            className="ff-btn-secondary inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-xs font-medium no-underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Checklist</span>
          </Link>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-5 items-start">
        {/* Left column: Calendar + Recent dates list */}
        <div className="flex flex-col gap-5">
          <CalendarView
            year={viewYear}
            month={viewMonth}
            todayKey={todayKey}
            selectedDateKey={selectedDateKey}
            history={history}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onSelectDate={handleSelectDate}
          />

          <div className="ff-surface rounded-2xl p-4 sm:p-5">
            <h2
              className="text-sm font-semibold mb-3"
              style={{ color: 'var(--text-primary)' }}
            >
              Recorded Days
            </h2>

            {sortedHistoryDates.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                No history records saved yet.
              </p>
            ) : (
              <ul className="flex flex-col gap-2 max-h-80 overflow-y-auto pr-1">
                {sortedHistoryDates.map((dateKey) => {
                  const rec = history[dateKey];
                  const isSelected = dateKey === selectedDateKey;
                  const pct = rec?.percentage ?? 0;

                  return (
                    <li key={dateKey}>
                      <button
                        type="button"
                        onClick={() => handleSelectDate(dateKey)}
                        className="w-full text-left rounded-[11px] px-3 py-2.5 transition-colors cursor-pointer"
                        style={{
                          backgroundColor: isSelected
                            ? 'var(--unimportant-soft)'
                            : 'var(--bg-input)',
                          border: isSelected
                            ? '1px solid var(--unimportant-accent)'
                            : '1px solid var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span
                            className="text-sm font-medium truncate"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {formatRelativeDateLabel(dateKey)}
                          </span>
                          <span
                            className="text-xs font-semibold tabular-nums shrink-0"
                            style={{
                              color:
                                pct === 100
                                  ? 'var(--success-accent)'
                                  : 'var(--text-secondary)',
                            }}
                          >
                            {pct}%
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <ProgressBar value={pct} height="h-1.5" className="flex-1" />
                          <span
                            className="text-[11px] tabular-nums shrink-0"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {rec?.completedCount ?? 0}/{rec?.totalCount ?? 0}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Right column: Selected Day Details */}
        <div className="ff-surface rounded-2xl p-4 sm:p-6">
          <div
            className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4"
            style={{ borderBottom: '1px solid var(--divider-subtle)' }}
          >
            <div>
              <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                {formatRelativeDateLabel(selectedDateKey)}
              </p>
              <h2
                className="text-lg font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                {formatDisplayDate(selectedDateKey)}
              </h2>
            </div>

            {selectedRecord && (
              <div className="text-right">
                <span
                  className="text-2xl font-bold tabular-nums"
                  style={{
                    color:
                      selectedRecord.percentage === 100
                        ? 'var(--success-accent)'
                        : 'var(--text-primary)',
                  }}
                >
                  {selectedRecord.percentage}%
                </span>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {selectedRecord.completedCount} of {selectedRecord.totalCount} completed
                </p>
              </div>
            )}
          </div>

          {!selectedRecord || groupedSnapshot.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No record for this date"
              description={
                selectedDateKey > todayKey
                  ? 'Future dates will appear automatically when each day begins.'
                  : 'No checklist activity was recorded on this date.'
              }
            />
          ) : (
            <div className="flex flex-col gap-5">
              <ProgressBar
                value={selectedRecord.percentage}
                height="h-2.5"
                label={`Completion for ${selectedDateKey}`}
              />

              {groupedSnapshot.map((group) => (
                <div key={group.name}>
                  <h3
                    className="text-xs font-semibold uppercase tracking-wider mb-2"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {group.name}
                  </h3>
                  <ul className="flex flex-col gap-1.5">
                    {group.items.map((item) => {
                      const isDone = Boolean(item.completed);
                      return (
                        <li
                          key={item.id}
                          className="flex items-start gap-2.5 rounded-[10px] px-3 py-2.5"
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => toggleItemCompletion(item.id, selectedDateKey)}
                            className="mt-0.5 shrink-0 cursor-pointer bg-transparent border-none p-0"
                            aria-label={`Toggle "${item.title}" for ${selectedDateKey}`}
                            title="Toggle completion"
                          >
                            {isDone ? (
                              <CheckCircle2
                                className="h-[18px] w-[18px]"
                                style={{ color: 'var(--success-accent)' }}
                              />
                            ) : (
                              <Circle
                                className="h-[18px] w-[18px]"
                                style={{ color: 'var(--text-muted)' }}
                              />
                            )}
                          </button>

                          <div className="flex-1 min-w-0">
                            <span
                              className={`text-sm break-words ${isDone ? 'line-through' : ''}`}
                              style={{
                                color: isDone ? 'var(--text-muted)' : 'var(--text-primary)',
                              }}
                            >
                              {item.title}
                            </span>
                            {(item.time || item.notes) && (
                              <div
                                className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {item.time && (
                                  <span className="inline-flex items-center gap-1 tabular-nums">
                                    <Clock className="h-3 w-3" />
                                    {formatTimeString(item.time)}
                                  </span>
                                )}
                                {item.notes && <span>{item.notes}</span>}
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
