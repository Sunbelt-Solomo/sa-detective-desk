import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { MainLayout } from '@/components/layout/MainLayout';
import { CaseCard } from '@/components/cases/CaseCard';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { 
  Search as SearchIcon, 
  Loader2, 
  Users, 
  FileText, 
  Radio,
  ArrowRight
} from 'lucide-react';

type SearchMode = 'all' | 'cases' | 'parties' | 'cad';

const SearchPage = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<SearchMode>('all');

  // Fetch all cases
  const { data: cases, isLoading: casesLoading } = useQuery({
    queryKey: ['search-cases'],
    queryFn: async () => {
      const { data: casesData, error: casesError } = await supabase
        .from('cases')
        .select('*')
        .order('updated_at', { ascending: false });
      
      if (casesError) throw casesError;

      const { data: evidenceCounts } = await supabase
        .from('evidence')
        .select('case_id');

      const leadDetectiveIds = casesData
        .map(c => c.lead_detective_id)
        .filter((id): id is string => id !== null);
      
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name')
        .in('user_id', leadDetectiveIds.length > 0 ? leadDetectiveIds : ['']);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.full_name]) || []);
      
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

  // Fetch all parties
  const { data: allCaseParties, isLoading: partiesLoading } = useQuery({
    queryKey: ['search-case-parties'],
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
  });

  const isLoading = casesLoading || partiesLoading;
  const query = searchQuery.toLowerCase().trim();

  // Case search results
  const caseResults = useMemo(() => {
    if (!cases || !query) return [];
    return cases.filter((caseData) => 
      caseData.title.toLowerCase().includes(query) ||
      caseData.case_number.toLowerCase().includes(query) ||
      (caseData.description?.toLowerCase().includes(query) ?? false)
    );
  }, [cases, query]);

  // CAD incident search results
  const cadResults = useMemo(() => {
    if (!cases || !query) return [];
    return cases.filter((caseData) => {
      if (!caseData.cad_incident_numbers || caseData.cad_incident_numbers.length === 0) return false;
      return caseData.cad_incident_numbers.some(incident => 
        incident.toLowerCase().includes(query)
      );
    });
  }, [cases, query]);

  // Party search results
  const partyResults = useMemo(() => {
    if (!cases || !allCaseParties || !query) return [];

    const partyMap = new Map<string, { 
      id: string;
      name: string; 
      type: 'suspect' | 'victim'; 
      caseIds: Set<string> 
    }>();

    allCaseParties.forEach((cp) => {
      if (!cp.party?.name.toLowerCase().includes(query)) return;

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
  }, [cases, allCaseParties, query]);

  const getCasesForParty = (caseIds: Set<string>) => {
    return cases?.filter(c => caseIds.has(c.id)) || [];
  };

  // Combined results count
  const totalResults = caseResults.length + cadResults.length + partyResults.length;

  return (
    <MainLayout>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground mb-1">Search</h1>
        <p className="text-muted-foreground">
          Search across cases, parties, and CAD incidents
        </p>
      </div>

      {/* Search Input */}
      <div className="glass-panel p-4 mb-6">
        <div className="relative">
          <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="Search cases, suspects, victims, CAD incidents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-12 py-6 text-lg bg-muted border-border"
            autoFocus
          />
        </div>
        {query && (
          <p className="text-sm text-muted-foreground mt-3">
            Found {totalResults} result{totalResults !== 1 ? 's' : ''} for "{searchQuery}"
          </p>
        )}
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="glass-panel p-12 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : !query ? (
        <div className="glass-panel p-12 text-center">
          <SearchIcon className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">Enter a search term to find cases, parties, or CAD incidents.</p>
        </div>
      ) : totalResults === 0 ? (
        <div className="glass-panel p-12 text-center">
          <p className="text-muted-foreground">No results found for "{searchQuery}".</p>
        </div>
      ) : (
        <Tabs value={searchMode} onValueChange={(v) => setSearchMode(v as SearchMode)}>
          <TabsList className="mb-6">
            <TabsTrigger value="all" className="flex items-center gap-2">
              All Results
              <Badge variant="secondary" className="ml-1">{totalResults}</Badge>
            </TabsTrigger>
            <TabsTrigger value="cases" className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Cases
              <Badge variant="secondary" className="ml-1">{caseResults.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="parties" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Parties
              <Badge variant="secondary" className="ml-1">{partyResults.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="cad" className="flex items-center gap-2">
              <Radio className="w-4 h-4" />
              CAD
              <Badge variant="secondary" className="ml-1">{cadResults.length}</Badge>
            </TabsTrigger>
          </TabsList>

          {/* All Results */}
          <TabsContent value="all" className="space-y-6">
            {/* Cases Section */}
            {caseResults.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                    <FileText className="w-5 h-5 text-primary" />
                    Cases ({caseResults.length})
                  </h2>
                  {caseResults.length > 4 && (
                    <button
                      onClick={() => setSearchMode('cases')}
                      className="text-sm text-primary hover:underline flex items-center gap-1"
                    >
                      View all <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {caseResults.slice(0, 4).map((caseData) => (
                    <CaseCard key={caseData.id} caseData={caseData} />
                  ))}
                </div>
              </div>
            )}

            {/* Parties Section */}
            {partyResults.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                    <Users className="w-5 h-5 text-primary" />
                    Parties ({partyResults.length})
                  </h2>
                  {partyResults.length > 3 && (
                    <button
                      onClick={() => setSearchMode('parties')}
                      className="text-sm text-primary hover:underline flex items-center gap-1"
                    >
                      View all <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="space-y-3">
                  {partyResults.slice(0, 3).map((party) => (
                    <Link 
                      key={`${party.type}-${party.id}`}
                      to={`/parties/${party.id}`}
                      className="glass-panel p-4 flex items-center justify-between hover:border-primary/50 transition-colors block"
                    >
                      <div className="flex items-center gap-3">
                        <Badge variant={party.type === 'suspect' ? 'secondary' : 'outline'}>
                          {party.type === 'suspect' ? 'Suspect' : 'Victim'}
                        </Badge>
                        <span className="font-medium text-foreground">{party.name}</span>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {party.caseIds.size} case{party.caseIds.size !== 1 ? 's' : ''}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* CAD Section */}
            {cadResults.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                    <Radio className="w-5 h-5 text-primary" />
                    CAD Incidents ({cadResults.length})
                  </h2>
                  {cadResults.length > 4 && (
                    <button
                      onClick={() => setSearchMode('cad')}
                      className="text-sm text-primary hover:underline flex items-center gap-1"
                    >
                      View all <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {cadResults.slice(0, 4).map((caseData) => (
                    <CaseCard key={caseData.id} caseData={caseData} />
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          {/* Cases Only */}
          <TabsContent value="cases">
            {caseResults.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {caseResults.map((caseData) => (
                  <CaseCard key={caseData.id} caseData={caseData} />
                ))}
              </div>
            ) : (
              <div className="glass-panel p-12 text-center">
                <p className="text-muted-foreground">No cases match "{searchQuery}".</p>
              </div>
            )}
          </TabsContent>

          {/* Parties Only */}
          <TabsContent value="parties">
            {partyResults.length > 0 ? (
              <div className="space-y-4">
                {partyResults.map((party) => (
                  <div key={`${party.type}-${party.id}`} className="glass-panel p-5">
                    <div className="flex items-center gap-3 mb-4">
                      <Badge variant={party.type === 'suspect' ? 'secondary' : 'outline'}>
                        {party.type === 'suspect' ? 'Suspect' : 'Victim'}
                      </Badge>
                      <Link 
                        to={`/parties/${party.id}`}
                        className="text-lg font-semibold text-foreground hover:text-primary transition-colors"
                      >
                        {party.name}
                      </Link>
                      <span className="text-sm text-muted-foreground">
                        in {party.caseIds.size} case{party.caseIds.size !== 1 ? 's' : ''}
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
                <p className="text-muted-foreground">No parties match "{searchQuery}".</p>
              </div>
            )}
          </TabsContent>

          {/* CAD Only */}
          <TabsContent value="cad">
            {cadResults.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {cadResults.map((caseData) => (
                  <CaseCard key={caseData.id} caseData={caseData} />
                ))}
              </div>
            ) : (
              <div className="glass-panel p-12 text-center">
                <p className="text-muted-foreground">No CAD incidents match "{searchQuery}".</p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}
    </MainLayout>
  );
};

export default SearchPage;
