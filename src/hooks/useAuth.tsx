import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { Database } from '@/integrations/supabase/types';

type AppRole = Database['public']['Enums']['app_role'];

interface Department {
  id: string;
  name: string;
  short_name: string;
  division: string | null;
  case_prefix: string;
  logo_url: string | null;
}

interface Profile {
  id: string;
  user_id: string;
  badge_number: string;
  full_name: string;
  rank: string;
  department: string;
  department_id: string | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  role: AppRole | null;
  department: Department | null;
  activeDepartmentId: string | null;
  setActiveDepartmentId: (id: string | null) => void;
  isAuthorized: boolean;
  isPending: boolean;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string, rank: string, departmentId: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [department, setDepartment] = useState<Department | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeDepartmentId, setActiveDepartmentIdState] = useState<string | null>(
    () => localStorage.getItem('active_department_id')
  );
  const [activeDepartment, setActiveDepartment] = useState<Department | null>(null);

  const setActiveDepartmentId = useCallback((id: string | null) => {
    if (id) localStorage.setItem('active_department_id', id);
    else localStorage.removeItem('active_department_id');
    setActiveDepartmentIdState(id);
  }, []);

  useEffect(() => {
    if (!activeDepartmentId) {
      setActiveDepartment(null);
      return;
    }
    let cancelled = false;
    supabase
      .from('departments')
      .select('*')
      .eq('id', activeDepartmentId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setActiveDepartment(data as Department | null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeDepartmentId]);

  const [deptDisplayName, setDeptDisplayName] = useState<string | null>(null);
  const effectiveDeptId = activeDepartmentId ?? profile?.department_id ?? null;
  useEffect(() => {
    if (!user || !effectiveDeptId) { setDeptDisplayName(null); return; }
    let cancelled = false;
    supabase
      .from('user_department_badges')
      .select('display_name')
      .eq('user_id', user.id)
      .eq('department_id', effectiveDeptId)
      .maybeSingle()
      .then(({ data }) => { if (!cancelled) setDeptDisplayName(data?.display_name ?? null); });
    return () => { cancelled = true; };
  }, [user, effectiveDeptId]);

  const fetchUserData = useCallback(async (userId: string) => {
    const [profileResult, roleResult] = await Promise.all([
      supabase
        .from('profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle(),
      supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .limit(1)
        .maybeSingle()
    ]);

    let departmentData = null;
    if (profileResult.data?.department_id) {
      const { data } = await supabase
        .from('departments')
        .select('*')
        .eq('id', profileResult.data.department_id)
        .maybeSingle();
      departmentData = data;
    }

    return {
      profile: profileResult.data,
      role: roleResult.data?.role ?? null,
      department: departmentData
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    // Set up auth state listener FIRST (before checking session)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, currentSession) => {
        if (!mounted) return;
        
        if (event === 'SIGNED_OUT') {
          setSession(null);
          setUser(null);
          setProfile(null);
          setRole(null);
          setDepartment(null);
          setLoading(false);
          return;
        }

        if (currentSession?.user) {
          setSession(currentSession);
          setUser(currentSession.user);
          
          // Use setTimeout to avoid Supabase deadlock issues
          setTimeout(async () => {
            if (!mounted) return;
            const userData = await fetchUserData(currentSession.user.id);
            if (mounted) {
              setProfile(userData.profile);
              setRole(userData.role);
              setDepartment(userData.department);
              setLoading(false);
            }
          }, 0);
        } else {
          setSession(null);
          setUser(null);
          setProfile(null);
          setRole(null);
          setDepartment(null);
          setLoading(false);
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(async ({ data: { session: existingSession } }) => {
      if (!mounted) return;
      
      if (existingSession?.user) {
        setSession(existingSession);
        setUser(existingSession.user);
        
        const userData = await fetchUserData(existingSession.user.id);
        if (mounted) {
          setProfile(userData.profile);
          setRole(userData.role);
          setDepartment(userData.department);
        }
      }
      
      if (mounted) setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchUserData]);

  const signIn = async (email: string, password: string) => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setLoading(false);
    }
    // If successful, onAuthStateChange will handle the rest
    return { error };
  };

  const signUp = async (email: string, password: string, fullName: string, rank: string, departmentId: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: fullName,
          rank: rank,
          department_id: departmentId,
        },
      },
    });
    return { error };
  };

  const signOut = async () => {
    setLoading(true);
    await supabase.auth.signOut();
    // onAuthStateChange will handle clearing state
  };

  // User is authorized if they have any role assigned
  const isAuthorized = role !== null;
  // User is pending if logged in with profile but no role
  const isPending = user !== null && profile !== null && role === null;

  return (
    <AuthContext.Provider value={{ 
      user, 
      session, 
      profile: profile && deptDisplayName ? { ...profile, full_name: deptDisplayName } : profile,
      role,
      department: activeDepartment ?? department,
      activeDepartmentId,
      setActiveDepartmentId,
      isAuthorized, 
      isPending, 
      loading, 
      signIn, 
      signUp, 
      signOut 
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}