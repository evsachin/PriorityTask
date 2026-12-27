import {
  STORAGE_KEYS,
  LEGACY_KEYS,
  readStorage,
  readRawStorage,
  removeStorage,
} from '../utils/storage';
import {
  sanitizePriorityTasks,
  sanitizeChecklistData,
  sanitizeHistoryData,
} from '../utils/taskUtils';
import { getLocalDateKey } from '../utils/dateUtils';
import {
  upsertPriorityTasks,
  upsertChecklistCategories,
  upsertChecklistItems,
  upsertHistoryRecords,
  upsertUserSettings,
} from './database';

function normalizeKey(str) {
  return String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function taskFingerprint(task) {
  return `${normalizeKey(task.title)}|${task.category}|${task.createdAt || ''}`;
}

function itemFingerprint(item) {
  return `${item.categoryId}|${normalizeKey(item.title)}|${item.time || ''}|${item.recurring !== false}`;
}

/**
 * Inspect localStorage for any existing FocusFlow or legacy standalone data.
 * Does NOT modify or delete anything.
 */
export function getPendingLocalData() {
  const todayKey = getLocalDateKey();

  const rawTasks = readStorage(STORAGE_KEYS.PRIORITY_TASKS, null);
  const rawLegacyTasks = readStorage(LEGACY_KEYS.PRIORITY_TASKS, null);
  const tasks = sanitizePriorityTasks(
    Array.isArray(rawTasks) && rawTasks.length > 0
      ? rawTasks
      : Array.isArray(rawLegacyTasks)
        ? rawLegacyTasks
        : []
  );

  const rawChecklist = readStorage(STORAGE_KEYS.DAILY_CHECKLIST, null);
  const hasChecklist = Boolean(
    rawChecklist &&
      typeof rawChecklist === 'object' &&
      (Array.isArray(rawChecklist.categories) || Array.isArray(rawChecklist.items))
  );
  const checklist = hasChecklist ? sanitizeChecklistData(rawChecklist, todayKey) : null;

  const rawHistory = readStorage(STORAGE_KEYS.DAILY_HISTORY, null);
  const history = rawHistory && typeof rawHistory === 'object' ? sanitizeHistoryData(rawHistory) : {};

  const rawSettings = readStorage(STORAGE_KEYS.SETTINGS, null);
  const rawTheme = readRawStorage(STORAGE_KEYS.THEME, null) ?? readRawStorage(LEGACY_KEYS.THEME, null);
  const hasTheme = rawTheme === 'light' || rawTheme === 'dark';
  const hasSettings = Boolean(rawSettings && typeof rawSettings === 'object');

  const hasAnyKeys = [
    ...Object.values(STORAGE_KEYS),
    ...Object.values(LEGACY_KEYS),
  ].some((key) => {
    try {
      return window.localStorage.getItem(key) !== null;
    } catch {
      return false;
    }
  });

  const hasData =
    tasks.length > 0 ||
    hasChecklist ||
    Object.keys(history).length > 0 ||
    hasTheme ||
    hasSettings;

  return {
    hasData,
    hasAnyKeys,
    tasks,
    checklist,
    history,
    theme: hasTheme ? rawTheme : null,
    settings: hasSettings ? rawSettings : null,
  };
}

/**
 * Safely merge and migrate localStorage data into Supabase without duplicates.
 * Throws on any Supabase write error so caller knows NOT to clear localStorage.
 */
export async function migrateLocalDataToSupabase(userId, existingCloudData) {
  const local = getPendingLocalData();
  const todayKey = getLocalDateKey();

  if (!local.hasData && !local.hasAnyKeys) {
    return {
      migrated: false,
      hadLocalChecklist: false,
      counts: { tasks: 0, categories: 0, items: 0, historyDays: 0 },
      mergedData: existingCloudData,
    };
  }

  /* --- 1. Deduplicate & merge Priority Tasks --- */
  const cloudTasks = [...(existingCloudData.tasks || [])];
  const seenTaskIds = new Set(cloudTasks.map((t) => t.id));
  const seenTaskPrints = new Set(cloudTasks.map(taskFingerprint));
  const tasksToInsert = [];

  for (const task of local.tasks) {
    const print = taskFingerprint(task);
    if (seenTaskIds.has(task.id) || seenTaskPrints.has(print)) {
      continue;
    }
    seenTaskIds.add(task.id);
    seenTaskPrints.add(print);
    tasksToInsert.push(task);
  }

  const mergedTasks = [...cloudTasks, ...tasksToInsert];
  if (tasksToInsert.length > 0) {
    await upsertPriorityTasks(userId, tasksToInsert, cloudTasks.length);
  }

  /* --- 2. Deduplicate & merge Checklist Categories --- */
  const cloudCategories = [...(existingCloudData.categories || [])];
  const seenCatIds = new Set(cloudCategories.map((c) => c.id));
  const catNameToId = new Map();
  cloudCategories.forEach((c) => catNameToId.set(normalizeKey(c.name), c.id));

  const categoryIdMap = new Map(); // local categoryId -> resolved cloud categoryId
  const categoriesToInsert = [];

  if (local.checklist) {
    for (const cat of local.checklist.categories) {
      const normalized = normalizeKey(cat.name);
      if (seenCatIds.has(cat.id)) {
        categoryIdMap.set(cat.id, cat.id);
      } else if (catNameToId.has(normalized)) {
        categoryIdMap.set(cat.id, catNameToId.get(normalized));
      } else {
        seenCatIds.add(cat.id);
        catNameToId.set(normalized, cat.id);
        categoryIdMap.set(cat.id, cat.id);
        categoriesToInsert.push({
          ...cat,
          order: cloudCategories.length + categoriesToInsert.length,
        });
      }
    }
  }

  const mergedCategories = [...cloudCategories, ...categoriesToInsert];
  if (categoriesToInsert.length > 0) {
    await upsertChecklistCategories(userId, categoriesToInsert);
  }

  /* --- 3. Deduplicate & merge Checklist Items --- */
  const cloudItems = [...(existingCloudData.items || [])];
  const seenItemIds = new Set(cloudItems.map((i) => i.id));
  const seenItemPrints = new Set(cloudItems.map(itemFingerprint));
  const itemsToInsert = [];

  if (local.checklist) {
    for (const item of local.checklist.items) {
      const mappedCategoryId = categoryIdMap.get(item.categoryId) || mergedCategories[0]?.id;
      if (!mappedCategoryId) continue;

      const candidate = { ...item, categoryId: mappedCategoryId };
      const print = itemFingerprint(candidate);
      if (seenItemIds.has(candidate.id) || seenItemPrints.has(print)) {
        continue;
      }
      seenItemIds.add(candidate.id);
      seenItemPrints.add(print);
      itemsToInsert.push(candidate);
    }
  }

  const mergedItems = [...cloudItems, ...itemsToInsert];
  if (itemsToInsert.length > 0) {
    await upsertChecklistItems(userId, itemsToInsert, todayKey, cloudItems.length);
  }

  /* --- 4. Merge Checklist History (per date, unioning completed IDs) --- */
  const mergedHistory = { ...(existingCloudData.history || {}) };
  const historyToUpsert = {};

  for (const [dateKey, localRec] of Object.entries(local.history)) {
    const cloudRec = mergedHistory[dateKey];
    if (!cloudRec) {
      historyToUpsert[dateKey] = localRec;
      mergedHistory[dateKey] = localRec;
      continue;
    }

    const unionCompleted = [...new Set([...(cloudRec.completedIds || []), ...(localRec.completedIds || [])])];
    const hasNewCompletions = unionCompleted.length !== (cloudRec.completedIds || []).length;
    if (!hasNewCompletions) {
      continue;
    }

    const snapshot = cloudRec.itemsSnapshot || localRec.itemsSnapshot || null;
    const completedSet = new Set(unionCompleted);
    const updatedSnapshot = snapshot
      ? snapshot.map((entry) => ({
          ...entry,
          completed: completedSet.has(entry.id),
        }))
      : null;

    const totalCount = updatedSnapshot ? updatedSnapshot.length : Math.max(cloudRec.totalCount || 0, localRec.totalCount || 0);
    const completedCount = updatedSnapshot
      ? updatedSnapshot.filter((e) => e.completed).length
      : unionCompleted.length;
    const percentage = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

    const mergedRec = {
      ...cloudRec,
      date: dateKey,
      completedIds: unionCompleted,
      totalCount,
      completedCount,
      percentage,
      ...(updatedSnapshot ? { itemsSnapshot: updatedSnapshot } : {}),
    };
    historyToUpsert[dateKey] = mergedRec;
    mergedHistory[dateKey] = mergedRec;
  }

  if (Object.keys(historyToUpsert).length > 0) {
    await upsertHistoryRecords(userId, historyToUpsert);
  }

  /* --- 5. Migrate Settings only if user has no cloud settings yet --- */
  let mergedSettings = existingCloudData.settings;
  let hasSettingsRow = existingCloudData.hasSettingsRow;
  if (!hasSettingsRow && (local.theme || local.settings)) {
    const nextSettings = {
      theme: local.theme === 'light' ? 'light' : 'dark',
      sidebarCollapsed: Boolean(local.settings?.sidebarCollapsed),
    };
    await upsertUserSettings(userId, nextSettings);
    mergedSettings = nextSettings;
    hasSettingsRow = true;
  }

  // Only reached when ALL Supabase writes above succeeded with zero errors
  clearMigratedLocalData();

  const migratedCounts = {
    tasks: tasksToInsert.length,
    categories: categoriesToInsert.length,
    items: itemsToInsert.length,
    historyDays: Object.keys(historyToUpsert).length,
  };

  return {
    migrated:
      migratedCounts.tasks > 0 ||
      migratedCounts.categories > 0 ||
      migratedCounts.items > 0 ||
      migratedCounts.historyDays > 0,
    hadLocalChecklist: Boolean(local.checklist),
    counts: migratedCounts,
    mergedData: {
      tasks: mergedTasks,
      categories: mergedCategories,
      items: mergedItems,
      history: mergedHistory,
      settings: mergedSettings,
      hasSettingsRow,
    },
  };
}

/**
 * Remove all migrated FocusFlow and legacy keys from localStorage.
 * Leaves Supabase auth session keys untouched.
 */
export function clearMigratedLocalData() {
  Object.values(STORAGE_KEYS).forEach((key) => removeStorage(key));
  Object.values(LEGACY_KEYS).forEach((key) => removeStorage(key));
}
