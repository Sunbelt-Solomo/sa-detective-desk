-- Make to_officer_id nullable and add to_officer_name for external officers
ALTER TABLE public.evidence_custody_transfers 
  ALTER COLUMN to_officer_id DROP NOT NULL;

ALTER TABLE public.evidence_custody_transfers 
  ADD COLUMN to_officer_name TEXT;

-- Add a check constraint to ensure at least one identifier is provided
ALTER TABLE public.evidence_custody_transfers
  ADD CONSTRAINT check_officer_identifier 
  CHECK (to_officer_id IS NOT NULL OR to_officer_name IS NOT NULL);

-- Also add from_officer_name for external officers
ALTER TABLE public.evidence_custody_transfers 
  ADD COLUMN from_officer_name TEXT;

-- Update current_custodian on evidence to support external officers
ALTER TABLE public.evidence 
  ADD COLUMN current_custodian_name TEXT;