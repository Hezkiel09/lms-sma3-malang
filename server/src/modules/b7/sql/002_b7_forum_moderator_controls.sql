-- =====================================================================
-- B7 Migration 002: Student Moderators & Forum Discussion Controls
-- Target: Supabase PostgreSQL (Hezkiel09/lms-sma3-malang)
-- Safe & Idempotent: Non-destructive
-- Apply in Supabase Dashboard > SQL Editor after 001_b7_forum_and_chat.sql
-- =====================================================================

-- 1. Student moderators per class (assigned/revoked by teacher/admin)
CREATE TABLE IF NOT EXISTS public.b7_class_moderators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES master.classes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES master.users(id) ON DELETE CASCADE,
  assigned_by uuid NOT NULL REFERENCES master.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT b7_class_moderators_uniq UNIQUE (class_id, user_id)
);

CREATE INDEX IF NOT EXISTS b7_class_moderators_class_idx
  ON public.b7_class_moderators (class_id);
CREATE INDEX IF NOT EXISTS b7_class_moderators_user_idx
  ON public.b7_class_moderators (user_id);

-- 2. Forum moderation & timer controls on public.forums
ALTER TABLE public.forums
  ADD COLUMN IF NOT EXISTS is_muted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_paused boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pause_until timestamptz NULL,
  ADD COLUMN IF NOT EXISTS discussion_ends_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS remaining_seconds integer NULL;

-- 3. RLS & Grants for b7_class_moderators
ALTER TABLE public.b7_class_moderators ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS b7_class_mod_select ON public.b7_class_moderators;
CREATE POLICY b7_class_mod_select ON public.b7_class_moderators
  FOR SELECT TO authenticated
  USING (public.b7_can_access_class(auth.uid(), class_id));

DROP POLICY IF EXISTS b7_class_mod_insert ON public.b7_class_moderators;
CREATE POLICY b7_class_mod_insert ON public.b7_class_moderators
  FOR INSERT TO authenticated
  WITH CHECK (public.b7_can_moderate_class(auth.uid(), class_id));

DROP POLICY IF EXISTS b7_class_mod_delete ON public.b7_class_moderators;
CREATE POLICY b7_class_mod_delete ON public.b7_class_moderators
  FOR DELETE TO authenticated
  USING (public.b7_can_moderate_class(auth.uid(), class_id));

GRANT SELECT, INSERT, DELETE ON public.b7_class_moderators TO authenticated, service_role;
