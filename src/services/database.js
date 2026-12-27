import { supabase } from '../lib/supabase';
import { getLocalDateKey } from '../utils/dateUtils';

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function assertClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local.');
  }
  return supabase;
}

function safeIso(value) {
  if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) {
    return new Date(value).toISOString();
  }
  return new Date().toISOString();
}

function safeDateKey(value, fallback) {
  if (typeof value === 'string' && DATE_KEY_REGEX.test(value)) return value;
  return DATE_KEY_REGEX.test(fallback) ? fallback : getLocalDateKey();
}

/* -------------------------------------------------------------------------- */
/* Row Mappers                                                                */
/* -------------------------------------------------------------------------- */

function fromDbTask(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category === 'unimportant' ? 'unimportant' : 'important',
    completed: Boolean(row.completed),
    createdAt: row.created_at,
  };
}

function toDbTask(userId, task, position) {
  return {
    user_id: userId,
    id: task.id,
    title: task.title.trim().slice(0, 200),
    category: task.category === 'unimportant' ? 'unimportant' : 'important',
    completed: Boolean(task.completed),
    position: Number.isFinite(position) ? position : 0,
    created_at: safeIso(task.createdAt),
  };
}

function fromDbCategory(row) {
  return {
    id: row.id,
    name: row.name,
    order: typeof row.sort_order === 'number' ? row.sort_order : 0,
  };
}

function toDbCategory(userId, category, index) {
  return {
    user_id: userId,
    id: category.id,
    name: category.name.trim().slice(0, 60),
    sort_order: typeof category.order === 'number' ? category.order : index,
  };
}

function fromDbItem(row) {
  const isRecurring = row.recurring !== false;
  return {
    id: row.id,
    categoryId: row.category_id,
    title: row.title,
    time: row.time || '',
    notes: row.notes || '',
    recurring: isRecurring,
    createdDate: row.created_date,
    ...(isRecurring ? {} : { targetDate: row.target_date || row.created_date }),
  };
}

function toDbItem(userId, item, position, fallbackDateKey) {
  const isRecurring = item.recurring !== false;
  const createdDate = safeDateKey(item.createdDate, fallbackDateKey);
  return {
    user_id: userId,
    id: item.id,
    category_id: item.categoryId,
    title: item.title.trim().slice(0, 160),
    time: typeof item.time === 'string' ? item.time : '',
    notes: typeof item.notes === 'string' ? item.notes.slice(0, 300) : '',
    recurring: isRecurring,
    created_date: createdDate,
    target_date: isRecurring ? null : safeDateKey(item.targetDate, createdDate),
    position: Number.isFinite(position) ? position : 0,
  };
}

function fromDbHistory(row) {
  const record = {
    date: row.date,
    completedIds: Array.isArray(row.completed_ids) ? row.completed_ids : [],
    totalCount: typeof row.total_count === 'number' ? row.total_count : 0,
    completedCount: typeof row.completed_count === 'number' ? row.completed_count : 0,
    percentage: typeof row.percentage === 'number' ? row.percentage : 0,
  };
  if (Array.isArray(row.items_snapshot)) {
    record.itemsSnapshot = row.items_snapshot;
  }
  return record;
}

function toDbHistory(userId, dateKey, record) {
  return {
    user_id: userId,
    date: dateKey,
    completed_ids: Array.isArray(record.completedIds) ? [...new Set(record.completedIds)] : [],
    total_count: typeof record.totalCount === 'number' ? record.totalCount : 0,
    completed_count: typeof record.completedCount === 'number' ? record.completedCount : 0,
    percentage: Math.max(
      0,
      Math.min(100, typeof record.percentage === 'number' ? Math.round(record.percentage) : 0)
    ),
    items_snapshot: Array.isArray(record.itemsSnapshot) ? record.itemsSnapshot : null,
  };
}

