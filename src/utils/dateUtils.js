/**
 * Return a local date key in consistent YYYY-MM-DD format.
 */
export function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parse a YYYY-MM-DD local date key back into a local Date object (at midnight).
 */
export function parseLocalDateKey(dateKey) {
  if (typeof dateKey !== 'string') return new Date();
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return new Date();
  }
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

/**
 * Return a friendly time-based greeting using local time.
 */
export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Format a date or YYYY-MM-DD key into a readable string, e.g. "Saturday, Dec 26, 2026".
 */
export function formatDisplayDate(input, options) {
  const date = typeof input === 'string' ? parseLocalDateKey(input) : input;
  const formatOptions = options || {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  };
  return date.toLocaleDateString(undefined, formatOptions);
}

/**
 * Format a date key into a short label like "Dec 26" or "Today" / "Yesterday".
 */
export function formatRelativeDateLabel(dateKey) {
  const todayKey = getLocalDateKey();
  if (dateKey === todayKey) return 'Today';

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (dateKey === getLocalDateKey(yesterday)) return 'Yesterday';

  return formatDisplayDate(dateKey, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Format a 24h time string "HH:MM" into a readable 12h time string like "7:00 AM".
 */
export function formatTimeString(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return '';
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

/**
 * Calculate milliseconds remaining until next local midnight (+200ms buffer).
 */
export function msUntilNextMidnight() {
  const now = new Date();
  const next = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    200
  );
  return Math.max(1000, next.getTime() - now.getTime());
}

/**
 * Build an array of day cells for a monthly calendar grid (starting Sunday).
 */
export function buildCalendarMonth(year, month) {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const leadingEmpty = firstDay.getDay();
  const totalDays = lastDay.getDate();

  const cells = [];
  for (let i = 0; i < leadingEmpty; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= totalDays; day += 1) {
    const date = new Date(year, month, day);
    cells.push({
      day,
      date,
      dateKey: getLocalDateKey(date),
    });
  }
  return cells;
}

/**
 * Return month label like "December 2026".
 */
export function formatMonthYear(year, month) {
  return new Date(year, month, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}
