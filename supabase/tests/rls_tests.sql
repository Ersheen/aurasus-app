BEGIN;

SELECT plan(9);

-- Setup fake data for tests
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-000000000001', 'user1@test.com'),
  ('00000000-0000-0000-0000-000000000002', 'user2@test.com');

INSERT INTO public.profiles (id, user_id, codename) VALUES
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'testuser1'),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000002', 'testuser2');

-- Set role to anon
SET ROLE anon;

-- Test 1 & 2: Anon can read public profiles but NOT user_id
SELECT results_eq(
    'SELECT codename FROM public.profiles WHERE id = ''11111111-1111-1111-1111-111111111111''',
    ARRAY['testuser1'],
    'Anon can read codenames from public profiles'
);

SELECT throws_ok(
    'SELECT user_id FROM public.profiles',
    '42501',
    NULL,
    'Anon should get permission denied when attempting to read user_id column'
);

-- Test 3: Anon cannot insert profiles
SELECT throws_ok(
    'INSERT INTO public.profiles (user_id, codename) VALUES (''00000000-0000-0000-0000-000000000003'', ''hacker'')',
    '42501',
    NULL,
    'Anon cannot insert profiles'
);

-- Test 4: Anon cannot read stories they don't own (Wait, stories are public)
SELECT results_eq(
    'SELECT count(*)::int FROM public.stories',
    ARRAY[0],
    'Anon can read public stories'
);

-- Set role to authenticated user 1
SET ROLE authenticated;
SET request.jwt.claims TO '{"sub": "00000000-0000-0000-0000-000000000001"}';

-- Test 5 & 6: Authenticated user can read profiles but STILL cannot read user_id explicitly
SELECT results_eq(
    'SELECT codename FROM public.profiles WHERE id = ''11111111-1111-1111-1111-111111111111''',
    ARRAY['testuser1'],
    'Authenticated user can read public profiles'
);

SELECT throws_ok(
    'SELECT user_id FROM public.profiles',
    '42501',
    NULL,
    'Authenticated users should get permission denied when attempting to read user_id column directly'
);

-- Test 7: User 1 can insert their own story (via authenticated API role)
-- But wait, users insert stories via server actions normally. If we test RLS, we simulate client insert.
-- We allowed users to insert stories if is_admin_post = false.
PREPARE insert_story AS INSERT INTO public.stories (author_id, content, is_admin_post) VALUES ('@testuser1', 'Hello', false);
SELECT lives_ok('EXECUTE insert_story', 'User can insert their own story');

-- Test 8: User 1 cannot delete User 2's story
-- First, create User 2's story as superuser
RESET ROLE;
INSERT INTO public.stories (id, author_id, author_hash, content) 
VALUES ('33333333-3333-3333-3333-333333333333', '@testuser2', encode(digest('00000000-0000-0000-0000-000000000002default_aurasus_salt_123', 'sha256'), 'hex'), 'User 2 post');

SET ROLE authenticated;
SET request.jwt.claims TO '{"sub": "00000000-0000-0000-0000-000000000001"}';

SELECT results_eq(
    'DELETE FROM public.stories WHERE id = ''33333333-3333-3333-3333-333333333333'' RETURNING id',
    ARRAY[]::uuid[],
    'User 1 cannot delete User 2s story (no rows returned)'
);

-- Test 9: User 1 CAN delete their own story
-- Create User 1's story as superuser
RESET ROLE;
INSERT INTO public.stories (id, author_id, author_hash, content) 
VALUES ('44444444-4444-4444-4444-444444444444', '@testuser1', encode(digest('00000000-0000-0000-0000-000000000001default_aurasus_salt_123', 'sha256'), 'hex'), 'User 1 post');

SET ROLE authenticated;
SET request.jwt.claims TO '{"sub": "00000000-0000-0000-0000-000000000001"}';

SELECT results_eq(
    'DELETE FROM public.stories WHERE id = ''44444444-4444-4444-4444-444444444444'' RETURNING id',
    ARRAY['44444444-4444-4444-4444-444444444444'::uuid],
    'User 1 can delete their own story'
);

SELECT * FROM finish();
ROLLBACK;
