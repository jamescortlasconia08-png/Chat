-- =============================================================================
-- Relay: Role-Based Web Chat Application
-- Supabase PostgreSQL Schema, Triggers, Indexes, RLS Policies, and Realtime
-- =============================================================================

-- Enable pgcrypto for gen_random_uuid() if not already enabled
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. TABLES
-- -----------------------------------------------------------------------------

-- Profiles table linked 1:1 with auth.users
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(btrim(full_name)) >= 2 AND char_length(full_name) <= 120),
  email TEXT NOT NULL UNIQUE,
  username TEXT UNIQUE CHECK (
    username IS NULL
    OR username ~ '^[a-z0-9._-]{3,32}$'
  ),
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Private 1:1 conversations between Admin and a single User
-- UNIQUE (user_id) guarantees each User has at most one private conversation with the Admin.
CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT conversations_distinct_participants CHECK (admin_id <> user_id)
);

-- Private messages belonging to a conversation
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(btrim(content)) > 0 AND char_length(content) <= 5000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_read BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT messages_distinct_sender_receiver CHECK (sender_id <> receiver_id)
);

-- -----------------------------------------------------------------------------
-- 2. INDEXES
-- -----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_username_lower ON public.profiles(lower(username));

CREATE INDEX IF NOT EXISTS idx_conversations_admin_id ON public.conversations(admin_id);
CREATE INDEX IF NOT EXISTS idx_conversations_user_id ON public.conversations(user_id);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON public.messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON public.messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_id ON public.messages(receiver_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON public.messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_conv_created ON public.messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_messages_unread_by_receiver
  ON public.messages(receiver_id, conversation_id)
  WHERE is_read = false;

-- -----------------------------------------------------------------------------
-- 3. SECURITY HELPER FUNCTIONS
-- -----------------------------------------------------------------------------

-- Checks whether the current authenticated user is an admin.
-- SECURITY DEFINER prevents infinite recursion when used inside profiles RLS policies.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

-- Resolves an exact case-insensitive username to an email during sign-in
-- without exposing the profiles table to unauthenticated SELECT queries.
CREATE OR REPLACE FUNCTION public.resolve_login_email(p_identifier TEXT)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email
  FROM public.profiles
  WHERE lower(username) = lower(btrim(p_identifier))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.resolve_login_email(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_login_email(TEXT) TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 4. INTEGRITY & PRIVILEGE-ESCALATION TRIGGERS
-- -----------------------------------------------------------------------------

-- Automatically create a safe default 'user' profile when a new auth user is added.
-- Client-supplied user metadata is NEVER trusted for role assignment.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_username TEXT;
BEGIN
  v_full_name := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), '');
  IF v_full_name IS NULL THEN
    v_full_name := split_part(NEW.email, '@', 1);
  END IF;

  v_username := NULLIF(lower(btrim(COALESCE(NEW.raw_user_meta_data ->> 'username', ''))), '');
  IF v_username IS NOT NULL AND v_username !~ '^[a-z0-9._-]{3,32}$' THEN
    v_username := NULL;
  END IF;

  INSERT INTO public.profiles (id, full_name, email, username, role)
  VALUES (NEW.id, left(v_full_name, 120), lower(NEW.email), v_username, 'user')
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- Prevent non-service-role clients from changing id, role, email, or created_at
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF COALESCE(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin') THEN
    IF NEW.id <> OLD.id THEN
      RAISE EXCEPTION 'Cannot modify profile id';
    END IF;
    IF NEW.role <> OLD.role THEN
      RAISE EXCEPTION 'Cannot modify profile role';
    END IF;
    IF NEW.email <> OLD.email THEN
      RAISE EXCEPTION 'Cannot modify profile email directly';
    END IF;
    IF NEW.created_at <> OLD.created_at THEN
      RAISE EXCEPTION 'Cannot modify created_at';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_privilege_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- Enforce that conversations pair exactly one admin with one standard user,
-- and that participants cannot be reassigned after creation.
CREATE OR REPLACE FUNCTION public.validate_conversation_participants()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_role TEXT;
  v_user_role TEXT;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.admin_id <> OLD.admin_id OR NEW.user_id <> OLD.user_id THEN
      RAISE EXCEPTION 'Conversation participants cannot be modified';
    END IF;
    RETURN NEW;
  END IF;

  SELECT role INTO v_admin_role FROM public.profiles WHERE id = NEW.admin_id;
  SELECT role INTO v_user_role FROM public.profiles WHERE id = NEW.user_id;

  IF v_admin_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'admin_id must reference a profile with role admin';
  END IF;

  IF v_user_role IS DISTINCT FROM 'user' THEN
    RAISE EXCEPTION 'user_id must reference a profile with role user';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_conversation_participants ON public.conversations;
CREATE TRIGGER trg_validate_conversation_participants
  BEFORE INSERT OR UPDATE ON public.conversations
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_conversation_participants();

-- Ensure message updates from clients can only modify is_read (no tampering with content or identity)
CREATE OR REPLACE FUNCTION public.restrict_message_updates()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF COALESCE(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin') THEN
    IF NEW.id <> OLD.id
       OR NEW.conversation_id <> OLD.conversation_id
       OR NEW.sender_id <> OLD.sender_id
       OR NEW.receiver_id <> OLD.receiver_id
       OR NEW.content <> OLD.content
       OR NEW.created_at <> OLD.created_at THEN
      RAISE EXCEPTION 'Only read status (is_read) may be updated on messages';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restrict_message_updates ON public.messages;
CREATE TRIGGER trg_restrict_message_updates
  BEFORE UPDATE ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.restrict_message_updates();

-- -----------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

-- Clean existing policies so script is safely re-runnable
DROP POLICY IF EXISTS "profiles_select_authorized" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_own_safe_fields" ON public.profiles;
DROP POLICY IF EXISTS "conversations_select_participants" ON public.conversations;
DROP POLICY IF EXISTS "conversations_insert_admin_only" ON public.conversations;
DROP POLICY IF EXISTS "messages_select_participants" ON public.messages;
DROP POLICY IF EXISTS "messages_insert_authorized_sender" ON public.messages;
DROP POLICY IF EXISTS "messages_update_receiver_read_status" ON public.messages;

-- PROFILES policies
-- 1) Users can view their own profile.
-- 2) Admin can view all profiles.
-- 3) Users can view ONLY the Admin profile assigned to their private conversation.
CREATE POLICY "profiles_select_authorized"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = id
    OR public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.conversations c
      WHERE c.user_id = auth.uid()
        AND c.admin_id = profiles.id
    )
  );

