import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useRecentItems } from '@/hooks/useRecentItems';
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
  Clock,
  History,
  X,
} from 'lucide-react';

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const { role } = useAuth();
  const { 
    recentCases, 
    recentSearches, 
    addRecentSearch,
    clearRecentCases,
    clearRecentSearches,
  } = useRecentItems();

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

  // Save search when user selects a result
  const runSearchCommand = useCallback((command: () => void) => {
    if (search.trim().length >= 2) {
      addRecentSearch(search.trim());
    }
    runCommand(command);
  }, [search, addRecentSearch, runCommand]);

  // Filter cases based on search
  const filteredCases = cases?.filter(c => 
    c.title.toLowerCase().includes(search.toLowerCase()) ||
    c.case_number.toLowerCase().includes(search.toLowerCase())
  ).slice(0, 5) || [];

  // Filter parties based on search
  const filteredParties = parties?.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase())
  ).slice(0, 3) || [];

  const hasRecentItems = recentCases.length > 0 || recentSearches.length > 0;
  const isSearching = search.length > 0;

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput 
        placeholder="Search cases, parties, or type a command..." 
        value={search}
        onValueChange={setSearch}
      />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        {/* Recent Items - show when not searching */}
        {!isSearching && hasRecentItems && (
          <>
            {/* Recent Cases */}
            {recentCases.length > 0 && (
              <CommandGroup heading={
                <div className="flex items-center justify-between w-full">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Recently Viewed Cases
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      clearRecentCases();
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Clear
                  </button>
                </div>
              }>
                {recentCases.map((caseItem) => (
                  <CommandItem 
                    key={caseItem.id}
                    onSelect={() => runCommand(() => navigate(`/cases/${caseItem.id}`))}
                    className="group"
                  >
                    <FolderOpen className="mr-2 h-4 w-4 text-primary" />
                    <div className="flex flex-col">
                      <span>{caseItem.title}</span>
                      <span className="text-xs font-mono text-muted-foreground group-aria-selected:text-foreground/70">{caseItem.case_number}</span>
                    </div>
                    <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {/* Recent Searches */}
            {recentSearches.length > 0 && (
              <CommandGroup heading={
                <div className="flex items-center justify-between w-full">
                  <span className="flex items-center gap-1">
                    <History className="w-3 h-3" />
                    Recent Searches
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      clearRecentSearches();
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Clear
                  </button>
                </div>
              }>
                {recentSearches.map((item, idx) => (
                  <CommandItem 
                    key={`${item.query}-${idx}`}
                    onSelect={() => setSearch(item.query)}
                  >
                    <Search className="mr-2 h-4 w-4 text-muted-foreground" />
                    <span>{item.query}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            <CommandSeparator />
          </>
        )}

        {/* Quick Actions */}
        {!isSearching && (
          <>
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
          </>
        )}

        {/* Cases - show when searching */}
        {isSearching && filteredCases.length > 0 && (
          <>
            <CommandGroup heading="Cases">
              {filteredCases.map((caseItem) => (
                <CommandItem 
                  key={caseItem.id}
                  onSelect={() => runSearchCommand(() => navigate(`/cases/${caseItem.id}`))}
                  className="group"
                >
                  <FolderOpen className="mr-2 h-4 w-4" />
                  <div className="flex flex-col">
                    <span>{caseItem.title}</span>
                    <span className="text-xs font-mono text-muted-foreground group-aria-selected:text-foreground/70">{caseItem.case_number}</span>
                  </div>
                  <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" />
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        {/* Parties - show when searching */}
        {isSearching && filteredParties.length > 0 && (
          <>
            <CommandGroup heading="Parties">
              {filteredParties.map((party) => (
                <CommandItem 
                  key={party.id}
                  onSelect={() => runSearchCommand(() => navigate(`/parties/${party.id}`))}
                >
                  <Users className="mr-2 h-4 w-4" />
                  <span>{party.name}</span>
                  <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" />
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        {/* Hint for CAD search */}
        {isSearching && (
          <CommandGroup heading="Other">
            <CommandItem 
              onSelect={() => runSearchCommand(() => navigate('/cases'))}
            >
              <Radio className="mr-2 h-4 w-4" />
              <span>Search CAD incidents for "{search}"</span>
              <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" />
            </CommandItem>
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
