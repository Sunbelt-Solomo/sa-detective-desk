import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  FolderOpen, 
  FilePlus, 
  Archive,
  Search,
  Shield
} from 'lucide-react';
import saspBadge from '@/assets/sasp-badge.png';

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Active Cases', href: '/cases', icon: FolderOpen },
  { name: 'New Case', href: '/cases/new', icon: FilePlus },
  { name: 'Archives', href: '/archives', icon: Archive },
  { name: 'Search', href: '/search', icon: Search },
];

export function Sidebar() {
  const location = useLocation();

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
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-sidebar-border">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Shield className="w-4 h-4" />
          <span>CLASSIFIED - AUTHORIZED ACCESS ONLY</span>
        </div>
      </div>
    </aside>
  );
}