/* -------------------------------------------------------------------------- */
/* Bulk Fetch                                                                 */
/* -------------------------------------------------------------------------- */

export async function fetchAllUserData(userId) {
  const client = assertClient();

  const [tasksRes, catsRes, itemsRes, historyRes, settingsRes] = await Promise.all([
    client
      .from('priority_tasks')
      .select('id, title, category, completed, position, created_at')
      .eq('user_id', userId)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true }),
    client
      .from('checklist_categories')
      .select('id, name, sort_order, created_at')
      .eq('user_id', userId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    client
      .from('checklist_items')
      .select('id, category_id, title, time, notes, recurring, created_date, target_date, position, created_at')
      .eq('user_id', userId)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true }),
    client
      .from('checklist_history')
      .select('date, completed_ids, total_count, completed_count, percentage, items_snapshot')
      .eq('user_id', userId)
      .order('date', { ascending: false }),
    client
      .from('user_settings')
      .select('theme, sidebar_collapsed')
      .eq('user_id', userId)
      .maybeSingle(),
  ]);

  if (tasksRes.error) throw tasksRes.error;
  if (catsRes.error) throw catsRes.error;
  if (itemsRes.error) throw itemsRes.error;
  if (historyRes.error) throw historyRes.error;
  if (settingsRes.error) throw settingsRes.error;

  const history = {};
  (historyRes.data || []).forEach((row) => {
    history[row.date] = fromDbHistory(row);
  });

  const hasSettingsRow = Boolean(settingsRes.data);
  const settings = hasSettingsRow
    ? {
        theme: settingsRes.data.theme === 'light' ? 'light' : 'dark',
        sidebarCollapsed: Boolean(settingsRes.data.sidebar_collapsed),
      }
    : null;

  return {
    tasks: (tasksRes.data || []).map(fromDbTask),
    categories: (catsRes.data || []).map(fromDbCategory),
    items: (itemsRes.data || []).map(fromDbItem),
    history,
    settings,
    hasSettingsRow,
  };
}

/* -------------------------------------------------------------------------- */
/* Priority Tasks CRUD                                                        */
/* -------------------------------------------------------------------------- */

export async function insertPriorityTask(userId, task, position) {
  const client = assertClient();
  const { error } = await client
    .from('priority_tasks')
    .upsert(toDbTask(userId, task, position), { onConflict: 'user_id,id' });
  if (error) throw error;
}

export async function updatePriorityTask(userId, id, updates) {
  const client = assertClient();
  const payload = {};
  if (updates.title !== undefined) payload.title = updates.title.trim().slice(0, 200);
  if (updates.category !== undefined) {
    payload.category = updates.category === 'unimportant' ? 'unimportant' : 'important';
  }
  if (updates.completed !== undefined) payload.completed = Boolean(updates.completed);
  if (updates.position !== undefined) payload.position = updates.position;

  const { error } = await client
    .from('priority_tasks')
    .update(payload)
    .eq('user_id', userId)
    .eq('id', id);
  if (error) throw error;
}

export async function deletePriorityTask(userId, id) {
  const client = assertClient();
  const { error } = await client
    .from('priority_tasks')
    .delete()
    .eq('user_id', userId)
    .eq('id', id);
  if (error) throw error;
}

