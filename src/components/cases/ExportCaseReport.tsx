import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { generateCaseReport } from '@/lib/generateCaseReport';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { FileDown, Loader2 } from 'lucide-react';

interface ExportCaseReportProps {
  caseId: string;
  caseData: {
    case_number: string;
    title: string;
    status: string;
    priority: string;
    description: string | null;
    location: string | null;
    created_at: string;
    updated_at: string;
    closed_at: string | null;
    leadDetective: string;
    assignedOfficers: string[];
    evidence: Array<{
      id: string;
      description: string;
      evidence_type: string;
      location: string;
      collected_date: string;
      collectedByName: string;
      image_url?: string | null;
    }>;
    notes: Array<{
      id: string;
      content: string;
      created_at: string;
      authorName: string;
    }>;
  };
}

export function ExportCaseReport({ caseId, caseData }: ExportCaseReportProps) {
  const [isGenerating, setIsGenerating] = useState(false);

  // Fetch activities for the report
  const { data: activities, refetch: refetchActivities } = useQuery({
    queryKey: ['case-activities-export', caseId],
    queryFn: async () => {
      const { data: activitiesData, error } = await supabase
        .from('case_activities')
        .select('*')
        .eq('case_id', caseId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const userIds = [...new Set(activitiesData?.map(a => a.user_id) || [])];
      
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', userIds.length > 0 ? userIds : ['']);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.full_name]) || []);

      return activitiesData?.map(a => ({
        id: a.id,
        activity_type: a.activity_type,
        description: a.description,
        created_at: a.created_at,
        user_name: profileMap.get(a.user_id) || 'Unknown',
      })) || [];
    },
    enabled: false, // Only fetch when exporting
  });

  const handleExport = async () => {
    setIsGenerating(true);
    
    try {
      // Refetch activities to get the latest
      const { data: latestActivities } = await refetchActivities();
      
      await generateCaseReport({
        caseData,
        activities: latestActivities || [],
      });
      
      toast.success('Report generated', {
        description: `${caseData.case_number}-report.pdf has been downloaded`,
      });
    } catch (error) {
      console.error('Failed to generate report:', error);
      toast.error('Failed to generate report');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Button 
      variant="outline" 
      size="sm" 
      onClick={handleExport}
      disabled={isGenerating}
    >
      {isGenerating ? (
        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
      ) : (
        <FileDown className="w-4 h-4 mr-2" />
      )}
      Export PDF
    </Button>
  );
}