-- Create storage bucket for department logos
INSERT INTO storage.buckets (id, name, public)
VALUES ('department-logos', 'department-logos', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to read department logos
CREATE POLICY "Anyone can view department logos"
ON storage.objects FOR SELECT
USING (bucket_id = 'department-logos');

-- Allow system admins to upload department logos
CREATE POLICY "System admins can upload department logos"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'department-logos' 
  AND public.has_role(auth.uid(), 'system_admin')
);

-- Allow system admins to update department logos
CREATE POLICY "System admins can update department logos"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'department-logos' 
  AND public.has_role(auth.uid(), 'system_admin')
);

-- Allow system admins to delete department logos
CREATE POLICY "System admins can delete department logos"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'department-logos' 
  AND public.has_role(auth.uid(), 'system_admin')
);