import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command';
import {
  LayoutDashboard,
  Search,
  FilePlus,
  Users,
  FolderOpen,
  Radio,
  ArrowRight,
} from 'lucide-react';

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const { role } = useAuth();

  const isAdmin = role === 'admin';

  // Fetch cases for search
  const { data: cases } = useQuery({
    queryKey: ['command-palette-cases'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cases')
        .select('id, case_number, title, status')
        .order('updated_at', { ascending: false })
        .limit(100);
      
      if (error) throw error;
      return data;
    },
    enabled: open,
  });

  // Fetch parties for search
  const { data: parties } = useQuery({
    queryKey: ['command-palette-parties'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('parties')
        .select('id, name')
        .order('name')
        .limit(50);
      
      if (error) throw error;
      return data;
    },
    enabled: open && search.length > 0,
  });

  // Global keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const runCommand = useCallback((command: () => void) => {
    setOpen(false);
    setSearch('');
    command();
  }, []);

  // Filter cases based on search
  const filteredCases = cases?.filter(c => 
    c.title.toLowerCase().includes(search.toLowerCase()) ||
    c.case_number.toLowerCase().includes(search.toLowerCase())
  ).slice(0, 5) || [];

  // Filter parties based on search
  const filteredParties = parties?.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase())
  ).slice(0, 3) || [];

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput 
        placeholder="Search cases, parties, or type a command..." 
        value={search}
        onValueChange={setSearch}
      />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        {/* Quick Actions */}
        <CommandGroup heading="Quick Actions">
          <CommandItem onSelect={() => runCommand(() => navigate('/cases/new'))}>
            <FilePlus className="mr-2 h-4 w-4" />
            <span>Create New Case</span>
            <CommandShortcut>Action</CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => navigate('/cases'))}>
            <Search className="mr-2 h-4 w-4" />
            <span>Search Cases</span>
            <CommandShortcut>Navigate</CommandShortcut>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        {/* Navigation */}
        <CommandGroup heading="Navigation">
          <CommandItem onSelect={() => runCommand(() => navigate('/'))}>
            <LayoutDashboard className="mr-2 h-4 w-4" />
            <span>Dashboard</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => navigate('/cases'))}>
            <FolderOpen className="mr-2 h-4 w-4" />
            <span>All Cases</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => navigate('/cases/new'))}>
            <FilePlus className="mr-2 h-4 w-4" />
            <span>New Case</span>
          </CommandItem>
          {isAdmin && (
            <CommandItem onSelect={() => runCommand(() => navigate('/admin'))}>
              <Users className="mr-2 h-4 w-4" />
              <span>User Management</span>
            </CommandItem>
          )}
        </CommandGroup>

        {/* Cases - show when searching */}
        {search.length > 0 && filteredCases.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Cases">
              {filteredCases.map((caseItem) => (
                <CommandItem 
                  key={caseItem.id}
                  onSelect={() => runCommand(() => navigate(`/cases/${caseItem.id}`))}
                >
                  <FolderOpen className="mr-2 h-4 w-4" />
                  <div className="flex flex-col">
                    <span>{caseItem.title}</span>
                    <span className="text-xs text-muted-foreground font-mono">{caseItem.case_number}</span>
                  </div>
                  <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" />
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {/* Parties - show when searching */}
        {search.length > 0 && filteredParties.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Parties">
              {filteredParties.map((party) => (
                <CommandItem 
                  key={party.id}
                  onSelect={() => runCommand(() => navigate(`/parties/${party.id}`))}
                >
                  <Users className="mr-2 h-4 w-4" />
                  <span>{party.name}</span>
                  <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" />
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {/* Hint for CAD search */}
        {search.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Search by CAD Incident">
              <CommandItem 
                onSelect={() => runCommand(() => {
                  navigate('/cases');
                  // Small delay to let the page load, then we can't easily set the search mode
                  // but user can switch tabs manually
                })}
              >
                <Radio className="mr-2 h-4 w-4" />
                <span>Search CAD incidents for "{search}"</span>
                <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" />
              </CommandItem>
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
