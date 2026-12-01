-- =====================================================================
-- B7 Migration: Class-Scoped Forum Diskusi & Secure Chat (Direct + Class)
-- Target: Supabase PostgreSQL (Hezkiel09/lms-sma3-malang)
-- Safe & Idempotent: Non-destructive ADD COLUMN / CREATE TABLE IF NOT EXISTS
-- Apply in Supabase Dashboard > SQL Editor (after master.* tables exist).
-- =====================================================================

-- 1. Ensure public.forums exists, then extend with class scoping & moderation metadata
CREATE TABLE IF NOT EXISTS public.forums (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NULL REFERENCES master.subjects(id) ON DELETE SET NULL,
  creator_id uuid NOT NULL REFERENCES master.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.forums
  ADD COLUMN IF NOT EXISTS class_id uuid NULL,
  ADD COLUMN IF NOT EXISTS course_id uuid NULL,
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Materi Diskusi',
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'open',
  ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'forums_class_id_fkey'
  ) THEN
    ALTER TABLE public.forums
      ADD CONSTRAINT forums_class_id_fkey
      FOREIGN KEY (class_id) REFERENCES master.classes(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'forums_course_id_fkey'
  ) THEN
    ALTER TABLE public.forums
      ADD CONSTRAINT forums_course_id_fkey
      FOREIGN KEY (course_id) REFERENCES master.courses(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'forums_category_check'
  ) THEN
    ALTER TABLE public.forums
      ADD CONSTRAINT forums_category_check
      CHECK (category IN ('Penting', 'Tanya Soal', 'Materi Diskusi'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'forums_status_check'
  ) THEN
    ALTER TABLE public.forums
      ADD CONSTRAINT forums_status_check
      CHECK (status IN ('open', 'closed'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS forums_class_created_idx
  ON public.forums (class_id, is_pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS forums_subject_created_idx
  ON public.forums (subject_id, created_at DESC);
CREATE INDEX IF NOT EXISTS forums_course_idx
  ON public.forums (course_id);

-- 2. Ensure public.forum_posts exists, then extend with edit tracking & indexes
CREATE TABLE IF NOT EXISTS public.forum_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  forum_id uuid NOT NULL REFERENCES public.forums(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES master.users(id) ON DELETE CASCADE,
  parent_post_id uuid NULL REFERENCES public.forum_posts(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.forum_posts
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NULL;

CREATE INDEX IF NOT EXISTS forum_posts_forum_created_idx
  ON public.forum_posts (forum_id, created_at ASC);
CREATE INDEX IF NOT EXISTS forum_posts_parent_idx
  ON public.forum_posts (parent_post_id);
CREATE INDEX IF NOT EXISTS forum_posts_user_idx
  ON public.forum_posts (user_id);

-- 3. New B7 Chat tables (public schema, b7_chat_* prefix to avoid conflicts)
CREATE TABLE IF NOT EXISTS public.b7_chat_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('direct', 'class')),
  class_id uuid NULL REFERENCES master.classes(id) ON DELETE CASCADE,
  direct_key text NULL,
  title text NULL,
  created_by uuid NOT NULL REFERENCES master.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT b7_chat_conversations_scope_check CHECK (
    (type = 'class' AND class_id IS NOT NULL)
    OR (type = 'direct' AND direct_key IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS b7_chat_conv_class_uniq
  ON public.b7_chat_conversations (class_id)
  WHERE type = 'class' AND class_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS b7_chat_conv_direct_uniq
  ON public.b7_chat_conversations (direct_key)
  WHERE type = 'direct' AND direct_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS b7_chat_conv_updated_idx
  ON public.b7_chat_conversations (updated_at DESC);

CREATE TABLE IF NOT EXISTS public.b7_chat_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.b7_chat_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES master.users(id) ON DELETE CASCADE,
  last_read_at timestamptz NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT b7_chat_participants_conv_user_uniq UNIQUE (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS b7_chat_participants_user_idx
  ON public.b7_chat_participants (user_id, conversation_id);

CREATE TABLE IF NOT EXISTS public.b7_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.b7_chat_conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES master.users(id) ON DELETE RESTRICT,
  content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NULL
);

CREATE INDEX IF NOT EXISTS b7_chat_messages_conv_created_idx
  ON public.b7_chat_messages (conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS b7_chat_messages_sender_idx
  ON public.b7_chat_messages (sender_id);

-- 4. Non-recursive SECURITY DEFINER helper functions for RLS
CREATE OR REPLACE FUNCTION public.b7_user_role(uid uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, master
AS $$
  SELECT u.role
  FROM master.users u
  WHERE u.id = uid
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.b7_can_access_class(uid uuid, p_class_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, master
AS $$
DECLARE
  v_role text;
BEGIN
  IF uid IS NULL OR p_class_id IS NULL THEN
    RETURN false;
  END IF;

  v_role := public.b7_user_role(uid);

  IF v_role = 'admin' THEN
    RETURN EXISTS (SELECT 1 FROM master.classes c WHERE c.id = p_class_id);
  END IF;

  IF v_role = 'student' THEN
    RETURN EXISTS (
      SELECT 1
      FROM master.students s
      WHERE s.user_id = uid
        AND s.class_id = p_class_id
    );
  END IF;

  IF v_role = 'teacher' THEN
    RETURN EXISTS (
      SELECT 1
      FROM master.teachers t
      WHERE t.user_id = uid
        AND (
          EXISTS (
            SELECT 1 FROM master.classes c
            WHERE c.id = p_class_id AND c.homeroom_teacher_id = t.id
          )
          OR EXISTS (
            SELECT 1 FROM master.courses cr
            WHERE cr.class_id = p_class_id AND cr.teacher_id = t.id
          )
          OR EXISTS (
            SELECT 1 FROM master.schedules sc
            WHERE sc.class_id = p_class_id AND sc.teacher_id = t.id
          )
        )
    );
  END IF;

  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.b7_can_moderate_class(uid uuid, p_class_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, master
AS $$
DECLARE
  v_role text;
BEGIN
  IF uid IS NULL THEN
    RETURN false;
  END IF;

  v_role := public.b7_user_role(uid);
  IF v_role = 'admin' THEN
    RETURN true;
  END IF;

  IF v_role = 'teacher' AND p_class_id IS NOT NULL THEN
    RETURN public.b7_can_access_class(uid, p_class_id);
  END IF;

  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.b7_can_access_forum(uid uuid, p_forum_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, master
AS $$
DECLARE
  v_class_id uuid;
  v_role text;
BEGIN
  IF uid IS NULL OR p_forum_id IS NULL THEN
    RETURN false;
  END IF;

  v_role := public.b7_user_role(uid);
  IF v_role NOT IN ('admin', 'teacher', 'student') THEN
    RETURN false;
  END IF;

  SELECT f.class_id INTO v_class_id
  FROM public.forums f
  WHERE f.id = p_forum_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_role = 'admin' THEN
    RETURN true;
  END IF;

  IF v_class_id IS NULL THEN
    RETURN false;
  END IF;

  RETURN public.b7_can_access_class(uid, v_class_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.b7_can_access_conversation(uid uuid, p_conversation_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, master
AS $$
DECLARE
  v_type text;
  v_class_id uuid;
  v_role text;
BEGIN
  IF uid IS NULL OR p_conversation_id IS NULL THEN
    RETURN false;
  END IF;

  v_role := public.b7_user_role(uid);
  IF v_role NOT IN ('admin', 'teacher', 'student', 'parent') THEN
    RETURN false;
  END IF;

  SELECT c.type, c.class_id INTO v_type, v_class_id
  FROM public.b7_chat_conversations c
  WHERE c.id = p_conversation_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_type = 'class' THEN
    IF v_role = 'parent' THEN
      RETURN false;
    END IF;
    RETURN public.b7_can_access_class(uid, v_class_id);
  END IF;

  IF v_type = 'direct' THEN
    RETURN EXISTS (
      SELECT 1
      FROM public.b7_chat_participants p
      WHERE p.conversation_id = p_conversation_id
        AND p.user_id = uid
    );
  END IF;

  RETURN false;
END;
$$;

-- 5. Enable Row Level Security & Policies
ALTER TABLE public.forums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.b7_chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.b7_chat_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.b7_chat_messages ENABLE ROW LEVEL SECURITY;

-- Forums policies
DROP POLICY IF EXISTS b7_forums_select ON public.forums;
CREATE POLICY b7_forums_select ON public.forums
  FOR SELECT TO authenticated
  USING (public.b7_can_access_forum(auth.uid(), id));

DROP POLICY IF EXISTS b7_forums_insert ON public.forums;
CREATE POLICY b7_forums_insert ON public.forums
  FOR INSERT TO authenticated
  WITH CHECK (
    creator_id = auth.uid()
    AND class_id IS NOT NULL
    AND public.b7_can_moderate_class(auth.uid(), class_id)
  );

DROP POLICY IF EXISTS b7_forums_update ON public.forums;
CREATE POLICY b7_forums_update ON public.forums
  FOR UPDATE TO authenticated
  USING (
    public.b7_can_moderate_class(auth.uid(), class_id)
    OR (creator_id = auth.uid() AND public.b7_can_access_class(auth.uid(), class_id))
  )
  WITH CHECK (
    class_id IS NOT NULL
    AND (
      public.b7_can_moderate_class(auth.uid(), class_id)
      OR (creator_id = auth.uid() AND public.b7_can_access_class(auth.uid(), class_id))
    )
  );

DROP POLICY IF EXISTS b7_forums_delete ON public.forums;
CREATE POLICY b7_forums_delete ON public.forums
  FOR DELETE TO authenticated
  USING (
    public.b7_can_moderate_class(auth.uid(), class_id)
    OR (creator_id = auth.uid() AND public.b7_can_access_class(auth.uid(), class_id))
  );

-- Forum posts policies
DROP POLICY IF EXISTS b7_forum_posts_select ON public.forum_posts;
CREATE POLICY b7_forum_posts_select ON public.forum_posts
  FOR SELECT TO authenticated
  USING (public.b7_can_access_forum(auth.uid(), forum_id));

DROP POLICY IF EXISTS b7_forum_posts_insert ON public.forum_posts;
CREATE POLICY b7_forum_posts_insert ON public.forum_posts
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.b7_can_access_forum(auth.uid(), forum_id)
    AND EXISTS (
      SELECT 1 FROM public.forums f
      WHERE f.id = forum_id AND f.status = 'open'
    )
  );

DROP POLICY IF EXISTS b7_forum_posts_update ON public.forum_posts;
CREATE POLICY b7_forum_posts_update ON public.forum_posts
  FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    AND public.b7_can_access_forum(auth.uid(), forum_id)
  )
  WITH CHECK (
    user_id = auth.uid()
    AND public.b7_can_access_forum(auth.uid(), forum_id)
  );

DROP POLICY IF EXISTS b7_forum_posts_delete ON public.forum_posts;
CREATE POLICY b7_forum_posts_delete ON public.forum_posts
  FOR DELETE TO authenticated
  USING (
    (user_id = auth.uid() AND public.b7_can_access_forum(auth.uid(), forum_id))
    OR EXISTS (
      SELECT 1 FROM public.forums f
      WHERE f.id = forum_id
        AND public.b7_can_moderate_class(auth.uid(), f.class_id)
    )
  );

-- Chat conversations policies
DROP POLICY IF EXISTS b7_chat_conv_select ON public.b7_chat_conversations;
CREATE POLICY b7_chat_conv_select ON public.b7_chat_conversations
  FOR SELECT TO authenticated
  USING (public.b7_can_access_conversation(auth.uid(), id));

DROP POLICY IF EXISTS b7_chat_conv_insert ON public.b7_chat_conversations;
CREATE POLICY b7_chat_conv_insert ON public.b7_chat_conversations
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND (
      (type = 'class' AND class_id IS NOT NULL AND public.b7_can_access_class(auth.uid(), class_id))
      OR (type = 'direct' AND public.b7_user_role(auth.uid()) IN ('admin', 'teacher', 'student', 'parent'))
    )
  );

-- Chat participants policies
DROP POLICY IF EXISTS b7_chat_part_select ON public.b7_chat_participants;
CREATE POLICY b7_chat_part_select ON public.b7_chat_participants
  FOR SELECT TO authenticated
  USING (public.b7_can_access_conversation(auth.uid(), conversation_id));

DROP POLICY IF EXISTS b7_chat_part_update ON public.b7_chat_participants;
CREATE POLICY b7_chat_part_update ON public.b7_chat_participants
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND public.b7_can_access_conversation(auth.uid(), conversation_id))
  WITH CHECK (user_id = auth.uid());

-- Chat messages policies
DROP POLICY IF EXISTS b7_chat_msg_select ON public.b7_chat_messages;
CREATE POLICY b7_chat_msg_select ON public.b7_chat_messages
  FOR SELECT TO authenticated
  USING (public.b7_can_access_conversation(auth.uid(), conversation_id));

DROP POLICY IF EXISTS b7_chat_msg_insert ON public.b7_chat_messages;
CREATE POLICY b7_chat_msg_insert ON public.b7_chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND public.b7_can_access_conversation(auth.uid(), conversation_id)
  );

DROP POLICY IF EXISTS b7_chat_msg_update ON public.b7_chat_messages;
CREATE POLICY b7_chat_msg_update ON public.b7_chat_messages
  FOR UPDATE TO authenticated
  USING (
    sender_id = auth.uid()
    AND public.b7_can_access_conversation(auth.uid(), conversation_id)
  )
  WITH CHECK (
    sender_id = auth.uid()
    AND public.b7_can_access_conversation(auth.uid(), conversation_id)
  );

DROP POLICY IF EXISTS b7_chat_msg_delete ON public.b7_chat_messages;
CREATE POLICY b7_chat_msg_delete ON public.b7_chat_messages
  FOR DELETE TO authenticated
  USING (
    (sender_id = auth.uid() AND public.b7_can_access_conversation(auth.uid(), conversation_id))
    OR EXISTS (
      SELECT 1 FROM public.b7_chat_conversations c
      WHERE c.id = conversation_id
        AND (
          public.b7_user_role(auth.uid()) = 'admin'
          OR (c.type = 'class' AND public.b7_can_moderate_class(auth.uid(), c.class_id))
        )
    )
  );

-- 6. Grants for Supabase roles
GRANT SELECT, INSERT, UPDATE, DELETE ON public.forums TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.forum_posts TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.b7_chat_conversations TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.b7_chat_participants TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.b7_chat_messages TO authenticated, service_role;
