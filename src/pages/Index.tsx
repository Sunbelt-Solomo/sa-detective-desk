import { MainLayout } from '@/components/layout/MainLayout';
import { StatCard } from '@/components/dashboard/StatCard';
import { CaseCard } from '@/components/cases/CaseCard';
import { mockCases } from '@/data/mockCases';
import { 
  FolderOpen, 
  AlertTriangle, 
  CheckCircle2, 
  Snowflake,
  Clock
} from 'lucide-react';
import { format } from 'date-fns';

const Index = () => {
  const activeCases = mockCases.filter(c => c.status === 'active');
  const openCases = mockCases.filter(c => c.status === 'open');
  const closedCases = mockCases.filter(c => c.status === 'closed');
  const coldCases = mockCases.filter(c => c.status === 'cold');
  
  const recentCases = [...mockCases]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 4);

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
          label="Closed This Month" 
          value={closedCases.length}
          icon={CheckCircle2}
          variant="success"
          trend={{ value: 12, positive: true }}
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
          <a href="/cases" className="text-sm text-primary hover:underline">
            View all cases →
          </a>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {recentCases.map((caseData) => (
            <CaseCard key={caseData.id} caseData={caseData} />
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="glass-panel p-5">
        <h2 className="text-lg font-semibold text-foreground mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <a 
            href="/cases/new"
            className="flex items-center justify-center gap-2 p-3 rounded-lg bg-primary text-primary-foreground font-medium hover:opacity-90 transition-opacity"
          >
            <FolderOpen className="w-4 h-4" />
            New Case
          </a>
          <a 
            href="/search"
            className="flex items-center justify-center gap-2 p-3 rounded-lg bg-secondary text-secondary-foreground font-medium hover:bg-secondary/80 transition-colors"
          >
            Search Records
          </a>
          <a 
            href="/cases"
            className="flex items-center justify-center gap-2 p-3 rounded-lg bg-secondary text-secondary-foreground font-medium hover:bg-secondary/80 transition-colors"
          >
            All Cases
          </a>
          <a 
            href="/archives"
            className="flex items-center justify-center gap-2 p-3 rounded-lg bg-secondary text-secondary-foreground font-medium hover:bg-secondary/80 transition-colors"
          >
            Archives
          </a>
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
