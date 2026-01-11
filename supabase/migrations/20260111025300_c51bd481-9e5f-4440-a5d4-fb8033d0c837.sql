-- Drop the existing restrictive policy for viewing profiles
DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;

-- Create new policy allowing users to always view their own profile
CREATE POLICY "Users can view own profile"
ON public.profiles
FOR SELECT
USING (user_id = auth.uid());

-- Create separate policy for authorized personnel to view all profiles
CREATE POLICY "Authorized personnel can view all profiles"
ON public.profiles
FOR SELECT
USING (is_authorized_personnel(auth.uid()));

-- Also fix user_roles - users should be able to read their own role status
DROP POLICY IF EXISTS "Authorized users can view roles" ON public.user_roles;

-- Users can view their own role (needed to determine pending status)
CREATE POLICY "Users can view own role"
ON public.user_roles
FOR SELECT
USING (user_id = auth.uid());

-- Authorized personnel can view all roles
CREATE POLICY "Authorized personnel can view all roles"
ON public.user_roles
FOR SELECT
USING (is_authorized_personnel(auth.uid()));