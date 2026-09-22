import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { generateCaseReport } from '@/lib/generateCaseReport';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { FileDown, Loader2 } from 'lucide-react';

interface CustodyTransfer {
  id: string;
  transfer_date: string;
  from_officer_name: string | null;
  to_officer_name: string | null;
  reason: string | null;
  notes: string | null;
}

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
    department_id?: string | null;
    suspects?: string[] | null;
    victims?: string[] | null;
    persons_of_interest?: string[] | null;
    evidence: Array<{
      id: string;
      description: string;
      evidence_type: string;
      location: string;
      collected_date: string;
      collectedByName: string;
      currentCustodianName: string | null;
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
      
      // Fetch custody transfers for all evidence
      const evidenceIds = caseData.evidence.map(e => e.id);
      const { data: transfers } = await supabase
        .from('evidence_custody_transfers')
        .select('*')
        .in('evidence_id', evidenceIds.length > 0 ? evidenceIds : [''])
        .order('transfer_date', { ascending: true });

      // Group transfers by evidence_id
      const transfersByEvidence = new Map<string, CustodyTransfer[]>();
      transfers?.forEach(t => {
        const existing = transfersByEvidence.get(t.evidence_id) || [];
        existing.push({
          id: t.id,
          transfer_date: t.transfer_date,
          from_officer_name: t.from_officer_name,
          to_officer_name: t.to_officer_name,
          reason: t.reason,
          notes: t.notes,
        });
        transfersByEvidence.set(t.evidence_id, existing);
      });

      // Add custody transfers to evidence
      const evidenceWithTransfers = caseData.evidence.map(e => ({
        ...e,
        custodyTransfers: transfersByEvidence.get(e.id) || [],
      }));

      // Fetch the owning department for branding
      let departmentName: string | null = null;
      let departmentLogoUrl: string | null = null;
      if (caseData.department_id) {
        const { data: dept } = await supabase
          .from('departments')
          .select('name, logo_url')
          .eq('id', caseData.department_id)
          .maybeSingle();
        departmentName = dept?.name ?? null;
        departmentLogoUrl = dept?.logo_url ?? null;
      }

      await generateCaseReport({
        caseData: {
          ...caseData,
          evidence: evidenceWithTransfers,
          departmentName,
          departmentLogoUrl,
        },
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