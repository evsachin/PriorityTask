/**
 * Generate a unique ID for tasks, checklist items, and categories.
 */
export function createId(prefix = '') {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return prefix ? `${prefix}-${Date.now()}-${randomPart}` : `${Date.now()}-${randomPart}`;
}

/**
 * Reorder an item within a list by moving draggedId relative to targetId.
 */
export function reorderList(list, draggedId, targetId, position = 'before') {
  if (!Array.isArray(list) || draggedId === targetId) return list;

  const draggedIndex = list.findIndex((item) => item.id === draggedId);
  const targetIndex = list.findIndex((item) => item.id === targetId);
  if (draggedIndex === -1 || targetIndex === -1) return list;

  const next = [...list];
  const [moved] = next.splice(draggedIndex, 1);

  const adjustedTargetIndex = next.findIndex((item) => item.id === targetId);
  const insertAt = position === 'after' ? adjustedTargetIndex + 1 : adjustedTargetIndex;
  next.splice(insertAt, 0, moved);
  return next;
}

/**
 * Move an item one step up or down within its same group (filtered by predicate).
 */
export function moveItemInGroup(allItems, itemId, direction, belongsToGroup) {
  const groupIndices = [];
  allItems.forEach((item, idx) => {
    if (belongsToGroup(item)) {
      groupIndices.push(idx);
    }
  });

  const targetGlobalIndex = allItems.findIndex((item) => item.id === itemId);
  const posInGroup = groupIndices.indexOf(targetGlobalIndex);
  if (posInGroup === -1) return allItems;

  const swapPos = direction === 'up' ? posInGroup - 1 : posInGroup + 1;
  if (swapPos < 0 || swapPos >= groupIndices.length) return allItems;

  const swapGlobalIndex = groupIndices[swapPos];
  const next = [...allItems];
  [next[targetGlobalIndex], next[swapGlobalIndex]] = [
    next[swapGlobalIndex],
    next[targetGlobalIndex],
  ];
  return next;
}

/**
 * Sanitize and validate imported priority tasks array.
 */
export function sanitizePriorityTasks(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item.title === 'string' && item.title.trim())
    .map((item) => ({
      id: typeof item.id === 'string' && item.id ? item.id : createId('task'),
      title: item.title.trim().slice(0, 200),
      category: item.category === 'unimportant' ? 'unimportant' : 'important',
      completed: Boolean(item.completed),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    }));
}

/**
 * Default sample categories and items for first-time Daily Checklist users.
 */
export function createDefaultChecklistData(todayKey) {
  const categories = [
    { id: 'cat-morning', name: 'Morning Routine', order: 0 },
    { id: 'cat-work', name: 'Work & Learning', order: 1 },
    { id: 'cat-health', name: 'Health', order: 2 },
    { id: 'cat-evening', name: 'Evening', order: 3 },
  ];

  const items = [
    { id: 'item-wake', categoryId: 'cat-morning', title: 'Wake up early', time: '06:30', notes: '', recurring: true, createdDate: todayKey },
    { id: 'item-water', categoryId: 'cat-morning', title: 'Drink water', time: '06:40', notes: 'Start with a full glass', recurring: true, createdDate: todayKey },
    { id: 'item-surya', categoryId: 'cat-morning', title: 'Practice Suryanamaskar', time: '07:00', notes: '', recurring: true, createdDate: todayKey },
    { id: 'item-meditate', categoryId: 'cat-morning', title: 'Meditation', time: '07:20', notes: '10 minutes mindful breathing', recurring: true, createdDate: todayKey },
    { id: 'item-read-am', categoryId: 'cat-morning', title: 'Read a book', time: '07:35', notes: '15–20 pages', recurring: true, createdDate: todayKey },

    { id: 'item-important-work', categoryId: 'cat-work', title: 'Complete important work', time: '09:30', notes: 'Focus on top priority tasks first', recurring: true, createdDate: todayKey },
    { id: 'item-study-react', categoryId: 'cat-work', title: 'Study React.js', time: '', notes: '', recurring: true, createdDate: todayKey },
    { id: 'item-coding', categoryId: 'cat-work', title: 'Practice coding', time: '', notes: '', recurring: true, createdDate: todayKey },
    { id: 'item-learn', categoryId: 'cat-work', title: 'Learn something new', time: '', notes: '', recurring: true, createdDate: todayKey },

    { id: 'item-exercise', categoryId: 'cat-health', title: 'Exercise', time: '18:00', notes: '30–45 minutes', recurring: true, createdDate: todayKey },
    { id: 'item-food', categoryId: 'cat-health', title: 'Eat healthy food', time: '', notes: '', recurring: true, createdDate: todayKey },
    { id: 'item-hydrate', categoryId: 'cat-health', title: 'Drink enough water', time: '', notes: 'At least 2–3 liters', recurring: true, createdDate: todayKey },

    { id: 'item-review', categoryId: 'cat-evening', title: "Review today's progress", time: '21:00', notes: '', recurring: true, createdDate: todayKey },
    { id: 'item-plan', categoryId: 'cat-evening', title: 'Plan tomorrow', time: '21:15', notes: 'Set top 3 priorities', recurring: true, createdDate: todayKey },
    { id: 'item-read-pm', categoryId: 'cat-evening', title: 'Read before sleeping', time: '22:00', notes: '', recurring: true, createdDate: todayKey },
  ];

  return { categories, items };
}

