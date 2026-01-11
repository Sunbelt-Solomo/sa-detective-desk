import { Database } from '@/integrations/supabase/types';

type CaseStatus = Database['public']['Enums']['case_status'];

interface CaseStatusBadgeProps {
  status: CaseStatus;
}

const statusConfig: Record<CaseStatus, { label: string; className: string }> = {
  open: { label: 'Open', className: 'case-status-open' },
  closed: { label: 'Closed', className: 'case-status-closed' },
  cold: { label: 'Cold Case', className: 'case-status-cold' },
  active: { label: 'Active', className: 'case-status-active' },
};

export function CaseStatusBadge({ status }: CaseStatusBadgeProps) {
  const config = statusConfig[status];
  
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  );
}
