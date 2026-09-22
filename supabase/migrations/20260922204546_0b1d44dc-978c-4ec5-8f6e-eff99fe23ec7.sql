CREATE TABLE public.user_department_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  badge_number text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, department_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_department_badges TO authenticated;
GRANT ALL ON public.user_department_badges TO service_role;

ALTER TABLE public.user_department_badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own department badges"
ON public.user_department_badges FOR ALL TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins view badges in their department"
ON public.user_department_badges FOR SELECT TO authenticated
USING (public.is_global_admin(auth.uid()) OR public.is_department_admin(auth.uid(), department_id));

CREATE TRIGGER update_user_department_badges_updated_at
BEFORE UPDATE ON public.user_department_badges
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();