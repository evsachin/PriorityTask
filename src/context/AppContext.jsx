import {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from 'react';
import { useAuth } from './AuthContext';
import { useTheme } from '../hooks/useTheme';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useDailyChecklist } from '../hooks/useDailyChecklist';
import { supabase, formatSupabaseError } from '../lib/supabase';
import {
  fetchAllUserData,
  insertPriorityTask,
  updatePriorityTask,
  deletePriorityTask,
  upsertPriorityTasks,
  replacePriorityTasks,
  insertChecklistCategory,
  updateChecklistCategory,
  deleteChecklistCategory,
  upsertChecklistCategories,
  insertChecklistItem,
  updateChecklistItem as dbUpdateChecklistItem,
  deleteChecklistItem as dbDeleteChecklistItem,
  upsertChecklistItems,
  replaceChecklistData,
  upsertHistoryRecord,
  replaceHistoryRecords,
  upsertUserSettings,
  clearAllUserCloudData,
} from '../services/database';
import {
  getPendingLocalData,
  migrateLocalDataToSupabase,
} from '../services/migration';
import {
  STORAGE_KEYS,
  buildExportPayload,
} from '../utils/storage';
import {
  createId,
  createDefaultChecklistData,
  sanitizePriorityTasks,
  sanitizeChecklistData,
  sanitizeHistoryData,
  reorderList,
  moveItemInGroup,
} from '../utils/taskUtils';
import { getLocalDateKey } from '../utils/dateUtils';

const DEFAULT_SETTINGS = {
  sidebarCollapsed: false,
};