function dedupeByKey(items, keyFn) {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    const key = keyFn(item);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

export async function upsertPriorityTasks(userId, tasks, startOffset = 0) {
  const uniqueTasks = dedupeByKey(tasks, (t) => t.id);
  if (!uniqueTasks.length) return;
  const client = assertClient();
  const rows = uniqueTasks.map((task, idx) => toDbTask(userId, task, startOffset + idx));
  const { error } = await client
    .from('priority_tasks')
    .upsert(rows, { onConflict: 'user_id,id' });
  if (error) throw error;
}

export async function replacePriorityTasks(userId, tasks) {
  const client = assertClient();
  if (tasks.length > 0) {
    await upsertPriorityTasks(userId, tasks);
    const keepIds = tasks.map((t) => `"${t.id.replace(/"/g, '\\"')}"`).join(',');
    const { error } = await client
      .from('priority_tasks')
      .delete()
      .eq('user_id', userId)
      .not('id', 'in', `(${keepIds})`);
    if (error) throw error;
  } else {
    const { error } = await client.from('priority_tasks').delete().eq('user_id', userId);
    if (error) throw error;
  }
}

/* -------------------------------------------------------------------------- */
/* Checklist Categories CRUD                                                  */
/* -------------------------------------------------------------------------- */

export async function upsertChecklistCategories(userId, categories) {
  const uniqueCats = dedupeByKey(categories, (c) => c.id);
  if (!uniqueCats.length) return;
  const client = assertClient();
  const rows = uniqueCats.map((cat, idx) => toDbCategory(userId, cat, idx));
  const { error } = await client
    .from('checklist_categories')
    .upsert(rows, { onConflict: 'user_id,id' });
  if (error) throw error;
}

export async function insertChecklistCategory(userId, category, order) {
  const client = assertClient();
  const { error } = await client
    .from('checklist_categories')
    .upsert(toDbCategory(userId, category, order), { onConflict: 'user_id,id' });
  if (error) throw error;
}

export async function updateChecklistCategory(userId, categoryId, name) {
  const client = assertClient();
  const { error } = await client
    .from('checklist_categories')
    .update({ name: name.trim().slice(0, 60) })
    .eq('user_id', userId)
    .eq('id', categoryId);
  if (error) throw error;
}

export async function deleteChecklistCategory(userId, categoryId) {
  const client = assertClient();
  const { error } = await client
    .from('checklist_categories')
    .delete()
    .eq('user_id', userId)
    .eq('id', categoryId);
  if (error) throw error;
}

/* -------------------------------------------------------------------------- */
/* Checklist Items CRUD                                                       */
/* -------------------------------------------------------------------------- */

export async function upsertChecklistItems(userId, items, fallbackDateKey, startOffset = 0) {
  const uniqueItems = dedupeByKey(items, (i) => i.id);
  if (!uniqueItems.length) return;
  const client = assertClient();
  const rows = uniqueItems.map((item, idx) => toDbItem(userId, item, startOffset + idx, fallbackDateKey));
  const { error } = await client
    .from('checklist_items')
    .upsert(rows, { onConflict: 'user_id,id' });
  if (error) throw error;
}

export async function insertChecklistItem(userId, item, position, fallbackDateKey) {
  const client = assertClient();
  const { error } = await client
    .from('checklist_items')
    .upsert(toDbItem(userId, item, position, fallbackDateKey), { onConflict: 'user_id,id' });
  if (error) throw error;
}

export async function updateChecklistItem(userId, item, fallbackDateKey) {
  const client = assertClient();
  const row = toDbItem(userId, item, undefined, fallbackDateKey);
  const { position: _unused, ...updates } = row;
  const { error } = await client
    .from('checklist_items')
    .update(updates)
    .eq('user_id', userId)
    .eq('id', item.id);
  if (error) throw error;
}

export async function deleteChecklistItem(userId, itemId) {
  const client = assertClient();
  const { error } = await client
    .from('checklist_items')
    .delete()
    .eq('user_id', userId)
    .eq('id', itemId);
  if (error) throw error;
}

export async function replaceChecklistData(userId, categories, items, fallbackDateKey) {
  const client = assertClient();

  if (categories.length > 0) {
    await upsertChecklistCategories(userId, categories);
  }
  if (items.length > 0) {
    await upsertChecklistItems(userId, items, fallbackDateKey);
  }

  // Delete removed items first, then removed categories (respects FK)
  if (items.length > 0) {
    const keepItemIds = items.map((i) => `"${i.id.replace(/"/g, '\\"')}"`).join(',');
    const { error } = await client
      .from('checklist_items')
      .delete()
      .eq('user_id', userId)
      .not('id', 'in', `(${keepItemIds})`);
    if (error) throw error;
  } else {
    const { error } = await client.from('checklist_items').delete().eq('user_id', userId);
    if (error) throw error;
  }

  if (categories.length > 0) {
    const keepCatIds = categories.map((c) => `"${c.id.replace(/"/g, '\\"')}"`).join(',');
    const { error } = await client
      .from('checklist_categories')
      .delete()
      .eq('user_id', userId)
      .not('id', 'in', `(${keepCatIds})`);
    if (error) throw error;
  }
}

/* -------------------------------------------------------------------------- */
/* Checklist History CRUD                                                     */
/* -------------------------------------------------------------------------- */

export async function upsertHistoryRecord(userId, dateKey, record) {
  if (!DATE_KEY_REGEX.test(dateKey) || !record) return;
  const client = assertClient();
  const { error } = await client
    .from('checklist_history')
    .upsert(toDbHistory(userId, dateKey, record), { onConflict: 'user_id,date' });
  if (error) throw error;
}

export async function upsertHistoryRecords(userId, historyMap) {
  const entries = Object.entries(historyMap || {}).filter(
    ([dateKey, rec]) => DATE_KEY_REGEX.test(dateKey) && rec && typeof rec === 'object'
  );
  if (!entries.length) return;
  const client = assertClient();
  const rows = entries.map(([dateKey, rec]) => toDbHistory(userId, dateKey, rec));
  const { error } = await client
    .from('checklist_history')
    .upsert(rows, { onConflict: 'user_id,date' });
  if (error) throw error;
}

export async function replaceHistoryRecords(userId, historyMap) {
  const client = assertClient();
  const dates = Object.keys(historyMap || {}).filter((d) => DATE_KEY_REGEX.test(d));
  if (dates.length > 0) {
    await upsertHistoryRecords(userId, historyMap);
    const keepDates = dates.map((d) => `"${d}"`).join(',');
    const { error } = await client
      .from('checklist_history')
      .delete()
      .eq('user_id', userId)
      .not('date', 'in', `(${keepDates})`);
    if (error) throw error;
  } else {
    const { error } = await client.from('checklist_history').delete().eq('user_id', userId);
    if (error) throw error;
  }
}

/* -------------------------------------------------------------------------- */
/* User Settings CRUD                                                         */
/* -------------------------------------------------------------------------- */

export async function upsertUserSettings(userId, { theme, sidebarCollapsed }) {
  const client = assertClient();
  const { error } = await client
    .from('user_settings')
    .upsert(
      {
        user_id: userId,
        theme: theme === 'light' ? 'light' : 'dark',
        sidebar_collapsed: Boolean(sidebarCollapsed),
      },
      { onConflict: 'user_id' }
    );
  if (error) throw error;
}

/* -------------------------------------------------------------------------- */
/* Clear All User Data                                                        */
/* -------------------------------------------------------------------------- */

export async function clearAllUserCloudData(userId) {
  const client = assertClient();

  const [itemsRes, historyRes, tasksRes] = await Promise.all([
    client.from('checklist_items').delete().eq('user_id', userId),
    client.from('checklist_history').delete().eq('user_id', userId),
    client.from('priority_tasks').delete().eq('user_id', userId),
  ]);
  if (itemsRes.error) throw itemsRes.error;
  if (historyRes.error) throw historyRes.error;
  if (tasksRes.error) throw tasksRes.error;

  const { error: catsError } = await client
    .from('checklist_categories')
    .delete()
    .eq('user_id', userId);
  if (catsError) throw catsError;

  // Keep a single clean General category matching existing app behavior
  await insertChecklistCategory(userId, { id: 'cat-general', name: 'General', order: 0 }, 0);
  await upsertUserSettings(userId, { theme: 'dark', sidebarCollapsed: false });
}
