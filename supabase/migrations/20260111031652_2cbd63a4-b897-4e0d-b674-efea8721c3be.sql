-- Create parties table for tracking individuals across cases
CREATE TABLE public.parties (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID NOT NULL
);

-- Create junction table linking parties to cases
CREATE TABLE public.case_parties (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  party_id UUID NOT NULL REFERENCES public.parties(id) ON DELETE CASCADE,
  party_type TEXT NOT NULL CHECK (party_type IN ('suspect', 'victim')),
  notes TEXT,
  added_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  added_by UUID NOT NULL,
  UNIQUE(case_id, party_id, party_type)
);

-- Enable RLS on both tables
ALTER TABLE public.parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_parties ENABLE ROW LEVEL SECURITY;

-- Parties RLS policies
CREATE POLICY "Authorized personnel can view parties"
ON public.parties
FOR SELECT
USING (is_authorized_personnel(auth.uid()));

CREATE POLICY "Authorized personnel can create parties"
ON public.parties
FOR INSERT
WITH CHECK (is_authorized_personnel(auth.uid()) AND created_by = auth.uid());

CREATE POLICY "Lead detectives and admins can update parties"
ON public.parties
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'lead_detective'::app_role));

-- Case parties RLS policies  
CREATE POLICY "Authorized personnel can view case parties"
ON public.case_parties
FOR SELECT
USING (is_authorized_personnel(auth.uid()));

CREATE POLICY "Authorized personnel can link parties to cases"
ON public.case_parties
FOR INSERT
WITH CHECK (is_authorized_personnel(auth.uid()) AND added_by = auth.uid());

CREATE POLICY "Lead detectives and admins can manage case party links"
ON public.case_parties
FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'lead_detective'::app_role));

-- Add indexes for performance
CREATE INDEX idx_case_parties_case_id ON public.case_parties(case_id);
CREATE INDEX idx_case_parties_party_id ON public.case_parties(party_id);
CREATE INDEX idx_parties_name ON public.parties(name);

-- Add trigger for updated_at on parties
CREATE TRIGGER update_parties_updated_at
  BEFORE UPDATE ON public.parties
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();