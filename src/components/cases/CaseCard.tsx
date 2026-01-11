import { Link } from 'react-router-dom';
import { MapPin, User, Calendar, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { CaseStatusBadge } from './CaseStatusBadge';
import { CasePriorityBadge } from './CasePriorityBadge';
import { Database } from '@/integrations/supabase/types';

type CaseStatus = Database['public']['Enums']['case_status'];
type CasePriority = Database['public']['Enums']['case_priority'];

interface CaseCardProps {
  caseData: {
    id: string;
    case_number: string;
    title: string;
    description: string | null;
    status: CaseStatus;
    priority: CasePriority;
    location: string | null;
    created_at: string;
    updated_at: string;
    leadDetective: string;
    evidenceCount: number;
  };
}

export function CaseCard({ caseData }: CaseCardProps) {
  return (
    <Link to={`/cases/${caseData.id}`}>
      <div className="glass-panel p-4 hover:border-primary/50 transition-all duration-200 cursor-pointer group">
        <div className="flex items-start justify-between mb-3">
          <div>
            <p className="text-xs font-mono text-muted-foreground mb-1">
              {caseData.case_number}
            </p>
            <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">
              {caseData.title}
            </h3>
          </div>
          <CaseStatusBadge status={caseData.status} />
        </div>
        
        <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
          {caseData.description || 'No description provided.'}
        </p>

        <div className="grid grid-cols-2 gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <User className="w-3.5 h-3.5" />
            <span className="truncate">{caseData.leadDetective}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" />
            <span className="truncate">{caseData.location || 'Unknown'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            <span>{format(new Date(caseData.created_at), 'MMM d, yyyy')}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            <span>{caseData.evidenceCount} evidence items</span>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-border flex items-center justify-between">
          <CasePriorityBadge priority={caseData.priority} />
          <span className="text-xs text-muted-foreground">
            Updated {format(new Date(caseData.updated_at), 'MMM d, HH:mm')}
          </span>
        </div>
      </div>
    </Link>
  );
}
