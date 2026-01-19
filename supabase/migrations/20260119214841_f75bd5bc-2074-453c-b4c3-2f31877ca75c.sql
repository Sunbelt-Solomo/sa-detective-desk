-- Drop the existing policy
DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;

-- Create updated policy that includes system_admin
CREATE POLICY "Admins can manage roles" 
ON public.user_roles 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'system_admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'system_admin'::app_role));