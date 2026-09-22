import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

interface Row {
  department_id: string;
  channel_id: string;
  role_id: string;
  enabled: boolean;
}

export function DiscordNotifications() {
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<Record<string, Partial<Row>>>({});
  const [testing, setTesting] = useState<string | null>(null);

  const { data: departments } = useQuery({
    queryKey: ['departments-for-notifications'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('departments')
        .select('id, name, short_name')
        .order('name');
      if (error) throw error;
      return data;
    },
  });

  const { data: settings, isLoading } = useQuery({
    queryKey: ['discord-notification-settings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('discord_notification_settings')
        .select('department_id, channel_id, role_id, enabled');
      if (error) throw error;
      return data;
    },
  });

  const valueFor = (deptId: string, key: keyof Row) => {
    const edit = edits[deptId]?.[key];
    if (edit !== undefined) return edit;
    const saved = settings?.find((s) => s.department_id === deptId);
    if (key === 'enabled') return saved?.enabled ?? true;
    return (saved?.[key] as string) ?? '';
  };

  const saveMutation = useMutation({
    mutationFn: async (deptId: string) => {
      const channel_id = String(valueFor(deptId, 'channel_id') || '').trim();
      if (!channel_id) throw new Error('Enter a channel ID first.');
      const { error } = await supabase.from('discord_notification_settings').upsert(
        {
          department_id: deptId,
          channel_id,
          role_id: String(valueFor(deptId, 'role_id') || '').trim() || null,
          enabled: Boolean(valueFor(deptId, 'enabled')),
        },
        { onConflict: 'department_id' },
      );
      if (error) throw error;
    },
    onSuccess: (_d, deptId) => {
      toast.success('Notification settings saved');
      setEdits((prev) => ({ ...prev, [deptId]: {} }));
      queryClient.invalidateQueries({ queryKey: ['discord-notification-settings'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const sendTest = async (deptId: string) => {
    setTesting(deptId);
    const { data, error } = await supabase.functions.invoke('discord-notify', {
      body: { action: 'test', departmentId: deptId },
    });
    setTesting(null);
    if (error) {
      toast.error('Test failed', { description: error.message });
      return;
    }
    if (data?.skipped) {
      toast.error(data.reason);
      return;
    }
    if (data?.error) {
      toast.error(data.error);
      return;
    }
    toast.success('Test message sent to Discord');
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="glass-panel p-4 sm:p-5">
        <h2 className="font-semibold text-foreground flex items-center gap-2 mb-1">
          <Bell className="w-4 h-4" />
          Pending Case Alerts
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground">
          When an officer submits a case, the bot posts an embed in the department's channel and pings
          the role you choose. Enable Developer Mode in Discord to copy channel and role IDs.
        </p>
      </div>

      {departments?.map((dept) => (
        <div key={dept.id} className="glass-panel p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-medium text-foreground">
              {dept.name} <span className="text-muted-foreground">({dept.short_name})</span>
            </h3>
            <div className="flex items-center gap-2">
              <Label className="text-xs text-muted-foreground">Enabled</Label>
              <Switch
                checked={Boolean(valueFor(dept.id, 'enabled'))}
                onCheckedChange={(checked) =>
                  setEdits((prev) => ({
                    ...prev,
                    [dept.id]: { ...prev[dept.id], enabled: checked },
                  }))
                }
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Channel ID</Label>
              <Input
                className="h-11 sm:h-10"
                placeholder="e.g. 1388792939320180816"
                value={String(valueFor(dept.id, 'channel_id'))}
                onChange={(e) =>
                  setEdits((prev) => ({
                    ...prev,
                    [dept.id]: { ...prev[dept.id], channel_id: e.target.value },
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Role ID to ping (optional)</Label>
              <Input
                className="h-11 sm:h-10"
                placeholder="Leave blank for no ping"
                value={String(valueFor(dept.id, 'role_id'))}
                onChange={(e) =>
                  setEdits((prev) => ({
                    ...prev,
                    [dept.id]: { ...prev[dept.id], role_id: e.target.value },
                  }))
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => saveMutation.mutate(dept.id)}
              disabled={saveMutation.isPending}
              className="min-h-[44px]"
            >
              {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
            </Button>
            <Button
              variant="outline"
              onClick={() => sendTest(dept.id)}
              disabled={testing === dept.id}
              className="min-h-[44px] gap-2"
            >
              {testing === dept.id ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              Send test
            </Button>
          </div>
        </div>
      ))}

      {departments?.length === 0 && (
        <div className="glass-panel p-6 text-center text-sm text-muted-foreground">
          Create a department first.
        </div>
      )}
    </div>
  );
}
