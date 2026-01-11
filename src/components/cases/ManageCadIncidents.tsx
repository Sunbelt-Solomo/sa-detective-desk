import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Loader2, Plus, X, Radio } from 'lucide-react';

interface ManageCadIncidentsProps {
  caseId: string;
  currentIncidents: string[];
}

export function ManageCadIncidents({ caseId, currentIncidents }: ManageCadIncidentsProps) {
  const [incidents, setIncidents] = useState<string[]>(currentIncidents || []);
  const [newIncident, setNewIncident] = useState('');
  const queryClient = useQueryClient();

  const updateMutation = useMutation({
    mutationFn: async (updatedIncidents: string[]) => {
      const { error } = await supabase
        .from('cases')
        .update({ cad_incident_numbers: updatedIncidents.length > 0 ? updatedIncidents : null })
        .eq('id', caseId);

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('CAD incidents updated');
      queryClient.invalidateQueries({ queryKey: ['case', caseId] });
    },
    onError: (error) => {
      toast.error('Failed to update CAD incidents', { description: error.message });
      // Revert on error
      setIncidents(currentIncidents || []);
    },
  });

  const addIncident = () => {
    const trimmed = newIncident.trim();
    if (trimmed && !incidents.includes(trimmed)) {
      const updated = [...incidents, trimmed];
      setIncidents(updated);
      setNewIncident('');
      updateMutation.mutate(updated);
    }
  };

  const removeIncident = (incident: string) => {
    const updated = incidents.filter(i => i !== incident);
    setIncidents(updated);
    updateMutation.mutate(updated);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addIncident();
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Radio className="w-4 h-4 text-primary" />
        <label className="text-sm font-medium text-foreground">CAD Incidents</label>
      </div>
      
      <div className="flex gap-2">
        <Input
          placeholder="Add incident #..."
          value={newIncident}
          onChange={(e) => setNewIncident(e.target.value)}
          onKeyPress={handleKeyPress}
          disabled={updateMutation.isPending}
          className="text-sm"
        />
        <Button 
          type="button" 
          variant="secondary" 
          size="icon"
          onClick={addIncident}
          disabled={updateMutation.isPending || !newIncident.trim()}
        >
          {updateMutation.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
        </Button>
      </div>
      
      {incidents.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {incidents.map((incident) => (
            <Badge 
              key={incident} 
              variant="default" 
              className="pl-2.5 pr-1 py-0.5 font-mono text-xs"
            >
              {incident}
              <button
                type="button"
                onClick={() => removeIncident(incident)}
                disabled={updateMutation.isPending}
                className="ml-1.5 hover:bg-primary-foreground/20 rounded p-0.5 disabled:opacity-50"
              >
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No CAD incidents linked</p>
      )}
    </div>
  );
}
