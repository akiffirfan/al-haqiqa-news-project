-- Close two open INSERT policies.
-- "System can insert audit logs" had no role and WITH CHECK (true), so anyone holding the
-- public anon key could write forged audit entries under any user_id. Authenticated users
-- can still log their own actions through "Authenticated can insert audit logs".
DROP POLICY IF EXISTS "System can insert audit logs" ON public.audit_logs;

-- Same problem on security_events: restrict to signed-in users logging for themselves.
DROP POLICY IF EXISTS "Anyone can insert security events" ON public.security_events;
CREATE POLICY "Authenticated can insert own security events"
  ON public.security_events FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);
