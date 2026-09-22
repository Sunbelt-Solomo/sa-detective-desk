CREATE OR REPLACE FUNCTION public.generate_case_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  dept_prefix TEXT;
  yr TEXT;
  next_num INT;
  candidate TEXT;
BEGIN
  SELECT case_prefix INTO dept_prefix FROM public.departments WHERE id = NEW.department_id;
  IF dept_prefix IS NULL OR dept_prefix = '' THEN
    dept_prefix := 'CASE';
  END IF;

  IF NEW.case_number IS NOT NULL AND NEW.case_number <> '' THEN
    RETURN NEW;
  END IF;

  yr := EXTRACT(YEAR FROM NOW())::TEXT;

  SELECT COALESCE(MAX(SUBSTRING(case_number FROM '[0-9]+$')::INTEGER), 0) + 1
    INTO next_num
    FROM public.cases
   WHERE case_number LIKE dept_prefix || '-' || yr || '-%';

  LOOP
    candidate := dept_prefix || '-' || yr || '-' || LPAD(next_num::TEXT, 4, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.cases WHERE case_number = candidate);
    next_num := next_num + 1;
  END LOOP;

  NEW.case_number := candidate;
  RETURN NEW;
END;
$function$;