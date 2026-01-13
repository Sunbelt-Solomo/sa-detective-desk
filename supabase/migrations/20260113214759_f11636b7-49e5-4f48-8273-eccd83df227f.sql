-- Drop the existing admin update policy
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;

-- Create updated policy that includes both admin and system_admin roles
CREATE POLICY "Admins can update all profiles" 
ON public.profiles 
FOR UPDATE 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'system_admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'system_admin'::app_role));