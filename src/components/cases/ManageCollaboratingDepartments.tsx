import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { Building2, Loader2, Plus, X } from 'lucide-react';

interface Props {
  caseId: string;
  ownerDepartmentId: string | null;
}

export function ManageCollaboratingDepartments({ caseId, ownerDepartmentId }: Props) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState('');

  const { data: departments } = useQuery({
    queryKey: ['all-departments'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('departments')
        .select('id, name, short_name, logo_url')
        .order('name');
      if (error) throw error;
      return data;
    },
  });

  const { data: links, isLoading } = useQuery({
    queryKey: ['case-collaborators', caseId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('case_collaborating_departments')
        .select('id, department_id, departments(name, short_name, logo_url)')
        .eq('case_id', caseId);
      if (error) throw error;
      return data;
    },
  });

  const addMutation = useMutation({
    mutationFn: async (departmentId: string) => {
      if (!user) throw new Error('Not signed in');
      const { error } = await supabase
        .from('case_collaborating_departments')
        .insert([{ case_id: caseId, department_id: departmentId, added_by: user.id }]);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Department added to case');
      setSelected('');
      queryClient.invalidateQueries({ queryKey: ['case-collaborators', caseId] });
    },
    onError: (error: Error) => toast.error('Could not add department', { description: error.message }),
  });

  const removeMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('case_collaborating_departments')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Department removed');
      queryClient.invalidateQueries({ queryKey: ['case-collaborators', caseId] });
    },
    onError: (error: Error) => toast.error('Could not remove department', { description: error.message }),
  });

  const linkedIds = new Set(links?.map((l) => l.department_id) || []);
  const available = (departments || []).filter(
    (d) => d.id !== ownerDepartmentId && !linkedIds.has(d.id),
  );

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Select value={selected} onValueChange={setSelected} disabled={available.length === 0}>
          <SelectTrigger className="min-h-[44px] text-sm">
            <SelectValue
              placeholder={available.length ? 'Select a department...' : 'No other departments'}
            />
          </SelectTrigger>
          <SelectContent>
            {available.map((d) => (
              <SelectItem key={d.id} value={d.id}>
                {d.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="secondary"
          size="icon"
          className="min-h-[44px] min-w-[44px]"
          disabled={!selected || addMutation.isPending}
          onClick={() => selected && addMutation.mutate(selected)}
        >
          {addMutation.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
        </Button>
      </div>

      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
      ) : links && links.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {links.map((l) => (
            <Badge key={l.id} variant="secondary" className="pl-2 pr-1 py-1 gap-1.5">
              {l.departments?.logo_url ? (
                <img
                  src={l.departments.logo_url}
                  alt={l.departments.short_name ?? ''}
                  className="w-4 h-4 object-contain"
                />
              ) : (
                <Building2 className="w-3.5 h-3.5" />
              )}
              <span className="text-xs">{l.departments?.name ?? 'Unknown'}</span>
              <button
                type="button"
                onClick={() => removeMutation.mutate(l.id)}
                disabled={removeMutation.isPending}
                className="ml-0.5 hover:bg-foreground/10 rounded p-0.5 disabled:opacity-50"
              >
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No collaborating departments</p>
      )}
    </div>
  );
}
