
-- officer-only = has 'officer' role and no higher role
CREATE OR REPLACE FUNCTION public.is_officer_only(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'officer')
     AND NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id
       AND role IN ('detective','lead_detective','admin','system_admin'));
$$;

CREATE OR REPLACE FUNCTION public.can_view_case(_user_id uuid, _case_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_authorized_personnel(_user_id)
     AND (
       NOT public.is_officer_only(_user_id)
       OR EXISTS (
         SELECT 1 FROM public.cases c
         WHERE c.id = _case_id
           AND c.created_by = _user_id
           AND c.status = 'open'
       )
     );
$$;

-- cases
DROP POLICY IF EXISTS "Authorized personnel can view cases" ON public.cases;
CREATE POLICY "Authorized personnel can view cases" ON public.cases
FOR SELECT TO authenticated
USING (
  is_authorized_personnel(auth.uid())
  AND (
    NOT public.is_officer_only(auth.uid())
    OR (created_by = auth.uid() AND status = 'open')
  )
);

-- evidence
DROP POLICY IF EXISTS "Authorized personnel can view evidence" ON public.evidence;
CREATE POLICY "Authorized personnel can view evidence" ON public.evidence
FOR SELECT TO authenticated
USING (public.can_view_case(auth.uid(), case_id));

-- case notes
DROP POLICY IF EXISTS "Authorized personnel can view notes" ON public.case_notes;
CREATE POLICY "Authorized personnel can view notes" ON public.case_notes
FOR SELECT TO authenticated
USING (public.can_view_case(auth.uid(), case_id));

-- case activities
DROP POLICY IF EXISTS "Authorized personnel can view activities" ON public.case_activities;
CREATE POLICY "Authorized personnel can view activities" ON public.case_activities
FOR SELECT TO authenticated
USING (public.can_view_case(auth.uid(), case_id));

-- case parties
DROP POLICY IF EXISTS "Authorized personnel can view case parties" ON public.case_parties;
CREATE POLICY "Authorized personnel can view case parties" ON public.case_parties
FOR SELECT TO authenticated
USING (public.can_view_case(auth.uid(), case_id));

-- case informants
DROP POLICY IF EXISTS "Authorized personnel can view case informants" ON public.case_informants;
CREATE POLICY "Authorized personnel can view case informants" ON public.case_informants
FOR SELECT TO authenticated
USING (public.can_view_case(auth.uid(), case_id));

-- case assignments
DROP POLICY IF EXISTS "Authorized personnel can view assignments" ON public.case_assignments;
CREATE POLICY "Authorized personnel can view assignments" ON public.case_assignments
FOR SELECT TO authenticated
USING (public.can_view_case(auth.uid(), case_id));

-- custody transfers
DROP POLICY IF EXISTS "Authorized personnel can view custody transfers" ON public.evidence_custody_transfers;
CREATE POLICY "Authorized personnel can view custody transfers" ON public.evidence_custody_transfers
FOR SELECT TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.evidence e
  WHERE e.id = evidence_id AND public.can_view_case(auth.uid(), e.case_id)
));
