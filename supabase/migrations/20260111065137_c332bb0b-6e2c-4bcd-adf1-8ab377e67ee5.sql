-- Create case_activities table to track all changes to a case
CREATE TABLE public.case_activities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  activity_type TEXT NOT NULL,
  description TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create index for efficient querying by case
CREATE INDEX idx_case_activities_case_id ON public.case_activities(case_id);
CREATE INDEX idx_case_activities_created_at ON public.case_activities(created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.case_activities ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Authorized personnel can view activities"
ON public.case_activities
FOR SELECT
USING (is_authorized_personnel(auth.uid()));

CREATE POLICY "Authorized personnel can log activities"
ON public.case_activities
FOR INSERT
WITH CHECK (is_authorized_personnel(auth.uid()) AND user_id = auth.uid());

-- Enable realtime for live updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.case_activities;