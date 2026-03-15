-- ============================================================
-- FOLLOWS
-- ============================================================

CREATE TABLE public.follows (
  follower_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_id, following_id),
  CONSTRAINT no_self_follow CHECK (follower_id != following_id)
);

CREATE INDEX idx_follows_follower_id ON public.follows(follower_id);
CREATE INDEX idx_follows_following_id ON public.follows(following_id);

-- Update follower/following counts on follow
CREATE OR REPLACE FUNCTION update_follow_counts()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.users SET follower_count = follower_count + 1 WHERE id = NEW.following_id;
    UPDATE public.users SET following_count = following_count + 1 WHERE id = NEW.follower_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.users SET follower_count = GREATEST(follower_count - 1, 0) WHERE id = OLD.following_id;
    UPDATE public.users SET following_count = GREATEST(following_count - 1, 0) WHERE id = OLD.follower_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER follow_counts_trigger
  AFTER INSERT OR DELETE ON public.follows
  FOR EACH ROW EXECUTE FUNCTION update_follow_counts();

-- Update tattoo RLS to include followers visibility
DROP POLICY IF EXISTS "tattoos_select" ON public.tattoos;
CREATE POLICY "tattoos_select" ON public.tattoos FOR SELECT USING (
  visibility = 'public'
  OR auth.uid() = user_id
  OR (
    visibility = 'followers'
    AND EXISTS (
      SELECT 1 FROM public.follows
      WHERE follower_id = auth.uid() AND following_id = user_id
    )
  )
);

-- ============================================================
-- LIKES
-- ============================================================

CREATE TABLE public.likes (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tattoo_id UUID NOT NULL REFERENCES public.tattoos(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, tattoo_id)
);

CREATE INDEX idx_likes_tattoo_id ON public.likes(tattoo_id);
CREATE INDEX idx_likes_user_id ON public.likes(user_id);

CREATE OR REPLACE FUNCTION update_tattoo_like_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.tattoos SET like_count = like_count + 1 WHERE id = NEW.tattoo_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.tattoos SET like_count = GREATEST(like_count - 1, 0) WHERE id = OLD.tattoo_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tattoo_like_count_trigger
  AFTER INSERT OR DELETE ON public.likes
  FOR EACH ROW EXECUTE FUNCTION update_tattoo_like_count();

-- ============================================================
-- SAVE COLLECTIONS
-- ============================================================

CREATE TABLE public.save_collections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_private BOOLEAN NOT NULL DEFAULT false,
  cover_url TEXT,
  tattoo_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_save_collections_user_id ON public.save_collections(user_id);

CREATE TRIGGER update_save_collections_updated_at
  BEFORE UPDATE ON public.save_collections
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- SAVES
-- ============================================================

CREATE TABLE public.saves (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tattoo_id UUID NOT NULL REFERENCES public.tattoos(id) ON DELETE CASCADE,
  collection_id UUID REFERENCES public.save_collections(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, tattoo_id)
);

CREATE INDEX idx_saves_tattoo_id ON public.saves(tattoo_id);
CREATE INDEX idx_saves_collection_id ON public.saves(collection_id);

CREATE OR REPLACE FUNCTION update_tattoo_save_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.tattoos SET save_count = save_count + 1 WHERE id = NEW.tattoo_id;
    IF NEW.collection_id IS NOT NULL THEN
      UPDATE public.save_collections SET tattoo_count = tattoo_count + 1 WHERE id = NEW.collection_id;
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.tattoos SET save_count = GREATEST(save_count - 1, 0) WHERE id = OLD.tattoo_id;
    IF OLD.collection_id IS NOT NULL THEN
      UPDATE public.save_collections SET tattoo_count = GREATEST(tattoo_count - 1, 0) WHERE id = OLD.collection_id;
    END IF;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tattoo_save_count_trigger
  AFTER INSERT OR DELETE ON public.saves
  FOR EACH ROW EXECUTE FUNCTION update_tattoo_save_count();

-- ============================================================
-- COMMENTS
-- ============================================================