-- Users can update only their own non-privileged profile fields (trigger blocks role/email/id changes).
CREATE POLICY "profiles_update_own_safe_fields"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Note: No client INSERT or DELETE policies on public.profiles.
-- Account creation and role assignment happen strictly server-side via the Edge Function (service role).

-- CONVERSATIONS policies
-- Only the Admin and the paired User can view their conversation.
CREATE POLICY "conversations_select_participants"
  ON public.conversations
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = admin_id
    OR auth.uid() = user_id
  );

-- Only an authenticated Admin can initiate a conversation with a User.
CREATE POLICY "conversations_insert_admin_only"
  ON public.conversations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin()
    AND auth.uid() = admin_id
  );

-- Note: No UPDATE or DELETE policies on public.conversations. Participants are immutable.

-- MESSAGES policies
-- Only participants of the parent conversation can read messages.
CREATE POLICY "messages_select_participants"
  ON public.messages
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND (c.admin_id = auth.uid() OR c.user_id = auth.uid())
    )
  );

-- Sender must equal auth.uid(), receiver must be the exact counterpart in that conversation,
-- and new messages must always start unread.
CREATE POLICY "messages_insert_authorized_sender"
  ON public.messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND is_read = false
    AND EXISTS (
      SELECT 1
      FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND (
          (c.admin_id = auth.uid() AND receiver_id = c.user_id)
          OR (c.user_id = auth.uid() AND receiver_id = c.admin_id)
        )
    )
  );

-- Only the message receiver (who must belong to the conversation) can mark a message as read.
CREATE POLICY "messages_update_receiver_read_status"
  ON public.messages
  FOR UPDATE
  TO authenticated
  USING (
    receiver_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.conversations c
      WHERE c.id = messages.conversation_id
        AND (c.admin_id = auth.uid() OR c.user_id = auth.uid())
    )
  )
  WITH CHECK (
    receiver_id = auth.uid()
  );

-- Note: No DELETE policy on public.messages to prevent unauthorized deletion.

-- -----------------------------------------------------------------------------
-- 6. SUPABASE REALTIME
-- -----------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'conversations'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'profiles'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 7. INITIAL ADMIN SETUP (RUN MANUALLY AFTER CREATING THE ADMIN IN SUPABASE AUTH)
-- -----------------------------------------------------------------------------
-- Step 1: In Supabase Dashboard -> Authentication -> Users -> Add user, create your Admin account.
-- Step 2: Run the statement below replacing the email with your Admin account's email:
--
--   UPDATE public.profiles
--   SET role = 'admin', full_name = 'Workspace Admin'
--   WHERE lower(email) = lower('admin@yourcompany.com');
--
-- Tip: Never expose the Service Role Key in the frontend. Use the Edge Function
-- located at supabase/functions/create-user/index.ts to create User accounts.
