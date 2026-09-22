import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useRecentItems } from '@/hooks/useRecentItems';
import { supabase } from '@/integrations/supabase/client';
import { MainLayout } from '@/components/layout/MainLayout';
import { CaseStatusBadge } from '@/components/cases/CaseStatusBadge';
import { CasePriorityBadge } from '@/components/cases/CasePriorityBadge';
import { AddEvidenceForm } from '@/components/cases/AddEvidenceForm';
import { AddNoteForm } from '@/components/cases/AddNoteForm';
import { UpdateCaseStatus } from '@/components/cases/UpdateCaseStatus';
import { AssignOfficers } from '@/components/cases/AssignOfficers';
import { ManagePartiesForm } from '@/components/cases/ManagePartiesForm';
import { ManageCadIncidents } from '@/components/cases/ManageCadIncidents';
import { ManageCollaboratingDepartments } from '@/components/cases/ManageCollaboratingDepartments';
import { CaseActivityTimeline } from '@/components/cases/CaseActivityTimeline';
import { ExportCaseReport } from '@/components/cases/ExportCaseReport';
import { DeleteCaseButton } from '@/components/cases/DeleteCaseButton';
import { EvidenceTransferForm } from '@/components/cases/EvidenceTransferForm';
import { ChainOfCustody } from '@/components/cases/ChainOfCustody';
import { LightboxTrigger } from '@/components/ui/image-lightbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  ArrowLeft, 
  MapPin, 
  User, 
  Calendar, 
  Users, 
  FileText,
  Package,
  Clock,
  AlertTriangle,
  Loader2,
  Settings,
  Radio,
  Activity,
  ChevronDown,
  Building2
} from 'lucide-react';
import { format } from 'date-fns';
import { Database } from '@/integrations/supabase/types';

type EvidenceType = Database['public']['Enums']['evidence_type'];

