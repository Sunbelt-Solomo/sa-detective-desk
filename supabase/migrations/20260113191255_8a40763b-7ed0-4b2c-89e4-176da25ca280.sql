-- Update handle_new_user function to include department_id
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  default_dept_id UUID;
BEGIN
  -- Get department_id from user metadata, or default to SASP
  IF NEW.raw_user_meta_data->>'department_id' IS NOT NULL THEN
    default_dept_id := (NEW.raw_user_meta_data->>'department_id')::UUID;
  ELSE
    SELECT id INTO default_dept_id FROM public.departments WHERE short_name = 'SASP' LIMIT 1;
  END IF;

  INSERT INTO public.profiles (user_id, badge_number, full_name, rank, department_id)
  VALUES (
    NEW.id,
    'PENDING-' || SUBSTRING(NEW.id::TEXT, 1, 8),
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'New Officer'),
    COALESCE(NEW.raw_user_meta_data->>'rank', 'Officer'),
    default_dept_id
  );
  -- Do NOT assign a role - user remains pending until approved by admin
  RETURN NEW;
END;
$$;