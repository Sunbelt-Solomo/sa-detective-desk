import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MainLayout } from '@/components/layout/MainLayout';
import { CaseCard } from '@/components/cases/CaseCard';
import { Input } from '@/components/ui/input';
import { Search, Filter, Loader2, Users, FileText } from 'lucide-react';
import { Database } from '@/integrations/supabase/types';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';

type CaseStatus = Database['public']['Enums']['case_status'];

type SearchMode = 'case' | 'party';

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

  const { data: cases, isLoading } = useQuery({
    queryKey: ['cases-with-details'],
    queryFn: async () => {
      // Fetch cases
      const { data: casesData, error: casesError } = await supabase
        .from('cases')
        .select('*')
        .order('updated_at', { ascending: false });
      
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

  // For party search mode, find matching parties with their cases
  const partySearchResults = useMemo(() => {
    if (!cases || searchMode !== 'party' || !searchQuery.trim()) return [];

    const query = searchQuery.toLowerCase();
    const results: { name: string; type: 'suspect' | 'victim'; caseIds: string[] }[] = [];
    const partyMap = new Map<string, { type: 'suspect' | 'victim'; caseIds: Set<string> }>();

    cases.forEach((caseData) => {
      // Search suspects
      if (partyTypeFilter === 'all' || partyTypeFilter === 'suspect') {
        caseData.suspects?.forEach((suspect) => {
          if (suspect.toLowerCase().includes(query)) {
            const key = `suspect:${suspect.toLowerCase()}`;
            if (!partyMap.has(key)) {
              partyMap.set(key, { type: 'suspect', caseIds: new Set() });
            }
            partyMap.get(key)!.caseIds.add(caseData.id);
          }
        });
      }

      // Search victims
      if (partyTypeFilter === 'all' || partyTypeFilter === 'victim') {
        caseData.victims?.forEach((victim) => {
          if (victim.toLowerCase().includes(query)) {
            const key = `victim:${victim.toLowerCase()}`;
            if (!partyMap.has(key)) {
              partyMap.set(key, { type: 'victim', caseIds: new Set() });
            }
            partyMap.get(key)!.caseIds.add(caseData.id);
          }
        });
      }
    });

    // Convert to array and get original names
    partyMap.forEach((data, key) => {
      const [type, name] = key.split(':');
      // Find original casing from first case
      const firstCaseId = Array.from(data.caseIds)[0];
      const firstCase = cases.find(c => c.id === firstCaseId);
      let originalName = name;
      
      if (type === 'suspect') {
        originalName = firstCase?.suspects?.find(s => s.toLowerCase() === name) || name;
      } else {
        originalName = firstCase?.victims?.find(v => v.toLowerCase() === name) || name;
      }

      results.push({
        name: originalName,
        type: data.type,
        caseIds: Array.from(data.caseIds),
      });
    });

    return results.sort((a, b) => b.caseIds.length - a.caseIds.length);
  }, [cases, searchQuery, searchMode, partyTypeFilter]);

  // Get cases for party results
  const getCasesForParty = (caseIds: string[]) => {
    return cases?.filter(c => caseIds.includes(c.id)) || [];
  };

  const filteredCases = useMemo(() => {
    if (!cases || searchMode === 'party') return [];
    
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
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="case" className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Search Cases
          </TabsTrigger>
          <TabsTrigger value="party" className="flex items-center gap-2">
            <Users className="w-4 h-4" />
            Find Suspects/Victims
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Filters */}
      <div className="glass-panel p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder={
                searchMode === 'case' 
                  ? "Search by case number, title, or description..." 
                  : "Search for suspect or victim name..."
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-muted border-border"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <div className="flex gap-1 flex-wrap">
              {searchMode === 'case' ? (
                statusFilters.map((filter) => (
                  <button
                    key={filter.value}
                    onClick={() => setStatusFilter(filter.value)}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                      statusFilter === filter.value
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                    }`}
                  >
                    {filter.label}
                  </button>
                ))
              ) : (
                partyTypeFilters.map((filter) => (
                  <button
                    key={filter.value}
                    onClick={() => setPartyTypeFilter(filter.value)}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                      partyTypeFilter === filter.value
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                    }`}
                  >
                    {filter.label}
                  </button>
                ))
              )}
            </div>
          </div>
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
              <div key={`${party.type}-${party.name}-${index}`} className="glass-panel p-5">
                <div className="flex items-center gap-3 mb-4">
                  <Badge variant={party.type === 'suspect' ? 'secondary' : 'outline'}>
                    {party.type === 'suspect' ? 'Suspect' : 'Victim'}
                  </Badge>
                  <h3 className="text-lg font-semibold text-foreground">{party.name}</h3>
                  <span className="text-sm text-muted-foreground">
                    Found in {party.caseIds.length} case{party.caseIds.length !== 1 ? 's' : ''}
                  </span>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
