-- Add CAD incident numbers field to cases table
ALTER TABLE public.cases
ADD COLUMN cad_incident_numbers text[] DEFAULT '{}'::text[];