const EMPTY_CHECKLIST = {
  categories: [{ id: 'cat-general', name: 'General', order: 0 }],
  items: [],
};

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const isOnline = useOnlineStatus();
  const { theme, setTheme: setLocalTheme } = useTheme();

  const [rawTasks, setRawTasks] = useState([]);
  const [rawChecklist, setRawChecklist] = useState(EMPTY_CHECKLIST);
  const [rawHistory, setRawHistory] = useState({});
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  const [isHydrated, setIsHydrated] = useState(false);
  const [syncState, setSyncState] = useState('idle'); // 'idle' | 'loading' | 'migrating' | 'syncing' | 'error'
  const [syncError, setSyncError] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [migrationMessage, setMigrationMessage] = useState(null);

  const tasksRef = useRef(rawTasks);
  const checklistRef = useRef(rawChecklist);
  const historyRef = useRef(rawHistory);
  const settingsRef = useRef(settings);
  const themeRef = useRef(theme);
  const userIdRef = useRef(userId);
  const isOnlineRef = useRef(isOnline);

  const mutatingCountRef = useRef(0);
  const pendingRefreshRef = useRef(false);
  const loadInFlightRef = useRef(false);
  const realtimeTimerRef = useRef(null);

  useEffect(() => { tasksRef.current = rawTasks; }, [rawTasks]);
  useEffect(() => { checklistRef.current = rawChecklist; }, [rawChecklist]);
  useEffect(() => { historyRef.current = rawHistory; }, [rawHistory]);
  useEffect(() => { settingsRef.current = settings; }, [settings]);
  useEffect(() => { themeRef.current = theme; }, [theme]);
  useEffect(() => { userIdRef.current = userId; }, [userId]);
  useEffect(() => { isOnlineRef.current = isOnline; }, [isOnline]);

  const applyCloudSnapshot = useCallback(
    (data) => {
      const todayKey = getLocalDateKey();
      setRawTasks(sanitizePriorityTasks(data.tasks));
      if (data.categories && data.categories.length > 0) {
        setRawChecklist(
          sanitizeChecklistData({ categories: data.categories, items: data.items || [] }, todayKey)
        );
      } else {
        setRawChecklist(EMPTY_CHECKLIST);
      }
      setRawHistory(sanitizeHistoryData(data.history || {}));
      if (data.settings) {
        setSettings({
          ...DEFAULT_SETTINGS,
          sidebarCollapsed: Boolean(data.settings.sidebarCollapsed),
        });
        setLocalTheme(data.settings.theme === 'light' ? 'light' : 'dark');
      }
    },
    [setLocalTheme]
  );

  /* --- Initial Cloud Load + Duplicate-Safe LocalStorage Migration --- */
  const loadAndMigrate = useCallback(
    async ({ silent = false } = {}) => {
      const uid = userIdRef.current;
      if (!uid || !supabase || loadInFlightRef.current) return;

      if (!navigator.onLine) {
        if (!silent) {
          setSyncState('error');
          setSyncError('You are offline. Connect to the internet to load your cloud tasks.');
        }
        return;
      }

      loadInFlightRef.current = true;
      if (!silent) {
        setSyncState('loading');
        setSyncError(null);
      }

      try {
        let cloudData = await fetchAllUserData(uid);
        if (userIdRef.current !== uid) return;

        const pendingLocal = getPendingLocalData();
        let hadLocalChecklist = false;

        if (pendingLocal.hasData || pendingLocal.hasAnyKeys) {
          setSyncState('migrating');
          const migrationResult = await migrateLocalDataToSupabase(uid, cloudData);
          if (userIdRef.current !== uid) return;

          cloudData = migrationResult.mergedData;
          hadLocalChecklist = migrationResult.hadLocalChecklist;

          if (migrationResult.migrated) {
            const parts = [];
            if (migrationResult.counts.tasks > 0) {
              parts.push(`${migrationResult.counts.tasks} priority task${migrationResult.counts.tasks === 1 ? '' : 's'}`);
            }
            if (migrationResult.counts.items > 0) {
              parts.push(`${migrationResult.counts.items} checklist item${migrationResult.counts.items === 1 ? '' : 's'}`);
            }
            if (migrationResult.counts.historyDays > 0) {
              parts.push(`${migrationResult.counts.historyDays} history day${migrationResult.counts.historyDays === 1 ? '' : 's'}`);
            }
            setMigrationMessage(
              parts.length > 0
                ? `Migrated ${parts.join(', ')} from this browser to Supabase.`
                : 'Local browser data synced and cleaned up.'
            );
          }
        }

        // Seed starter daily checklist ONLY for brand-new users with no categories and no local checklist
        if (cloudData.categories.length === 0 && !hadLocalChecklist) {
          const todayKey = getLocalDateKey();
          const defaults = createDefaultChecklistData(todayKey);
          await upsertChecklistCategories(uid, defaults.categories);
          await upsertChecklistItems(uid, defaults.items, todayKey, 0);
          if (userIdRef.current !== uid) return;
          cloudData = {
            ...cloudData,
            categories: defaults.categories,
            items: defaults.items,
          };
        }

        applyCloudSnapshot(cloudData);
        setIsHydrated(true);
        setSyncState('idle');
        setSyncError(null);
        setLastSyncedAt(new Date());
      } catch (err) {
        if (userIdRef.current !== uid) return;
        setSyncState('error');
        setSyncError(formatSupabaseError(err, 'Failed to sync your data with Supabase.'));
      } finally {
        loadInFlightRef.current = false;
      }
    },
    [applyCloudSnapshot]
  );

  // Reset state on sign-out; load & migrate on sign-in
  useEffect(() => {
    if (!userId) {
      setIsHydrated(false);
      setRawTasks([]);
      setRawChecklist(EMPTY_CHECKLIST);
      setRawHistory({});
      setSettings(DEFAULT_SETTINGS);
      setSyncState('idle');
      setSyncError(null);
      setLastSyncedAt(null);
      setMigrationMessage(null);
      return;
    }

    loadAndMigrate({ silent: false });
  }, [userId, loadAndMigrate]);

  /* --- Helper for Optimistic Mutations with Rollback & Sync Status --- */
  const runMutation = useCallback(
    async (operation, { rollback, errorMessage } = {}) => {
      const uid = userIdRef.current;
      if (!uid) return false;

      if (!isOnlineRef.current) {
        rollback?.();
        setSyncState('error');
        setSyncError('You are offline. Changes could not be saved to Supabase.');
        return false;
      }

      mutatingCountRef.current += 1;
      setSyncState((prev) => (prev === 'migrating' ? prev : 'syncing'));
      setSyncError(null);

      try {
        await operation(uid);
        if (userIdRef.current === uid) {
          setLastSyncedAt(new Date());
          setSyncState((prev) => (prev === 'syncing' ? 'idle' : prev));
        }
        return true;
      } catch (err) {
        rollback?.();
        if (userIdRef.current === uid) {
          setSyncState('error');
          setSyncError(formatSupabaseError(err, errorMessage || 'Failed to save changes to Supabase.'));
        }
        return false;
      } finally {
        mutatingCountRef.current = Math.max(0, mutatingCountRef.current - 1);
        if (mutatingCountRef.current === 0 && pendingRefreshRef.current) {
          pendingRefreshRef.current = false;
          loadAndMigrate({ silent: true });
        }
      }
    },
    [loadAndMigrate]
  );

  /* --- Realtime Cross-Device Sync + Window Focus / Online Refresh --- */
  useEffect(() => {
    if (!userId || !supabase) return undefined;

    const scheduleRefresh = () => {
      if (mutatingCountRef.current > 0) {
        pendingRefreshRef.current = true;
        return;
      }
      if (realtimeTimerRef.current) {
        window.clearTimeout(realtimeTimerRef.current);
      }
      realtimeTimerRef.current = window.setTimeout(() => {
        if (mutatingCountRef.current > 0) {
          pendingRefreshRef.current = true;
          return;
        }
        loadAndMigrate({ silent: true });
      }, 300);
    };

    const channel = supabase
      .channel(`focusflow-sync-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'priority_tasks', filter: `user_id=eq.${userId}` },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'checklist_categories', filter: `user_id=eq.${userId}` },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'checklist_items', filter: `user_id=eq.${userId}` },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'checklist_history', filter: `user_id=eq.${userId}` },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_settings', filter: `user_id=eq.${userId}` },
        scheduleRefresh
      )
      .subscribe();

    const handleOnline = () => loadAndMigrate({ silent: true });
    const handleFocus = () => {
      if (navigator.onLine) loadAndMigrate({ silent: true });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('focus', handleFocus);

    return () => {
      if (realtimeTimerRef.current) {
        window.clearTimeout(realtimeTimerRef.current);
      }
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('focus', handleFocus);
      supabase.removeChannel(channel);
    };
  }, [userId, loadAndMigrate]);

  /* --- Theme & Settings Sync --- */
  const setTheme = useCallback(
    (nextTheme) => {
      const normalized = nextTheme === 'light' ? 'light' : 'dark';
      const prevTheme = themeRef.current;
      setLocalTheme(normalized);

      if (userIdRef.current) {
        runMutation(
          (uid) =>
            upsertUserSettings(uid, {
              theme: normalized,
              sidebarCollapsed: Boolean(settingsRef.current.sidebarCollapsed),
            }),
          {
            rollback: () => setLocalTheme(prevTheme),
            errorMessage: 'Could not save theme preference.',
          }
        );
      }
    },
    [setLocalTheme, runMutation]
  );

  const toggleTheme = useCallback(() => {
    setTheme(themeRef.current === 'dark' ? 'light' : 'dark');
  }, [setTheme]);

  const toggleSidebarCollapsed = useCallback(() => {
    const prevSettings = settingsRef.current;
    const nextSettings = {
      ...DEFAULT_SETTINGS,
      ...prevSettings,
      sidebarCollapsed: !prevSettings?.sidebarCollapsed,
    };
    setSettings(nextSettings);

    if (userIdRef.current) {
      runMutation(
        (uid) =>
          upsertUserSettings(uid, {
            theme: themeRef.current,
            sidebarCollapsed: Boolean(nextSettings.sidebarCollapsed),
          }),
        {
          rollback: () => setSettings(prevSettings),
          errorMessage: 'Could not save sidebar preference.',
        }
      );
    }
  }, [runMutation]);

  /* --- Checklist Cloud Callbacks --- */
  const handleAddCategory = useCallback(
    (newCategory) => {
      const prevChecklist = checklistRef.current;
      setRawChecklist({
        ...prevChecklist,
        categories: [...prevChecklist.categories, newCategory],
      });
      runMutation((uid) => insertChecklistCategory(uid, newCategory, newCategory.order), {
        rollback: () => setRawChecklist(prevChecklist),
        errorMessage: 'Could not create checklist category.',
      });
    },
    [runMutation]
  );

  const handleUpdateCategory = useCallback(
    (categoryId, name) => {
      const prevChecklist = checklistRef.current;
      setRawChecklist({
        ...prevChecklist,
        categories: prevChecklist.categories.map((cat) =>
          cat.id === categoryId ? { ...cat, name } : cat
        ),
      });
      runMutation((uid) => updateChecklistCategory(uid, categoryId, name), {
        rollback: () => setRawChecklist(prevChecklist),
        errorMessage: 'Could not rename checklist category.',
      });
    },
    [runMutation]
  );

  const handleDeleteCategory = useCallback(
    (categoryId, remainingCategories, remainingItems) => {
      const prevChecklist = checklistRef.current;
      setRawChecklist({
        categories: remainingCategories,
        items: remainingItems,
      });
      runMutation(
        async (uid) => {
          await deleteChecklistCategory(uid, categoryId);
          if (remainingCategories.length > 0) {
            await upsertChecklistCategories(uid, remainingCategories);
          }
        },
        {
          rollback: () => setRawChecklist(prevChecklist),
          errorMessage: 'Could not delete checklist category.',
        }
      );
    },
    [runMutation]
  );

  const handleAddChecklistItem = useCallback(
    (newItem, todayKey) => {
      const prevChecklist = checklistRef.current;
      const nextItems = [...prevChecklist.items, newItem];
      setRawChecklist({ ...prevChecklist, items: nextItems });
      runMutation((uid) => insertChecklistItem(uid, newItem, nextItems.length - 1, todayKey), {
        rollback: () => setRawChecklist(prevChecklist),
        errorMessage: 'Could not add checklist item.',
      });
    },
    [runMutation]
  );

  const handleUpdateChecklistItem = useCallback(
    (nextItem, todayKey) => {
      const prevChecklist = checklistRef.current;
      setRawChecklist({
        ...prevChecklist,
        items: prevChecklist.items.map((item) =>
          item.id === nextItem.id ? nextItem : item
        ),
      });
      runMutation((uid) => dbUpdateChecklistItem(uid, nextItem, todayKey), {
        rollback: () => setRawChecklist(prevChecklist),
        errorMessage: 'Could not update checklist item.',
      });
    },
    [runMutation]
  );

  const handleDeleteChecklistItem = useCallback(
    (itemId) => {
      const prevChecklist = checklistRef.current;
      setRawChecklist({
        ...prevChecklist,
        items: prevChecklist.items.filter((item) => item.id !== itemId),
      });
      runMutation((uid) => dbDeleteChecklistItem(uid, itemId), {
        rollback: () => setRawChecklist(prevChecklist),
        errorMessage: 'Could not delete checklist item.',
      });
    },
    [runMutation]
  );

  const handleSyncItemsOrder = useCallback(
    (nextItems, todayKey) => {
      const prevChecklist = checklistRef.current;
      setRawChecklist({ ...prevChecklist, items: nextItems });
      runMutation((uid) => upsertChecklistItems(uid, nextItems, todayKey, 0), {
        rollback: () => setRawChecklist(prevChecklist),
        errorMessage: 'Could not reorder checklist items.',
      });
    },
    [runMutation]
  );

  const handleToggleCompletion = useCallback(
    (dateKey, nextRecord) => {
      const prevHistory = historyRef.current;
      setRawHistory({ ...prevHistory, [dateKey]: nextRecord });
      runMutation((uid) => upsertHistoryRecord(uid, dateKey, nextRecord), {
        rollback: () => setRawHistory(prevHistory),
        errorMessage: 'Could not update checklist completion.',
      });
    },
    [runMutation]
  );

  const handleUpsertTodayHistory = useCallback(
    (dateKey, nextRecord) => {
      const prevHistory = historyRef.current;
      setRawHistory({ ...prevHistory, [dateKey]: nextRecord });
      runMutation((uid) => upsertHistoryRecord(uid, dateKey, nextRecord), {
        rollback: () => setRawHistory(prevHistory),
        errorMessage: 'Could not sync daily checklist history.',
      });
    },
    [runMutation]
  );

  const handleResetToDefaultChecklist = useCallback(
    (defaults, todayKey) => {
      const prevChecklist = checklistRef.current;
      setRawChecklist(defaults);
      runMutation(
        (uid) => replaceChecklistData(uid, defaults.categories, defaults.items, todayKey),
        {
          rollback: () => setRawChecklist(prevChecklist),
          errorMessage: 'Could not load sample routine.',
        }
      );
    },
    [runMutation]
  );

  const handleReplaceChecklistAndHistory = useCallback(
    async (nextChecklist, nextHistory, todayKey) => {
      const prevChecklist = checklistRef.current;
      const prevHistory = historyRef.current;
      setRawChecklist(nextChecklist);
      setRawHistory(nextHistory);
      return runMutation(
        async (uid) => {
          await replaceChecklistData(uid, nextChecklist.categories, nextChecklist.items, todayKey);
          await replaceHistoryRecords(uid, nextHistory);
        },
        {
          rollback: () => {
            setRawChecklist(prevChecklist);
            setRawHistory(prevHistory);
          },
          errorMessage: 'Could not import checklist data.',
        }
      );
    },
    [runMutation]
  );

  const handleClearChecklist = useCallback(() => {
    setRawChecklist(EMPTY_CHECKLIST);
    setRawHistory({});
  }, []);

  const checklistState = useDailyChecklist({
    checklistData: rawChecklist,
    historyData: rawHistory,
    isHydrated,
    onAddCategory: handleAddCategory,
    onUpdateCategory: handleUpdateCategory,
    onDeleteCategory: handleDeleteCategory,
    onAddItem: handleAddChecklistItem,
    onUpdateItem: handleUpdateChecklistItem,
    onDeleteItem: handleDeleteChecklistItem,
    onSyncItemsOrder: handleSyncItemsOrder,
    onToggleCompletion: handleToggleCompletion,
    onUpsertTodayHistory: handleUpsertTodayHistory,
    onResetToDefault: handleResetToDefaultChecklist,
    onReplaceChecklistAndHistory: handleReplaceChecklistAndHistory,
    onClearChecklist: handleClearChecklist,
  });

  /* --- Priority Tasks Derived Data --- */
  const tasks = useMemo(() => sanitizePriorityTasks(rawTasks), [rawTasks]);

  const importantTasks = useMemo(
    () => tasks.filter((task) => task.category === 'important'),
    [tasks]
  );

  const unimportantTasks = useMemo(
    () => tasks.filter((task) => task.category === 'unimportant'),
    [tasks]
  );

  const priorityStats = useMemo(() => {
    const importantRemaining = importantTasks.filter((t) => !t.completed).length;
    const unimportantRemaining = unimportantTasks.filter((t) => !t.completed).length;
    const totalCompleted = tasks.filter((t) => t.completed).length;
    return {
      total: tasks.length,
      importantTotal: importantTasks.length,
      unimportantTotal: unimportantTasks.length,
      importantRemaining,
      unimportantRemaining,
      totalCompleted,
    };
  }, [tasks, importantTasks, unimportantTasks]);

  /* --- Priority Tasks CRUD & Drag/Reorder --- */
  const addTask = useCallback(
    (title, category = 'important') => {
      const trimmed = title.trim();
      if (!trimmed) return null;

      const prevTasks = sanitizePriorityTasks(tasksRef.current);
      const newTask = {
        id: createId('task'),
        title: trimmed.slice(0, 200),
        category: category === 'unimportant' ? 'unimportant' : 'important',
        completed: false,
        createdAt: new Date().toISOString(),
      };
      const nextTasks = [...prevTasks, newTask];
      setRawTasks(nextTasks);

      runMutation((uid) => insertPriorityTask(uid, newTask, nextTasks.length - 1), {
        rollback: () => setRawTasks(prevTasks),
        errorMessage: 'Could not add task.',
      });

      return newTask;
    },
    [runMutation]
  );

  const toggleTask = useCallback(
    (id) => {
      const prevTasks = sanitizePriorityTasks(tasksRef.current);
      const target = prevTasks.find((t) => t.id === id);
      if (!target) return;

      const nextCompleted = !target.completed;
      setRawTasks(
        prevTasks.map((task) =>
          task.id === id ? { ...task, completed: nextCompleted } : task
        )
      );

      runMutation((uid) => updatePriorityTask(uid, id, { completed: nextCompleted }), {
        rollback: () => setRawTasks(prevTasks),
        errorMessage: 'Could not update task status.',
      });
    },
    [runMutation]
  );

  const updateTaskTitle = useCallback(
    (id, newTitle) => {
      const trimmed = newTitle.trim();
      if (!trimmed) return;

      const prevTasks = sanitizePriorityTasks(tasksRef.current);
      const safeTitle = trimmed.slice(0, 200);
      setRawTasks(
        prevTasks.map((task) =>
          task.id === id ? { ...task, title: safeTitle } : task
        )
      );

      runMutation((uid) => updatePriorityTask(uid, id, { title: safeTitle }), {
        rollback: () => setRawTasks(prevTasks),
        errorMessage: 'Could not edit task title.',
      });
    },
    [runMutation]
  );

  const deleteTask = useCallback(
    (id) => {
      const prevTasks = sanitizePriorityTasks(tasksRef.current);
      setRawTasks(prevTasks.filter((task) => task.id !== id));

      runMutation((uid) => deletePriorityTask(uid, id), {
        rollback: () => setRawTasks(prevTasks),
        errorMessage: 'Could not delete task.',
      });
    },
    [runMutation]
  );

  const moveTaskToCategory = useCallback(
    (id, targetCategory, targetTaskId = null, position = 'before') => {
      const safeCategory = targetCategory === 'unimportant' ? 'unimportant' : 'important';
      const prevTasks = sanitizePriorityTasks(tasksRef.current);
      const dragged = prevTasks.find((t) => t.id === id);
      if (!dragged) return;

      const updated = prevTasks.map((t) =>
        t.id === id ? { ...t, category: safeCategory } : t
      );

      let nextTasks;
      if (targetTaskId && targetTaskId !== id) {
        nextTasks = reorderList(updated, id, targetTaskId, position);
      } else {
        const others = updated.filter((t) => t.id !== id);
        nextTasks = [...others, { ...dragged, category: safeCategory }];
      }

      setRawTasks(nextTasks);

      runMutation((uid) => upsertPriorityTasks(uid, nextTasks, 0), {
        rollback: () => setRawTasks(prevTasks),
        errorMessage: 'Could not move or reorder task.',
      });
    },
    [runMutation]
  );

  const stepTaskInCategory = useCallback(
    (id, direction) => {
      const prevTasks = sanitizePriorityTasks(tasksRef.current);
      const target = prevTasks.find((t) => t.id === id);
      if (!target) return;

      const nextTasks = moveItemInGroup(
        prevTasks,
        id,
        direction,
        (task) => task.category === target.category
      );
      if (nextTasks === prevTasks) return;

      setRawTasks(nextTasks);

      runMutation((uid) => upsertPriorityTasks(uid, nextTasks, 0), {
        rollback: () => setRawTasks(prevTasks),
        errorMessage: 'Could not reorder task.',
      });
    },
    [runMutation]
  );

  /* --- Data Export / Import / Reset (Cloud-backed) --- */
  const exportData = useCallback(
    () =>
      buildExportPayload({
        theme: themeRef.current,
        tasks: sanitizePriorityTasks(tasksRef.current),
        checklist: checklistRef.current,
        history: historyRef.current,
        settings: settingsRef.current,
      }),
    []
  );

  const importData = useCallback(
    async (jsonObject) => {
      if (!jsonObject || typeof jsonObject !== 'object') {
        throw new Error('Invalid JSON file format.');
      }

      const payload =
        jsonObject.data && typeof jsonObject.data === 'object'
          ? jsonObject.data
          : jsonObject;

      const hasKnownKey =
        STORAGE_KEYS.PRIORITY_TASKS in payload ||
        STORAGE_KEYS.DAILY_CHECKLIST in payload ||
        STORAGE_KEYS.DAILY_HISTORY in payload ||
        STORAGE_KEYS.THEME in payload ||
        STORAGE_KEYS.SETTINGS in payload;

      if (!hasKnownKey) {
        throw new Error('No FocusFlow data found in this JSON file.');
      }

      if (!isOnlineRef.current) {
        throw new Error('You must be online to import a backup into Supabase.');
      }

      const todayKey = getLocalDateKey();
      const nextTheme =
        STORAGE_KEYS.THEME in payload
          ? payload[STORAGE_KEYS.THEME] === 'light'
            ? 'light'
            : 'dark'
          : themeRef.current;

      const nextSettings =
        STORAGE_KEYS.SETTINGS in payload &&
        payload[STORAGE_KEYS.SETTINGS] &&
        typeof payload[STORAGE_KEYS.SETTINGS] === 'object'
          ? { ...DEFAULT_SETTINGS, ...payload[STORAGE_KEYS.SETTINGS] }
          : settingsRef.current;

      const nextTasks =
        STORAGE_KEYS.PRIORITY_TASKS in payload
          ? sanitizePriorityTasks(payload[STORAGE_KEYS.PRIORITY_TASKS])
          : tasksRef.current;

      const shouldImportChecklist =
        STORAGE_KEYS.DAILY_CHECKLIST in payload || STORAGE_KEYS.DAILY_HISTORY in payload;
      const nextChecklist = shouldImportChecklist
        ? sanitizeChecklistData(
            payload[STORAGE_KEYS.DAILY_CHECKLIST] ?? checklistRef.current,
            todayKey
          )
        : checklistRef.current;
      const nextHistory = shouldImportChecklist
        ? sanitizeHistoryData(payload[STORAGE_KEYS.DAILY_HISTORY] ?? historyRef.current)
        : historyRef.current;

      const ok = await runMutation(
        async (uid) => {
          if (STORAGE_KEYS.PRIORITY_TASKS in payload) {
            await replacePriorityTasks(uid, nextTasks);
          }
          if (shouldImportChecklist) {
            await replaceChecklistData(uid, nextChecklist.categories, nextChecklist.items, todayKey);
            await replaceHistoryRecords(uid, nextHistory);
          }
          if (STORAGE_KEYS.THEME in payload || STORAGE_KEYS.SETTINGS in payload) {
            await upsertUserSettings(uid, {
              theme: nextTheme,
              sidebarCollapsed: Boolean(nextSettings.sidebarCollapsed),
            });
          }
        },
        { errorMessage: 'Failed to import backup into Supabase.' }
      );

      if (!ok) {
        throw new Error('Failed to import backup into Supabase.');
      }

      setLocalTheme(nextTheme);
      setSettings(nextSettings);
      setRawTasks(nextTasks);
      if (shouldImportChecklist) {
        setRawChecklist(nextChecklist);
        setRawHistory(nextHistory);
      }
    },
    [runMutation, setLocalTheme]
  );

  const clearAllData = useCallback(async () => {
    const uid = userIdRef.current;
    if (!uid) return;
    if (!isOnlineRef.current) {
      throw new Error('You must be online to clear your cloud data.');
    }

    const ok = await runMutation((id) => clearAllUserCloudData(id), {
      errorMessage: 'Could not clear cloud data.',
    });

    if (!ok) {
      throw new Error('Could not clear cloud data.');
    }

    setRawTasks([]);
    checklistState.clearChecklistData();
    setLocalTheme('dark');
    setSettings(DEFAULT_SETTINGS);
  }, [checklistState, setLocalTheme, runMutation]);

  const retrySync = useCallback(() => loadAndMigrate({ silent: false }), [loadAndMigrate]);
  const dismissSyncError = useCallback(() => setSyncError(null), []);
  const dismissMigrationMessage = useCallback(() => setMigrationMessage(null), []);

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      settings: { ...DEFAULT_SETTINGS, ...(settings || {}) },
      toggleSidebarCollapsed,
      tasks,
      importantTasks,
      unimportantTasks,
      priorityStats,
      addTask,
      toggleTask,
      updateTaskTitle,
      deleteTask,
      moveTaskToCategory,
      stepTaskInCategory,
      checklist: checklistState,
      exportData,
      importData,
      clearAllData,
      // Cloud sync metadata
      isOnline,
      isHydrated,
      syncState,
      syncError,
      lastSyncedAt,
      migrationMessage,
      retrySync,
      dismissSyncError,
      dismissMigrationMessage,
    }),
    [
      theme,
      setTheme,
      toggleTheme,
      settings,
      toggleSidebarCollapsed,
      tasks,
      importantTasks,
      unimportantTasks,
      priorityStats,
      addTask,
      toggleTask,
      updateTaskTitle,
      deleteTask,
      moveTaskToCategory,
      stepTaskInCategory,
      checklistState,
      exportData,
      importData,
      clearAllData,
      isOnline,
      isHydrated,
      syncState,
      syncError,
      lastSyncedAt,
      migrationMessage,
      retrySync,
      dismissSyncError,
      dismissMigrationMessage,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
