BEGIN;

SELECT plan(2);

-- Insert a phantom post that expired 1 hour ago
INSERT INTO public.stories (id, author_id, author_hash, content, is_phantom, phantom_expires_at)
VALUES (
    '55555555-5555-5555-5555-555555555555',
    '@testuser',
    'hash',
    'Expired phantom post',
    true,
    now() - interval '1 hour'
);

-- Insert a phantom post that expires in 1 hour
INSERT INTO public.stories (id, author_id, author_hash, content, is_phantom, phantom_expires_at)
VALUES (
    '66666666-6666-6666-6666-666666666666',
    '@testuser',
    'hash',
    'Active phantom post',
    true,
    now() + interval '1 hour'
);

-- Manually invoke the cleanup function
SELECT public.cleanup_phantom_posts();

-- Test 1: Expired phantom post is GONE from the DB
SELECT results_eq(
    'SELECT count(*)::int FROM public.stories WHERE id = ''55555555-5555-5555-5555-555555555555''',
    ARRAY[0],
    'Expired phantom post is permanently deleted from the DB by cleanup function'
);

-- Test 2: Active phantom post is STILL in the DB
SELECT results_eq(
    'SELECT count(*)::int FROM public.stories WHERE id = ''66666666-6666-6666-6666-666666666666''',
    ARRAY[1],
    'Active phantom post is retained in the DB by cleanup function'
);

SELECT * FROM finish();
ROLLBACK;
