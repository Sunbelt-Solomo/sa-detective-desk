import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { logCaseActivity } from '@/lib/activityLogger';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { ArrowRightLeft, Loader2 } from 'lucide-react';

const transferSchema = z.object({
  to_officer_name: z.string().trim().min(1, 'Receiving officer name is required').max(200),
  reason: z.string().trim().min(1, 'Reason is required').max(500),
  notes: z.string().max(1000).optional(),
});

interface EvidenceTransferFormProps {
  evidenceId: string;
  caseId: string;
  currentCustodianId?: string | null;
  currentCustodianName?: string | null;
  evidenceDescription: string;
}

export function EvidenceTransferForm({ 
  evidenceId, 
  caseId, 
  currentCustodianId,
  currentCustodianName,
  evidenceDescription 
}: EvidenceTransferFormProps) {
  const [open, setOpen] = useState(false);
  const [toOfficerName, setToOfficerName] = useState('');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const { user } = useAuth();
  const queryClient = useQueryClient();

  const transferMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('Not authenticated');

      const result = transferSchema.safeParse({ 
        to_officer_name: toOfficerName, 
        reason, 
        notes: notes || undefined 
      });

      if (!result.success) {
        const fieldErrors: Record<string, string> = {};
        result.error.errors.forEach((err) => {
          if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
        });
        setErrors(fieldErrors);
        throw new Error('Validation failed');
      }

      // Insert the custody transfer record
      const { error: transferError } = await supabase
        .from('evidence_custody_transfers')
        .insert({
          evidence_id: evidenceId,
          from_officer_id: currentCustodianId || user.id,
          from_officer_name: currentCustodianName || null,
          to_officer_name: result.data.to_officer_name,
          reason: result.data.reason,
          notes: result.data.notes || null,
        });

      if (transferError) throw transferError;

      // Update the current custodian name on the evidence (clear the ID since it's external)
      const { error: updateError } = await supabase
        .from('evidence')
        .update({ 
          current_custodian_id: null,
          current_custodian_name: result.data.to_officer_name 
        })
        .eq('id', evidenceId);

      if (updateError) throw updateError;

      // Log activity
      await logCaseActivity({
        caseId,
        userId: user.id,
        activityType: 'evidence_added',
        description: `Transferred evidence "${evidenceDescription.substring(0, 30)}..." to ${result.data.to_officer_name}`,
        metadata: {
          evidence_id: evidenceId,
          transfer_to_name: result.data.to_officer_name,
          reason: result.data.reason,
        },
      });
    },
    onSuccess: () => {
      toast.success('Evidence transferred successfully');
      queryClient.invalidateQueries({ queryKey: ['case', caseId] });
      queryClient.invalidateQueries({ queryKey: ['evidence-custody', evidenceId] });
      setToOfficerName('');
      setReason('');
      setNotes('');
      setErrors({});
      setOpen(false);
    },
    onError: (error) => {
      if (error.message !== 'Validation failed') {
        toast.error('Failed to transfer evidence', { description: error.message });
      }
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-7 text-xs">
          <ArrowRightLeft className="w-3 h-3 mr-1.5" />
          Transfer
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Transfer Evidence Custody</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            transferMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="p-3 bg-muted rounded-lg border border-border">
            <p className="text-xs text-muted-foreground mb-1">Evidence</p>
            <p className="text-sm font-medium text-foreground">{evidenceDescription}</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="to-officer-name">Transfer To *</Label>
            <Input
              id="to-officer-name"
              placeholder="Enter receiving officer/person name"
              value={toOfficerName}
              onChange={(e) => setToOfficerName(e.target.value)}
              className={errors.to_officer_name ? 'border-destructive' : ''}
            />
            {errors.to_officer_name && <p className="text-sm text-destructive">{errors.to_officer_name}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="transfer-reason">Reason for Transfer *</Label>
            <Textarea
              id="transfer-reason"
              placeholder="e.g., Lab analysis required, Chain of custody handoff..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              className={errors.reason ? 'border-destructive' : ''}
            />
            {errors.reason && <p className="text-sm text-destructive">{errors.reason}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="transfer-notes">Additional Notes</Label>
            <Textarea
              id="transfer-notes"
              placeholder="Any additional details about the transfer..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={transferMutation.isPending}>
              {transferMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Transfer Custody
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
