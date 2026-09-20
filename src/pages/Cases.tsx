import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { MainLayout } from '@/components/layout/MainLayout';
import { CaseCard } from '@/components/cases/CaseCard';
import { Input } from '@/components/ui/input';
import { Search, Filter, Loader2, Users, FileText, Radio, ExternalLink } from 'lucide-react';
import { Database } from '@/integrations/supabase/types';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';

type CaseStatus = Database['public']['Enums']['case_status'];

type SearchMode = 'case' | 'party' | 'cad';

const statusFilters: { value: CaseStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All Cases' },
  { value: 'active', label: 'Active' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: 'cold', label: 'Cold Cases' },
];

const partyTypeFilters = [
  { value: 'all', label: 'All Parties' },
  { value: 'suspect', label: 'Suspects Only' },
  { value: 'victim', label: 'Victims Only' },
] as const;

type PartyTypeFilter = typeof partyTypeFilters[number]['value'];

const CasesPage = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CaseStatus | 'all'>('all');
  const [searchMode, setSearchMode] = useState<SearchMode>('case');
  const [partyTypeFilter, setPartyTypeFilter] = useState<PartyTypeFilter>('all');
  const { role, department } = useAuth();
  const activeDeptId = department?.id ?? null;

  const { data: cases, isLoading } = useQuery({
    queryKey: ['cases-with-details', activeDeptId, role],
    queryFn: async () => {
      // Fetch cases - filter by department for non-system admins
      let query = supabase
        .from('cases')
        .select('*')
        .order('updated_at', { ascending: false });

      // Filter to the active department (top-right selection). System admins
      // with no department selected see everything.
      if (activeDeptId) {
        // Include cases shared with this department for collaboration
        const { data: collabs } = await supabase
          .from('case_collaborating_departments')
          .select('case_id')
          .eq('department_id', activeDeptId);

        const sharedIds = collabs?.map((c) => c.case_id) || [];

        query = sharedIds.length
          ? query.or(`department_id.eq.${activeDeptId},id.in.(${sharedIds.join(',')})`)
          : query.eq('department_id', activeDeptId);
      }
      
      
      const { data: casesData, error: casesError } = await query;
      
      if (casesError) throw casesError;

      // Fetch evidence counts
      const { data: evidenceCounts } = await supabase
        .from('evidence')
        .select('case_id');

      // Fetch profiles for lead detectives
      const leadDetectiveIds = casesData
        .map(c => c.lead_detective_id)
        .filter((id): id is string => id !== null);
      
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', leadDetectiveIds.length > 0 ? leadDetectiveIds : ['']);

      // Map profiles by user_id
      const profileMap = new Map(profiles?.map(p => [p.user_id, p.full_name]) || []);
      
      // Count evidence per case
      const evidenceCountMap = new Map<string, number>();
      evidenceCounts?.forEach(e => {
        evidenceCountMap.set(e.case_id, (evidenceCountMap.get(e.case_id) || 0) + 1);
      });

      return casesData.map(c => ({
        ...c,
        leadDetective: c.lead_detective_id ? profileMap.get(c.lead_detective_id) || 'Unknown' : 'Unassigned',
        evidenceCount: evidenceCountMap.get(c.id) || 0,
      }));
    },
  });

  // Fetch all linked parties for party search mode
  const { data: allCaseParties } = useQuery({
    queryKey: ['all-case-parties'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('case_parties')
        .select(`
          case_id,
          party_type,
          party:parties(id, name)
        `);
      
      if (error) throw error;
      return data.map(cp => ({
        ...cp,
        party: cp.party as unknown as { id: string; name: string },
      }));
    },
    enabled: searchMode === 'party',
  });

  // For party search mode, find matching parties with their cases
  const partySearchResults = useMemo(() => {
    if (!cases || !allCaseParties || searchMode !== 'party' || !searchQuery.trim()) return [];

    const query = searchQuery.toLowerCase();
    const partyMap = new Map<string, { 
      id: string;
      name: string; 
      type: 'suspect' | 'victim'; 
      caseIds: Set<string> 
    }>();

    allCaseParties.forEach((cp) => {
      if (!cp.party?.name.toLowerCase().includes(query)) return;
      
      // Filter by party type if selected
      if (partyTypeFilter !== 'all' && cp.party_type !== partyTypeFilter) return;

      const key = `${cp.party_type}:${cp.party.id}`;
      if (!partyMap.has(key)) {
        partyMap.set(key, { 
          id: cp.party.id,
          name: cp.party.name, 
          type: cp.party_type as 'suspect' | 'victim', 
          caseIds: new Set() 
        });
      }
      partyMap.get(key)!.caseIds.add(cp.case_id);
    });

    return Array.from(partyMap.values())
      .sort((a, b) => b.caseIds.size - a.caseIds.size);
  }, [cases, allCaseParties, searchQuery, searchMode, partyTypeFilter]);

  // Get cases for party results
  const getCasesForParty = (caseIds: Set<string>) => {
    return cases?.filter(c => caseIds.has(c.id)) || [];
  };

  // CAD incident search results
  const cadSearchResults = useMemo(() => {
    if (!cases || searchMode !== 'cad' || !searchQuery.trim()) return [];
    
    const query = searchQuery.toLowerCase();
    return cases.filter((caseData) => {
      if (!caseData.cad_incident_numbers || caseData.cad_incident_numbers.length === 0) return false;
      return caseData.cad_incident_numbers.some(incident => 
        incident.toLowerCase().includes(query)
      );
    });
  }, [cases, searchQuery, searchMode]);

  const filteredCases = useMemo(() => {
    if (!cases || searchMode === 'party' || searchMode === 'cad') return [];
    
    return cases.filter((caseData) => {
      const matchesSearch = 
        caseData.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        caseData.case_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (caseData.description?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);
      
      const matchesStatus = statusFilter === 'all' || caseData.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [cases, searchQuery, statusFilter, searchMode]);

  return (
    <MainLayout>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground mb-1">Case Files</h1>
        <p className="text-muted-foreground">
          {cases?.length || 0} total cases in the system
        </p>
      </div>

      {/* Search Mode Tabs */}
      <Tabs value={searchMode} onValueChange={(v) => setSearchMode(v as SearchMode)} className="mb-4">
        <TabsList className="grid w-full max-w-xl grid-cols-3 h-auto">
          <TabsTrigger value="case" className="flex items-center gap-1.5 px-2 py-2 text-xs sm:text-sm sm:gap-2 sm:px-3">
            <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="hidden xs:inline">Search</span> Cases
          </TabsTrigger>
          <TabsTrigger value="party" className="flex items-center gap-1.5 px-2 py-2 text-xs sm:text-sm sm:gap-2 sm:px-3">
            <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="hidden xs:inline">Find</span> Parties
          </TabsTrigger>
          <TabsTrigger value="cad" className="flex items-center gap-1.5 px-2 py-2 text-xs sm:text-sm sm:gap-2 sm:px-3">
            <Radio className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            CAD
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Filters */}
      <div className="glass-panel p-3 sm:p-4 mb-6">
        <div className="flex flex-col gap-3 sm:gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder={
                searchMode === 'case' 
                  ? "Search cases..." 
                  : searchMode === 'party'
                  ? "Search parties..."
                  : "Search CAD..."
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-4 sm:pr-16 bg-muted border-border"
            />
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
              <span className="text-xs">⌘</span>K
            </kbd>
          </div>
          {searchMode === 'case' && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
              <Filter className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <div className="flex gap-1.5">
                {statusFilters.map((filter) => (
                  <button
                    key={filter.value}
                    onClick={() => setStatusFilter(filter.value)}
                    className={`px-2.5 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                      statusFilter === filter.value
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                    }`}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {searchMode === 'party' && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
              <Filter className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <div className="flex gap-1.5">
                {partyTypeFilters.map((filter) => (
                  <button
                    key={filter.value}
                    onClick={() => setPartyTypeFilter(filter.value)}
                    className={`px-2.5 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                      partyTypeFilter === filter.value
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                    }`}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="glass-panel p-12 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : searchMode === 'case' ? (
        // Case search results
        filteredCases.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredCases.map((caseData) => (
              <CaseCard key={caseData.id} caseData={caseData} />
            ))}
          </div>
        ) : (
          <div className="glass-panel p-12 text-center">
            <p className="text-muted-foreground">No cases found matching your criteria.</p>
          </div>
        )
      ) : searchMode === 'cad' ? (
        // CAD incident search results
        !searchQuery.trim() ? (
          <div className="glass-panel p-12 text-center">
            <Radio className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">Enter a CAD incident number to find related cases.</p>
          </div>
        ) : cadSearchResults.length > 0 ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Found {cadSearchResults.length} case{cadSearchResults.length !== 1 ? 's' : ''} matching CAD incident "{searchQuery}"
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {cadSearchResults.map((caseData) => (
                <CaseCard key={caseData.id} caseData={caseData} />
              ))}
            </div>
          </div>
        ) : (
          <div className="glass-panel p-12 text-center">
            <p className="text-muted-foreground">No cases found with CAD incident number "{searchQuery}".</p>
          </div>
        )
      ) : (
        // Party search results
        !searchQuery.trim() ? (
          <div className="glass-panel p-12 text-center">
            <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">Enter a name to search for suspects or victims across all cases.</p>
          </div>
        ) : partySearchResults.length > 0 ? (
          <div className="space-y-6">
            {partySearchResults.map((party, index) => (
              <div key={`${party.type}-${party.name}-${index}`} className="glass-panel p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mb-4">
                  <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                    <Badge variant={party.type === 'suspect' ? 'secondary' : 'outline'}>
                      {party.type === 'suspect' ? 'Suspect' : 'Victim'}
                    </Badge>
                    <Link 
                      to={`/parties/${party.id}`}
                      className="text-base sm:text-lg font-semibold text-foreground hover:text-primary transition-colors flex items-center gap-1.5 truncate"
                    >
                      {party.name}
                      <ExternalLink className="w-3.5 h-3.5 flex-shrink-0 opacity-50" />
                    </Link>
                  </div>
                  <span className="text-xs sm:text-sm text-muted-foreground">
                    Found in {party.caseIds.size} case{party.caseIds.size !== 1 ? 's' : ''}
                  </span>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
                  {getCasesForParty(party.caseIds).map((caseData) => (
                    <CaseCard key={caseData.id} caseData={caseData} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="glass-panel p-12 text-center">
            <p className="text-muted-foreground">No suspects or victims found matching "{searchQuery}".</p>
          </div>
        )
      )}
    </MainLayout>
  );
};

export default CasesPage;
