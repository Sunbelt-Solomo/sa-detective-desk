import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MainLayout } from '@/components/layout/MainLayout';
import { CaseCard } from '@/components/cases/CaseCard';
import { Input } from '@/components/ui/input';
import { Search, Filter, Loader2 } from 'lucide-react';
import { Database } from '@/integrations/supabase/types';

type CaseStatus = Database['public']['Enums']['case_status'];

const statusFilters: { value: CaseStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All Cases' },
  { value: 'active', label: 'Active' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: 'cold', label: 'Cold Cases' },
];

const CasesPage = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CaseStatus | 'all'>('all');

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

  const filteredCases = useMemo(() => {
    if (!cases) return [];
    
    return cases.filter((caseData) => {
      const matchesSearch = 
        caseData.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        caseData.case_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (caseData.description?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);
      
      const matchesStatus = statusFilter === 'all' || caseData.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [cases, searchQuery, statusFilter]);

  return (
    <MainLayout>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground mb-1">Case Files</h1>
        <p className="text-muted-foreground">
          {cases?.length || 0} total cases in the system
        </p>
      </div>

      {/* Filters */}
      <div className="glass-panel p-4 mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by case number, title, or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-muted border-border"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <div className="flex gap-1 flex-wrap">
              {statusFilters.map((filter) => (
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
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="glass-panel p-12 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : filteredCases.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredCases.map((caseData) => (
            <CaseCard key={caseData.id} caseData={caseData} />
          ))}
        </div>
      ) : (
        <div className="glass-panel p-12 text-center">
          <p className="text-muted-foreground">No cases found matching your criteria.</p>
        </div>
      )}
    </MainLayout>
  );
};

export default CasesPage;
