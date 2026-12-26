import { useState, useEffect, useMemo, useCallback } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { STORAGE_KEYS } from '../utils/storage';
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

/**
 * Manage Daily Checklist items, categories, daily reset at local midnight,
 * and persistent per-day history records.
 */
export function useDailyChecklist() {
  const [todayKey, setTodayKey] = useState(() => getLocalDateKey());

  const [rawChecklist, setRawChecklist] = useLocalStorage(
    STORAGE_KEYS.DAILY_CHECKLIST,
    () => createDefaultChecklistData(getLocalDateKey())
  );

  const [rawHistory, setRawHistory] = useLocalStorage(
    STORAGE_KEYS.DAILY_HISTORY,
    {}
  );

  // Normalize safely in case localStorage was manually edited or corrupted
  const checklist = useMemo(
    () => sanitizeChecklistData(rawChecklist, todayKey),
    [rawChecklist, todayKey]
  );

  const history = useMemo(
    () => sanitizeHistoryData(rawHistory),
    [rawHistory]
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

  // Helper to build an accurate snapshot record for a specific day
  const buildDayRecord = useCallback(
    (dateKey, itemsList, categoriesList, completedIds) => {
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
    },
    []
  );

  // Ensure today has an up-to-date record in history without wiping past dates
  useEffect(() => {
    setRawHistory((prev) => {
      const safePrev = sanitizeHistoryData(prev);
      const existing = safePrev[todayKey];
      const nextRecord = buildDayRecord(
        todayKey,
        checklist.items,
        categories,
        existing?.completedIds || []
      );

      if (
        existing &&
        existing.totalCount === nextRecord.totalCount &&
        existing.completedCount === nextRecord.completedCount &&
        existing.percentage === nextRecord.percentage &&
        JSON.stringify(existing.completedIds) === JSON.stringify(nextRecord.completedIds) &&
        JSON.stringify(existing.itemsSnapshot) === JSON.stringify(nextRecord.itemsSnapshot)
      ) {
        return prev;
      }

      return {
        ...safePrev,
        [todayKey]: nextRecord,
      };
    });
  }, [todayKey, checklist.items, categories, buildDayRecord, setRawHistory]);

  const toggleItemCompletion = useCallback(
    (itemId, dateKey = todayKey) => {
      setRawHistory((prev) => {
        const safePrev = sanitizeHistoryData(prev);
        const existing = safePrev[dateKey];
        const currentIds = new Set(existing?.completedIds || []);
        if (currentIds.has(itemId)) {
          currentIds.delete(itemId);
        } else {
          currentIds.add(itemId);
        }

        const updatedIds = [...currentIds];

        // If toggling a past date that has a snapshot, update snapshot cleanly
        if (dateKey !== todayKey && existing?.itemsSnapshot) {
          const snapshotItems = existing.itemsSnapshot.map((item) => ({
            ...item,
            completed: currentIds.has(item.id),
          }));
          const completedCount = snapshotItems.filter((i) => i.completed).length;
          const totalCount = snapshotItems.length;
          return {
            ...safePrev,
            [dateKey]: {
              ...existing,
              date: dateKey,
              completedIds: snapshotItems.filter((i) => i.completed).map((i) => i.id),
              totalCount,
              completedCount,
              percentage: totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100),
              itemsSnapshot: snapshotItems,
            },
          };
        }

        return {
          ...safePrev,
          [dateKey]: buildDayRecord(dateKey, checklist.items, categories, updatedIds),
        };
      });
    },
    [todayKey, checklist.items, categories, buildDayRecord, setRawHistory]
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

      setRawChecklist((prev) => {
        const safe = sanitizeChecklistData(prev, todayKey);
        return {
          ...safe,
          items: [...safe.items, newItem],
        };
      });

      return newItem;
    },
    [categories, todayKey, setRawChecklist]
  );

  const updateChecklistItem = useCallback(
    (itemId, updates) => {
      setRawChecklist((prev) => {
        const safe = sanitizeChecklistData(prev, todayKey);
        return {
          ...safe,
          items: safe.items.map((item) => {
            if (item.id !== itemId) return item;
            const nextRecurring =
              updates.recurring !== undefined ? Boolean(updates.recurring) : item.recurring;
            return {
              ...item,
              title:
                updates.title !== undefined
                  ? updates.title.trim().slice(0, 160) || item.title
                  : item.title,
              categoryId: updates.categoryId || item.categoryId,
              time: updates.time !== undefined ? updates.time : item.time,
              notes:
                updates.notes !== undefined
                  ? updates.notes.trim().slice(0, 300)
                  : item.notes,
              recurring: nextRecurring,
              targetDate: nextRecurring ? undefined : (item.targetDate || todayKey),
            };
          }),
        };
      });
    },
    [todayKey, setRawChecklist]
  );

  const deleteChecklistItem = useCallback(
    (itemId) => {
      setRawChecklist((prev) => {
        const safe = sanitizeChecklistData(prev, todayKey);
        return {
          ...safe,
          items: safe.items.filter((item) => item.id !== itemId),
        };
      });
    },
    [todayKey, setRawChecklist]
  );

  const moveChecklistItem = useCallback(
    (itemId, direction) => {
      setRawChecklist((prev) => {
        const safe = sanitizeChecklistData(prev, todayKey);
        const target = safe.items.find((i) => i.id === itemId);
        if (!target) return safe;
        const nextItems = moveItemInGroup(
          safe.items,
          itemId,
          direction,
          (item) => item.categoryId === target.categoryId
        );
        return { ...safe, items: nextItems };
      });
    },
    [todayKey, setRawChecklist]
  );

  const reorderChecklistItem = useCallback(
    (draggedId, targetId, targetCategoryId, position = 'before') => {
      setRawChecklist((prev) => {
        const safe = sanitizeChecklistData(prev, todayKey);
        const dragged = safe.items.find((i) => i.id === draggedId);
        if (!dragged) return safe;

        // If dropped onto a different category (with or without target item)
        const updatedItems = safe.items.map((item) =>
          item.id === draggedId ? { ...item, categoryId: targetCategoryId } : item
        );

        if (!targetId || draggedId === targetId) {
          if (dragged.categoryId === targetCategoryId) return safe;
          const withoutDragged = updatedItems.filter((i) => i.id !== draggedId);
          return { ...safe, items: [...withoutDragged, { ...dragged, categoryId: targetCategoryId }] };
        }

        return {
          ...safe,
          items: reorderList(updatedItems, draggedId, targetId, position),
        };
      });
    },
    [todayKey, setRawChecklist]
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
      setRawChecklist((prev) => {
        const safe = sanitizeChecklistData(prev, todayKey);
        return {
          ...safe,
          categories: [...safe.categories, newCategory],
        };
      });
      return newCategory;
    },
    [categories.length, todayKey, setRawChecklist]
  );

  const updateCategory = useCallback(
    (categoryId, name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      setRawChecklist((prev) => {
        const safe = sanitizeChecklistData(prev, todayKey);
        return {
          ...safe,
          categories: safe.categories.map((cat) =>
            cat.id === categoryId ? { ...cat, name: trimmed.slice(0, 60) } : cat
          ),
        };
      });
    },
    [todayKey, setRawChecklist]
  );

  const deleteCategory = useCallback(
    (categoryId) => {
      setRawChecklist((prev) => {
        const safe = sanitizeChecklistData(prev, todayKey);
        if (safe.categories.length <= 1) return safe;
        const remainingCategories = safe.categories
          .filter((cat) => cat.id !== categoryId)
          .map((cat, idx) => ({ ...cat, order: idx }));
        const remainingItems = safe.items.filter((item) => item.categoryId !== categoryId);
        return {
          categories: remainingCategories,
          items: remainingItems,
        };
      });
    },
    [todayKey, setRawChecklist]
  );

  const resetToDefaultChecklist = useCallback(() => {
    setRawChecklist(createDefaultChecklistData(todayKey));
  }, [todayKey, setRawChecklist]);

  const replaceChecklistAndHistory = useCallback(
    (nextChecklist, nextHistory) => {
      setRawChecklist(sanitizeChecklistData(nextChecklist, todayKey));
      setRawHistory(sanitizeHistoryData(nextHistory));
    },
    [todayKey, setRawChecklist, setRawHistory]
  );

  const clearChecklistData = useCallback(() => {
    const emptyChecklist = {
      categories: [{ id: 'cat-general', name: 'General', order: 0 }],
      items: [],
    };
    setRawChecklist(emptyChecklist);
    setRawHistory({});
  }, [setRawChecklist, setRawHistory]);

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

      // Fallback if older imported record lacks snapshot
      return buildDayRecord(dateKey, checklist.items, categories, existing.completedIds || []);
    },
    [todayKey, checklist.items, categories, todayCompletedIds, history, buildDayRecord]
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
