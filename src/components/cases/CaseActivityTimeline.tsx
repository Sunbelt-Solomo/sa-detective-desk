import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { 
  Activity, 
  FileText, 
  Package, 
  UserPlus, 
  UserMinus,
  RefreshCw,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface CaseActivityTimelineProps {
  caseId: string;
}

interface ActivityItem {
  id: string;
  activity_type: string;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
  user_name: string;
}

const activityIcons: Record<string, typeof Activity> = {
  status_change: RefreshCw,
  priority_change: AlertTriangle,
  evidence_added: Package,
  note_added: FileText,
  officer_assigned: UserPlus,
  officer_unassigned: UserMinus,
  lead_changed: UserPlus,
};

const activityColors: Record<string, string> = {
  status_change: 'bg-info/20 text-info border-info/30',
  priority_change: 'bg-warning/20 text-warning border-warning/30',
  evidence_added: 'bg-success/20 text-success border-success/30',
  note_added: 'bg-primary/20 text-primary border-primary/30',
  officer_assigned: 'bg-accent/20 text-accent-foreground border-accent/30',
  officer_unassigned: 'bg-muted text-muted-foreground border-border',
  lead_changed: 'bg-info/20 text-info border-info/30',
};

export function CaseActivityTimeline({ caseId }: CaseActivityTimelineProps) {
  const queryClient = useQueryClient();

  const { data: activities, isLoading } = useQuery({
    queryKey: ['case-activities', caseId],
    queryFn: async () => {
      // Fetch activities
      const { data: activitiesData, error } = await supabase
        .from('case_activities')
        .select('*')
        .eq('case_id', caseId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;

      // Get unique user IDs
      const userIds = [...new Set(activitiesData?.map(a => a.user_id) || [])];
      
      // Fetch profiles for user names
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', userIds.length > 0 ? userIds : ['']);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.full_name]) || []);

      return activitiesData?.map(a => ({
        ...a,
        metadata: (a.metadata || {}) as Record<string, unknown>,
        user_name: profileMap.get(a.user_id) || 'Unknown',
      })) as ActivityItem[];
    },
  });

  // Subscribe to realtime updates
  useEffect(() => {
    const channel = supabase
      .channel(`case-activities-${caseId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'case_activities',
          filter: `case_id=eq.${caseId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['case-activities', caseId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [caseId, queryClient]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!activities || activities.length === 0) {
    return (
      <div className="text-center py-8">
        <Activity className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">No activity recorded yet</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-[400px] pr-4">
      <div className="relative">
        {/* Timeline line */}
        <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />

        <div className="space-y-4">
          {activities.map((activity) => {
            const Icon = activityIcons[activity.activity_type] || Activity;
            const colorClass = activityColors[activity.activity_type] || 'bg-muted text-muted-foreground border-border';

            return (
              <div key={activity.id} className="relative pl-10">
                {/* Icon */}
                <div className={`absolute left-0 w-8 h-8 rounded-full border flex items-center justify-center ${colorClass}`}>
                  <Icon className="w-4 h-4" />
                </div>

                {/* Content */}
                <div className="bg-muted/50 rounded-lg p-3 border border-border">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="text-sm font-medium text-foreground">
                      {activity.description}
                    </p>
                    <time className="text-xs text-muted-foreground whitespace-nowrap">
                      {format(new Date(activity.created_at), 'MMM d, HH:mm')}
                    </time>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    by {activity.user_name}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </ScrollArea>
  );
}