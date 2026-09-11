-- Migration 8: Age Restriction & NSFW Content Filtering
-- Adds date_of_birth, is_under_age, show_nsfw to profiles
-- Adds is_nsfw to stories

-- ============================================
-- Profiles: Age & NSFW preferences
-- ============================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS date_of_birth date,
  ADD COLUMN IF NOT EXISTS is_under_age boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS show_nsfw boolean DEFAULT true;

-- ============================================
-- Stories: NSFW flag
-- ============================================

ALTER TABLE public.stories
  ADD COLUMN IF NOT EXISTS is_nsfw boolean DEFAULT false;

-- ============================================
-- Update RLS GRANT to include new columns
-- ============================================

-- Revoke the old grant and re-grant with new columns
REVOKE SELECT (id, codename, avatar_url, bio, aura_spectrum, aura_dominant, last_post_date, is_admin, created_at, updated_at) ON public.profiles FROM anon, authenticated;
GRANT SELECT (id, codename, avatar_url, bio, aura_spectrum, aura_dominant, last_post_date, is_admin, created_at, updated_at, is_under_age, show_nsfw) ON public.profiles TO anon, authenticated;

-- date_of_birth should NOT be publicly queryable — only the owner needs it
-- is_under_age and show_nsfw ARE needed for feed filtering logic
