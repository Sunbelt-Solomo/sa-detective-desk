import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Plus, X, Users, UserCheck, Link2, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { Link } from 'react-router-dom';

interface ManagePartiesFormProps {
  caseId: string;
}

interface Party {
  id: string;
  name: string;
  description: string | null;
}

interface CaseParty {
  id: string;
  party_id: string;
  party_type: 'suspect' | 'victim';
  notes: string | null;
  party: Party;
}

const MAX_NAME_LENGTH = 200;

export function ManagePartiesForm({ caseId }: ManagePartiesFormProps) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [newPartyName, setNewPartyName] = useState('');
  const [addingType, setAddingType] = useState<'suspect' | 'victim' | null>(null);
  const [suspectPopoverOpen, setSuspectPopoverOpen] = useState(false);
  const [victimPopoverOpen, setVictimPopoverOpen] = useState(false);

  // Fetch all existing parties for suggestions
  const { data: allParties } = useQuery({
    queryKey: ['all-parties'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('parties')
        .select('id, name, description')
        .order('name');
      
      if (error) throw error;
      return data as Party[];
    },
  });

  // Fetch parties linked to this case
  const { data: caseParties, isLoading } = useQuery({
    queryKey: ['case-parties', caseId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('case_parties')
        .select(`
          id,
          party_id,
          party_type,
          notes,
          party:parties(id, name, description)
        `)
        .eq('case_id', caseId);
      
      if (error) throw error;
      
      return data.map(cp => ({
        ...cp,
        party: cp.party as unknown as Party,
      })) as CaseParty[];
    },
  });

  // Get count of cases for each party
  const { data: partyCaseCounts } = useQuery({
    queryKey: ['party-case-counts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('case_parties')
        .select('party_id');
      
      if (error) throw error;
      
      const counts = new Map<string, number>();
      data.forEach(cp => {
        counts.set(cp.party_id, (counts.get(cp.party_id) || 0) + 1);
      });
      return counts;
    },
  });

  const suspects = useMemo(() => 
    caseParties?.filter(cp => cp.party_type === 'suspect') || [], 
    [caseParties]
  );

  const victims = useMemo(() => 
    caseParties?.filter(cp => cp.party_type === 'victim') || [], 
    [caseParties]
  );

  // Get parties not already linked to this case for a given type
  const getAvailableParties = (type: 'suspect' | 'victim') => {
    if (!allParties || !caseParties) return [];
    
    const linkedIds = caseParties
      .filter(cp => cp.party_type === type)
      .map(cp => cp.party_id);
    
    return allParties.filter(p => !linkedIds.includes(p.id));
  };

  // Create new party and link to case
  const createPartyMutation = useMutation({
    mutationFn: async ({ name, type }: { name: string; type: 'suspect' | 'victim' }) => {
      if (!user) throw new Error('Not authenticated');

      // First create the party
      const { data: newParty, error: createError } = await supabase
        .from('parties')
        .insert({ name, created_by: user.id })
        .select('id')
        .single();

      if (createError) throw createError;

      // Then link to case
      const { error: linkError } = await supabase
        .from('case_parties')
        .insert({
          case_id: caseId,
          party_id: newParty.id,
          party_type: type,
          added_by: user.id,
        });

      if (linkError) throw linkError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['case-parties', caseId] });
      queryClient.invalidateQueries({ queryKey: ['all-parties'] });
      queryClient.invalidateQueries({ queryKey: ['party-case-counts'] });
      queryClient.invalidateQueries({ queryKey: ['case', caseId] });
      toast.success('Party added successfully');
      setNewPartyName('');
      setAddingType(null);
      setSuspectPopoverOpen(false);
      setVictimPopoverOpen(false);
    },
    onError: (error: Error) => {
      console.error('Error creating party:', error);
      toast.error('Failed to add party. You may not have permission.');
    },
  });

  // Link existing party to case
  const linkPartyMutation = useMutation({
    mutationFn: async ({ partyId, type }: { partyId: string; type: 'suspect' | 'victim' }) => {
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('case_parties')
        .insert({
          case_id: caseId,
          party_id: partyId,
          party_type: type,
          added_by: user.id,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['case-parties', caseId] });
      queryClient.invalidateQueries({ queryKey: ['party-case-counts'] });
      queryClient.invalidateQueries({ queryKey: ['case', caseId] });
      toast.success('Party linked to case');
      setSuspectPopoverOpen(false);
      setVictimPopoverOpen(false);
    },
    onError: (error: Error) => {
      console.error('Error linking party:', error);
      toast.error('Failed to link party. You may not have permission.');
    },
  });

  // Unlink party from case
  const unlinkPartyMutation = useMutation({
    mutationFn: async (casePartyId: string) => {
      const { error } = await supabase
        .from('case_parties')
        .delete()
        .eq('id', casePartyId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['case-parties', caseId] });
      queryClient.invalidateQueries({ queryKey: ['party-case-counts'] });
      queryClient.invalidateQueries({ queryKey: ['case', caseId] });
      toast.success('Party removed from case');
    },
    onError: (error: Error) => {
      console.error('Error unlinking party:', error);
      toast.error('Failed to remove party. You may not have permission.');
    },
  });

  const handleAddNew = (type: 'suspect' | 'victim') => {
    const trimmedName = newPartyName.trim();
    if (!trimmedName) return;

    if (trimmedName.length > MAX_NAME_LENGTH) {
      toast.error(`Name must be less than ${MAX_NAME_LENGTH} characters`);
      return;
    }

    createPartyMutation.mutate({ name: trimmedName, type });
  };

  const handleKeyDown = (e: React.KeyboardEvent, type: 'suspect' | 'victim') => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddNew(type);
    }
  };

  const isPending = createPartyMutation.isPending || linkPartyMutation.isPending || unlinkPartyMutation.isPending;

  const renderPartyBadge = (caseParty: CaseParty, type: 'suspect' | 'victim') => {
    const caseCount = partyCaseCounts?.get(caseParty.party_id) || 1;
    const hasMultipleCases = caseCount > 1;

    return (
      <Badge
        key={caseParty.id}
        variant={type === 'suspect' ? 'secondary' : 'outline'}
        className="flex items-center gap-1 pr-1"
      >
        {hasMultipleCases && (
          <Link2 className="h-3 w-3 text-primary" />
        )}
        <Link 
          to={`/parties/${caseParty.party_id}`}
          className="hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {caseParty.party.name}
        </Link>
        {hasMultipleCases && (
          <span className="text-xs text-muted-foreground ml-1">
            ({caseCount})
          </span>
        )}
        <button
          type="button"
          onClick={() => unlinkPartyMutation.mutate(caseParty.id)}
          className="ml-1 rounded-full p-0.5 hover:bg-destructive/20 transition-colors"
          disabled={isPending}
        >
          <X className="h-3 w-3" />
        </button>
      </Badge>
    );
  };

  const renderAddPartyPopover = (type: 'suspect' | 'victim', isOpen: boolean, setIsOpen: (open: boolean) => void) => {
    const availableParties = getAvailableParties(type);
    const filteredParties = availableParties.filter(p => 
      p.name.toLowerCase().includes(newPartyName.toLowerCase())
    );

    return (
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="flex items-center gap-1"
          >
            <Plus className="h-4 w-4" />
            Add
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="start">
          <Command>
            <CommandInput 
              placeholder={`Search or add ${type}...`}
              value={newPartyName}
              onValueChange={setNewPartyName}
              onKeyDown={(e) => handleKeyDown(e, type)}
            />
            <CommandList>
              {newPartyName.trim() && (
                <>
                  <CommandGroup heading="Create New">
                    <CommandItem
                      onSelect={() => handleAddNew(type)}
                      disabled={isPending}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add "{newPartyName.trim()}" as new {type}
                    </CommandItem>
                  </CommandGroup>
                  <CommandSeparator />
                </>
              )}
              {filteredParties.length > 0 ? (
                <CommandGroup heading="Link Existing">
                  {filteredParties.slice(0, 10).map((party) => {
                    const caseCount = partyCaseCounts?.get(party.id) || 0;
                    return (
                      <CommandItem
                        key={party.id}
                        onSelect={() => linkPartyMutation.mutate({ partyId: party.id, type })}
                        disabled={isPending}
                      >
                        <Link2 className="h-4 w-4 mr-2 text-primary" />
                        <span className="flex-1">{party.name}</span>
                        {caseCount > 0 && (
                          <span className="text-xs text-muted-foreground">
                            {caseCount} case{caseCount !== 1 ? 's' : ''}
                          </span>
                        )}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              ) : (
                <CommandEmpty>
                  {newPartyName.trim() 
                    ? 'No matching parties found' 
                    : 'Type to search or add new'
                  }
                </CommandEmpty>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    );
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="h-5 w-5" />
            Suspects & Affected Parties
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Loading...</p>
        </CardContent>
      </Card>
    );
  }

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
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-foreground">Suspects</label>
            {renderAddPartyPopover('suspect', suspectPopoverOpen, setSuspectPopoverOpen)}
          </div>
          <div className="flex flex-wrap gap-2">
            {suspects.length === 0 ? (
              <p className="text-sm text-muted-foreground">No suspects added</p>
            ) : (
              suspects.map((cp) => renderPartyBadge(cp, 'suspect'))
            )}
          </div>
        </div>

        {/* Victims Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-foreground flex items-center gap-2">
              <UserCheck className="h-4 w-4" />
              Victims / Affected Parties
            </label>
            {renderAddPartyPopover('victim', victimPopoverOpen, setVictimPopoverOpen)}
          </div>
          <div className="flex flex-wrap gap-2">
            {victims.length === 0 ? (
              <p className="text-sm text-muted-foreground">No victims added</p>
            ) : (
              victims.map((cp) => renderPartyBadge(cp, 'victim'))
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
