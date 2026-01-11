-- Create storage bucket for evidence images
INSERT INTO storage.buckets (id, name, public)
VALUES ('evidence-images', 'evidence-images', true);

-- Allow authenticated users to upload evidence images
CREATE POLICY "Authenticated users can upload evidence images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'evidence-images');

-- Allow authenticated users to view evidence images
CREATE POLICY "Authenticated users can view evidence images"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'evidence-images');

-- Allow users to delete their own uploads
CREATE POLICY "Users can delete their own evidence images"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'evidence-images');

-- Add image_url column to evidence table
ALTER TABLE public.evidence
ADD COLUMN image_url TEXT;