/**
 * Determine which checklist items are active for a specific dateKey.
 * - Recurring items appear on every date >= their createdDate (or all dates if createdDate missing).
 * - One-time items appear ONLY on their createdDate (or targetDate).
 */
export function getItemsForDate(items, dateKey) {
  if (!Array.isArray(items)) return [];
  return items.filter((item) => {
    if (!item || typeof item.title !== 'string') return false;
    if (item.recurring === false) {
      return (item.targetDate || item.createdDate) === dateKey;
    }
    if (item.createdDate && dateKey < item.createdDate) {
      return false;
    }
    return true;
  });
}

/**
 * Compute completion stats for a given list of items and a completion map.
 */
export function computeChecklistStats(itemsForDay, completedIds) {
  const safeItems = Array.isArray(itemsForDay) ? itemsForDay : [];
  const completedSet = new Set(Array.isArray(completedIds) ? completedIds : []);
  const total = safeItems.length;
  const completed = safeItems.filter((item) => completedSet.has(item.id)).length;
  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { total, completed, percentage };
}

/**
 * Sanitize and validate imported checklist structure.
 */
export function sanitizeChecklistData(raw, fallbackDateKey) {
  if (!raw || typeof raw !== 'object') {
    return createDefaultChecklistData(fallbackDateKey);
  }
  const categories = Array.isArray(raw.categories)
    ? raw.categories
        .filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string' && c.name.trim())
        .map((c, idx) => ({
          id: c.id,
          name: c.name.trim().slice(0, 60),
          order: typeof c.order === 'number' ? c.order : idx,
        }))
    : [];

  const validCategoryIds = new Set(categories.map((c) => c.id));
  const fallbackCatId = categories[0]?.id || 'cat-general';
  if (categories.length === 0) {
    categories.push({ id: fallbackCatId, name: 'General', order: 0 });
    validCategoryIds.add(fallbackCatId);
  }

  const items = Array.isArray(raw.items)
    ? raw.items
        .filter((i) => i && typeof i.title === 'string' && i.title.trim())
        .map((i) => ({
          id: typeof i.id === 'string' && i.id ? i.id : createId('item'),
          categoryId: validCategoryIds.has(i.categoryId) ? i.categoryId : fallbackCatId,
          title: i.title.trim().slice(0, 160),
          time: typeof i.time === 'string' ? i.time : '',
          notes: typeof i.notes === 'string' ? i.notes.slice(0, 300) : '',
          recurring: i.recurring !== false,
          createdDate: typeof i.createdDate === 'string' ? i.createdDate : fallbackDateKey,
          ...(i.recurring === false
            ? { targetDate: typeof i.targetDate === 'string' ? i.targetDate : (i.createdDate || fallbackDateKey) }
            : {}),
        }))
    : [];

  return { categories, items };
}

/**
 * Sanitize imported history map keyed by YYYY-MM-DD.
 */
export function sanitizeHistoryData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result = {};
  Object.entries(raw).forEach(([dateKey, record]) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !record || typeof record !== 'object') {
      return;
    }
    const completedIds = Array.isArray(record.completedIds)
      ? [...new Set(record.completedIds.filter((id) => typeof id === 'string'))]
      : [];
    const itemsSnapshot = Array.isArray(record.itemsSnapshot)
      ? record.itemsSnapshot
          .filter((item) => item && typeof item.id === 'string' && typeof item.title === 'string')
          .map((item) => ({
            id: item.id,
            categoryId: typeof item.categoryId === 'string' ? item.categoryId : 'cat-general',
            categoryName: typeof item.categoryName === 'string' ? item.categoryName : 'General',
            title: item.title,
            time: typeof item.time === 'string' ? item.time : '',
            notes: typeof item.notes === 'string' ? item.notes : '',
            recurring: item.recurring !== false,
            completed: Boolean(item.completed || completedIds.includes(item.id)),
          }))
      : null;

    result[dateKey] = {
      date: dateKey,
      completedIds,
      totalCount: typeof record.totalCount === 'number' ? record.totalCount : (itemsSnapshot?.length ?? 0),
      completedCount: typeof record.completedCount === 'number' ? record.completedCount : completedIds.length,
      percentage: typeof record.percentage === 'number' ? record.percentage : 0,
      ...(itemsSnapshot ? { itemsSnapshot } : {}),
    };
  });
  return result;
}
