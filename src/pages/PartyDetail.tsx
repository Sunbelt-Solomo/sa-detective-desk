import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MainLayout } from '@/components/layout/MainLayout';
import { CaseCard } from '@/components/cases/CaseCard';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, User, Calendar, Loader2, AlertTriangle, FileText } from 'lucide-react';
import { format } from 'date-fns';

const PartyDetailPage = () => {
  const { id } = useParams<{ id: string }>();

  const { data: partyData, isLoading } = useQuery({
    queryKey: ['party', id],
    queryFn: async () => {
      if (!id) throw new Error('No party ID');

      // Fetch party details
      const { data: party, error: partyError } = await supabase
        .from('parties')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (partyError) throw partyError;
      if (!party) return null;

      // Fetch case links
      const { data: caseLinks, error: linksError } = await supabase
        .from('case_parties')
        .select(`
          id,
          party_type,
          notes,
          added_at,
          case_id
        `)
        .eq('party_id', id);

      if (linksError) throw linksError;

      // Get case IDs
      const caseIds = caseLinks?.map(cl => cl.case_id) || [];

      if (caseIds.length === 0) {
        return {
          ...party,
          caseLinks: [],
          cases: [],
        };
      }

      // Fetch cases
      const { data: cases, error: casesError } = await supabase
        .from('cases')
        .select('*')
        .in('id', caseIds);

      if (casesError) throw casesError;

      // Fetch evidence counts
      const { data: evidenceCounts } = await supabase
        .from('evidence')
        .select('case_id')
        .in('case_id', caseIds);

      // Fetch profiles for lead detectives
      const leadDetectiveIds = cases
        ?.map(c => c.lead_detective_id)
        .filter((id): id is string => id !== null) || [];
      
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', leadDetectiveIds.length > 0 ? leadDetectiveIds : ['']);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.full_name]) || []);
      
      // Count evidence per case
      const evidenceCountMap = new Map<string, number>();
      evidenceCounts?.forEach(e => {
        evidenceCountMap.set(e.case_id, (evidenceCountMap.get(e.case_id) || 0) + 1);
      });

      const enrichedCases = cases?.map(c => ({
        ...c,
        leadDetective: c.lead_detective_id ? profileMap.get(c.lead_detective_id) || 'Unknown' : 'Unassigned',
        evidenceCount: evidenceCountMap.get(c.id) || 0,
        partyType: caseLinks?.find(cl => cl.case_id === c.id)?.party_type,
      })) || [];

      return {
        ...party,
        caseLinks,
        cases: enrichedCases,
      };
    },
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  if (!partyData) {
    return (
      <MainLayout>
        <div className="text-center py-12">
          <AlertTriangle className="w-12 h-12 text-warning mx-auto mb-4" />
          <h1 className="text-xl font-bold text-foreground mb-2">Party Not Found</h1>
          <p className="text-muted-foreground mb-4">The requested individual could not be located.</p>
          <Link to="/cases" className="text-primary hover:underline">
            Return to Case Files
          </Link>
        </div>
      </MainLayout>
    );
  }

  const suspectCases = partyData.cases.filter(c => c.partyType === 'suspect');
  const victimCases = partyData.cases.filter(c => c.partyType === 'victim');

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

      {/* Party Header */}
      <div className="glass-panel p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <User className="w-6 h-6 text-primary" />
              <h1 className="text-2xl font-bold text-foreground">{partyData.name}</h1>
            </div>
            <div className="flex items-center gap-2">
              {suspectCases.length > 0 && (
                <Badge variant="secondary">
                  Suspect in {suspectCases.length} case{suspectCases.length !== 1 ? 's' : ''}
                </Badge>
              )}
              {victimCases.length > 0 && (
                <Badge variant="outline">
                  Victim in {victimCases.length} case{victimCases.length !== 1 ? 's' : ''}
                </Badge>
              )}
            </div>
          </div>
        </div>

        {partyData.description && (
          <p className="text-muted-foreground mb-4">{partyData.description}</p>
        )}

        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="w-4 h-4" />
          <span>Added on {format(new Date(partyData.created_at), 'MMM d, yyyy')}</span>
        </div>
      </div>

      {/* Cases as Suspect */}
      {suspectCases.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-4">
            <FileText className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">Cases as Suspect</h2>
            <Badge variant="secondary">{suspectCases.length}</Badge>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {suspectCases.map((caseData) => (
              <CaseCard key={caseData.id} caseData={caseData} />
            ))}
          </div>
        </div>
      )}

      {/* Cases as Victim */}
      {victimCases.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-4">
            <FileText className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">Cases as Victim / Affected Party</h2>
            <Badge variant="outline">{victimCases.length}</Badge>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {victimCases.map((caseData) => (
              <CaseCard key={caseData.id} caseData={caseData} />
            ))}
          </div>
        </div>
      )}

      {partyData.cases.length === 0 && (
        <div className="glass-panel p-12 text-center">
          <p className="text-muted-foreground">This individual is not currently linked to any cases.</p>
        </div>
      )}
    </MainLayout>
  );
};

export default PartyDetailPage;
