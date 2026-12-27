import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { getLocalDateKey, msUntilNextMidnight } from '../utils/dateUtils';
import {
  createId,
  createDefaultChecklistData,
  getItemsForDate,
  computeChecklistStats,
  moveItemInGroup,
  reorderList,
  sanitizeChecklistData,
  sanitizeHistoryData,
} from '../utils/taskUtils';

const EMPTY_CHECKLIST = {
  categories: [{ id: 'cat-general', name: 'General', order: 0 }],
  items: [],
};

/**
 * Build an accurate snapshot record for a specific day.
 */
export function buildDayRecord(dateKey, itemsList, categoriesList, completedIds) {
  const catNames = {};
  categoriesList.forEach((c) => {
    catNames[c.id] = c.name;
  });
  const dayItems = getItemsForDate(itemsList, dateKey);
  const uniqueCompleted = [...new Set(completedIds)].filter((id) =>
    dayItems.some((item) => item.id === id)
  );
  const completedSet = new Set(uniqueCompleted);
  const stats = computeChecklistStats(dayItems, uniqueCompleted);

  return {
    date: dateKey,
    completedIds: uniqueCompleted,
    totalCount: stats.total,
    completedCount: stats.completed,
    percentage: stats.percentage,
    itemsSnapshot: dayItems.map((item) => ({
      id: item.id,
      categoryId: item.categoryId,
      categoryName: catNames[item.categoryId] || 'General',
      title: item.title,
      time: item.time || '',
      notes: item.notes || '',
      recurring: item.recurring !== false,
      completed: completedSet.has(item.id),
    })),
  };
}

/**
 * Manage Daily Checklist items, categories, daily reset at local midnight,
 * and persistent per-day history records backed by cloud sync callbacks.
 */