CREATE TABLE public.comments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tattoo_id UUID NOT NULL REFERENCES public.tattoos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.comments(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  like_count INTEGER NOT NULL DEFAULT 0,
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_comments_tattoo_id ON public.comments(tattoo_id, created_at DESC);
CREATE INDEX idx_comments_parent_id ON public.comments(parent_id);
CREATE INDEX idx_comments_user_id ON public.comments(user_id);

CREATE TRIGGER update_comments_updated_at
  BEFORE UPDATE ON public.comments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE FUNCTION update_tattoo_comment_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.tattoos SET comment_count = comment_count + 1 WHERE id = NEW.tattoo_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.tattoos SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = OLD.tattoo_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tattoo_comment_count_trigger
  AFTER INSERT OR DELETE ON public.comments
  FOR EACH ROW EXECUTE FUNCTION update_tattoo_comment_count();

-- ============================================================
-- COMMENT LIKES
-- ============================================================

CREATE TABLE public.comment_likes (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  comment_id UUID NOT NULL REFERENCES public.comments(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, comment_id)
);

CREATE OR REPLACE FUNCTION update_comment_like_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.comments SET like_count = like_count + 1 WHERE id = NEW.comment_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.comments SET like_count = GREATEST(like_count - 1, 0) WHERE id = OLD.comment_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER comment_like_count_trigger
  AFTER INSERT OR DELETE ON public.comment_likes
  FOR EACH ROW EXECUTE FUNCTION update_comment_like_count();

-- ============================================================
-- INQUIRIES
-- ============================================================

CREATE TYPE inquiry_status AS ENUM ('pending', 'read', 'replied', 'closed');

CREATE TABLE public.inquiries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  artist_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  sender_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  reference_tattoo_ids UUID[] NOT NULL DEFAULT '{}',
  status inquiry_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_inquiries_artist_user_id ON public.inquiries(artist_user_id, created_at DESC);
CREATE INDEX idx_inquiries_sender_user_id ON public.inquiries(sender_user_id);

CREATE TRIGGER update_inquiries_updated_at
  BEFORE UPDATE ON public.inquiries
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.save_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comment_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;

-- Follows
CREATE POLICY "follows_select_all" ON public.follows FOR SELECT USING (true);
CREATE POLICY "follows_insert_own" ON public.follows FOR INSERT WITH CHECK (auth.uid() = follower_id);
CREATE POLICY "follows_delete_own" ON public.follows FOR DELETE USING (auth.uid() = follower_id);

-- Likes
CREATE POLICY "likes_select_all" ON public.likes FOR SELECT USING (true);
CREATE POLICY "likes_insert_own" ON public.likes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "likes_delete_own" ON public.likes FOR DELETE USING (auth.uid() = user_id);

-- Saves
CREATE POLICY "saves_select_own" ON public.saves FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "saves_insert_own" ON public.saves FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "saves_delete_own" ON public.saves FOR DELETE USING (auth.uid() = user_id);

-- Save collections
CREATE POLICY "save_collections_select" ON public.save_collections FOR SELECT USING (
  auth.uid() = user_id OR is_private = false
);
CREATE POLICY "save_collections_insert_own" ON public.save_collections FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "save_collections_update_own" ON public.save_collections FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "save_collections_delete_own" ON public.save_collections FOR DELETE USING (auth.uid() = user_id);

-- Comments
CREATE POLICY "comments_select" ON public.comments FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.tattoos t
    WHERE t.id = tattoo_id AND (t.visibility = 'public' OR auth.uid() = t.user_id)
  )
);
CREATE POLICY "comments_insert_auth" ON public.comments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "comments_update_own" ON public.comments FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "comments_delete_own" ON public.comments FOR DELETE USING (
  auth.uid() = user_id
  OR EXISTS (SELECT 1 FROM public.tattoos WHERE id = tattoo_id AND user_id = auth.uid())
);

-- Comment likes
CREATE POLICY "comment_likes_select_all" ON public.comment_likes FOR SELECT USING (true);
CREATE POLICY "comment_likes_insert_own" ON public.comment_likes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "comment_likes_delete_own" ON public.comment_likes FOR DELETE USING (auth.uid() = user_id);

-- Inquiries
CREATE POLICY "inquiries_select_parties" ON public.inquiries FOR SELECT USING (
  auth.uid() = artist_user_id OR auth.uid() = sender_user_id
);
CREATE POLICY "inquiries_insert_auth" ON public.inquiries FOR INSERT WITH CHECK (auth.uid() = sender_user_id);
CREATE POLICY "inquiries_update_artist" ON public.inquiries FOR UPDATE USING (auth.uid() = artist_user_id);
