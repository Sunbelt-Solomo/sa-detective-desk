import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MainLayout } from '@/components/layout/MainLayout';
import { DEFAULT_AGENCY_NAME } from '@/components/layout/TopBar';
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
  const { role, profile, department, user } = useAuth();
  const activeDeptId = department?.id ?? null;
  const isDetectiveOrAbove = ['detective', 'lead_detective', 'admin', 'system_admin'].includes(role ?? '');
  const { data: cases, isLoading } = useQuery({
    queryKey: ['cases-with-details', activeDeptId, role],
    queryFn: async () => {
      // Fetch cases - filter by the currently selected department
      let query = supabase
        .from('cases')
        .select('*')
        .order('updated_at', { ascending: false });

      if (activeDeptId) {
        query = query.eq('department_id', activeDeptId);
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

  const { data: assignedCaseIds } = useQuery({
    queryKey: ['my-assigned-cases', user?.id],
    enabled: isDetectiveOrAbove && !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('case_assignments')
        .select('case_id')
        .eq('user_id', user!.id);
      if (error) throw error;
      return (data || []).map(a => a.case_id);
    },
  });

  const myAssignedCases = cases?.filter(c =>
    c.lead_detective_id === user?.id || (assignedCaseIds?.includes(c.id) ?? false)
  ) || [];

  const activeCases = cases?.filter(c => c.status === 'active') || [];
  const openCases = cases?.filter(c => c.status === 'open') || [];
  const closedCases = cases?.filter(c => c.status === 'closed') || [];
  const coldCases = cases?.filter(c => c.status === 'cold') || [];
  const recentCases = cases?.slice(0, 4) || [];

  const departmentName = department?.name || DEFAULT_AGENCY_NAME;
  const divisionName = department?.division || '';

  return (
    <MainLayout>
      {/* Header */}
      <div className="mb-6 sm:mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-foreground mb-0.5 sm:mb-1">
              Case Management Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {departmentName}{divisionName ? ` — ${divisionName}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">{format(new Date(), 'EEEE, MMMM d, yyyy • HH:mm')}</span>
            <span className="sm:hidden">{format(new Date(), 'MMM d, HH:mm')}</span>
          </div>
        </div>
      </div>

      {/* Stats Grid - 2x2 on mobile, 4 cols on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8">
        <StatCard 
          label="Active" 
          value={activeCases.length}
          icon={AlertTriangle}
          variant="warning"
        />
        <StatCard 
          label="Open" 
          value={openCases.length}
          icon={FolderOpen}
          variant="primary"
        />
        <StatCard 
          label="Closed" 
          value={closedCases.length}
          icon={CheckCircle2}
          variant="success"
        />
        <StatCard 
          label="Cold" 
          value={coldCases.length}
          icon={Snowflake}
        />
      </div>

      {/* My Assigned Cases - detectives and above */}
      {isDetectiveOrAbove && (
        <div className="mb-6 sm:mb-8">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <h2 className="text-base sm:text-lg font-semibold text-foreground">My Assigned Cases</h2>
          </div>
          {isLoading ? (
            <div className="glass-panel p-8 sm:p-12 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : myAssignedCases.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
              {myAssignedCases.map((caseData) => (
                <CaseCard key={caseData.id} caseData={caseData} />
              ))}
            </div>
          ) : (
            <div className="glass-panel p-6 sm:p-8 text-center">
              <p className="text-sm text-muted-foreground">No cases assigned to you yet.</p>
            </div>
          )}
        </div>
      )}

      {/* Recent Cases */}
      <div className="mb-6 sm:mb-8">
        <div className="flex items-center justify-between mb-3 sm:mb-4">
          <h2 className="text-base sm:text-lg font-semibold text-foreground">Recently Updated</h2>
          <Link to="/cases" className="text-xs sm:text-sm text-primary hover:underline">
            View all →
          </Link>
        </div>
        
        {isLoading ? (
          <div className="glass-panel p-8 sm:p-12 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : recentCases.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
            {recentCases.map((caseData) => (
              <CaseCard key={caseData.id} caseData={caseData} />
            ))}
          </div>
        ) : (
          <div className="glass-panel p-8 sm:p-12 text-center">
            <p className="text-sm text-muted-foreground mb-4">No cases in the system yet.</p>
            <Link 
              to="/cases/new"
              className="inline-flex items-center gap-2 px-4 py-2.5 sm:py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity"
            >
              <FolderOpen className="w-4 h-4" />
              Create First Case
            </Link>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="glass-panel p-4 sm:p-5">
        <h2 className="text-base sm:text-lg font-semibold text-foreground mb-3 sm:mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <Link 
            to="/cases/new"
            className="flex items-center justify-center gap-2 p-3 sm:p-3 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity min-h-[48px]"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden xs:inline">New</span> Case
          </Link>
          <Link 
            to="/cases"
            className="flex items-center justify-center gap-2 p-3 sm:p-3 rounded-lg bg-secondary text-secondary-foreground text-sm font-medium hover:bg-secondary/80 transition-colors min-h-[48px]"
          >
            <FolderOpen className="w-4 h-4" />
            <span className="hidden xs:inline">All</span> Cases
          </Link>
          <button 
            onClick={() => {
              const event = new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true });
              document.dispatchEvent(event);
            }}
            className="flex items-center justify-center gap-2 p-3 sm:p-3 rounded-lg bg-secondary text-secondary-foreground text-sm font-medium hover:bg-secondary/80 transition-colors min-h-[48px]"
          >
            <Search className="w-4 h-4" />
            <span className="hidden sm:inline">Search (⌘K)</span>
            <span className="sm:hidden">Search</span>
          </button>
          {(role === 'admin' || role === 'system_admin') ? (
            <Link 
              to="/admin"
              className="flex items-center justify-center gap-2 p-3 sm:p-3 rounded-lg bg-secondary text-secondary-foreground text-sm font-medium hover:bg-secondary/80 transition-colors min-h-[48px]"
            >
              <Shield className="w-4 h-4" />
              Admin
            </Link>
          ) : (
            <Link 
              to="/cases?status=active"
              className="flex items-center justify-center gap-2 p-3 sm:p-3 rounded-lg bg-secondary text-secondary-foreground text-sm font-medium hover:bg-secondary/80 transition-colors min-h-[48px]"
            >
              <AlertTriangle className="w-4 h-4" />
              Active
            </Link>
          )}
        </div>
      </div>

      {/* Footer Notice */}
      <div className="mt-6 sm:mt-8 text-center">
        <p className="classified-stamp text-xs sm:text-sm">
          ★ FIDELITAS • INTEGRITAS • JUSTITIA ★
        </p>
        <p className="text-[10px] sm:text-xs text-muted-foreground mt-1 sm:mt-2 px-4">
          Unauthorized access is a violation of State Penal Code § 484
        </p>
      </div>
    </MainLayout>
  );
};

export default Index;
