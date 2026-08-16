-- Sever relational links between stories and auth.users / profiles
ALTER TABLE public.stories 
  ADD COLUMN author_hash text,
  ADD COLUMN author_avatar text,
  ADD COLUMN author_aura_dominant text;

-- (Optional) If there is existing data, we can migrate it before dropping.
-- UPDATE public.stories s
-- SET author_hash = encode(digest(s.session_id::text || 'AurasusSalt123', 'sha256'), 'hex'),
--     author_avatar = p.avatar_url,
--     author_aura_dominant = p.aura_dominant
-- FROM public.profiles p
-- WHERE s.profile_id = p.id;

ALTER TABLE public.stories
  DROP COLUMN session_id CASCADE,
  DROP COLUMN profile_id CASCADE;

-- Reactions also need to stop leaking session_id. 
-- Wait, reactions need to prevent duplicate reactions from the same user.
-- If we replace session_id with reactor_hash, the unique constraint still works!
ALTER TABLE public.reactions
  ADD COLUMN reactor_hash text;

-- UPDATE public.reactions
-- SET reactor_hash = encode(digest(session_id::text || 'AurasusSalt123', 'sha256'), 'hex');

ALTER TABLE public.reactions
  DROP COLUMN session_id CASCADE;

ALTER TABLE public.reactions
  ADD UNIQUE (story_id, reactor_hash, reaction_type);

-- Drop the old view and recreate it without session_id dependencies
DROP VIEW IF EXISTS public.user_scores;

-- The user_scores view relies on stories.session_id and reactions.session_id which no longer exist.
-- To gamify securely, we must use the author_id (codename) as the key instead of user_id!
CREATE OR REPLACE VIEW public.user_scores AS
SELECT 
    p.codename as latest_alias,
    COALESCE(SUM(r.count), 0) as aura_score,
    COUNT(DISTINCT s.id) as total_stories
FROM public.profiles p
LEFT JOIN public.stories s ON s.author_id = '@' || p.codename
LEFT JOIN (
    SELECT story_id, count(*) as count 
    FROM public.reactions 
    GROUP BY story_id
) r ON r.story_id = s.id
GROUP BY p.codename;
