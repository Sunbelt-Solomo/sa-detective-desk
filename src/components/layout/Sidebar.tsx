import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  FolderOpen, 
  FilePlus, 
  Search,
  Shield,
  LogOut,
  User,
  Users,
  Menu,
  X,
  UserCheck,
  Building2,
} from 'lucide-react';
import saspBadge from '@/assets/sasp-badge.png';
import { DEFAULT_AGENCY_NAME } from './TopBar';
import { useAuth } from '@/hooks/useAuth';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { useState } from 'react';

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Search', href: '/cases', icon: Search },
  { name: 'New Case', href: '/cases/new', icon: FilePlus },
  { name: 'Informants', href: '/informants', icon: UserCheck },
];

function SidebarContent({ onLinkClick }: { onLinkClick?: () => void }) {
  const location = useLocation();
  const { profile, role, department, signOut } = useAuth();

  const isAdmin = role === 'admin' || role === 'system_admin';
  const isSystemAdmin = role === 'system_admin';

  const handleClick = () => {
    onLinkClick?.();
  };

  // Get display info based on department
  const departmentName = department?.name || DEFAULT_AGENCY_NAME;
  const divisionName = department?.division || (department ? '' : 'Case Management');
  const shortName = department?.short_name || 'SAAG';

  return (
    <>
      {/* Header */}
      <div className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          {department?.logo_url ? (
            <img 
              src={department.logo_url} 
              alt={shortName} 
              className="w-12 h-12 object-contain"
            />
          ) : (
            <img 
              src={saspBadge} 
              alt={shortName} 
              className="w-12 h-12 object-contain"
            />
          )}
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground font-medium tracking-wider uppercase">
              {departmentName}
            </span>
            {divisionName && (
              <span className="text-sm font-semibold text-primary">
                {divisionName}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* User Info */}
      {profile && (
        <div className="p-3 border-b border-sidebar-border">
          <div className="flex items-center gap-2 px-2 py-2 rounded-md bg-sidebar-accent">
            <User className="w-4 h-4 text-primary" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{profile.full_name}</p>
              <p className="text-xs text-muted-foreground">
                {profile.rank} • {role ? role.replace('_', ' ') : 'Pending'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1">
        {navigation.map((item) => {
          const isActive = location.pathname === item.href;
          
          return (
            <Link
              key={item.name}
              to={item.href}
              onClick={handleClick}
              className={`
                flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium
                transition-all duration-200
                ${isActive 
                  ? 'bg-sidebar-accent text-primary gold-glow' 
                  : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                }
              `}
            >
              <item.icon className={`w-5 h-5 ${isActive ? 'text-primary' : ''}`} />
              {item.name}
            </Link>
          );
        })}

        {/* Admin Section */}
        {isAdmin && (
          <>
            <div className="pt-4 pb-2">
              <p className="px-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Department Administration
              </p>
            </div>
            <Link
              to="/admin"
              onClick={handleClick}
              className={`
                flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium
                transition-all duration-200
                ${location.pathname === '/admin'
                  ? 'bg-sidebar-accent text-primary gold-glow' 
                  : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                }
              `}
            >
              <Users className="w-5 h-5" />
              User Management
            </Link>
            {isSystemAdmin && (
              <>
                <div className="pt-4 pb-2">
                  <p className="px-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    System Administration
                  </p>
                </div>
              <Link
                to="/admin?tab=departments"
                onClick={handleClick}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium
                  transition-all duration-200
                  text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground
                `}
              >
                <Building2 className="w-5 h-5" />
                Departments
              </Link>
              </>
            )}
          </>
        )}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-sidebar-border space-y-2">
        <button
          onClick={() => signOut()}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm text-muted-foreground hover:bg-sidebar-accent hover:text-foreground transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
        <div className="flex items-center gap-2 px-3 text-xs text-muted-foreground">
          <Shield className="w-3 h-3" />
          <span>CLASSIFIED ACCESS</span>
        </div>
      </div>
    </>
  );
}

export function Sidebar() {
  const [open, setOpen] = useState(false);
  const { department } = useAuth();
  
  const shortName = department?.short_name || 'SAAG';
  const divisionName = department?.division || DEFAULT_AGENCY_NAME;

  return (
    <>
      {/* Desktop Sidebar - hidden on mobile */}
      <aside className="hidden md:flex fixed left-0 top-0 h-screen w-64 bg-sidebar border-r border-sidebar-border flex-col">
        <SidebarContent />
      </aside>

      {/* Mobile Header with Hamburger - visible only on mobile */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-50 h-14 bg-sidebar border-b border-sidebar-border flex items-center px-4">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="text-sidebar-foreground">
              <Menu className="h-6 w-6" />
              <span className="sr-only">Toggle menu</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0 bg-sidebar border-sidebar-border">
            <div className="h-full flex flex-col">
              <SidebarContent onLinkClick={() => setOpen(false)} />
            </div>
          </SheetContent>
        </Sheet>
        
        <div className="flex items-center gap-2 ml-3">
          <img 
            src={department?.logo_url || saspBadge} 
            alt={shortName} 
            className="w-8 h-8 object-contain"
          />
          <span className="text-sm font-semibold text-primary">{divisionName || shortName}</span>
        </div>
      </header>
    </>
  );
}