-- Migration 6: Identity Seed & Google Linking
-- Adds support for seed-phrase based anonymous identity recovery
-- and optional Google account linking for cross-device access

-- Add seed_hash column for deterministic seed phrase lookup
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS seed_hash text UNIQUE;

-- Add google_email column for optional Google account linking
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS google_email text UNIQUE;

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_profiles_seed_hash ON public.profiles(seed_hash);
CREATE INDEX IF NOT EXISTS idx_profiles_google_email ON public.profiles(google_email);

-- Update RLS to allow profile lookup by seed_hash
-- (Already allowed by "Public profiles are viewable by everyone" policy)

-- Grant select on new columns
-- seed_hash is safe to expose (it's a hash, not the seed itself)
-- google_email is partially safe — we only expose it for linking checks
-- But to be safe, revoke it from anon/authenticated so only server can read it
REVOKE SELECT (seed_hash, google_email) ON public.profiles FROM anon, authenticated;

-- Grant to service_role only (server-side operations)
GRANT SELECT (seed_hash, google_email) ON public.profiles TO service_role;

-- Note: Run this migration via Supabase SQL editor or local supabase CLI
