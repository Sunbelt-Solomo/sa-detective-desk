import { useEffect } from 'react';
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
import { CaseActivityTimeline } from '@/components/cases/CaseActivityTimeline';
import { ExportCaseReport } from '@/components/cases/ExportCaseReport';
import { LightboxTrigger } from '@/components/ui/image-lightbox';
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
  Activity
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

      // Fetch profiles
      const userIds = [
        caseRow.lead_detective_id,
        caseRow.created_by,
        ...(assignments?.map(a => a.user_id) || []),
        ...(evidence?.map(e => e.collected_by) || []),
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
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Case Files
      </Link>

      {/* Case Header */}
      <div className="glass-panel p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-6">
          <div>
            <p className="font-mono text-sm text-primary mb-2">{caseData.case_number}</p>
            <h1 className="text-2xl font-bold text-foreground mb-2">{caseData.title}</h1>
            <div className="flex items-center gap-3">
              <CaseStatusBadge status={caseData.status} />
              <CasePriorityBadge priority={caseData.priority} />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ExportCaseReport caseId={id!} caseData={caseData} />
            {caseData.status === 'active' && (
              <div className="px-4 py-2 bg-warning/10 border border-warning/30 rounded-lg">
                <p className="text-xs text-warning font-medium uppercase tracking-wider">Active Investigation</p>
              </div>
            )}
          </div>
        </div>

        <p className="text-muted-foreground mb-6">{caseData.description || 'No description provided.'}</p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-primary" />
            <div>
              <p className="text-xs text-muted-foreground">Lead Detective</p>
              <p className="text-sm font-medium text-foreground">{caseData.leadDetective}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-primary" />
            <div>
              <p className="text-xs text-muted-foreground">Location</p>
              <p className="text-sm font-medium text-foreground">{caseData.location || 'Unknown'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-primary" />
            <div>
              <p className="text-xs text-muted-foreground">Opened</p>
              <p className="text-sm font-medium text-foreground">{format(new Date(caseData.created_at), 'MMM d, yyyy')}</p>
            </div>
          </div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" />
              <div>
                <p className="text-xs text-muted-foreground">Last Updated</p>
                <p className="text-sm font-medium text-foreground">{format(new Date(caseData.updated_at), 'MMM d, yyyy HH:mm')}</p>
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
                    className="inline-flex items-center px-2.5 py-1 rounded bg-primary/10 text-primary text-sm font-mono border border-primary/20"
                  >
                    {incident}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Evidence Section */}
          <div className="glass-panel p-6">
            <div className="flex items-center gap-2 mb-4">
              <Package className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold text-foreground">Evidence Log</h2>
              <span className="text-sm text-muted-foreground">{caseData.evidence.length} items</span>
              <div className="ml-auto">
                <AddEvidenceForm caseId={id!} />
              </div>
            </div>

{caseData.evidence.length > 0 ? (
              <div className="space-y-3">
                {caseData.evidence.map((evidence) => (
                  <div key={evidence.id} className="p-4 bg-muted rounded-lg border border-border">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <EvidenceTypeBadge type={evidence.evidence_type} />
                        <p className="text-sm font-medium text-foreground mt-2">{evidence.description}</p>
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
                          className="max-h-40 rounded-lg border border-border object-contain hover:opacity-90 transition-opacity"
                        />
                      </LightboxTrigger>
                    )}
                    <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground mt-3">
                      <p>📍 {evidence.location}</p>
                      <p>📅 {evidence.collected_date}</p>
                      <p>👤 {evidence.collectedByName}</p>
                      <p>🔗 Chain: {evidence.chain_of_custody?.length || 0} transfers</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm py-4 text-center">No evidence logged for this case.</p>
            )}
          </div>

          {/* Case Notes */}
          <div className="glass-panel p-6">
            <div className="flex items-center gap-2 mb-4">
              <FileText className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold text-foreground">Case Notes</h2>
            </div>

            {caseData.notes.length > 0 ? (
              <div className="space-y-3">
                {caseData.notes.map((note) => (
                  <div key={note.id} className="p-4 bg-muted rounded-lg border border-border">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-medium text-foreground">{note.authorName}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(note.created_at), 'MMM d, yyyy HH:mm')}
                      </p>
                    </div>
                    <p className="text-sm text-muted-foreground">{note.content}</p>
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
          </div>

          {/* Activity Timeline */}
          <div className="glass-panel p-6">
            <div className="flex items-center gap-2 mb-4">
              <Activity className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold text-foreground">Activity Timeline</h2>
            </div>
            <CaseActivityTimeline caseId={id!} />
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Case Management */}
          <div className="glass-panel p-5">
            <div className="flex items-center gap-2 mb-4">
              <Settings className="w-5 h-5 text-primary" />
              <h3 className="font-semibold text-foreground">Case Management</h3>
            </div>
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
          </div>

          {/* Assigned Officers */}
          <div className="glass-panel p-5">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-primary" />
              <h3 className="font-semibold text-foreground">Assigned Personnel</h3>
            </div>
            <AssignOfficers 
              caseId={id!}
              currentLeadId={caseData.lead_detective_id}
              assignedUserIds={caseData.assignedUserIds}
            />
          </div>

          {/* Suspects & Victims Management */}
          <ManagePartiesForm caseId={id!} />
        </div>
      </div>
    </MainLayout>
  );
};

export default CaseDetailPage;
