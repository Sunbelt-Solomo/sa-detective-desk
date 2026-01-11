import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MainLayout } from '@/components/layout/MainLayout';
import { StatCard } from '@/components/dashboard/StatCard';
import { CaseCard } from '@/components/cases/CaseCard';
import { useAuth } from '@/hooks/useAuth';
import { 
  FolderOpen, 
  AlertTriangle, 
  CheckCircle2, 
  Snowflake,
  Clock,
  Loader2,
  Plus,
  Search,
  Shield,
  Users
} from 'lucide-react';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';

const Index = () => {
  const { role } = useAuth();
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

  const activeCases = cases?.filter(c => c.status === 'active') || [];
  const openCases = cases?.filter(c => c.status === 'open') || [];
  const closedCases = cases?.filter(c => c.status === 'closed') || [];
  const coldCases = cases?.filter(c => c.status === 'cold') || [];
  const recentCases = cases?.slice(0, 4) || [];

  return (
    <MainLayout>
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground mb-1">
              Case Management Dashboard
            </h1>
            <p className="text-muted-foreground">
              San Andreas State Police — Detective Bureau Operations Center
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="w-4 h-4" />
            <span>{format(new Date(), 'EEEE, MMMM d, yyyy • HH:mm')}</span>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard 
          label="Active Investigations" 
          value={activeCases.length}
          icon={AlertTriangle}
          variant="warning"
        />
        <StatCard 
          label="Open Cases" 
          value={openCases.length}
          icon={FolderOpen}
          variant="primary"
        />
        <StatCard 
          label="Closed Cases" 
          value={closedCases.length}
          icon={CheckCircle2}
          variant="success"
        />
        <StatCard 
          label="Cold Cases" 
          value={coldCases.length}
          icon={Snowflake}
        />
      </div>

      {/* Recent Cases */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-foreground">Recently Updated Cases</h2>
          <Link to="/cases" className="text-sm text-primary hover:underline">
            View all cases →
          </Link>
        </div>
        
        {isLoading ? (
          <div className="glass-panel p-12 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : recentCases.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {recentCases.map((caseData) => (
              <CaseCard key={caseData.id} caseData={caseData} />
            ))}
          </div>
        ) : (
          <div className="glass-panel p-12 text-center">
            <p className="text-muted-foreground mb-4">No cases in the system yet.</p>
            <Link 
              to="/cases/new"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground font-medium hover:opacity-90 transition-opacity"
            >
              <FolderOpen className="w-4 h-4" />
              Create First Case
            </Link>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="glass-panel p-5">
        <h2 className="text-lg font-semibold text-foreground mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Link 
            to="/cases/new"
            className="flex items-center justify-center gap-2 p-3 rounded-lg bg-primary text-primary-foreground font-medium hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            New Case
          </Link>
          <Link 
            to="/cases"
            className="flex items-center justify-center gap-2 p-3 rounded-lg bg-secondary text-secondary-foreground font-medium hover:bg-secondary/80 transition-colors"
          >
            <FolderOpen className="w-4 h-4" />
            All Cases
          </Link>
          <button 
            onClick={() => {
              const event = new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true });
              document.dispatchEvent(event);
            }}
            className="flex items-center justify-center gap-2 p-3 rounded-lg bg-secondary text-secondary-foreground font-medium hover:bg-secondary/80 transition-colors"
          >
            <Search className="w-4 h-4" />
            Search (⌘K)
          </button>
          {role === 'admin' ? (
            <Link 
              to="/admin"
              className="flex items-center justify-center gap-2 p-3 rounded-lg bg-secondary text-secondary-foreground font-medium hover:bg-secondary/80 transition-colors"
            >
              <Shield className="w-4 h-4" />
              Admin Panel
            </Link>
          ) : (
            <Link 
              to="/cases?status=active"
              className="flex items-center justify-center gap-2 p-3 rounded-lg bg-secondary text-secondary-foreground font-medium hover:bg-secondary/80 transition-colors"
            >
              <AlertTriangle className="w-4 h-4" />
              Active Cases
            </Link>
          )}
        </div>
      </div>

      {/* Footer Notice */}
      <div className="mt-8 text-center">
        <p className="classified-stamp text-sm">
          ★ FIDELITAS • INTEGRITAS • JUSTITIA ★
        </p>
        <p className="text-xs text-muted-foreground mt-2">
          Unauthorized access or disclosure of case information is a violation of State Penal Code § 484
        </p>
      </div>
    </MainLayout>
  );
};

export default Index;
