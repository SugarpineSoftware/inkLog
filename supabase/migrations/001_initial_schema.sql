-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE account_type AS ENUM ('collector', 'artist', 'both');

CREATE TYPE body_location AS ENUM (
  'neck', 'chest', 'arm_upper', 'arm_lower', 'wrist',
  'hand', 'back_upper', 'back_lower', 'ribs', 'stomach',
  'hip', 'thigh', 'knee', 'calf', 'ankle', 'foot',
  'head', 'face', 'other'
);

CREATE TYPE body_side AS ENUM ('left', 'right', 'center', 'full');

CREATE TYPE tattoo_style AS ENUM (
  'traditional', 'neo_traditional', 'japanese', 'blackwork',
  'realism', 'watercolor', 'geometric', 'tribal',
  'new_school', 'illustrative', 'fine_line', 'other'
);

CREATE TYPE color_type AS ENUM ('black_grey', 'color', 'mixed');

CREATE TYPE visibility AS ENUM ('public', 'followers', 'private');

-- ============================================================
-- USERS
-- ============================================================

CREATE TABLE public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT,
  bio TEXT,
  avatar_url TEXT,
  website_url TEXT,
  location TEXT,
  account_type account_type NOT NULL DEFAULT 'collector',
  is_verified BOOLEAN NOT NULL DEFAULT false,
  is_private BOOLEAN NOT NULL DEFAULT false,
  follower_count INTEGER NOT NULL DEFAULT 0,
  following_count INTEGER NOT NULL DEFAULT 0,
  tattoo_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_username ON public.users(username);
CREATE INDEX idx_users_account_type ON public.users(account_type);

-- ============================================================
-- ARTIST PROFILES
-- ============================================================

CREATE TABLE public.artist_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  studio_name TEXT,
  studio_address TEXT,
  studio_city TEXT,
  studio_country TEXT,
  years_experience INTEGER,
  booking_url TEXT,
  instagram_handle TEXT,
  hourly_rate INTEGER,
  accepts_walk_ins BOOLEAN NOT NULL DEFAULT false,
  styles TEXT[] NOT NULL DEFAULT '{}',
  specializations TEXT[] NOT NULL DEFAULT '{}',
  is_taking_clients BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_artist_profiles_user_id ON public.artist_profiles(user_id);
CREATE INDEX idx_artist_profiles_city ON public.artist_profiles(studio_city);
CREATE INDEX idx_artist_profiles_taking_clients ON public.artist_profiles(is_taking_clients);

-- ============================================================
-- TATTOOS
-- NOTE: references public.follows added in 002_social.sql
-- ============================================================

CREATE TABLE public.tattoos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  artist_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  artist_name TEXT,
  studio_name TEXT,
  title TEXT,
  description TEXT,
  body_location body_location NOT NULL,
  body_side body_side,
  style tattoo_style NOT NULL,
  color_type color_type NOT NULL,
  session_date DATE,
  session_number INTEGER NOT NULL DEFAULT 1,
  is_healed BOOLEAN NOT NULL DEFAULT false,
  is_finished BOOLEAN NOT NULL DEFAULT true,
  visibility visibility NOT NULL DEFAULT 'public',
  like_count INTEGER NOT NULL DEFAULT 0,
  save_count INTEGER NOT NULL DEFAULT 0,
  comment_count INTEGER NOT NULL DEFAULT 0,
  cover_image_url TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tattoos_user_id ON public.tattoos(user_id);
CREATE INDEX idx_tattoos_artist_user_id ON public.tattoos(artist_user_id);
CREATE INDEX idx_tattoos_visibility ON public.tattoos(visibility);
CREATE INDEX idx_tattoos_style ON public.tattoos(style);
CREATE INDEX idx_tattoos_created_at ON public.tattoos(created_at DESC);
CREATE INDEX idx_tattoos_public_created ON public.tattoos(created_at DESC) WHERE visibility = 'public';

