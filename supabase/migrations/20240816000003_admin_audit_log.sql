-- Migration 3: Admin Audit Log

CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  actor_id uuid NOT NULL, -- The admin's user_id (not anonymous, because it's an internal audit log)
  action text NOT NULL,
  target_id text NOT NULL,
  timestamp timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

-- Admins can view the audit log (but wait, auth.uid() = actor_id? No, maybe only superuser or other admins can view)
-- For now, allow admins to read the audit log
CREATE POLICY "Admins can view audit log" ON public.admin_audit_log FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND is_admin = true)
);

-- Note: We do NOT allow inserts from the client via RLS. The audit log is only written to server-side using the service_role key, or via a secure Postgres function.
-- Actually, we can allow admins to insert if they want, but service_role is safer.
-- Let's just enforce that no one can insert/delete/update via standard RLS.
