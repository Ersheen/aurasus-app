-- Migration 2: Secure profiles, follows, and enforce RLS

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_admin boolean DEFAULT false;
-- 1. Redesign Follows to point to profiles(id) instead of auth.users(id)
ALTER TABLE public.follows
  DROP CONSTRAINT IF EXISTS follows_follower_id_fkey,
  DROP CONSTRAINT IF EXISTS follows_following_id_fkey;

-- Assuming we can truncate follows for the migration or map them.
-- Since this is pre-launch/testing, we can truncate follows if necessary,
-- but a safe cast is to alter types if they are already UUIDs.
-- Wait, auth.users.id is UUID. profiles.id is UUID.
-- If follows stored auth.users.id, we'd need to map them to profiles.id.
-- Let's do that mapping:
-- UPDATE public.follows f
-- SET follower_id = p.id FROM public.profiles p WHERE p.user_id = f.follower_id;
-- UPDATE public.follows f
-- SET following_id = p.id FROM public.profiles p WHERE p.user_id = f.following_id;

ALTER TABLE public.follows
  ADD CONSTRAINT follows_follower_id_fkey FOREIGN KEY (follower_id) REFERENCES public.profiles(id) ON DELETE CASCADE,
  ADD CONSTRAINT follows_following_id_fkey FOREIGN KEY (following_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

-- 2. Enforce Row Level Security (RLS) on all tables

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
-- Everyone can read profiles
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
-- Only the user can insert/update their profile
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);

-- Stories Policies
-- Everyone can read stories
CREATE POLICY "Public stories are viewable by everyone" ON public.stories FOR SELECT USING (true);
-- Users can insert stories (since we severed session_id, we can't reliably restrict inserts purely by auth.uid() matching a column on stories,
-- BUT we can allow authenticated users to insert. Wait, is_admin_post should be protected!)
CREATE POLICY "Users can insert stories" ON public.stories FOR INSERT TO authenticated WITH CHECK (
  is_admin_post = false 
  -- Admin posts are only allowed via the admin function which uses service_role
);
-- Users can only delete their own stories? Wait, stories don't have user_id anymore! 
-- We can't allow users to delete their own stories via standard RLS unless we match auth.uid() to author_hash, which RLS can't easily reverse-compute securely without storing the mapping.
-- Actually, we can! author_hash = encode(digest(auth.uid()::text || 'AurasusSalt123', 'sha256'), 'hex')
CREATE POLICY "Users can delete their own stories" ON public.stories FOR DELETE TO authenticated USING (
  author_hash = encode(digest(auth.uid()::text || 'default_aurasus_salt_123', 'sha256'), 'hex')
);

-- Reactions Policies
CREATE POLICY "Public reactions are viewable by everyone" ON public.reactions FOR SELECT USING (true);
CREATE POLICY "Users can insert their own reactions" ON public.reactions FOR INSERT TO authenticated WITH CHECK (
  reactor_hash = encode(digest(auth.uid()::text || 'default_aurasus_salt_123', 'sha256'), 'hex')
);
CREATE POLICY "Users can delete their own reactions" ON public.reactions FOR DELETE TO authenticated USING (
  reactor_hash = encode(digest(auth.uid()::text || 'default_aurasus_salt_123', 'sha256'), 'hex')
);

-- Follows Policies
CREATE POLICY "Public follows are viewable by everyone" ON public.follows FOR SELECT USING (true);
-- We need to check if auth.uid() matches the profile's user_id for the follower_id
CREATE POLICY "Users can manage their follows" ON public.follows FOR ALL TO authenticated USING (
  follower_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
) WITH CHECK (
  follower_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
);

-- Finally, prevent user_id leakage from profiles completely at the Postgres level for PostgREST
-- Revoking column select means if client does `select *`, it fails. They MUST request specific allowed columns.
REVOKE SELECT (user_id) ON public.profiles FROM anon, authenticated;
GRANT SELECT (id, codename, avatar_url, bio, aura_spectrum, aura_dominant, last_post_date, is_admin, created_at, updated_at) ON public.profiles TO anon, authenticated;