-- ============================================================
-- TATTOO IMAGES
-- ============================================================

CREATE TABLE public.tattoo_images (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tattoo_id UUID NOT NULL REFERENCES public.tattoos(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  url TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  is_cover BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  taken_at DATE,
  is_healed_photo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tattoo_images_tattoo_id ON public.tattoo_images(tattoo_id);

-- ============================================================
-- TATTOO TAGS
-- ============================================================

CREATE TABLE public.tattoo_tags (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tattoo_id UUID NOT NULL REFERENCES public.tattoos(id) ON DELETE CASCADE,
  tag TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tattoo_tags_tattoo_id ON public.tattoo_tags(tattoo_id);
CREATE INDEX idx_tattoo_tags_tag ON public.tattoo_tags(tag);

-- ============================================================
-- UPDATED_AT TRIGGER
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_artist_profiles_updated_at
  BEFORE UPDATE ON public.artist_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tattoos_updated_at
  BEFORE UPDATE ON public.tattoos
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- TATTOO COUNT TRIGGER
-- ============================================================

CREATE OR REPLACE FUNCTION update_user_tattoo_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.users SET tattoo_count = tattoo_count + 1 WHERE id = NEW.user_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.users SET tattoo_count = GREATEST(tattoo_count - 1, 0) WHERE id = OLD.user_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tattoo_count_trigger
  AFTER INSERT OR DELETE ON public.tattoos
  FOR EACH ROW EXECUTE FUNCTION update_user_tattoo_count();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.artist_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tattoos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tattoo_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tattoo_tags ENABLE ROW LEVEL SECURITY;

-- Users
CREATE POLICY "users_select_all" ON public.users FOR SELECT USING (true);
CREATE POLICY "users_insert_own" ON public.users FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "users_update_own" ON public.users FOR UPDATE USING (auth.uid() = id);

-- Artist profiles
CREATE POLICY "artist_profiles_select_all" ON public.artist_profiles FOR SELECT USING (true);
CREATE POLICY "artist_profiles_insert_own" ON public.artist_profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "artist_profiles_update_own" ON public.artist_profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "artist_profiles_delete_own" ON public.artist_profiles FOR DELETE USING (auth.uid() = user_id);

-- Tattoos: visibility-based (follows table added in migration 002)
CREATE POLICY "tattoos_select" ON public.tattoos FOR SELECT USING (
  visibility = 'public'
  OR auth.uid() = user_id
);
CREATE POLICY "tattoos_insert_own" ON public.tattoos FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "tattoos_update_own" ON public.tattoos FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "tattoos_delete_own" ON public.tattoos FOR DELETE USING (auth.uid() = user_id);

-- Tattoo images
CREATE POLICY "tattoo_images_select" ON public.tattoo_images FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.tattoos t
    WHERE t.id = tattoo_id AND (t.visibility = 'public' OR auth.uid() = t.user_id)
  )
);
CREATE POLICY "tattoo_images_insert_own" ON public.tattoo_images FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.tattoos WHERE id = tattoo_id AND user_id = auth.uid())
);
CREATE POLICY "tattoo_images_update_own" ON public.tattoo_images FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.tattoos WHERE id = tattoo_id AND user_id = auth.uid())
);
CREATE POLICY "tattoo_images_delete_own" ON public.tattoo_images FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.tattoos WHERE id = tattoo_id AND user_id = auth.uid())
);

-- Tattoo tags
CREATE POLICY "tattoo_tags_select" ON public.tattoo_tags FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.tattoos t
    WHERE t.id = tattoo_id AND (t.visibility = 'public' OR auth.uid() = t.user_id)
  )
);
CREATE POLICY "tattoo_tags_insert_own" ON public.tattoo_tags FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.tattoos WHERE id = tattoo_id AND user_id = auth.uid())
);
CREATE POLICY "tattoo_tags_delete_own" ON public.tattoo_tags FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.tattoos WHERE id = tattoo_id AND user_id = auth.uid())
);
