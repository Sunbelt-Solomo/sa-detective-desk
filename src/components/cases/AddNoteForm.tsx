import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { logCaseActivity } from '@/lib/activityLogger';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { Send, Loader2 } from 'lucide-react';

const noteSchema = z.object({
  content: z.string().trim().min(1, 'Note cannot be empty').max(5000),
});

interface AddNoteFormProps {
  caseId: string;
}

export function AddNoteForm({ caseId }: AddNoteFormProps) {
  const [content, setContent] = useState('');
  const [error, setError] = useState('');
  
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const addNoteMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('Not authenticated');

      const result = noteSchema.safeParse({ content });
      if (!result.success) {
        setError(result.error.errors[0]?.message || 'Invalid note');
        throw new Error('Validation failed');
      }

      const { error } = await supabase.from('case_notes').insert({
        case_id: caseId,
        content: result.data.content,
        author_id: user.id,
      });

      if (error) throw error;

      // Log activity
      await logCaseActivity({
        caseId,
        userId: user.id,
        activityType: 'note_added',
        description: 'Added a new case note',
        metadata: { preview: result.data.content.substring(0, 100) },
      });
    },
    onSuccess: () => {
      toast.success('Note added');
      queryClient.invalidateQueries({ queryKey: ['case', caseId] });
      setContent('');
      setError('');
    },
    onError: (error) => {
      if (error.message !== 'Validation failed') {
        toast.error('Failed to add note', { description: error.message });
      }
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    addNoteMutation.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Textarea
        placeholder="Add a note to this case..."
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={3}
        className={error ? 'border-destructive' : ''}
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end">
        <Button 
          type="submit" 
          size="sm" 
          disabled={addNoteMutation.isPending || !content.trim()}
        >
          {addNoteMutation.isPending ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Send className="w-4 h-4 mr-2" />
          )}
          Add Note
        </Button>
      </div>
    </form>
  );
}