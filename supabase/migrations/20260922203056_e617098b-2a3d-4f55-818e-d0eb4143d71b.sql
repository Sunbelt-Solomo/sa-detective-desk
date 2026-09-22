REVOKE ALL ON FUNCTION public.generate_case_number() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.generate_case_number() FROM anon;
REVOKE ALL ON FUNCTION public.generate_case_number() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.generate_case_number() TO service_role;