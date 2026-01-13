-- Create departments table
CREATE TABLE public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  short_name TEXT NOT NULL UNIQUE,
  division TEXT,
  case_prefix TEXT NOT NULL UNIQUE,
  logo_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS on departments
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

-- Create department_ranks table
CREATE TABLE public.department_ranks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE NOT NULL,
  rank_name TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(department_id, rank_name)
);

-- Enable RLS on department_ranks
ALTER TABLE public.department_ranks ENABLE ROW LEVEL SECURITY;

-- Create department_admins junction table
CREATE TABLE public.department_admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE NOT NULL,
  user_id UUID NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(department_id, user_id)
);

-- Enable RLS on department_admins
ALTER TABLE public.department_admins ENABLE ROW LEVEL SECURITY;

-- Add department_id to profiles
ALTER TABLE public.profiles ADD COLUMN department_id UUID REFERENCES public.departments(id);

-- Add department_id to cases
ALTER TABLE public.cases ADD COLUMN department_id UUID REFERENCES public.departments(id);

-- Add department_id to confidential_informants
ALTER TABLE public.confidential_informants ADD COLUMN department_id UUID REFERENCES public.departments(id);

-- Create security definer function for department admin check
CREATE OR REPLACE FUNCTION public.is_department_admin(_user_id uuid, _department_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.department_admins
    WHERE user_id = _user_id
      AND department_id = _department_id
  )
$$;

-- Create function to get user's department
CREATE OR REPLACE FUNCTION public.get_user_department(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT department_id
  FROM public.profiles
  WHERE user_id = _user_id
  LIMIT 1
$$;

-- RLS Policies for departments
CREATE POLICY "Anyone can view departments"
ON public.departments FOR SELECT
USING (true);

CREATE POLICY "System admins can manage departments"
ON public.departments FOR ALL
USING (has_role(auth.uid(), 'system_admin'));

-- RLS Policies for department_ranks
CREATE POLICY "Anyone can view department ranks"
ON public.department_ranks FOR SELECT
USING (true);

CREATE POLICY "System admins can manage department ranks"
ON public.department_ranks FOR ALL
USING (has_role(auth.uid(), 'system_admin'));

-- RLS Policies for department_admins
CREATE POLICY "Authorized personnel can view department admins"
ON public.department_admins FOR SELECT
USING (is_authorized_personnel(auth.uid()));

CREATE POLICY "System admins can manage department admins"
ON public.department_admins FOR ALL
USING (has_role(auth.uid(), 'system_admin'));

-- Update generate_case_number function to use department prefix
CREATE OR REPLACE FUNCTION public.generate_case_number()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  dept_prefix TEXT;
BEGIN
  -- Get department case prefix, default to 'CASE' if not found
  SELECT case_prefix INTO dept_prefix
  FROM public.departments
  WHERE id = NEW.department_id;
  
  IF dept_prefix IS NULL THEN
    dept_prefix := 'CASE';
  END IF;

  IF NEW.case_number IS NULL OR NEW.case_number = '' THEN
    NEW.case_number := dept_prefix || '-' || EXTRACT(YEAR FROM NOW())::TEXT || '-' || 
      LPAD((SELECT COALESCE(MAX(SUBSTRING(case_number FROM '[0-9]+$')::INTEGER), 0) + 1 
            FROM public.cases 
            WHERE case_number LIKE dept_prefix || '-' || EXTRACT(YEAR FROM NOW())::TEXT || '-%')::TEXT, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

-- Seed SASP department
INSERT INTO public.departments (name, short_name, division, case_prefix)
VALUES ('San Andreas State Police', 'SASP', 'Detective Bureau', 'SASP-DB');

-- Seed BCSO department
INSERT INTO public.departments (name, short_name, division, case_prefix)
VALUES ('Blaine County Sheriff''s Office', 'BCSO', NULL, 'BCSO');

-- Get SASP department ID and update existing data
DO $$
DECLARE
  sasp_id UUID;
BEGIN
  SELECT id INTO sasp_id FROM public.departments WHERE short_name = 'SASP';
  
  -- Migrate existing profiles to SASP
  UPDATE public.profiles SET department_id = sasp_id WHERE department_id IS NULL;
  
  -- Migrate existing cases to SASP
  UPDATE public.cases SET department_id = sasp_id WHERE department_id IS NULL;
  
  -- Migrate existing informants to SASP
  UPDATE public.confidential_informants SET department_id = sasp_id WHERE department_id IS NULL;
END $$;

-- Seed SASP ranks
INSERT INTO public.department_ranks (department_id, rank_name, sort_order)
SELECT id, rank_name, sort_order
FROM public.departments, 
     (VALUES 
       ('Trooper', 1),
       ('Trooper First Class', 2),
       ('Corporal', 3),
       ('Sergeant', 4),
       ('Staff Sergeant', 5),
       ('Lieutenant', 6),
       ('Captain', 7),
       ('Major', 8),
       ('Lieutenant Colonel', 9),
       ('Colonel', 10)
     ) AS ranks(rank_name, sort_order)
WHERE short_name = 'SASP';

-- Seed BCSO ranks
INSERT INTO public.department_ranks (department_id, rank_name, sort_order)
SELECT id, rank_name, sort_order
FROM public.departments, 
     (VALUES 
       ('Deputy', 1),
       ('Senior Deputy', 2),
       ('Corporal', 3),
       ('Sergeant', 4),
       ('Lieutenant', 5),
       ('Captain', 6),
       ('Undersheriff', 7),
       ('Sheriff', 8)
     ) AS ranks(rank_name, sort_order)
WHERE short_name = 'BCSO';

-- Add updated_at trigger for departments
CREATE TRIGGER update_departments_updated_at
BEFORE UPDATE ON public.departments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();