const EvidenceTypeBadge = ({ type }: { type: EvidenceType }) => {
  const styles: Record<EvidenceType, string> = {
    physical: 'bg-warning/20 text-warning border border-warning/30',
    digital: 'bg-info/20 text-info border border-info/30',
    document: 'bg-primary/20 text-primary border border-primary/30',
    testimony: 'bg-success/20 text-success border border-success/30',
    forensic: 'bg-destructive/20 text-destructive border border-destructive/30',
  };

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium uppercase ${styles[type]}`}>
      {type}
    </span>
  );
};

interface CollapsibleSectionProps {
  icon: React.ReactNode;
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
  action?: React.ReactNode;
}

function CollapsibleSection({ icon, title, count, defaultOpen = true, children, action }: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="glass-panel">
      <CollapsibleTrigger className="flex items-center gap-2 w-full p-4 sm:p-6 text-left">
        <span className="text-primary">{icon}</span>
        <h2 className="text-base sm:text-lg font-semibold text-foreground flex-1">{title}</h2>
        {count !== undefined && (
          <span className="text-xs sm:text-sm text-muted-foreground">{count} items</span>
        )}
        {action && <div onClick={(e) => e.stopPropagation()}>{action}</div>}
        <ChevronDown className={`w-5 h-5 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-4 pb-4 sm:px-6 sm:pb-6 pt-0">
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

const CaseDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const { addRecentCase } = useRecentItems();

  const { data: caseData, isLoading } = useQuery({
    queryKey: ['case', id],
    queryFn: async () => {
      if (!id) throw new Error('No case ID');

      const { data: caseRow, error } = await supabase
        .from('cases')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      if (!caseRow) return null;

      // Fetch evidence
      const { data: evidence } = await supabase
        .from('evidence')
        .select('*')
        .eq('case_id', id)
        .order('created_at', { ascending: false });

      // Fetch notes
      const { data: notes } = await supabase
        .from('case_notes')
        .select('*')
        .eq('case_id', id)
        .order('created_at', { ascending: false });

      // Fetch assigned officers
      const { data: assignments } = await supabase
        .from('case_assignments')
        .select('user_id')
        .eq('case_id', id);

      // Fetch profiles - include current custodians
      const userIds = [
        caseRow.lead_detective_id,
        caseRow.created_by,
        ...(assignments?.map(a => a.user_id) || []),
        ...(evidence?.map(e => e.collected_by) || []),
        ...(evidence?.map(e => e.current_custodian_id).filter(Boolean) || []),
        ...(notes?.map(n => n.author_id) || []),
      ].filter((id): id is string => id !== null);

      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name, rank, badge_number')
        .in('user_id', userIds.length > 0 ? userIds : ['']);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);

      return {
        ...caseRow,
        leadDetective: caseRow.lead_detective_id 
          ? profileMap.get(caseRow.lead_detective_id)?.full_name || 'Unknown'
          : 'Unassigned',
        evidence: evidence?.map(e => ({
          ...e,
          collectedByName: profileMap.get(e.collected_by)?.full_name || 'Unknown',
          // Use stored custodian_name if set, otherwise look up from profile, fallback to collector
          currentCustodianName: e.current_custodian_name 
            || (e.current_custodian_id ? profileMap.get(e.current_custodian_id)?.full_name : null)
            || profileMap.get(e.collected_by)?.full_name 
            || 'Unknown',
        })) || [],
        notes: notes?.map(n => ({
          ...n,
          authorName: profileMap.get(n.author_id)?.full_name || 'Unknown',
        })) || [],
        assignedOfficers: assignments?.map(a => 
          profileMap.get(a.user_id)?.full_name || 'Unknown'
        ) || [],
        assignedUserIds: assignments?.map(a => a.user_id) || [],
      };
    },
    enabled: !!id,
  });

  // Track recently viewed case
  useEffect(() => {
    if (caseData && id) {
      addRecentCase({
        id,
        title: caseData.title,
        case_number: caseData.case_number,
      });
    }
  }, [caseData, id, addRecentCase]);

  if (isLoading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  if (!caseData) {
    return (
      <MainLayout>
        <div className="text-center py-12">
          <AlertTriangle className="w-12 h-12 text-warning mx-auto mb-4" />
          <h1 className="text-xl font-bold text-foreground mb-2">Case Not Found</h1>
          <p className="text-muted-foreground mb-4">The requested case file could not be located.</p>
          <Link to="/cases" className="text-primary hover:underline">
            Return to Case Files
          </Link>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      {/* Back Button */}
      <Link 
        to="/cases" 
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4 sm:mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span className="hidden sm:inline">Back to Case Files</span>
        <span className="sm:hidden">Back</span>
      </Link>

      {/* Case Header */}
      <div className="glass-panel p-4 sm:p-6 mb-4 sm:mb-6">
        <div className="flex flex-col gap-4 mb-4 sm:mb-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-xs sm:text-sm text-primary mb-1 sm:mb-2">{caseData.case_number}</p>
              <h1 className="text-xl sm:text-2xl font-bold text-foreground mb-2 break-words">{caseData.title}</h1>
              <div className="flex flex-wrap items-center gap-2">
                <CaseStatusBadge status={caseData.status} />
                <CasePriorityBadge priority={caseData.priority} />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <ExportCaseReport caseId={id!} caseData={caseData} />
              <DeleteCaseButton caseId={id!} caseNumber={caseData.case_number} />
              {caseData.status === 'active' && (
                <div className="px-3 py-1.5 sm:px-4 sm:py-2 bg-warning/10 border border-warning/30 rounded-lg">
                  <p className="text-[10px] sm:text-xs text-warning font-medium uppercase tracking-wider">Active</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <p className="text-sm sm:text-base text-muted-foreground mb-4 sm:mb-6">{caseData.description || 'No description provided.'}</p>

        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <div className="flex items-start gap-2">
            <User className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs text-muted-foreground">Lead Detective</p>
              <p className="text-xs sm:text-sm font-medium text-foreground truncate">{caseData.leadDetective}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs text-muted-foreground">Location</p>
              <p className="text-xs sm:text-sm font-medium text-foreground truncate">{caseData.location || 'Unknown'}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs text-muted-foreground">Opened</p>
              <p className="text-xs sm:text-sm font-medium text-foreground">{format(new Date(caseData.created_at), 'MMM d, yyyy')}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Clock className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs text-muted-foreground">Updated</p>
              <p className="text-xs sm:text-sm font-medium text-foreground">{format(new Date(caseData.updated_at), 'MMM d, HH:mm')}</p>
            </div>
          </div>
        </div>

        {/* CAD Incident Numbers */}
        {caseData.cad_incident_numbers && caseData.cad_incident_numbers.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border">
            <div className="flex items-center gap-2 mb-2">
              <Radio className="w-4 h-4 text-primary" />
              <p className="text-xs text-muted-foreground">CAD Incident References</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {caseData.cad_incident_numbers.map((incident, idx) => (
                <span 
                  key={idx} 
                  className="inline-flex items-center px-2 py-1 rounded bg-primary/10 text-primary text-xs sm:text-sm font-mono border border-primary/20"
                >
                  {incident}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-4 sm:space-y-6">
          {/* Evidence Section */}
          <CollapsibleSection
            icon={<Package className="w-5 h-5" />}
            title="Evidence Log"
            count={caseData.evidence.length}
            action={<AddEvidenceForm caseId={id!} />}
          >
            {caseData.evidence.length > 0 ? (
              <div className="space-y-3">
                {caseData.evidence.map((evidence) => (
                  <div key={evidence.id} className="p-3 sm:p-4 bg-muted rounded-lg border border-border">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="min-w-0 flex-1">
                        <EvidenceTypeBadge type={evidence.evidence_type} />
                        <p className="text-xs sm:text-sm font-medium text-foreground mt-2 break-words">{evidence.description}</p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <ChainOfCustody
                          evidenceId={evidence.id}
                          collectedBy={evidence.collected_by}
                          collectedByName={evidence.collectedByName}
                          collectedDate={evidence.collected_date}
                        />
                        <EvidenceTransferForm
                          evidenceId={evidence.id}
                          caseId={id!}
                          currentCustodianId={evidence.current_custodian_id}
                          currentCustodianName={evidence.currentCustodianName}
                          evidenceDescription={evidence.description}
                        />
                      </div>
                    </div>
                    {evidence.image_url && (
                      <LightboxTrigger
                        src={evidence.image_url}
                        alt={`Evidence: ${evidence.description}`}
                        className="block mt-3 cursor-zoom-in"
                      >
                        <img 
                          src={evidence.image_url} 
                          alt="Evidence attachment" 
                          className="max-h-32 sm:max-h-40 rounded-lg border border-border object-contain hover:opacity-90 transition-opacity"
                        />
                      </LightboxTrigger>
                    )}
                    <div className="grid grid-cols-2 gap-1.5 sm:gap-2 text-[10px] sm:text-xs text-muted-foreground mt-3">
                      <p className="truncate">📍 {evidence.location}</p>
                      <p>📅 {evidence.collected_date}</p>
                      <p className="truncate">👤 Collected: {evidence.collectedByName}</p>
                      <p className="truncate">🔒 Custodian: {evidence.currentCustodianName}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm py-4 text-center">No evidence logged for this case.</p>
            )}
          </CollapsibleSection>

          {/* Case Notes */}
          <CollapsibleSection
            icon={<FileText className="w-5 h-5" />}
            title="Case Notes"
            count={caseData.notes.length}
          >
            {caseData.notes.length > 0 ? (
              <div className="space-y-3">
                {caseData.notes.map((note) => (
                  <div key={note.id} className="p-3 sm:p-4 bg-muted rounded-lg border border-border">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
                      <p className="text-xs sm:text-sm font-medium text-foreground">{note.authorName}</p>
                      <p className="text-[10px] sm:text-xs text-muted-foreground">
                        {format(new Date(note.created_at), 'MMM d, yyyy HH:mm')}
                      </p>
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground break-words whitespace-pre-wrap">{note.content}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm py-4 text-center">No notes added to this case.</p>
            )}

            {/* Add Note Form */}
            <div className="mt-4 pt-4 border-t border-border">
              <AddNoteForm caseId={id!} />
            </div>
          </CollapsibleSection>

          {/* Activity Timeline */}
          <CollapsibleSection
            icon={<Activity className="w-5 h-5" />}
            title="Activity Timeline"
            defaultOpen={false}
          >
            <CaseActivityTimeline caseId={id!} />
          </CollapsibleSection>
        </div>

        {/* Sidebar - becomes full width on mobile */}
        <div className="space-y-4 sm:space-y-6">
          {/* Case Management */}
          <CollapsibleSection
            icon={<Settings className="w-5 h-5" />}
            title="Case Management"
          >
            <UpdateCaseStatus 
              caseId={id!} 
              currentStatus={caseData.status} 
              currentPriority={caseData.priority} 
            />
            <div className="mt-4 pt-4 border-t border-border">
              <ManageCadIncidents 
                caseId={id!}
                currentIncidents={caseData.cad_incident_numbers || []}
              />
            </div>
          </CollapsibleSection>

          {/* Collaborating Departments */}
          <CollapsibleSection
            icon={<Building2 className="w-5 h-5" />}
            title="Collaborating Departments"
          >
            <ManageCollaboratingDepartments
              caseId={id!}
              ownerDepartmentId={caseData.department_id}
            />
          </CollapsibleSection>

          {/* Assigned Officers */}
          <CollapsibleSection
            icon={<Users className="w-5 h-5" />}
            title="Assigned Personnel"
          >
            <AssignOfficers 
              caseId={id!}
              currentLeadId={caseData.lead_detective_id}
              assignedUserIds={caseData.assignedUserIds}
            />
          </CollapsibleSection>

          {/* Suspects & Victims Management */}
          <ManagePartiesForm caseId={id!} />
        </div>
      </div>
    </MainLayout>
  );
};

export default CaseDetailPage;
