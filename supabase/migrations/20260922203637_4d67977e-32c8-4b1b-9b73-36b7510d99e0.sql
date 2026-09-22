
ALTER TABLE public.case_activities DROP CONSTRAINT IF EXISTS case_activities_case_id_fkey;
ALTER TABLE public.case_activities ADD CONSTRAINT case_activities_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.cases(id) ON DELETE CASCADE;

ALTER TABLE public.case_assignments DROP CONSTRAINT IF EXISTS case_assignments_case_id_fkey;
ALTER TABLE public.case_assignments ADD CONSTRAINT case_assignments_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.cases(id) ON DELETE CASCADE;

ALTER TABLE public.case_notes DROP CONSTRAINT IF EXISTS case_notes_case_id_fkey;
ALTER TABLE public.case_notes ADD CONSTRAINT case_notes_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.cases(id) ON DELETE CASCADE;

ALTER TABLE public.case_parties DROP CONSTRAINT IF EXISTS case_parties_case_id_fkey;
ALTER TABLE public.case_parties ADD CONSTRAINT case_parties_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.cases(id) ON DELETE CASCADE;

ALTER TABLE public.case_informants DROP CONSTRAINT IF EXISTS case_informants_case_id_fkey;
ALTER TABLE public.case_informants ADD CONSTRAINT case_informants_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.cases(id) ON DELETE CASCADE;

ALTER TABLE public.case_collaborating_departments DROP CONSTRAINT IF EXISTS case_collaborating_departments_case_id_fkey;
ALTER TABLE public.case_collaborating_departments ADD CONSTRAINT case_collaborating_departments_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.cases(id) ON DELETE CASCADE;

ALTER TABLE public.evidence_custody_transfers DROP CONSTRAINT IF EXISTS evidence_custody_transfers_evidence_id_fkey;
ALTER TABLE public.evidence_custody_transfers ADD CONSTRAINT evidence_custody_transfers_evidence_id_fkey FOREIGN KEY (evidence_id) REFERENCES public.evidence(id) ON DELETE CASCADE;

ALTER TABLE public.evidence DROP CONSTRAINT IF EXISTS evidence_case_id_fkey;
ALTER TABLE public.evidence ADD CONSTRAINT evidence_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.cases(id) ON DELETE CASCADE;

DROP POLICY IF EXISTS "Admins can delete cases" ON public.cases;
CREATE POLICY "Admins can delete cases" ON public.cases
FOR DELETE TO authenticated
USING (
  public.has_role(auth.uid(), 'system_admin')
  OR (
    public.has_role(auth.uid(), 'admin')
    AND public.user_can_access_department(auth.uid(), department_id)
  )
);
