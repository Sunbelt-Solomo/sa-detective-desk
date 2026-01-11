import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, X, Users, UserCheck } from 'lucide-react';
import { toast } from 'sonner';

interface ManagePartiesFormProps {
  caseId: string;
  currentSuspects: string[];
  currentVictims: string[];
}

const MAX_NAME_LENGTH = 200;
const MAX_ENTRIES = 50;

export function ManagePartiesForm({ caseId, currentSuspects, currentVictims }: ManagePartiesFormProps) {
  const queryClient = useQueryClient();
  const [newSuspect, setNewSuspect] = useState('');
  const [newVictim, setNewVictim] = useState('');

  const updatePartiesMutation = useMutation({
    mutationFn: async ({ suspects, victims }: { suspects: string[]; victims: string[] }) => {
      const { error } = await supabase
        .from('cases')
        .update({ suspects, victims })
        .eq('id', caseId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['case', caseId] });
      toast.success('Parties updated successfully');
    },
    onError: (error: Error) => {
      console.error('Error updating parties:', error);
      toast.error('Failed to update parties. You may not have permission.');
    },
  });

  const handleAddSuspect = () => {
    const trimmedName = newSuspect.trim();
    if (!trimmedName) return;

    if (trimmedName.length > MAX_NAME_LENGTH) {
      toast.error(`Name must be less than ${MAX_NAME_LENGTH} characters`);
      return;
    }

    if (currentSuspects.length >= MAX_ENTRIES) {
      toast.error(`Maximum ${MAX_ENTRIES} suspects allowed`);
      return;
    }

    if (currentSuspects.some(s => s.toLowerCase() === trimmedName.toLowerCase())) {
      toast.error('This suspect already exists');
      return;
    }

    updatePartiesMutation.mutate({
      suspects: [...currentSuspects, trimmedName],
      victims: currentVictims,
    });
    setNewSuspect('');
  };

  const handleRemoveSuspect = (index: number) => {
    const updatedSuspects = currentSuspects.filter((_, i) => i !== index);
    updatePartiesMutation.mutate({
      suspects: updatedSuspects,
      victims: currentVictims,
    });
  };

  const handleAddVictim = () => {
    const trimmedName = newVictim.trim();
    if (!trimmedName) return;

    if (trimmedName.length > MAX_NAME_LENGTH) {
      toast.error(`Name must be less than ${MAX_NAME_LENGTH} characters`);
      return;
    }

    if (currentVictims.length >= MAX_ENTRIES) {
      toast.error(`Maximum ${MAX_ENTRIES} victims allowed`);
      return;
    }

    if (currentVictims.some(v => v.toLowerCase() === trimmedName.toLowerCase())) {
      toast.error('This victim already exists');
      return;
    }

    updatePartiesMutation.mutate({
      suspects: currentSuspects,
      victims: [...currentVictims, trimmedName],
    });
    setNewVictim('');
  };

  const handleRemoveVictim = (index: number) => {
    const updatedVictims = currentVictims.filter((_, i) => i !== index);
    updatePartiesMutation.mutate({
      suspects: currentSuspects,
      victims: updatedVictims,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent, type: 'suspect' | 'victim') => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (type === 'suspect') {
        handleAddSuspect();
      } else {
        handleAddVictim();
      }
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Users className="h-5 w-5" />
          Suspects & Affected Parties
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Suspects Section */}
        <div className="space-y-3">
          <label className="text-sm font-medium text-foreground">Suspects</label>
          <div className="flex gap-2">
            <Input
              placeholder="Enter suspect name..."
              value={newSuspect}
              onChange={(e) => setNewSuspect(e.target.value)}
              onKeyDown={(e) => handleKeyDown(e, 'suspect')}
              maxLength={MAX_NAME_LENGTH}
              disabled={updatePartiesMutation.isPending}
            />
            <Button
              type="button"
              size="icon"
              onClick={handleAddSuspect}
              disabled={!newSuspect.trim() || updatePartiesMutation.isPending}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {currentSuspects.length === 0 ? (
              <p className="text-sm text-muted-foreground">No suspects added</p>
            ) : (
              currentSuspects.map((suspect, index) => (
                <Badge
                  key={index}
                  variant="secondary"
                  className="flex items-center gap-1 pr-1"
                >
                  {suspect}
                  <button
                    type="button"
                    onClick={() => handleRemoveSuspect(index)}
                    className="ml-1 rounded-full p-0.5 hover:bg-destructive/20 transition-colors"
                    disabled={updatePartiesMutation.isPending}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))
            )}
          </div>
        </div>

        {/* Victims Section */}
        <div className="space-y-3">
          <label className="text-sm font-medium text-foreground flex items-center gap-2">
            <UserCheck className="h-4 w-4" />
            Victims / Affected Parties
          </label>
          <div className="flex gap-2">
            <Input
              placeholder="Enter victim name..."
              value={newVictim}
              onChange={(e) => setNewVictim(e.target.value)}
              onKeyDown={(e) => handleKeyDown(e, 'victim')}
              maxLength={MAX_NAME_LENGTH}
              disabled={updatePartiesMutation.isPending}
            />
            <Button
              type="button"
              size="icon"
              onClick={handleAddVictim}
              disabled={!newVictim.trim() || updatePartiesMutation.isPending}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {currentVictims.length === 0 ? (
              <p className="text-sm text-muted-foreground">No victims added</p>
            ) : (
              currentVictims.map((victim, index) => (
                <Badge
                  key={index}
                  variant="outline"
                  className="flex items-center gap-1 pr-1"
                >
                  {victim}
                  <button
                    type="button"
                    onClick={() => handleRemoveVictim(index)}
                    className="ml-1 rounded-full p-0.5 hover:bg-destructive/20 transition-colors"
                    disabled={updatePartiesMutation.isPending}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
