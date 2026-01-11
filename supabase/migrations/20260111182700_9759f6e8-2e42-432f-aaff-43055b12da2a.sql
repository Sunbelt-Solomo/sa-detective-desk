-- Create evidence custody transfers table for proper chain of custody tracking
CREATE TABLE public.evidence_custody_transfers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  evidence_id UUID NOT NULL REFERENCES public.evidence(id) ON DELETE CASCADE,
  from_officer_id UUID REFERENCES auth.users(id),
  to_officer_id UUID NOT NULL REFERENCES auth.users(id),
  transfer_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  reason TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.evidence_custody_transfers ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Authorized personnel can view custody transfers"
ON public.evidence_custody_transfers
FOR SELECT
USING (is_authorized_personnel(auth.uid()));

CREATE POLICY "Authorized personnel can create custody transfers"
ON public.evidence_custody_transfers
FOR INSERT
WITH CHECK (is_authorized_personnel(auth.uid()));

-- Add current_custodian_id to evidence table for quick lookup
ALTER TABLE public.evidence 
ADD COLUMN current_custodian_id UUID REFERENCES auth.users(id);

-- Update current_custodian_id to be the collector by default
UPDATE public.evidence SET current_custodian_id = collected_by WHERE current_custodian_id IS NULL;

-- Create index for faster lookups
CREATE INDEX idx_evidence_custody_transfers_evidence_id ON public.evidence_custody_transfers(evidence_id);
CREATE INDEX idx_evidence_current_custodian ON public.evidence(current_custodian_id);