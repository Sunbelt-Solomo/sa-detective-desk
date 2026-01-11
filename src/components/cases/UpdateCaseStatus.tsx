import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { Database } from '@/integrations/supabase/types';

type CaseStatus = Database['public']['Enums']['case_status'];
type CasePriority = Database['public']['Enums']['case_priority'];

interface UpdateCaseStatusProps {
  caseId: string;
  currentStatus: CaseStatus;
  currentPriority: CasePriority;
}

export function UpdateCaseStatus({ caseId, currentStatus, currentPriority }: UpdateCaseStatusProps) {
  const [status, setStatus] = useState<CaseStatus>(currentStatus);
  const [priority, setPriority] = useState<CasePriority>(currentPriority);
  const queryClient = useQueryClient();

  const updateMutation = useMutation({
    mutationFn: async () => {
      const updates: { status?: CaseStatus; priority?: CasePriority; closed_at?: string | null } = {};
      
      if (status !== currentStatus) {
        updates.status = status;
        // Set closed_at when closing a case
        if (status === 'closed') {
          updates.closed_at = new Date().toISOString();
        } else if (currentStatus === 'closed') {
          updates.closed_at = null;
        }
      }
      
      if (priority !== currentPriority) {
        updates.priority = priority;
      }

      if (Object.keys(updates).length === 0) {
        throw new Error('No changes to save');
      }

      const { error } = await supabase
        .from('cases')
        .update(updates)
        .eq('id', caseId);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Case updated');
      queryClient.invalidateQueries({ queryKey: ['case', caseId] });
    },
    onError: (error) => {
      if (error.message !== 'No changes to save') {
        toast.error('Failed to update case', { description: error.message });
      }
    },
  });

  const hasChanges = status !== currentStatus || priority !== currentPriority;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label className="text-sm font-medium text-foreground">Status</label>
        <Select value={status} onValueChange={(v: CaseStatus) => setStatus(v)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
            <SelectItem value="cold">Cold</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium text-foreground">Priority</label>
        <Select value={priority} onValueChange={(v: CasePriority) => setPriority(v)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="low">Low</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {hasChanges && (
        <Button 
          onClick={() => updateMutation.mutate()} 
          disabled={updateMutation.isPending}
          className="w-full"
          size="sm"
        >
          {updateMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          Save Changes
        </Button>
      )}
    </div>
  );
}