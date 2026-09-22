
CREATE OR REPLACE FUNCTION public.is_global_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'system_admin')
$$;

CREATE OR REPLACE FUNCTION public.user_can_access_department(_user_id uuid, _department_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_global_admin(_user_id)
     OR (_department_id IS NOT NULL AND _department_id = public.get_user_department(_user_id))
     OR (_department_id IS NOT NULL AND public.is_department_admin(_user_id, _department_id))
$$;

CREATE OR REPLACE FUNCTION public.can_view_case(_user_id uuid, _case_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_authorized_personnel(_user_id)
     AND EXISTS (
       SELECT 1 FROM public.cases c
       WHERE c.id = _case_id
         AND (
           public.user_can_access_department(_user_id, c.department_id)
           OR EXISTS (
             SELECT 1 FROM public.case_collaborating_departments cd
             WHERE cd.case_id = c.id
               AND cd.department_id = public.get_user_department(_user_id)
           )
         )
         AND (
           NOT public.is_officer_only(_user_id)
           OR (c.created_by = _user_id AND c.status = 'open')
         )
     );
$$;

REVOKE ALL ON FUNCTION public.is_global_admin(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.user_can_access_department(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_global_admin(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.user_can_access_department(uuid, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Authorized personnel can view cases" ON public.cases;
CREATE POLICY "Authorized personnel can view cases" ON public.cases
FOR SELECT TO authenticated
USING (public.can_view_case(auth.uid(), id));

DROP POLICY IF EXISTS "Lead detectives and admins can update cases" ON public.cases;
CREATE POLICY "Lead detectives and admins can update cases" ON public.cases
FOR UPDATE TO authenticated
USING (
  public.can_view_case(auth.uid(), id)
  AND (
    public.has_role(auth.uid(), 'system_admin')
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'lead_detective')
    OR lead_detective_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Authorized personnel can view collaborating departments" ON public.case_collaborating_departments;
CREATE POLICY "Authorized personnel can view collaborating departments" ON public.case_collaborating_departments
FOR SELECT TO authenticated
USING (
  public.can_view_case(auth.uid(), case_id)
  OR department_id = public.get_user_department(auth.uid())
);

DROP POLICY IF EXISTS "Authorized personnel can view informants" ON public.confidential_informants;
CREATE POLICY "Authorized personnel can view informants" ON public.confidential_informants
FOR SELECT TO authenticated
USING (
  public.is_authorized_personnel(auth.uid())
  AND public.user_can_access_department(auth.uid(), department_id)
);

DROP POLICY IF EXISTS "Lead detectives and admins can update informants" ON public.confidential_informants;
CREATE POLICY "Lead detectives and admins can update informants" ON public.confidential_informants
FOR UPDATE TO authenticated
USING (
  public.user_can_access_department(auth.uid(), department_id)
  AND (
    public.has_role(auth.uid(), 'system_admin')
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'lead_detective')
    OR handler_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Admins can delete informants" ON public.confidential_informants;
CREATE POLICY "Admins can delete informants" ON public.confidential_informants
FOR DELETE TO authenticated
USING (
  (public.has_role(auth.uid(), 'admin') AND public.user_can_access_department(auth.uid(), department_id))
  OR public.has_role(auth.uid(), 'system_admin')
);
