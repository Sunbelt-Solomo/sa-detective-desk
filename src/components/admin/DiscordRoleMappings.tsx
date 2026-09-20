import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Trash2, Plus, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Database } from '@/integrations/supabase/types';

type AppRole = Database['public']['Enums']['app_role'];

const ASSIGNABLE_ROLES: AppRole[] = ['officer', 'detective', 'lead_detective', 'admin'];

const emptyForm = {
  department_id: '',
  guild_id: '',
  guild_name: '',
  discord_role_id: '',
  discord_role_name: '',
  rank_name: '',
  app_role: '' as AppRole | '',
  priority: '0',
};

export function DiscordRoleMappings() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [guildInput, setGuildInput] = useState('');
  const [guildRoles, setGuildRoles] = useState<{ id: string; name: string }[]>([]);

  const loadRoles = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('discord-auth', {
        body: { action: 'guild_roles', guild_id: guildInput.trim() },
      });
      if (error) {
        const ctx = (error as { context?: Response }).context;
        let msg = error.message;
        try {
          const body = await ctx?.clone().json();
          if (body?.error) msg = body.error;
        } catch { /* ignore */ }
        throw new Error(msg);
      }
      return data as { guild_id: string; guild_name: string | null; roles: { id: string; name: string }[] };
    },
    onSuccess: (data) => {
      setGuildRoles(data.roles);
      setForm((f) => ({
        ...f,
        guild_id: data.guild_id,
        guild_name: data.guild_name ?? '',
        discord_role_id: '',
        discord_role_name: '',
      }));
      toast.success(`Loaded ${data.roles.length} roles from ${data.guild_name ?? 'the server'}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const { data: departments } = useQuery({
    queryKey: ['departments'],
    queryFn: async () => {
      const { data, error } = await supabase.from('departments').select('*').order('name');
      if (error) throw error;
      return data;
    },
  });

  const { data: ranks } = useQuery({
    queryKey: ['department-ranks', form.department_id],
    enabled: !!form.department_id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('department_ranks')
        .select('*')
        .eq('department_id', form.department_id)
        .order('sort_order');
      if (error) throw error;
      return data;
    },
  });

  const { data: mappings, isLoading } = useQuery({
    queryKey: ['discord-role-mappings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('discord_role_mappings')
        .select('*, departments(name, short_name)')
        .order('priority', { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const addMapping = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('discord_role_mappings').insert({
        department_id: form.department_id,
        guild_id: form.guild_id.trim(),
        guild_name: form.guild_name.trim() || null,
        discord_role_id: form.discord_role_id.trim(),
        discord_role_name: form.discord_role_name.trim() || null,
        rank_name: form.rank_name || null,
        app_role: form.app_role || null,
        priority: Number(form.priority) || 0,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Discord role linked');
      setForm((f) => ({
        ...emptyForm,
        guild_id: f.guild_id,
        guild_name: f.guild_name,
      }));
      queryClient.invalidateQueries({ queryKey: ['discord-role-mappings'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeMapping = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('discord_role_mappings').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Link removed');
      queryClient.invalidateQueries({ queryKey: ['discord-role-mappings'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const canSubmit = form.department_id && form.guild_id.trim() && form.discord_role_id.trim();

  return (
    <div className="space-y-6">
      <div className="glass-panel p-6 space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-foreground">Link a Discord role</h3>
          <p className="text-sm text-muted-foreground">
            Each Discord server and role can grant a department, a rank and an access level. When
            someone matches several roles, the highest priority wins.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Department</Label>
            <Select
              value={form.department_id}
              onValueChange={(v) => setForm({ ...form, department_id: v, rank_name: '' })}
            >
              <SelectTrigger className="bg-muted border-border">
                <SelectValue placeholder="Select department..." />
              </SelectTrigger>
              <SelectContent>
                {departments?.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Rank granted (optional)</Label>
            <Select
              value={form.rank_name}
              onValueChange={(v) => setForm({ ...form, rank_name: v })}
              disabled={!form.department_id}
            >
              <SelectTrigger className="bg-muted border-border">
                <SelectValue placeholder="Select rank..." />
              </SelectTrigger>
              <SelectContent>
                {ranks?.map((r) => (
                  <SelectItem key={r.id} value={r.rank_name}>
                    {r.rank_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2 md:col-span-2">
            <Label>Discord server ID</Label>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                className="bg-muted border-border"
                placeholder="Paste the server ID, then load its roles"
                value={guildInput}
                onChange={(e) => setGuildInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && guildInput.trim()) loadRoles.mutate();
                }}
              />
              <Button
                variant="secondary"
                className="gap-2 min-h-[44px] shrink-0"
                disabled={!guildInput.trim() || loadRoles.isPending}
                onClick={() => loadRoles.mutate()}
              >
                {loadRoles.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                Load roles
              </Button>
            </div>
            {form.guild_id && (
              <p className="text-xs text-muted-foreground">
                Connected to {form.guild_name || form.guild_id} — {guildRoles.length} roles found.
              </p>
            )}
          </div>

          <div className="space-y-2 md:col-span-2">
            <Label>Discord role</Label>
            <Select
              value={form.discord_role_id}
              onValueChange={(v) =>
                setForm({
                  ...form,
                  discord_role_id: v,
                  discord_role_name: guildRoles.find((r) => r.id === v)?.name ?? '',
                })
              }
              disabled={!guildRoles.length}
            >
              <SelectTrigger className="bg-muted border-border">
                <SelectValue
                  placeholder={guildRoles.length ? 'Select a role...' : 'Load a server first'}
                />
              </SelectTrigger>
              <SelectContent>
                {guildRoles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Access level granted</Label>
            <Select
              value={form.app_role}
              onValueChange={(v) => setForm({ ...form, app_role: v as AppRole })}
            >
              <SelectTrigger className="bg-muted border-border">
                <SelectValue placeholder="No access (rank only)" />
              </SelectTrigger>
              <SelectContent>
                {ASSIGNABLE_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r.replace('_', ' ')}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Priority</Label>
            <Input
              type="number"
              className="bg-muted border-border"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
            />
          </div>
        </div>

        <Button
          onClick={() => addMapping.mutate()}
          disabled={!canSubmit || addMapping.isPending}
          className="gap-2 min-h-[44px]"
        >
          {addMapping.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
          Add link
        </Button>
      </div>

      <div className="glass-panel p-6">
        <h3 className="text-lg font-semibold text-foreground mb-4">Existing links</h3>
        {isLoading ? (
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        ) : !mappings?.length ? (
          <p className="text-sm text-muted-foreground">No Discord roles linked yet.</p>
        ) : (
          <div className="space-y-3">
            {mappings.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-md bg-muted/40 border border-border"
              >
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    {m.discord_role_name || m.discord_role_id}
                    <span className="text-muted-foreground font-normal">
                      {' '}
                      in {m.guild_name || m.guild_id}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">
                      {(m.departments as { name: string } | null)?.name ?? 'Department'}
                    </Badge>
                    {m.rank_name && <Badge variant="outline">{m.rank_name}</Badge>}
                    {m.app_role && <Badge>{m.app_role.replace('_', ' ')}</Badge>}
                    <span className="text-xs text-muted-foreground">priority {m.priority}</span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="min-h-[44px] min-w-[44px] text-destructive"
                  onClick={() => removeMapping.mutate(m.id)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
