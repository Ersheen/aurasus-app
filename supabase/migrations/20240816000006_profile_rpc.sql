-- Migration 6: Security Definer RPC to fetch profile by auth.uid()
-- This bypasses the RLS column REVOKE on user_id so the browser client
-- can find a profile after anonymous or Google sign-in.

CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS SETOF public.profiles AS $$
  SELECT * FROM public.profiles WHERE user_id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Allow authenticated and anon roles to call the function
GRANT EXECUTE ON FUNCTION public.get_my_profile() TO anon, authenticated;
