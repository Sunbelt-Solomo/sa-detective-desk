import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { logCaseActivity } from '@/lib/activityLogger';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { Plus, X, Loader2, UserPlus } from 'lucide-react';

interface AssignOfficersProps {
  caseId: string;
  currentLeadId: string | null;
  assignedUserIds: string[];
}

export function AssignOfficers({ caseId, currentLeadId, assignedUserIds }: AssignOfficersProps) {
  const [selectedOfficer, setSelectedOfficer] = useState<string>('');
  const [selectedLead, setSelectedLead] = useState<string>(currentLeadId || '');
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Fetch all authorized personnel
  const { data: officers, isLoading: loadingOfficers } = useQuery({
    queryKey: ['authorized-officers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          user_id,
          full_name,
          rank,
          badge_number
        `)
        .order('full_name');

      if (error) throw error;
      return data || [];
    },
  });

  const assignMutation = useMutation({
    mutationFn: async (userId: string) => {
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('case_assignments')
        .insert({
          case_id: caseId,
          user_id: userId,
        });

      if (error) throw error;

      const officerName = officers?.find(o => o.user_id === userId)?.full_name || 'Unknown';
      await logCaseActivity({
        caseId,
        userId: user.id,
        activityType: 'officer_assigned',
        description: `Assigned ${officerName} to the case`,
        metadata: { assigned_user_id: userId, assigned_user_name: officerName },
      });
    },
    onSuccess: () => {
      toast.success('Officer assigned');
      queryClient.invalidateQueries({ queryKey: ['case', caseId] });
      setSelectedOfficer('');
    },
    onError: (error) => {
      toast.error('Failed to assign officer', { description: error.message });
    },
  });

  const unassignMutation = useMutation({
    mutationFn: async (userId: string) => {
      if (!user) throw new Error('Not authenticated');

      const officerName = officers?.find(o => o.user_id === userId)?.full_name || 'Unknown';

      const { error } = await supabase
        .from('case_assignments')
        .delete()
        .eq('case_id', caseId)
        .eq('user_id', userId);

      if (error) throw error;

      await logCaseActivity({
        caseId,
        userId: user.id,
        activityType: 'officer_unassigned',
        description: `Removed ${officerName} from the case`,
        metadata: { removed_user_id: userId, removed_user_name: officerName },
      });
    },
    onSuccess: () => {
      toast.success('Officer removed from case');
      queryClient.invalidateQueries({ queryKey: ['case', caseId] });
    },
    onError: (error) => {
      toast.error('Failed to remove officer', { description: error.message });
    },
  });

  const updateLeadMutation = useMutation({
    mutationFn: async (leadId: string | null) => {
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('cases')
        .update({ lead_detective_id: leadId })
        .eq('id', caseId);

      if (error) throw error;

      const leadName = leadId ? officers?.find(o => o.user_id === leadId)?.full_name : null;
      await logCaseActivity({
        caseId,
        userId: user.id,
        activityType: 'lead_changed',
        description: leadName ? `Set ${leadName} as lead detective` : 'Removed lead detective',
        metadata: { new_lead_id: leadId, new_lead_name: leadName },
      });
    },
    onSuccess: () => {
      toast.success('Lead detective updated');
      queryClient.invalidateQueries({ queryKey: ['case', caseId] });
    },
    onError: (error) => {
      toast.error('Failed to update lead', { description: error.message });
    },
  });

  const availableOfficers = officers?.filter(
    o => !assignedUserIds.includes(o.user_id) && o.user_id !== currentLeadId
  ) || [];

  const assignedOfficers = officers?.filter(
    o => assignedUserIds.includes(o.user_id)
  ) || [];

  if (loadingOfficers) {
    return (
      <div className="flex items-center justify-center py-4">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Lead Detective */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-foreground">Lead Detective</label>
        <Select 
          value={selectedLead || '__none__'} 
          onValueChange={(v) => {
            const newLead = v === '__none__' ? null : v;
            setSelectedLead(newLead || '');
            updateLeadMutation.mutate(newLead);
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select lead detective..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">Unassigned</SelectItem>
            {officers?.map((officer) => (
              <SelectItem key={officer.user_id} value={officer.user_id}>
                {officer.full_name} ({officer.rank})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Assigned Officers */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-foreground">Assigned Officers</label>
        
        {assignedOfficers.length > 0 && (
          <ul className="space-y-1 mb-2">
            {assignedOfficers.map((officer) => (
              <li 
                key={officer.user_id} 
                className="flex items-center justify-between text-sm p-2 bg-muted rounded"
              >
                <span className="text-foreground">{officer.full_name}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                  onClick={() => unassignMutation.mutate(officer.user_id)}
                  disabled={unassignMutation.isPending}
                >
                  <X className="w-4 h-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}

        {availableOfficers.length > 0 && (
          <div className="flex gap-2">
            <Select value={selectedOfficer} onValueChange={setSelectedOfficer}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Add officer..." />
              </SelectTrigger>
              <SelectContent>
                {availableOfficers.map((officer) => (
                  <SelectItem key={officer.user_id} value={officer.user_id}>
                    {officer.full_name} ({officer.rank})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="icon"
              variant="secondary"
              onClick={() => selectedOfficer && assignMutation.mutate(selectedOfficer)}
              disabled={!selectedOfficer || assignMutation.isPending}
            >
              {assignMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
            </Button>
          </div>
        )}

        {availableOfficers.length === 0 && assignedOfficers.length === 0 && (
          <p className="text-sm text-muted-foreground">No officers available to assign</p>
        )}
      </div>
    </div>
  );
}