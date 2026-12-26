import { createContext, useContext, useMemo, useCallback } from 'react';
import { useTheme } from '../hooks/useTheme';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useDailyChecklist } from '../hooks/useDailyChecklist';
import {
  STORAGE_KEYS,
  clearAllFocusFlowData,
  buildExportPayload,
} from '../utils/storage';
import {
  createId,
  sanitizePriorityTasks,
  reorderList,
  moveItemInGroup,
} from '../utils/taskUtils';

const DEFAULT_SETTINGS = {
  sidebarCollapsed: false,
};

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const { theme, setTheme, toggleTheme } = useTheme();

  const [rawTasks, setRawTasks] = useLocalStorage(STORAGE_KEYS.PRIORITY_TASKS, []);
  const [settings, setSettings] = useLocalStorage(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);

  const checklistState = useDailyChecklist();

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
      const newTask = {
        id: createId('task'),
        title: trimmed.slice(0, 200),
        category: category === 'unimportant' ? 'unimportant' : 'important',
        completed: false,
        createdAt: new Date().toISOString(),
      };
      setRawTasks((prev) => [...sanitizePriorityTasks(prev), newTask]);
      return newTask;
    },
    [setRawTasks]
  );

  const toggleTask = useCallback(
    (id) => {
      setRawTasks((prev) =>
        sanitizePriorityTasks(prev).map((task) =>
          task.id === id ? { ...task, completed: !task.completed } : task
        )
      );
    },
    [setRawTasks]
  );

  const updateTaskTitle = useCallback(
    (id, newTitle) => {
      const trimmed = newTitle.trim();
      if (!trimmed) return;
      setRawTasks((prev) =>
        sanitizePriorityTasks(prev).map((task) =>
          task.id === id ? { ...task, title: trimmed.slice(0, 200) } : task
        )
      );
    },
    [setRawTasks]
  );

  const deleteTask = useCallback(
    (id) => {
      setRawTasks((prev) => sanitizePriorityTasks(prev).filter((task) => task.id !== id));
    },
    [setRawTasks]
  );

  const moveTaskToCategory = useCallback(
    (id, targetCategory, targetTaskId = null, position = 'before') => {
      const safeCategory = targetCategory === 'unimportant' ? 'unimportant' : 'important';
      setRawTasks((prev) => {
        const safe = sanitizePriorityTasks(prev);
        const dragged = safe.find((t) => t.id === id);
        if (!dragged) return safe;

        const updated = safe.map((t) =>
          t.id === id ? { ...t, category: safeCategory } : t
        );

        if (targetTaskId && targetTaskId !== id) {
          return reorderList(updated, id, targetTaskId, position);
        }

        // Dropped in empty area of column: place at end of that category
        const others = updated.filter((t) => t.id !== id);
        return [...others, { ...dragged, category: safeCategory }];
      });
    },
    [setRawTasks]
  );

  const stepTaskInCategory = useCallback(
    (id, direction) => {
      setRawTasks((prev) => {
        const safe = sanitizePriorityTasks(prev);
        const target = safe.find((t) => t.id === id);
        if (!target) return safe;
        return moveItemInGroup(
          safe,
          id,
          direction,
          (task) => task.category === target.category
        );
      });
    },
    [setRawTasks]
  );

  const toggleSidebarCollapsed = useCallback(() => {
    setSettings((prev) => ({
      ...(prev && typeof prev === 'object' ? prev : DEFAULT_SETTINGS),
      sidebarCollapsed: !prev?.sidebarCollapsed,
    }));
  }, [setSettings]);

  /* --- Data Export / Import / Reset --- */
  const exportData = useCallback(() => buildExportPayload(), []);

  const importData = useCallback(
    (jsonObject) => {
      if (!jsonObject || typeof jsonObject !== 'object') {
        throw new Error('Invalid JSON file format.');
      }

      const payload = jsonObject.data && typeof jsonObject.data === 'object'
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

      if (STORAGE_KEYS.THEME in payload) {
        setTheme(payload[STORAGE_KEYS.THEME] === 'light' ? 'light' : 'dark');
      }

      if (STORAGE_KEYS.PRIORITY_TASKS in payload) {
        setRawTasks(sanitizePriorityTasks(payload[STORAGE_KEYS.PRIORITY_TASKS]));
      }

      if (STORAGE_KEYS.DAILY_CHECKLIST in payload || STORAGE_KEYS.DAILY_HISTORY in payload) {
        checklistState.replaceChecklistAndHistory(
          payload[STORAGE_KEYS.DAILY_CHECKLIST] ?? {
            categories: checklistState.categories,
            items: checklistState.items,
          },
          payload[STORAGE_KEYS.DAILY_HISTORY] ?? checklistState.history
        );
      }

      if (STORAGE_KEYS.SETTINGS in payload && payload[STORAGE_KEYS.SETTINGS] && typeof payload[STORAGE_KEYS.SETTINGS] === 'object') {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...payload[STORAGE_KEYS.SETTINGS],
        });
      }
    },
    [setTheme, setRawTasks, checklistState, setSettings]
  );

  const clearAllData = useCallback(() => {
    clearAllFocusFlowData();
    setRawTasks([]);
    checklistState.clearChecklistData();
    setTheme('dark');
    setSettings(DEFAULT_SETTINGS);
  }, [setRawTasks, checklistState, setTheme, setSettings]);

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
