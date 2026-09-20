
REVOKE ALL ON FUNCTION public.is_officer_only(uuid) FROM anon, public;
REVOKE ALL ON FUNCTION public.can_view_case(uuid, uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.is_officer_only(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_view_case(uuid, uuid) TO authenticated, service_role;
