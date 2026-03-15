-- ============================================================
-- NOTIFICATION TYPE ENUM
-- ============================================================

CREATE TYPE notification_type AS ENUM (
  'follow', 'like', 'comment', 'comment_like', 'mention', 'artist_tag'
);

-- ============================================================
-- NOTIFICATIONS TABLE
-- ============================================================

CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipient_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type notification_type NOT NULL,
  tattoo_id UUID REFERENCES public.tattoos(id) ON DELETE CASCADE,
  comment_id UUID REFERENCES public.comments(id) ON DELETE CASCADE,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_recipient ON public.notifications(recipient_id, is_read, created_at DESC);
CREATE INDEX idx_notifications_created_at ON public.notifications(created_at DESC);

-- ============================================================
-- AUTO-CREATE NOTIFICATIONS ON SOCIAL EVENTS
-- ============================================================

-- On follow: notify the person being followed
CREATE OR REPLACE FUNCTION notify_on_follow()
RETURNS TRIGGER AS $$
BEGIN
  -- Don't notify if following yourself (shouldn't happen due to constraint)
  IF NEW.follower_id = NEW.following_id THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.notifications (recipient_id, actor_id, type)
  VALUES (NEW.following_id, NEW.follower_id, 'follow');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER follow_notification_trigger
  AFTER INSERT ON public.follows
  FOR EACH ROW EXECUTE FUNCTION notify_on_follow();

-- On like: notify tattoo owner
CREATE OR REPLACE FUNCTION notify_on_like()
RETURNS TRIGGER AS $$
DECLARE
  v_tattoo_owner UUID;
BEGIN
  SELECT user_id INTO v_tattoo_owner FROM public.tattoos WHERE id = NEW.tattoo_id;
  -- Don't notify if you like your own tattoo
  IF NEW.user_id = v_tattoo_owner THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.notifications (recipient_id, actor_id, type, tattoo_id)
  VALUES (v_tattoo_owner, NEW.user_id, 'like', NEW.tattoo_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER like_notification_trigger
  AFTER INSERT ON public.likes
  FOR EACH ROW EXECUTE FUNCTION notify_on_like();

-- On comment: notify tattoo owner (and parent comment author for replies)
CREATE OR REPLACE FUNCTION notify_on_comment()
RETURNS TRIGGER AS $$
DECLARE
  v_tattoo_owner UUID;
  v_parent_author UUID;
BEGIN
  SELECT user_id INTO v_tattoo_owner FROM public.tattoos WHERE id = NEW.tattoo_id;

  -- Notify tattoo owner (if not the commenter)
  IF NEW.user_id != v_tattoo_owner THEN
    INSERT INTO public.notifications (recipient_id, actor_id, type, tattoo_id, comment_id)
    VALUES (v_tattoo_owner, NEW.user_id, 'comment', NEW.tattoo_id, NEW.id);
  END IF;

  -- If reply, also notify parent comment author
  IF NEW.parent_id IS NOT NULL THEN
    SELECT user_id INTO v_parent_author FROM public.comments WHERE id = NEW.parent_id;
    IF v_parent_author IS NOT NULL AND v_parent_author != NEW.user_id AND v_parent_author != v_tattoo_owner THEN
      INSERT INTO public.notifications (recipient_id, actor_id, type, tattoo_id, comment_id)
      VALUES (v_parent_author, NEW.user_id, 'comment', NEW.tattoo_id, NEW.id);
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER comment_notification_trigger
  AFTER INSERT ON public.comments
  FOR EACH ROW EXECUTE FUNCTION notify_on_comment();

-- On comment like: notify comment author
CREATE OR REPLACE FUNCTION notify_on_comment_like()
RETURNS TRIGGER AS $$
DECLARE
  v_comment_author UUID;
BEGIN
  SELECT user_id INTO v_comment_author FROM public.comments WHERE id = NEW.comment_id;
  IF NEW.user_id != v_comment_author THEN
    INSERT INTO public.notifications (recipient_id, actor_id, type, comment_id)
    VALUES (v_comment_author, NEW.user_id, 'comment_like', NEW.comment_id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER comment_like_notification_trigger
  AFTER INSERT ON public.comment_likes
  FOR EACH ROW EXECUTE FUNCTION notify_on_comment_like();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT USING (auth.uid() = recipient_id);
CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE USING (auth.uid() = recipient_id);
-- Service role can insert (triggered functions use SECURITY DEFINER)