export function useDailyChecklist({
  checklistData,
  historyData,
  isHydrated,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onSyncItemsOrder,
  onToggleCompletion,
  onUpsertTodayHistory,
  onResetToDefault,
  onReplaceChecklistAndHistory,
  onClearChecklist,
}) {
  const [todayKey, setTodayKey] = useState(() => getLocalDateKey());
  const lastSyncedSignatureRef = useRef('');

  const checklist = useMemo(
    () => sanitizeChecklistData(checklistData || EMPTY_CHECKLIST, todayKey),
    [checklistData, todayKey]
  );

  const history = useMemo(
    () => sanitizeHistoryData(historyData || {}),
    [historyData]
  );

  // Detect local midnight rollover (timer + tab visibility/focus wakeup)
  useEffect(() => {
    const checkDateRollover = () => {
      const currentKey = getLocalDateKey();
      setTodayKey((prev) => (prev !== currentKey ? currentKey : prev));
    };

    const timeoutId = window.setTimeout(checkDateRollover, msUntilNextMidnight());
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkDateRollover();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', checkDateRollover);

    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', checkDateRollover);
    };
  }, [todayKey]);

  const categories = useMemo(
    () => [...checklist.categories].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [checklist.categories]
  );

  const categoryNameMap = useMemo(() => {
    const map = {};
    categories.forEach((cat) => {
      map[cat.id] = cat.name;
    });
    return map;
  }, [categories]);

  const todayItems = useMemo(
    () => getItemsForDate(checklist.items, todayKey),
    [checklist.items, todayKey]
  );

  const todayCompletedIds = useMemo(
    () => history[todayKey]?.completedIds || [],
    [history, todayKey]
  );

  const todayStats = useMemo(
    () => computeChecklistStats(todayItems, todayCompletedIds),
    [todayItems, todayCompletedIds]
  );

  // Reset signature when signed out so next sign-in syncs cleanly
  useEffect(() => {
    if (!isHydrated) {
      lastSyncedSignatureRef.current = '';
    }
  }, [isHydrated]);

  // Keep today's snapshot record up-to-date in Supabase when it genuinely changes
  useEffect(() => {
    if (!isHydrated) return;

    const existing = history[todayKey];
    const nextRecord = buildDayRecord(
      todayKey,
      checklist.items,
      categories,
      existing?.completedIds || []
    );

    const nextSig = JSON.stringify(nextRecord);
    const existingSig = existing ? JSON.stringify(existing) : '';

    if (existingSig === nextSig) {
      lastSyncedSignatureRef.current = nextSig;
      return;
    }

    if (lastSyncedSignatureRef.current === nextSig) {
      return;
    }

    lastSyncedSignatureRef.current = nextSig;
    onUpsertTodayHistory?.(todayKey, nextRecord);
  }, [isHydrated, todayKey, checklist.items, categories, history, onUpsertTodayHistory]);

  const toggleItemCompletion = useCallback(
    (itemId, dateKey = todayKey) => {
      const existing = history[dateKey];
      const currentIds = new Set(existing?.completedIds || []);
      if (currentIds.has(itemId)) {
        currentIds.delete(itemId);
      } else {
        currentIds.add(itemId);
      }

      const updatedIds = [...currentIds];
      let nextRecord;

      // If toggling a past date that has a snapshot, update snapshot cleanly
      if (dateKey !== todayKey && existing?.itemsSnapshot) {
        const snapshotItems = existing.itemsSnapshot.map((item) => ({
          ...item,
          completed: currentIds.has(item.id),
        }));
        const completedCount = snapshotItems.filter((i) => i.completed).length;
        const totalCount = snapshotItems.length;
        nextRecord = {
          ...existing,
          date: dateKey,
          completedIds: snapshotItems.filter((i) => i.completed).map((i) => i.id),
          totalCount,
          completedCount,
          percentage: totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100),
          itemsSnapshot: snapshotItems,
        };
      } else {
        nextRecord = buildDayRecord(dateKey, checklist.items, categories, updatedIds);
      }

      if (dateKey === todayKey) {
        lastSyncedSignatureRef.current = JSON.stringify(nextRecord);
      }

      onToggleCompletion?.(dateKey, nextRecord);
    },
    [todayKey, history, checklist.items, categories, onToggleCompletion]
  );

  const addChecklistItem = useCallback(
    ({ title, categoryId, time = '', notes = '', recurring = true }) => {
      const trimmed = title.trim();
      if (!trimmed) return null;

      const resolvedCategoryId =
        categories.some((c) => c.id === categoryId) ? categoryId : categories[0]?.id;
      if (!resolvedCategoryId) return null;

      const newItem = {
        id: createId('item'),
        categoryId: resolvedCategoryId,
        title: trimmed.slice(0, 160),
        time: time || '',
        notes: (notes || '').trim().slice(0, 300),
        recurring: Boolean(recurring),
        createdDate: todayKey,
        ...(recurring ? {} : { targetDate: todayKey }),
      };

      onAddItem?.(newItem, todayKey);
      return newItem;
    },
    [categories, todayKey, onAddItem]
  );

  const updateChecklistItem = useCallback(
    (itemId, updates) => {
      const current = checklist.items.find((item) => item.id === itemId);
      if (!current) return;

      const nextRecurring =
        updates.recurring !== undefined ? Boolean(updates.recurring) : current.recurring;

      const nextItem = {
        ...current,
        title:
          updates.title !== undefined
            ? updates.title.trim().slice(0, 160) || current.title
            : current.title,
        categoryId: updates.categoryId || current.categoryId,
        time: updates.time !== undefined ? updates.time : current.time,
        notes:
          updates.notes !== undefined
            ? updates.notes.trim().slice(0, 300)
            : current.notes,
        recurring: nextRecurring,
        ...(nextRecurring ? {} : { targetDate: current.targetDate || todayKey }),
      };
      if (nextRecurring) {
        delete nextItem.targetDate;
      }

      onUpdateItem?.(nextItem, todayKey);
    },
    [checklist.items, todayKey, onUpdateItem]
  );

  const deleteChecklistItem = useCallback(
    (itemId) => {
      onDeleteItem?.(itemId);
    },
    [onDeleteItem]
  );

  const moveChecklistItem = useCallback(
    (itemId, direction) => {
      const target = checklist.items.find((i) => i.id === itemId);
      if (!target) return;
      const nextItems = moveItemInGroup(
        checklist.items,
        itemId,
        direction,
        (item) => item.categoryId === target.categoryId
      );
      if (nextItems === checklist.items) return;
      onSyncItemsOrder?.(nextItems, todayKey);
    },
    [checklist.items, todayKey, onSyncItemsOrder]
  );

  const reorderChecklistItem = useCallback(
    (draggedId, targetId, targetCategoryId, position = 'before') => {
      const dragged = checklist.items.find((i) => i.id === draggedId);
      if (!dragged) return;

      const updatedItems = checklist.items.map((item) =>
        item.id === draggedId ? { ...item, categoryId: targetCategoryId } : item
      );

      let nextItems;
      if (!targetId || draggedId === targetId) {
        if (dragged.categoryId === targetCategoryId) return;
        const withoutDragged = updatedItems.filter((i) => i.id !== draggedId);
        nextItems = [...withoutDragged, { ...dragged, categoryId: targetCategoryId }];
      } else {
        nextItems = reorderList(updatedItems, draggedId, targetId, position);
      }

      onSyncItemsOrder?.(nextItems, todayKey);
    },
    [checklist.items, todayKey, onSyncItemsOrder]
  );

  const addCategory = useCallback(
    (name) => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const newCategory = {
        id: createId('cat'),
        name: trimmed.slice(0, 60),
        order: categories.length,
      };
      onAddCategory?.(newCategory);
      return newCategory;
    },
    [categories.length, onAddCategory]
  );

  const updateCategory = useCallback(
    (categoryId, name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      onUpdateCategory?.(categoryId, trimmed.slice(0, 60));
    },
    [onUpdateCategory]
  );

  const deleteCategory = useCallback(
    (categoryId) => {
      if (categories.length <= 1) return;
      const remainingCategories = categories
        .filter((cat) => cat.id !== categoryId)
        .map((cat, idx) => ({ ...cat, order: idx }));
      const remainingItems = checklist.items.filter((item) => item.categoryId !== categoryId);
      onDeleteCategory?.(categoryId, remainingCategories, remainingItems);
    },
    [categories, checklist.items, onDeleteCategory]
  );

  const resetToDefaultChecklist = useCallback(() => {
    const defaults = createDefaultChecklistData(todayKey);
    onResetToDefault?.(defaults, todayKey);
  }, [todayKey, onResetToDefault]);

  const replaceChecklistAndHistory = useCallback(
    (nextChecklist, nextHistory) => {
      return onReplaceChecklistAndHistory?.(
        sanitizeChecklistData(nextChecklist, todayKey),
        sanitizeHistoryData(nextHistory),
        todayKey
      );
    },
    [todayKey, onReplaceChecklistAndHistory]
  );

  const clearChecklistData = useCallback(() => {
    lastSyncedSignatureRef.current = '';
    onClearChecklist?.();
  }, [onClearChecklist]);

  /**
   * Retrieve the detailed record for any dateKey (past or today).
   */
  const getDayRecord = useCallback(
    (dateKey) => {
      if (dateKey === todayKey) {
        return buildDayRecord(todayKey, checklist.items, categories, todayCompletedIds);
      }
      const existing = history[dateKey];
      if (!existing) return null;

      if (existing.itemsSnapshot && existing.itemsSnapshot.length > 0) {
        return existing;
      }

      return buildDayRecord(dateKey, checklist.items, categories, existing.completedIds || []);
    },
    [todayKey, checklist.items, categories, todayCompletedIds, history]
  );

  const sortedHistoryDates = useMemo(
    () => Object.keys(history).sort((a, b) => (a < b ? 1 : -1)),
    [history]
  );

  return {
    todayKey,
    categories,
    categoryNameMap,
    items: checklist.items,
    todayItems,
    todayCompletedIds,
    todayStats,
    history,
    sortedHistoryDates,
    getDayRecord,
    toggleItemCompletion,
    addChecklistItem,
    updateChecklistItem,
    deleteChecklistItem,
    moveChecklistItem,
    reorderChecklistItem,
    addCategory,
    updateCategory,
    deleteCategory,
    resetToDefaultChecklist,
    replaceChecklistAndHistory,
    clearChecklistData,
  };
}
