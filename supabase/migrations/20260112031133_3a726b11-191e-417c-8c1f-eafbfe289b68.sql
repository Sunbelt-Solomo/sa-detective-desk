-- Create status enum for confidential informants
CREATE TYPE public.informant_status AS ENUM ('active', 'inactive', 'unreliable', 'deceased');

-- Create confidential_informants table
CREATE TABLE public.confidential_informants (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code_name TEXT NOT NULL,
  real_name TEXT,
  description TEXT,
  contact_info TEXT,
  status informant_status NOT NULL DEFAULT 'active',
  reliability_rating INTEGER CHECK (reliability_rating >= 1 AND reliability_rating <= 5),
  handler_id UUID REFERENCES auth.users(id),
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create junction table for linking CIs to cases
CREATE TABLE public.case_informants (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  informant_id UUID NOT NULL REFERENCES public.confidential_informants(id) ON DELETE CASCADE,
  contribution TEXT,
  added_by UUID NOT NULL REFERENCES auth.users(id),
  added_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(case_id, informant_id)
);

-- Enable RLS
ALTER TABLE public.confidential_informants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_informants ENABLE ROW LEVEL SECURITY;

-- RLS policies for confidential_informants
CREATE POLICY "Authorized personnel can view informants"
ON public.confidential_informants
FOR SELECT
USING (is_authorized_personnel(auth.uid()));

CREATE POLICY "Authorized personnel can add informants"
ON public.confidential_informants
FOR INSERT
WITH CHECK (is_authorized_personnel(auth.uid()) AND created_by = auth.uid());

CREATE POLICY "Lead detectives and admins can update informants"
ON public.confidential_informants
FOR UPDATE
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'lead_detective') OR handler_id = auth.uid());

CREATE POLICY "Admins can delete informants"
ON public.confidential_informants
FOR DELETE
USING (has_role(auth.uid(), 'admin'));

-- RLS policies for case_informants
CREATE POLICY "Authorized personnel can view case informants"
ON public.case_informants
FOR SELECT
USING (is_authorized_personnel(auth.uid()));

CREATE POLICY "Authorized personnel can link informants to cases"
ON public.case_informants
FOR INSERT
WITH CHECK (is_authorized_personnel(auth.uid()) AND added_by = auth.uid());

CREATE POLICY "Lead detectives and admins can remove case informant links"
ON public.case_informants
FOR DELETE
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'lead_detective'));

-- Add updated_at trigger for confidential_informants
CREATE TRIGGER update_confidential_informants_updated_at
BEFORE UPDATE ON public.confidential_informants
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();