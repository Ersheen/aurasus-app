-- Migration 4: Phantom Post Deletion via pg_cron

-- Ensure pg_cron is enabled
CREATE EXTENSION IF NOT EXISTS "pg_cron";

-- Create a function to clean up phantom posts
CREATE OR REPLACE FUNCTION public.cleanup_phantom_posts()
RETURNS void AS $$
BEGIN
  -- Delete all stories where is_phantom is true and phantom_expires_at is in the past
  DELETE FROM public.stories
  WHERE is_phantom = true 
  AND phantom_expires_at < now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Schedule the cleanup job to run every minute
-- (Depending on the Supabase setup, pg_cron jobs are typically scheduled by superuser)
-- We'll use a standard cron expression.
SELECT cron.schedule(
  'cleanup_phantom_posts_job', 
  '* * * * *', -- every minute
  'SELECT public.cleanup_phantom_posts()'
);
