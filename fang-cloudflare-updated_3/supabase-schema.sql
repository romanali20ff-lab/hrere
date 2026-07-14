-- Fang Bio Link Platform — Supabase Schema
-- Run this in your Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Profiles table (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id          UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username         TEXT UNIQUE,
  display_name     TEXT,
  bio              TEXT,
  avatar_url       TEXT,
  discord_id       TEXT,
  discord_username TEXT,
  discord_avatar   TEXT,
  email            TEXT,
  country          TEXT,         -- user-selected country code e.g. "US"
  website          TEXT,         -- personal website URL
  pronouns         TEXT,         -- e.g. "he/him"
  is_pro           BOOLEAN NOT NULL DEFAULT false,
  whop_user_id     TEXT,
  template         TEXT NOT NULL DEFAULT 'classic',
  background_type  TEXT NOT NULL DEFAULT 'solid',
  background_value TEXT,
  custom_cursor    TEXT,
  accent_color     TEXT DEFAULT '#ff8c00',
  views_count      INTEGER NOT NULL DEFAULT 0,
  total_clicks     INTEGER NOT NULL DEFAULT 0,
  music_url        TEXT,
  badges           TEXT[] DEFAULT '{}',
  verified         BOOLEAN NOT NULL DEFAULT false,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Links table
CREATE TABLE IF NOT EXISTS public.links (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  url         TEXT NOT NULL,
  icon        TEXT,
  clicks      INTEGER NOT NULL DEFAULT 0,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Social links table
CREATE TABLE IF NOT EXISTS public.social_links (
  id       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  url      TEXT NOT NULL,
  UNIQUE(user_id, platform)
);

-- Page views table (analytics)
CREATE TABLE IF NOT EXISTS public.page_views (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  username   TEXT NOT NULL,
  referrer   TEXT,
  country    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Increment views RPC function
CREATE OR REPLACE FUNCTION public.increment_views(p_profile_id UUID)
RETURNS void AS $$
  UPDATE public.profiles
  SET views_count = views_count + 1, updated_at = now()
  WHERE id = p_profile_id;
$$ LANGUAGE sql SECURITY DEFINER;

-- Increment link clicks RPC function
CREATE OR REPLACE FUNCTION public.increment_link_clicks(p_link_id UUID, p_profile_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.links SET clicks = clicks + 1 WHERE id = p_link_id;
  UPDATE public.profiles SET total_clicks = total_clicks + 1, updated_at = now() WHERE id = p_profile_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: auto-create profile on new auth user (supports both Discord OAuth + Email)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  discord_id_val       TEXT;
  discord_username_val TEXT;
  discord_avatar_val   TEXT;
  display_name_val     TEXT;
BEGIN
  -- Discord OAuth users have provider_id in metadata
  discord_id_val       := NEW.raw_user_meta_data->>'provider_id';
  discord_username_val := COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    NEW.raw_user_meta_data->>'preferred_username',
    split_part(COALESCE(NEW.email, ''), '@', 1)
  );
  discord_avatar_val   := NEW.raw_user_meta_data->>'avatar_url';
  display_name_val     := COALESCE(discord_username_val, split_part(COALESCE(NEW.email, ''), '@', 1));

  INSERT INTO public.profiles (
    user_id, discord_id, discord_username, discord_avatar,
    avatar_url, display_name, email
  )
  VALUES (
    NEW.id,
    discord_id_val,
    CASE WHEN discord_id_val IS NOT NULL THEN discord_username_val ELSE NULL END,
    discord_avatar_val,
    discord_avatar_val,
    display_name_val,
    NEW.email
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Row Level Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.page_views ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "Profiles are publicly viewable" ON public.profiles;
CREATE POLICY "Profiles are publicly viewable" ON public.profiles
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = user_id);

-- Links policies
DROP POLICY IF EXISTS "Links are publicly viewable" ON public.links;
CREATE POLICY "Links are publicly viewable" ON public.links
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can manage own links" ON public.links;
CREATE POLICY "Users can manage own links" ON public.links
  FOR ALL USING (auth.uid() = (SELECT user_id FROM public.profiles WHERE id = links.user_id));

-- Social links policies
DROP POLICY IF EXISTS "Social links are publicly viewable" ON public.social_links;
CREATE POLICY "Social links are publicly viewable" ON public.social_links
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can manage own social links" ON public.social_links;
CREATE POLICY "Users can manage own social links" ON public.social_links
  FOR ALL USING (auth.uid() = (SELECT user_id FROM public.profiles WHERE id = social_links.user_id));

-- Page views policies
DROP POLICY IF EXISTS "Anyone can insert page views" ON public.page_views;
CREATE POLICY "Anyone can insert page views" ON public.page_views
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Users can view own analytics" ON public.page_views;
CREATE POLICY "Users can view own analytics" ON public.page_views
  FOR SELECT USING (
    profile_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  );

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_profiles_username  ON public.profiles(username);
CREATE INDEX IF NOT EXISTS idx_profiles_views     ON public.profiles(views_count DESC);
CREATE INDEX IF NOT EXISTS idx_links_user_id      ON public.links(user_id);
CREATE INDEX IF NOT EXISTS idx_page_views_profile ON public.page_views(profile_id);
CREATE INDEX IF NOT EXISTS idx_page_views_date    ON public.page_views(created_at DESC);
