import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

type ActivityType = 
  | 'status_change'
  | 'priority_change'
  | 'evidence_added'
  | 'note_added'
  | 'officer_assigned'
  | 'officer_unassigned'
  | 'lead_changed';

interface LogActivityParams {
  caseId: string;
  userId: string;
  activityType: ActivityType;
  description: string;
  metadata?: Json;
}

export async function logCaseActivity({
  caseId,
  userId,
  activityType,
  description,
  metadata = {},
}: LogActivityParams): Promise<void> {
  try {
    await supabase.from('case_activities').insert([{
      case_id: caseId,
      user_id: userId,
      activity_type: activityType,
      description,
      metadata,
    }]);
  } catch (error) {
    // Silently fail - activity logging should not block main operations
    console.error('Failed to log activity:', error);
  }
}