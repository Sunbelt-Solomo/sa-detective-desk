import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  FolderOpen, 
  FilePlus, 
  Archive,
  Search,
  Shield,
  LogOut,
  User,
  Users
} from 'lucide-react';
import saspBadge from '@/assets/sasp-badge.png';
import { useAuth } from '@/hooks/useAuth';

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Active Cases', href: '/cases', icon: FolderOpen },
  { name: 'New Case', href: '/cases/new', icon: FilePlus },
  { name: 'Archives', href: '/archives', icon: Archive },
  { name: 'Search', href: '/search', icon: Search },
];

export function Sidebar() {
  const location = useLocation();
  const { profile, role, signOut } = useAuth();

  const isAdmin = role === 'admin';

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 bg-sidebar border-r border-sidebar-border flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <img 
            src={saspBadge} 
            alt="SASP Detective Bureau" 
            className="w-12 h-12 object-contain"
          />
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground font-medium tracking-wider uppercase">
              San Andreas State Police
            </span>
            <span className="text-sm font-semibold text-primary">
              Detective Bureau
            </span>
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
          const isActive = location.pathname === item.href || 
            (item.href !== '/' && location.pathname.startsWith(item.href));
          
          return (
            <Link
              key={item.name}
              to={item.href}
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
                Administration
              </p>
            </div>
            <Link
              to="/admin"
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
    </aside>
  );
}
