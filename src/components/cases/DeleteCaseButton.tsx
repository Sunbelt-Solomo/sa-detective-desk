import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Trash2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface DeleteCaseButtonProps {
  caseId: string;
  caseNumber: string;
}

export function DeleteCaseButton({ caseId, caseNumber }: DeleteCaseButtonProps) {
  const { role } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (role !== 'admin' && role !== 'system_admin') return null;

  const handleDelete = async () => {
    setDeleting(true);
    const { error } = await supabase.from('cases').delete().eq('id', caseId);
    setDeleting(false);

    if (error) {
      toast.error(`Failed to delete case: ${error.message}`);
      return;
    }

    toast.success(`Case ${caseNumber} deleted`);
    queryClient.invalidateQueries({ queryKey: ['cases-with-details'] });
    setOpen(false);
    navigate('/cases');
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" className="min-h-[44px] gap-2">
          <Trash2 className="w-4 h-4" />
          Delete Case
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete case {caseNumber}?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes the case along with its evidence, notes, activity log and
            linked parties. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              handleDelete();
            }}
            disabled={deleting}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Delete permanently'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
