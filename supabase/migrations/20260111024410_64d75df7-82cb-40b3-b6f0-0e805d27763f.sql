-- Drop the existing trigger that auto-assigns officer role
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Update the function to NOT auto-assign a role - users start as pending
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
  -- Do NOT assign a role - user remains pending until approved by admin
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Recreate the trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();