DROP POLICY IF EXISTS "Lead detectives can manage assignments" ON public.case_assignments;

CREATE POLICY "Detectives can manage assignments"
ON public.case_assignments FOR ALL TO authenticated
USING (
  public.can_view_case(auth.uid(), case_id)
  AND (
    public.has_role(auth.uid(), 'system_admin')
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'lead_detective')
    OR public.has_role(auth.uid(), 'detective')
  )
)
WITH CHECK (
  public.can_view_case(auth.uid(), case_id)
  AND (
    public.has_role(auth.uid(), 'system_admin')
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'lead_detective')
    OR public.has_role(auth.uid(), 'detective')
  )
);