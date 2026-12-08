-- =====================================================================
-- B7 Migration 003: Emoji Reactions for Forum Posts & Chat Messages
-- Target: Supabase PostgreSQL (Hezkiel09/lms-sma3-malang)
-- Safe & Idempotent: Non-destructive
-- Apply in Supabase Dashboard > SQL Editor after 001 & 002
-- =====================================================================

-- 1. Forum post reactions
CREATE TABLE IF NOT EXISTS public.b7_forum_post_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.forum_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES master.users(id) ON DELETE CASCADE,
  emoji text NOT NULL CHECK (char_length(btrim(emoji)) BETWEEN 1 AND 16),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT b7_forum_post_reactions_uniq UNIQUE (post_id, user_id, emoji)
);

CREATE INDEX IF NOT EXISTS b7_forum_post_reactions_post_idx
  ON public.b7_forum_post_reactions (post_id);

-- 2. Chat message reactions
CREATE TABLE IF NOT EXISTS public.b7_chat_message_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.b7_chat_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES master.users(id) ON DELETE CASCADE,
  emoji text NOT NULL CHECK (char_length(btrim(emoji)) BETWEEN 1 AND 16),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT b7_chat_message_reactions_uniq UNIQUE (message_id, user_id, emoji)
);

CREATE INDEX IF NOT EXISTS b7_chat_message_reactions_msg_idx
  ON public.b7_chat_message_reactions (message_id);

-- 3. RLS & Grants
ALTER TABLE public.b7_forum_post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.b7_chat_message_reactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS b7_forum_react_select ON public.b7_forum_post_reactions;
CREATE POLICY b7_forum_react_select ON public.b7_forum_post_reactions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.forum_posts p
      WHERE p.id = post_id
        AND public.b7_can_access_forum(auth.uid(), p.forum_id)
    )
  );

DROP POLICY IF EXISTS b7_forum_react_insert ON public.b7_forum_post_reactions;
CREATE POLICY b7_forum_react_insert ON public.b7_forum_post_reactions
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.forum_posts p
      WHERE p.id = post_id
        AND public.b7_can_access_forum(auth.uid(), p.forum_id)
    )
  );

DROP POLICY IF EXISTS b7_forum_react_delete ON public.b7_forum_post_reactions;
CREATE POLICY b7_forum_react_delete ON public.b7_forum_post_reactions
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS b7_chat_react_select ON public.b7_chat_message_reactions;
CREATE POLICY b7_chat_react_select ON public.b7_chat_message_reactions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.b7_chat_messages m
      WHERE m.id = message_id
        AND public.b7_can_access_conversation(auth.uid(), m.conversation_id)
    )
  );

DROP POLICY IF EXISTS b7_chat_react_insert ON public.b7_chat_message_reactions;
CREATE POLICY b7_chat_react_insert ON public.b7_chat_message_reactions
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.b7_chat_messages m
      WHERE m.id = message_id
        AND public.b7_can_access_conversation(auth.uid(), m.conversation_id)
    )
  );

DROP POLICY IF EXISTS b7_chat_react_delete ON public.b7_chat_message_reactions;
CREATE POLICY b7_chat_react_delete ON public.b7_chat_message_reactions
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

GRANT SELECT, INSERT, DELETE ON public.b7_forum_post_reactions TO authenticated, service_role;
GRANT SELECT, INSERT, DELETE ON public.b7_chat_message_reactions TO authenticated, service_role;
