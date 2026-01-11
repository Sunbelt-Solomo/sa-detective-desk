import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Plus, Loader2 } from 'lucide-react';
import { Database } from '@/integrations/supabase/types';

type EvidenceType = Database['public']['Enums']['evidence_type'];

const evidenceSchema = z.object({
  description: z.string().trim().min(1, 'Description is required').max(1000),
  evidence_type: z.enum(['physical', 'digital', 'document', 'testimony', 'forensic']),
  location: z.string().trim().min(1, 'Location is required').max(500),
});

interface AddEvidenceFormProps {
  caseId: string;
}

export function AddEvidenceForm({ caseId }: AddEvidenceFormProps) {
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [evidenceType, setEvidenceType] = useState<EvidenceType>('physical');
  const [location, setLocation] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const addEvidenceMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('Not authenticated');

      const result = evidenceSchema.safeParse({ description, evidence_type: evidenceType, location });
      if (!result.success) {
        const fieldErrors: Record<string, string> = {};
        result.error.errors.forEach((err) => {
          if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
        });
        setErrors(fieldErrors);
        throw new Error('Validation failed');
      }

      const { error } = await supabase.from('evidence').insert({
        case_id: caseId,
        description: result.data.description,
        evidence_type: result.data.evidence_type,
        location: result.data.location,
        collected_by: user.id,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Evidence logged successfully');
      queryClient.invalidateQueries({ queryKey: ['case', caseId] });
      setDescription('');
      setLocation('');
      setEvidenceType('physical');
      setErrors({});
      setOpen(false);
    },
    onError: (error) => {
      if (error.message !== 'Validation failed') {
        toast.error('Failed to log evidence', { description: error.message });
      }
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Plus className="w-4 h-4 mr-2" />
          Add Evidence
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Log New Evidence</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addEvidenceMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="evidence-type">Evidence Type</Label>
            <Select value={evidenceType} onValueChange={(v: EvidenceType) => setEvidenceType(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="physical">Physical</SelectItem>
                <SelectItem value="digital">Digital</SelectItem>
                <SelectItem value="document">Document</SelectItem>
                <SelectItem value="testimony">Testimony</SelectItem>
                <SelectItem value="forensic">Forensic</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="evidence-description">Description *</Label>
            <Textarea
              id="evidence-description"
              placeholder="Describe the evidence..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className={errors.description ? 'border-destructive' : ''}
            />
            {errors.description && <p className="text-sm text-destructive">{errors.description}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="evidence-location">Collection Location *</Label>
            <Input
              id="evidence-location"
              placeholder="Where was this evidence collected?"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className={errors.location ? 'border-destructive' : ''}
            />
            {errors.location && <p className="text-sm text-destructive">{errors.location}</p>}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={addEvidenceMutation.isPending}>
              {addEvidenceMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Log Evidence
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}