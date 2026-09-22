import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building2, Check, ChevronDown, Landmark } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export const DEFAULT_AGENCY_NAME = 'AG Office - Case Commander';

export function TopBar() {
  const { department, profile, role, activeDepartmentId, setActiveDepartmentId } = useAuth();
  const isSystemAdmin = role === 'system_admin';
  // The user's real (home) department comes from their profile, never from the
  // current selection — otherwise a stale selection keeps validating itself.
  const homeDepartmentId = profile?.department_id ?? null;

  const { data: departments } = useQuery({
    queryKey: ['switcher-departments', role, homeDepartmentId],
    queryFn: async () => {
      let query = supabase
        .from('departments')
        .select('id, name, short_name, logo_url')
        .order('name');
      // Non-system-admins only see the department they belong to
      if (!isSystemAdmin) {
        if (!homeDepartmentId) return [];
        query = query.eq('id', homeDepartmentId);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const canSwitch = isSystemAdmin || (departments?.length ?? 0) > 0;

  // Clear a stale selection if the user no longer has access to that department
  useEffect(() => {
    if (isSystemAdmin || !activeDepartmentId) return;
    if (activeDepartmentId !== homeDepartmentId) {
      setActiveDepartmentId(homeDepartmentId);
    }
  }, [isSystemAdmin, activeDepartmentId, homeDepartmentId, setActiveDepartmentId]);

  const label = department?.name ?? DEFAULT_AGENCY_NAME;

  const badge = (
    <div className="flex items-center gap-2 min-h-[44px] px-2">
      {department?.logo_url ? (
        <img
          src={department.logo_url}
          alt={department.short_name}
          className="w-8 h-8 object-contain"
        />
      ) : (
        <Landmark className="w-6 h-6 text-primary" />
      )}
      <div className="flex flex-col items-start text-left">
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
          {department ? 'Department' : 'Agency'}
        </span>
        <span className="text-sm font-semibold text-foreground leading-tight">{label}</span>
      </div>
    </div>
  );

  return (
    <div className="flex items-center justify-end gap-2 border-b border-border px-4 py-2">
      {canSwitch ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-auto py-1 gap-1">
              {badge}
              <ChevronDown className="w-4 h-4 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel>Switch department</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {isSystemAdmin && (
              <DropdownMenuItem
                className="gap-2 min-h-[44px]"
                onClick={() => setActiveDepartmentId(null)}
              >
                <Landmark className="w-4 h-4 text-primary" />
                <span className="flex-1">{DEFAULT_AGENCY_NAME}</span>
                {!activeDepartmentId && <Check className="w-4 h-4 text-primary" />}
              </DropdownMenuItem>
            )}
            {departments?.map((d) => (
              <DropdownMenuItem
                key={d.id}
                className="gap-2 min-h-[44px]"
                onClick={() => setActiveDepartmentId(d.id)}
              >
                {d.logo_url ? (
                  <img src={d.logo_url} alt={d.short_name} className="w-5 h-5 object-contain" />
                ) : (
                  <Building2 className="w-4 h-4 text-muted-foreground" />
                )}
                <span className="flex-1 truncate">{d.name}</span>
                {activeDepartmentId === d.id && <Check className="w-4 h-4 text-primary" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        badge
      )}
    </div>
  );
}
