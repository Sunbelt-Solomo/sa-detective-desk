import { AlertTriangle, ArrowDown, ArrowUp, Flame } from 'lucide-react';
import { Database } from '@/integrations/supabase/types';

type CasePriority = Database['public']['Enums']['case_priority'];

interface CasePriorityBadgeProps {
  priority: CasePriority;
}

const priorityConfig: Record<CasePriority, { label: string; icon: typeof AlertTriangle; className: string }> = {
  low: { 
    label: 'Low', 
    icon: ArrowDown,
    className: 'text-muted-foreground' 
  },
  medium: { 
    label: 'Medium', 
    icon: AlertTriangle,
    className: 'text-info' 
  },
  high: { 
    label: 'High', 
    icon: ArrowUp,
    className: 'text-warning' 
  },
  critical: { 
    label: 'Critical', 
    icon: Flame,
    className: 'text-destructive' 
  },
};

export function CasePriorityBadge({ priority }: CasePriorityBadgeProps) {
  const config = priorityConfig[priority];
  const Icon = config.icon;
  
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${config.className}`}>
      <Icon className="w-3.5 h-3.5" />
      {config.label}
    </span>
  );
}
