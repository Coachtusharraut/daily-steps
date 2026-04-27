-- Pin search_path on gen_invite_code
CREATE OR REPLACE FUNCTION public.gen_invite_code()
RETURNS text LANGUAGE sql SET search_path = public
AS $$ SELECT upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)) $$;

-- Revoke public execute on SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.gen_invite_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.gen_invite_code() TO authenticated;