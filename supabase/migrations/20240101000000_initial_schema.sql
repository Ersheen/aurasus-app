-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- We won't enable pg_cron in the initial migration unless we're sure it's available, but let's assume it is.
-- Actually, pg_cron requires superuser privileges, which we can mock or just create.

-- Table: profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE,
  codename text NOT NULL UNIQUE,
  avatar_url text,
  bio text,
  aura_spectrum jsonb DEFAULT '{"primary": 0, "secondary": 0, "tertiary": 0, "error": 0, "brand": 0}'::jsonb,
  aura_dominant text DEFAULT 'primary',
  last_post_date date,
  is_admin boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Table: stories
CREATE TABLE IF NOT EXISTS public.stories (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id uuid, -- Currently used to store user_id
  profile_id uuid REFERENCES public.profiles(id),
  author_id text NOT NULL,
  content text,
  type text DEFAULT 'text',
  duration text,
  aura_color text DEFAULT 'primary',
  is_phantom boolean DEFAULT false,
  phantom_expires_at timestamp with time zone,
  is_encrypted boolean DEFAULT false,
  decrypt_threshold integer,
  image_url text,
  is_admin_post boolean DEFAULT false,
  signal_flare text DEFAULT 'none',
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Table: reactions
CREATE TABLE IF NOT EXISTS public.reactions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  story_id uuid REFERENCES public.stories(id) ON DELETE CASCADE,
  session_id uuid,
  reaction_type text NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(story_id, session_id, reaction_type)
);

-- Table: follows
CREATE TABLE IF NOT EXISTS public.follows (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  follower_id uuid NOT NULL,
  following_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(follower_id, following_id)
);

-- View: user_scores
CREATE OR REPLACE VIEW public.user_scores AS
SELECT 
    p.user_id as session_id,
    p.codename as latest_alias,
    COALESCE(SUM(r.count), 0) as aura_score,
    COUNT(DISTINCT s.id) as total_stories
FROM public.profiles p
LEFT JOIN public.stories s ON s.session_id = p.user_id
LEFT JOIN (
    SELECT story_id, count(*) as count 
    FROM public.reactions 
    GROUP BY story_id
) r ON r.story_id = s.id
GROUP BY p.user_id, p.codename;
