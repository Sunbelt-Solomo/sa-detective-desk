-- Create role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'lead_detective', 'detective', 'officer');

-- Create profiles table for user data
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  badge_number TEXT NOT NULL,
  full_name TEXT NOT NULL,
  rank TEXT NOT NULL DEFAULT 'Officer',
  department TEXT NOT NULL DEFAULT 'Detective Bureau',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create user_roles table (separate from profiles for security)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL DEFAULT 'officer',
  UNIQUE(user_id, role)
);

-- Create case status and priority enums
CREATE TYPE public.case_status AS ENUM ('open', 'active', 'closed', 'cold');
CREATE TYPE public.case_priority AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE public.evidence_type AS ENUM ('physical', 'digital', 'document', 'testimony', 'forensic');

-- Create cases table
CREATE TABLE public.cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_number TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  status case_status NOT NULL DEFAULT 'open',
  priority case_priority NOT NULL DEFAULT 'medium',
  lead_detective_id UUID REFERENCES auth.users(id),
  location TEXT,
  suspects TEXT[] DEFAULT '{}',
  victims TEXT[] DEFAULT '{}',
  created_by UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  closed_at TIMESTAMP WITH TIME ZONE
);

-- Create case_assignments table for officers assigned to cases
CREATE TABLE public.case_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(case_id, user_id)
);

-- Create evidence table
CREATE TABLE public.evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE NOT NULL,
  evidence_type evidence_type NOT NULL,
  description TEXT NOT NULL,
  location TEXT NOT NULL,
  collected_by UUID REFERENCES auth.users(id) NOT NULL,
  collected_date DATE NOT NULL DEFAULT CURRENT_DATE,
  chain_of_custody TEXT[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create case_notes table
CREATE TABLE public.case_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID REFERENCES public.cases(id) ON DELETE CASCADE NOT NULL,
  author_id UUID REFERENCES auth.users(id) NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.case_notes ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Create function to check if user is authenticated personnel
CREATE OR REPLACE FUNCTION public.is_authorized_personnel(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
  )
$$;

-- Profiles policies
CREATE POLICY "Users can view all profiles" ON public.profiles
  FOR SELECT TO authenticated
  USING (public.is_authorized_personnel(auth.uid()));

CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- User roles policies (only admins can manage roles)
CREATE POLICY "Authorized users can view roles" ON public.user_roles
  FOR SELECT TO authenticated
  USING (public.is_authorized_personnel(auth.uid()));

CREATE POLICY "Admins can manage roles" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Cases policies (all authorized personnel can view/manage)
CREATE POLICY "Authorized personnel can view cases" ON public.cases
  FOR SELECT TO authenticated
  USING (public.is_authorized_personnel(auth.uid()));

CREATE POLICY "Authorized personnel can create cases" ON public.cases
  FOR INSERT TO authenticated
  WITH CHECK (public.is_authorized_personnel(auth.uid()) AND created_by = auth.uid());

CREATE POLICY "Lead detectives and admins can update cases" ON public.cases
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin') OR 
    public.has_role(auth.uid(), 'lead_detective') OR
    lead_detective_id = auth.uid()
  );

-- Case assignments policies
CREATE POLICY "Authorized personnel can view assignments" ON public.case_assignments
  FOR SELECT TO authenticated
  USING (public.is_authorized_personnel(auth.uid()));

CREATE POLICY "Lead detectives can manage assignments" ON public.case_assignments
  FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin') OR 
    public.has_role(auth.uid(), 'lead_detective')
  );

-- Evidence policies
CREATE POLICY "Authorized personnel can view evidence" ON public.evidence
  FOR SELECT TO authenticated
  USING (public.is_authorized_personnel(auth.uid()));

CREATE POLICY "Authorized personnel can add evidence" ON public.evidence
  FOR INSERT TO authenticated
  WITH CHECK (public.is_authorized_personnel(auth.uid()) AND collected_by = auth.uid());

CREATE POLICY "Collectors and leads can update evidence" ON public.evidence
  FOR UPDATE TO authenticated
  USING (
    collected_by = auth.uid() OR
    public.has_role(auth.uid(), 'admin') OR 
    public.has_role(auth.uid(), 'lead_detective')
  );

-- Case notes policies
CREATE POLICY "Authorized personnel can view notes" ON public.case_notes
  FOR SELECT TO authenticated
  USING (public.is_authorized_personnel(auth.uid()));

CREATE POLICY "Authorized personnel can add notes" ON public.case_notes
  FOR INSERT TO authenticated
  WITH CHECK (public.is_authorized_personnel(auth.uid()) AND author_id = auth.uid());

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Add triggers for updated_at
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_cases_updated_at
  BEFORE UPDATE ON public.cases
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_evidence_updated_at
  BEFORE UPDATE ON public.evidence
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Function to generate case number
CREATE OR REPLACE FUNCTION public.generate_case_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.case_number IS NULL OR NEW.case_number = '' THEN
    NEW.case_number := 'SASP-DB-' || EXTRACT(YEAR FROM NOW())::TEXT || '-' || 
      LPAD((SELECT COALESCE(MAX(SUBSTRING(case_number FROM '[0-9]+$')::INTEGER), 0) + 1 
            FROM public.cases 
            WHERE case_number LIKE 'SASP-DB-' || EXTRACT(YEAR FROM NOW())::TEXT || '-%')::TEXT, 4, '0');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER generate_case_number_trigger
  BEFORE INSERT ON public.cases
  FOR EACH ROW EXECUTE FUNCTION public.generate_case_number();

-- Create trigger to auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, badge_number, full_name, rank)
  VALUES (
    NEW.id,
    'PENDING-' || SUBSTRING(NEW.id::TEXT, 1, 8),
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'New Officer'),
    COALESCE(NEW.raw_user_meta_data->>'rank', 'Officer')
  );
  -- Assign default officer role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'officer');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();