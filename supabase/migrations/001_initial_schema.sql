-- ============================================================================
-- FocusFlow / Priority Tasks — Supabase PostgreSQL Schema & RLS Policies
-- Run this SQL in your Supabase project's SQL Editor (or via Supabase MCP).
-- Safe to re-run (idempotent).
-- ============================================================================

-- Helper trigger function to keep updated_at current on every update
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. Priority Tasks
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.priority_tasks (
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id         TEXT NOT NULL,
  title      TEXT NOT NULL CHECK (char_length(btrim(title)) > 0 AND char_length(title) <= 200),
  category   TEXT NOT NULL DEFAULT 'important' CHECK (category IN ('important', 'unimportant')),
  completed  BOOLEAN NOT NULL DEFAULT FALSE,
  position   INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_priority_tasks_user_pos
  ON public.priority_tasks (user_id, position, created_at);

DROP TRIGGER IF EXISTS trg_priority_tasks_updated_at ON public.priority_tasks;
CREATE TRIGGER trg_priority_tasks_updated_at
  BEFORE UPDATE ON public.priority_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.priority_tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "priority_tasks_select_own" ON public.priority_tasks;
CREATE POLICY "priority_tasks_select_own"
  ON public.priority_tasks FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "priority_tasks_insert_own" ON public.priority_tasks;
CREATE POLICY "priority_tasks_insert_own"
  ON public.priority_tasks FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "priority_tasks_update_own" ON public.priority_tasks;
CREATE POLICY "priority_tasks_update_own"
  ON public.priority_tasks FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "priority_tasks_delete_own" ON public.priority_tasks;
CREATE POLICY "priority_tasks_delete_own"
  ON public.priority_tasks FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 2. Checklist Categories
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.checklist_categories (
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id         TEXT NOT NULL,
  name       TEXT NOT NULL CHECK (char_length(btrim(name)) > 0 AND char_length(name) <= 60),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_checklist_categories_user_order
  ON public.checklist_categories (user_id, sort_order, created_at);

DROP TRIGGER IF EXISTS trg_checklist_categories_updated_at ON public.checklist_categories;
CREATE TRIGGER trg_checklist_categories_updated_at
  BEFORE UPDATE ON public.checklist_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.checklist_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "checklist_categories_select_own" ON public.checklist_categories;
CREATE POLICY "checklist_categories_select_own"
  ON public.checklist_categories FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "checklist_categories_insert_own" ON public.checklist_categories;
CREATE POLICY "checklist_categories_insert_own"
  ON public.checklist_categories FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "checklist_categories_update_own" ON public.checklist_categories;
CREATE POLICY "checklist_categories_update_own"
  ON public.checklist_categories FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "checklist_categories_delete_own" ON public.checklist_categories;
CREATE POLICY "checklist_categories_delete_own"
  ON public.checklist_categories FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 3. Checklist Items
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.checklist_items (
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id           TEXT NOT NULL,
  category_id  TEXT NOT NULL,
  title        TEXT NOT NULL CHECK (char_length(btrim(title)) > 0 AND char_length(title) <= 160),
  time         TEXT NOT NULL DEFAULT '',
  notes        TEXT NOT NULL DEFAULT '' CHECK (char_length(notes) <= 300),
  recurring    BOOLEAN NOT NULL DEFAULT TRUE,
  created_date TEXT NOT NULL CHECK (created_date ~ '^\d{4}-\d{2}-\d{2}$'),
  target_date  TEXT CHECK (target_date IS NULL OR target_date ~ '^\d{4}-\d{2}-\d{2}$'),
  position     INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, category_id)
    REFERENCES public.checklist_categories (user_id, id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_checklist_items_user_pos
  ON public.checklist_items (user_id, position, created_at);

CREATE INDEX IF NOT EXISTS idx_checklist_items_user_category
  ON public.checklist_items (user_id, category_id);

DROP TRIGGER IF EXISTS trg_checklist_items_updated_at ON public.checklist_items;
CREATE TRIGGER trg_checklist_items_updated_at
  BEFORE UPDATE ON public.checklist_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.checklist_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "checklist_items_select_own" ON public.checklist_items;
CREATE POLICY "checklist_items_select_own"
  ON public.checklist_items FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "checklist_items_insert_own" ON public.checklist_items;
CREATE POLICY "checklist_items_insert_own"
  ON public.checklist_items FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "checklist_items_update_own" ON public.checklist_items;
CREATE POLICY "checklist_items_update_own"
  ON public.checklist_items FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "checklist_items_delete_own" ON public.checklist_items;
CREATE POLICY "checklist_items_delete_own"
  ON public.checklist_items FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 4. Checklist History (per-day snapshots)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.checklist_history (
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date            TEXT NOT NULL CHECK (date ~ '^\d{4}-\d{2}-\d{2}$'),
  completed_ids   TEXT[] NOT NULL DEFAULT '{}',
  total_count     INTEGER NOT NULL DEFAULT 0,
  completed_count INTEGER NOT NULL DEFAULT 0,
  percentage      INTEGER NOT NULL DEFAULT 0 CHECK (percentage >= 0 AND percentage <= 100),
  items_snapshot  JSONB,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, date)
);

CREATE INDEX IF NOT EXISTS idx_checklist_history_user_date
  ON public.checklist_history (user_id, date DESC);

DROP TRIGGER IF EXISTS trg_checklist_history_updated_at ON public.checklist_history;
CREATE TRIGGER trg_checklist_history_updated_at
  BEFORE UPDATE ON public.checklist_history
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.checklist_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "checklist_history_select_own" ON public.checklist_history;
CREATE POLICY "checklist_history_select_own"
  ON public.checklist_history FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "checklist_history_insert_own" ON public.checklist_history;
CREATE POLICY "checklist_history_insert_own"
  ON public.checklist_history FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "checklist_history_update_own" ON public.checklist_history;
CREATE POLICY "checklist_history_update_own"
  ON public.checklist_history FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "checklist_history_delete_own" ON public.checklist_history;
CREATE POLICY "checklist_history_delete_own"
  ON public.checklist_history FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 5. User Settings (theme, sidebar state)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id           UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  theme             TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light')),
  sidebar_collapsed BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_user_settings_updated_at ON public.user_settings;
CREATE TRIGGER trg_user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_settings_select_own" ON public.user_settings;
CREATE POLICY "user_settings_select_own"
  ON public.user_settings FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_settings_insert_own" ON public.user_settings;
CREATE POLICY "user_settings_insert_own"
  ON public.user_settings FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_settings_update_own" ON public.user_settings;
CREATE POLICY "user_settings_update_own"
  ON public.user_settings FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_settings_delete_own" ON public.user_settings;
CREATE POLICY "user_settings_delete_own"
  ON public.user_settings FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 6. Explicit Data API grants (authenticated users only; RLS enforces rows)
-- ----------------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.priority_tasks,
  public.checklist_categories,
  public.checklist_items,
  public.checklist_history,
  public.user_settings
TO authenticated;

REVOKE ALL ON TABLE
  public.priority_tasks,
  public.checklist_categories,
  public.checklist_items,
  public.checklist_history,
  public.user_settings
FROM anon;

-- ----------------------------------------------------------------------------
-- 7. Enable Realtime for cross-device live sync
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'priority_tasks',
    'checklist_categories',
    'checklist_items',
    'checklist_history',
    'user_settings'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END;
$$;
