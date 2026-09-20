CREATE TABLE public.case_collaborating_departments (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  case_id uuid NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  notes text,
  added_by uuid NOT NULL,
  added_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (case_id, department_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.case_collaborating_departments TO authenticated;
GRANT ALL ON public.case_collaborating_departments TO service_role;

ALTER TABLE public.case_collaborating_departments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authorized personnel can view collaborating departments"
ON public.case_collaborating_departments FOR SELECT TO authenticated
USING (public.is_authorized_personnel(auth.uid()));

CREATE POLICY "Authorized personnel can add collaborating departments"
ON public.case_collaborating_departments FOR INSERT TO authenticated
WITH CHECK (public.is_authorized_personnel(auth.uid()) AND added_by = auth.uid());

CREATE POLICY "Leads and admins can remove collaborating departments"
ON public.case_collaborating_departments FOR DELETE TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR
  public.has_role(auth.uid(), 'system_admin') OR
  public.has_role(auth.uid(), 'lead_detective') OR
  added_by = auth.uid()
);