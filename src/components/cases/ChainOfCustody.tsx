import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { ArrowRight, User, Clock, MessageSquare, Loader2, Link as LinkIcon } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';

interface ChainOfCustodyProps {
  evidenceId: string;
  collectedBy: string;
  collectedByName: string;
  collectedDate: string;
}

interface CustodyTransfer {
  id: string;
  from_officer_id: string | null;
  to_officer_id: string | null;
  from_officer_name: string | null;
  to_officer_name: string | null;
  transfer_date: string;
  reason: string | null;
  notes: string | null;
  resolved_from_name?: string;
  resolved_to_name?: string;
}

export function ChainOfCustody({ 
  evidenceId, 
  collectedBy,
  collectedByName,
  collectedDate 
}: ChainOfCustodyProps) {
  const { data: transfers = [], isLoading } = useQuery({
    queryKey: ['evidence-custody', evidenceId],
    queryFn: async () => {
      // Fetch all transfers for this evidence
      const { data: transferData, error } = await supabase
        .from('evidence_custody_transfers')
        .select('*')
        .eq('evidence_id', evidenceId)
        .order('transfer_date', { ascending: true });

      if (error) throw error;

      if (!transferData || transferData.length === 0) {
        return [];
      }

      // Get all unique user IDs that are not null
      const userIds = new Set<string>();
      transferData.forEach(t => {
        if (t.from_officer_id) userIds.add(t.from_officer_id);
        if (t.to_officer_id) userIds.add(t.to_officer_id);
      });

      // Fetch profiles for system officers
      let profileMap = new Map<string, string>();
      if (userIds.size > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('user_id, full_name')
          .in('user_id', Array.from(userIds));

        profileMap = new Map(profiles?.map(p => [p.user_id, p.full_name]) || []);
      }

      // Map transfers with resolved names (prefer text name, fallback to profile lookup)
      return transferData.map(t => ({
        ...t,
        resolved_from_name: t.from_officer_name || (t.from_officer_id ? profileMap.get(t.from_officer_id) : null) || null,
        resolved_to_name: t.to_officer_name || (t.to_officer_id ? profileMap.get(t.to_officer_id) : null) || 'Unknown',
      })) as CustodyTransfer[];
    },
  });

  const transferCount = transfers.length;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-7 text-xs gap-1.5">
          <LinkIcon className="w-3 h-3" />
          Chain ({transferCount + 1})
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Chain of Custody</DialogTitle>
        </DialogHeader>
        
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : (
          <ScrollArea className="max-h-[60vh]">
            <div className="space-y-4 pr-4">
              {/* Initial collection */}
              <div className="relative pl-6 pb-4 border-l-2 border-primary/30">
                <div className="absolute -left-2 top-0 w-4 h-4 rounded-full bg-primary border-2 border-background" />
                <div className="bg-muted rounded-lg p-3 border border-border">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-medium text-primary uppercase tracking-wider">
                      Evidence Collected
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-foreground mb-1">
                    <User className="w-4 h-4 text-muted-foreground" />
                    <span className="font-medium">{collectedByName}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    <span>{format(new Date(collectedDate), 'MMM d, yyyy')}</span>
                  </div>
                </div>
              </div>

              {/* Transfers */}
              {transfers.map((transfer, index) => (
                <div 
                  key={transfer.id} 
                  className={`relative pl-6 ${index < transfers.length - 1 ? 'pb-4 border-l-2 border-primary/30' : ''}`}
                >
                  <div className="absolute -left-2 top-0 w-4 h-4 rounded-full bg-warning border-2 border-background" />
                  <div className="bg-muted rounded-lg p-3 border border-border">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs font-medium text-warning uppercase tracking-wider">
                        Transfer #{index + 1}
                      </span>
                    </div>
                    
                    {/* Transfer direction */}
                    <div className="flex items-center gap-2 text-sm mb-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <User className="w-4 h-4 text-muted-foreground" />
                        <span className="text-foreground">{transfer.resolved_from_name || collectedByName}</span>
                      </div>
                      <ArrowRight className="w-4 h-4 text-primary flex-shrink-0" />
                      <div className="flex items-center gap-1.5">
                        <User className="w-4 h-4 text-muted-foreground" />
                        <span className="font-medium text-foreground">{transfer.resolved_to_name}</span>
                      </div>
                    </div>

                    {/* Date */}
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                      <Clock className="w-3 h-3" />
                      <span>{format(new Date(transfer.transfer_date), 'MMM d, yyyy HH:mm')}</span>
                    </div>

                    {/* Reason */}
                    {transfer.reason && (
                      <div className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border">
                        <span className="font-medium">Reason:</span> {transfer.reason}
                      </div>
                    )}

                    {/* Notes */}
                    {transfer.notes && (
                      <div className="flex items-start gap-2 text-xs text-muted-foreground mt-2">
                        <MessageSquare className="w-3 h-3 mt-0.5 flex-shrink-0" />
                        <span>{transfer.notes}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {transfers.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No transfers recorded. Evidence remains with original collector.
                </p>
              )}
            </div>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  );
}
