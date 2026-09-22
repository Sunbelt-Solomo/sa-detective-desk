import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Loader2, BadgeCheck } from 'lucide-react';
import { toast } from 'sonner';

/**
 * Prompts the user for a badge number for the department they are currently
 * working in. Badge numbers are stored per department so departments stay
 * fully separate.
 */
export function BadgeNumberPrompt() {
  const { user, profile, department, isAuthorized } = useAuth();
  const queryClient = useQueryClient();
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);

  const departmentId = department?.id ?? profile?.department_id ?? null;

  const { data: badgeRow, isLoading } = useQuery({
    queryKey: ['my-department-badge', user?.id, departmentId],
    enabled: !!user?.id && !!departmentId && isAuthorized,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_department_badges')
        .select('*')
        .eq('user_id', user!.id)
        .eq('department_id', departmentId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const needsBadge =
    !!user &&
    !!departmentId &&
    isAuthorized &&
    !isLoading &&
    (!badgeRow || !badgeRow.badge_number?.trim());

  useEffect(() => {
    setValue('');
  }, [departmentId]);

  const handleSave = async () => {
    const badge = value.trim();
    if (!badge || !user || !departmentId) return;
    setSaving(true);
    const { error } = await supabase
      .from('user_department_badges')
      .upsert(
        { user_id: user.id, department_id: departmentId, badge_number: badge },
        { onConflict: 'user_id,department_id' }
      );

    if (error) {
      setSaving(false);
      toast.error('Could not save your badge number');
      return;
    }

    // Keep the profile badge in sync with the department currently in use
    if (profile?.id) {
      await supabase.from('profiles').update({ badge_number: badge }).eq('id', profile.id);
    }

    setSaving(false);
    toast.success('Badge number saved');
    queryClient.invalidateQueries({ queryKey: ['my-department-badge'] });
  };

  if (!needsBadge) return null;

  return (
    <Dialog open>
      <DialogContent className="sm:max-w-md [&>button]:hidden" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BadgeCheck className="h-5 w-5 text-primary" />
            Set your badge number
          </DialogTitle>
          <DialogDescription>
            Enter your badge number for {department?.name ?? 'this department'}. Each department keeps
            its own badge number.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="badge-number">Badge number</Label>
          <Input
            id="badge-number"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="e.g. 325"
            autoFocus
            className="h-11 font-mono"
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSave();
            }}
          />
        </div>

        <Button onClick={handleSave} disabled={!value.trim() || saving} className="h-11 w-full">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Save badge number
        </Button>
      </DialogContent>
    </Dialog>
  );
}
