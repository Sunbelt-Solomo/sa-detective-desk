import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MainLayout } from '@/components/layout/MainLayout';
import { useAuth } from '@/hooks/useAuth';
import { Navigate } from 'react-router-dom';
import { 
  Users, 
  UserCheck, 
  Shield, 
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Building2,
  Plus,
  Pencil,
  Trash2,
  ChevronUp,
  ChevronDown,
  Settings,
  Upload,
  ImageIcon,
  Bell,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DiscordRoleMappings } from '@/components/admin/DiscordRoleMappings';
import { DiscordNotifications } from '@/components/admin/DiscordNotifications';
import { toast } from 'sonner';
import { Database } from '@/integrations/supabase/types';

type AppRole = Database['public']['Enums']['app_role'];

const roleOptions: { value: AppRole; label: string; description: string }[] = [
  { value: 'officer', label: 'Officer', description: 'Basic access to view cases' },
  { value: 'detective', label: 'Detective', description: 'Can create and manage cases' },
  { value: 'lead_detective', label: 'Lead Detective', description: 'Full case management and assignments' },
  { value: 'admin', label: 'Admin', description: 'Full department access including user management' },
];

const AdminPanel = () => {
  const { role, loading: authLoading, profile, department } = useAuth();
  const queryClient = useQueryClient();
  const [selectedRoles, setSelectedRoles] = useState<Record<string, AppRole>>({});
  const [activeTab, setActiveTab] = useState('users');

  const isSystemAdmin = role === 'system_admin';
  const isAdmin = role === 'admin' || isSystemAdmin;

  // Fetch departments for system admin
  const { data: departments } = useQuery({
    queryKey: ['admin-departments'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('departments')
        .select('*')
        .order('name');
      if (error) throw error;
      return data;
    },
    enabled: isSystemAdmin,
  });

  // Fetch ALL department ranks (for showing correct ranks per user)
  const { data: allDepartmentRanks } = useQuery({
    queryKey: ['all-department-ranks'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('department_ranks')
        .select('*')
        .order('sort_order');
      if (error) throw error;
      return data;
    },
    enabled: isAdmin,
  });

  // Fetch all profiles with their roles
  const { data: users, isLoading } = useQuery({
    queryKey: ['admin-users', profile?.department_id, isSystemAdmin],
    queryFn: async () => {
      // Build query based on role
      let query = supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });
      
      // If not system admin, only show users from same department
      if (!isSystemAdmin && profile?.department_id) {
        query = query.eq('department_id', profile.department_id);
      }

      const { data: profiles, error: profilesError } = await query;
      if (profilesError) throw profilesError;

      // Fetch all roles
      const { data: roles, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id, role');

      if (rolesError) throw rolesError;

      // Fetch department info for each profile
      const deptIds = [...new Set(profiles.map(p => p.department_id).filter(Boolean))];
      const { data: depts } = await supabase
        .from('departments')
        .select('id, name, short_name')
        .in('id', deptIds.length > 0 ? deptIds : ['']);

      const deptMap = new Map(depts?.map(d => [d.id, d]) || []);

      // Map roles by user_id
      const roleMap = new Map(roles?.map(r => [r.user_id, r.role]) || []);

      return profiles.map(p => ({
        ...p,
        role: roleMap.get(p.user_id) || null,
        isPending: !roleMap.has(p.user_id),
        departmentInfo: p.department_id ? deptMap.get(p.department_id) : null,
      }));
    },
    enabled: isAdmin,
  });

  // Mutation to assign role
  const assignRoleMutation = useMutation({
    mutationFn: async ({ userId, newRole }: { userId: string; newRole: AppRole }) => {
      const { error } = await supabase
        .from('user_roles')
        .insert({ user_id: userId, role: newRole });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success('User approved successfully');
    },
    onError: (error) => {
      toast.error(`Failed to approve user: ${error.message}`);
    },
  });

  // Mutation to update role
  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, newRole }: { userId: string; newRole: AppRole }) => {
      const { error } = await supabase
        .from('user_roles')
        .update({ role: newRole })
        .eq('user_id', userId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success('Role updated successfully');
    },
    onError: (error) => {
      toast.error(`Failed to update role: ${error.message}`);
    },
  });

  // Mutation to remove role (revoke access)
  const revokeAccessMutation = useMutation({
    mutationFn: async ({ userId }: { userId: string }) => {
      const { error } = await supabase
        .from('user_roles')
        .delete()
        .eq('user_id', userId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success('Access revoked');
    },
    onError: (error) => {
      toast.error(`Failed to revoke access: ${error.message}`);
    },
  });

  const [badgeEdits, setBadgeEdits] = useState<Record<string, string>>({});
  const [nameEdits, setNameEdits] = useState<Record<string, string>>({});

  // Mutation to update badge number
  const updateBadgeMutation = useMutation({
    mutationFn: async ({ profileId, newBadge }: { profileId: string; newBadge: string }) => {
      if (!newBadge.trim()) throw new Error('Badge number cannot be empty');
      
      const { error } = await supabase
        .from('profiles')
        .update({ badge_number: newBadge.trim() })
        .eq('id', profileId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success('Badge number updated');
    },
    onError: (error) => {
      toast.error(`Failed to update badge: ${error.message}`);
    },
  });

  const handleBadgeBlur = (profileId: string, currentBadge: string) => {
    const newValue = badgeEdits[profileId];
    if (newValue !== undefined && newValue !== currentBadge) {
      updateBadgeMutation.mutate({ profileId, newBadge: newValue });
    }
  };

  // Mutation to update full name
  const updateNameMutation = useMutation({
    mutationFn: async ({ profileId, newName }: { profileId: string; newName: string }) => {
      if (!newName.trim()) throw new Error('Name cannot be empty');
      
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: newName.trim() })
        .eq('id', profileId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success('Name updated');
    },
    onError: (error) => {
      toast.error(`Failed to update name: ${error.message}`);
    },
  });

  const handleNameBlur = (profileId: string, currentName: string) => {
    const newValue = nameEdits[profileId];
    if (newValue !== undefined && newValue !== currentName) {
      updateNameMutation.mutate({ profileId, newName: newValue });
    }
  };

  // Mutation to update rank
  const updateRankMutation = useMutation({
    mutationFn: async ({ profileId, newRank }: { profileId: string; newRank: string }) => {
      const { error } = await supabase
        .from('profiles')
        .update({ rank: newRank })
        .eq('id', profileId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success('Rank updated successfully');
    },
    onError: (error) => {
      toast.error(`Failed to update rank: ${error.message}`);
    },
  });

  // Mutation to transfer user to different department
  const transferDepartmentMutation = useMutation({
    mutationFn: async ({ profileId, newDepartmentId }: { profileId: string; newDepartmentId: string }) => {
      const { error } = await supabase
        .from('profiles')
        .update({ department_id: newDepartmentId })
        .eq('id', profileId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success('User transferred to new department');
    },
    onError: (error) => {
      toast.error(`Failed to transfer user: ${error.message}`);
    },
  });

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Only admins can access
  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  const pendingUsers = users?.filter(u => u.isPending) || [];
  const approvedUsers = users?.filter(u => !u.isPending) || [];

  // Create a map of department_id -> rank names
  const ranksByDepartment: Record<string, string[]> = {};
  const defaultRanks = [
    'Probationary Trooper',
    'Trooper',
    'Senior Trooper',
    'Master Trooper',
    'Corporal',
    'Sergeant',
    'Master Sergeant',
    'Lieutenant',
    'Captain',
    'Major',
    'Lieutenant Colonel',
    'Colonel',
  ];
  
  if (allDepartmentRanks) {
    allDepartmentRanks.forEach(rank => {
      if (!ranksByDepartment[rank.department_id]) {
        ranksByDepartment[rank.department_id] = [];
      }
      ranksByDepartment[rank.department_id].push(rank.rank_name);
    });
  }

  // All admins use the same role options (system_admin is not assignable)
  const availableRoleOptions = roleOptions;

  const handleApprove = (userId: string) => {
    const selectedRole = selectedRoles[userId] || 'officer';
    assignRoleMutation.mutate({ userId, newRole: selectedRole });
  };

  return (
    <MainLayout>
      {/* Header */}
      <div className="mb-6 sm:mb-8">
        <div className="flex items-center gap-2 sm:gap-3 mb-1 sm:mb-2">
          <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">
            {isSystemAdmin ? 'System Administration' : 'Admin Panel'}
          </h1>
        </div>
        <p className="text-sm text-muted-foreground">
          {isSystemAdmin 
            ? 'Manage all departments, users, and system settings' 
            : `Manage ${department?.name || 'department'} users and access`}
        </p>
      </div>

      {isSystemAdmin ? (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="users" className="gap-2">
              <Users className="w-4 h-4" />
              Users
            </TabsTrigger>
            <TabsTrigger value="departments" className="gap-2">
              <Building2 className="w-4 h-4" />
              Departments
            </TabsTrigger>
            <TabsTrigger value="discord" className="gap-2">
              <Shield className="w-4 h-4" />
              Discord Roles
            </TabsTrigger>
            <TabsTrigger value="notifications" className="gap-2">
              <Bell className="w-4 h-4" />
              Notifications
            </TabsTrigger>
          </TabsList>

          <TabsContent value="users">
            <UserManagement 
              users={users}
              isLoading={isLoading}
              pendingUsers={pendingUsers}
              approvedUsers={approvedUsers}
              selectedRoles={selectedRoles}
              setSelectedRoles={setSelectedRoles}
              availableRoleOptions={availableRoleOptions}
              ranksByDepartment={ranksByDepartment}
              defaultRanks={defaultRanks}
              handleApprove={handleApprove}
              assignRoleMutation={assignRoleMutation}
              updateRoleMutation={updateRoleMutation}
              revokeAccessMutation={revokeAccessMutation}
              updateRankMutation={updateRankMutation}
              updateBadgeMutation={updateBadgeMutation}
              updateNameMutation={updateNameMutation}
              transferDepartmentMutation={transferDepartmentMutation}
              departments={departments}
              badgeEdits={badgeEdits}
              setBadgeEdits={setBadgeEdits}
              nameEdits={nameEdits}
              setNameEdits={setNameEdits}
              handleBadgeBlur={handleBadgeBlur}
              handleNameBlur={handleNameBlur}
              showDepartment={true}
            />
          </TabsContent>

          <TabsContent value="departments">
            <DepartmentManagement departments={departments} />
          </TabsContent>

          <TabsContent value="discord">
            <DiscordRoleMappings />
          </TabsContent>

          <TabsContent value="notifications">
            <DiscordNotifications />
          </TabsContent>
        </Tabs>
      ) : (
        <UserManagement 
          users={users}
          isLoading={isLoading}
          pendingUsers={pendingUsers}
          approvedUsers={approvedUsers}
          selectedRoles={selectedRoles}
          setSelectedRoles={setSelectedRoles}
          availableRoleOptions={availableRoleOptions}
          ranksByDepartment={ranksByDepartment}
          defaultRanks={defaultRanks}
          handleApprove={handleApprove}
          assignRoleMutation={assignRoleMutation}
          updateRoleMutation={updateRoleMutation}
          revokeAccessMutation={revokeAccessMutation}
          updateRankMutation={updateRankMutation}
          updateBadgeMutation={updateBadgeMutation}
          updateNameMutation={updateNameMutation}
          transferDepartmentMutation={transferDepartmentMutation}
          departments={departments}
          badgeEdits={badgeEdits}
          setBadgeEdits={setBadgeEdits}
          nameEdits={nameEdits}
          setNameEdits={setNameEdits}
          handleBadgeBlur={handleBadgeBlur}
          handleNameBlur={handleNameBlur}
          showDepartment={false}
        />
      )}
    </MainLayout>
  );
};

interface UserManagementProps {
  users: any[] | undefined;
  isLoading: boolean;
  pendingUsers: any[];
  approvedUsers: any[];
  selectedRoles: Record<string, AppRole>;
  setSelectedRoles: React.Dispatch<React.SetStateAction<Record<string, AppRole>>>;
  availableRoleOptions: typeof roleOptions;
  ranksByDepartment: Record<string, string[]>;
  defaultRanks: string[];
  handleApprove: (userId: string) => void;
  assignRoleMutation: any;
  updateRoleMutation: any;
  revokeAccessMutation: any;
  updateRankMutation: any;
  updateBadgeMutation: any;
  updateNameMutation: any;
  transferDepartmentMutation: any;
  departments: any[] | undefined;
  badgeEdits: Record<string, string>;
  setBadgeEdits: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  nameEdits: Record<string, string>;
  setNameEdits: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  handleBadgeBlur: (profileId: string, currentBadge: string) => void;
  handleNameBlur: (profileId: string, currentName: string) => void;
  showDepartment: boolean;
}

function UserManagement({
  isLoading,
  pendingUsers,
  approvedUsers,
  selectedRoles,
  setSelectedRoles,
  availableRoleOptions,
  ranksByDepartment,
  defaultRanks,
  handleApprove,
  assignRoleMutation,
  updateRoleMutation,
  revokeAccessMutation,
  updateRankMutation,
  transferDepartmentMutation,
  departments,
  badgeEdits,
  setBadgeEdits,
  nameEdits,
  setNameEdits,
  handleBadgeBlur,
  handleNameBlur,
  showDepartment,
}: UserManagementProps) {
  if (isLoading) {
    return (
      <div className="glass-panel p-8 sm:p-12 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Pending Approvals */}
      <div>
        <div className="flex items-center gap-2 mb-3 sm:mb-4">
          <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5 text-warning" />
          <h2 className="text-base sm:text-lg font-semibold text-foreground">
            Pending Approvals
          </h2>
          <span className="ml-1 sm:ml-2 px-2 py-0.5 rounded-full bg-warning/20 text-warning text-xs font-medium">
            {pendingUsers.length}
          </span>
        </div>

        {pendingUsers.length > 0 ? (
          <div className="space-y-3">
            {pendingUsers.map((user) => (
              <div key={user.id} className="glass-panel p-3 sm:p-4">
                <div className="flex flex-col gap-3 sm:gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Users className="w-4 h-4 text-primary flex-shrink-0" />
                      <p className="font-medium text-foreground text-sm sm:text-base truncate">{user.full_name}</p>
                    </div>
                    <div className="text-xs sm:text-sm text-muted-foreground flex flex-wrap gap-x-2 gap-y-0.5">
                      <span>{user.rank}</span>
                      <span className="hidden sm:inline">•</span>
                      <span className="font-mono">{user.badge_number}</span>
                      {showDepartment && user.departmentInfo && (
                        <>
                          <span className="hidden sm:inline">•</span>
                          <span>{user.departmentInfo.short_name}</span>
                        </>
                      )}
                    </div>
                    <p className="text-[10px] sm:text-xs text-muted-foreground mt-1">
                      Registered: {new Date(user.created_at).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
                    <select
                      value={selectedRoles[user.user_id] || 'officer'}
                      onChange={(e) => setSelectedRoles(prev => ({
                        ...prev,
                        [user.user_id]: e.target.value as AppRole
                      }))}
                      className="h-11 sm:h-9 px-3 rounded-md bg-muted border border-border text-foreground text-sm flex-1 sm:flex-none"
                    >
                      {availableRoleOptions.map(option => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>

                    <Button
                      onClick={() => handleApprove(user.user_id)}
                      disabled={assignRoleMutation.isPending}
                      className="bg-success text-success-foreground hover:bg-success/90 h-11 sm:h-9"
                    >
                      {assignRoleMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <UserCheck className="w-4 h-4 mr-2" />
                          Approve
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="glass-panel p-6 sm:p-8 text-center">
            <CheckCircle2 className="w-6 h-6 sm:w-8 sm:h-8 text-success mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No pending approvals</p>
          </div>
        )}
      </div>

      {/* Approved Users */}
      <div>
        <div className="flex items-center gap-2 mb-3 sm:mb-4">
          <UserCheck className="w-4 h-4 sm:w-5 sm:h-5 text-success" />
          <h2 className="text-base sm:text-lg font-semibold text-foreground">
            Active Personnel
          </h2>
          <span className="ml-1 sm:ml-2 px-2 py-0.5 rounded-full bg-success/20 text-success text-xs font-medium">
            {approvedUsers.length}
          </span>
        </div>

        {approvedUsers.length > 0 ? (
          <>
            {/* Desktop Table - hidden on mobile */}
            <div className="glass-panel overflow-hidden hidden md:block">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Name</th>
                    {showDepartment && (
                      <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Department</th>
                    )}
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Rank</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Badge</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Role</th>
                    <th className="text-right px-4 py-3 text-sm font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {approvedUsers.map((user) => (
                    <tr key={user.id} className="border-b border-border last:border-0 hover:bg-muted/50">
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={nameEdits[user.id] ?? user.full_name}
                          onChange={(e) => setNameEdits(prev => ({ ...prev, [user.id]: e.target.value }))}
                          onBlur={() => handleNameBlur(user.id, user.full_name)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.currentTarget.blur();
                            }
                          }}
                          className="h-8 px-2 rounded-md bg-muted border border-border text-foreground text-sm font-medium w-full max-w-[180px]"
                        />
                      </td>
                      {showDepartment && (
                        <td className="px-4 py-3">
                          {departments && departments.length > 0 ? (
                            <select
                              value={user.department_id || ''}
                              onChange={(e) => {
                                transferDepartmentMutation.mutate({ 
                                  profileId: user.id, 
                                  newDepartmentId: e.target.value 
                                });
                              }}
                              className="h-8 px-2 rounded-md bg-muted border border-border text-foreground text-xs w-full max-w-[100px]"
                            >
                              {departments.map(dept => (
                                <option key={dept.id} value={dept.id}>
                                  {dept.short_name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-sm text-muted-foreground">
                              {user.departmentInfo?.short_name || 'N/A'}
                            </span>
                          )}
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <select
                          value={user.rank}
                          onChange={(e) => {
                            updateRankMutation.mutate({ 
                              profileId: user.id, 
                              newRank: e.target.value 
                            });
                          }}
                          className="h-8 px-2 rounded-md bg-muted border border-border text-foreground text-xs w-full max-w-[140px]"
                        >
                          {(user.department_id && ranksByDepartment[user.department_id]?.length > 0 
                            ? ranksByDepartment[user.department_id] 
                            : defaultRanks
                          ).map(rank => (
                            <option key={rank} value={rank}>
                              {rank}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={badgeEdits[user.id] ?? user.badge_number}
                          onChange={(e) => setBadgeEdits(prev => ({ ...prev, [user.id]: e.target.value }))}
                          onBlur={() => handleBadgeBlur(user.id, user.badge_number)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.currentTarget.blur();
                            }
                          }}
                          className="h-8 px-2 rounded-md bg-muted border border-border text-foreground text-xs font-mono w-24"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          user.role === 'system_admin'
                            ? 'bg-destructive/20 text-destructive'
                            : user.role === 'admin' 
                            ? 'bg-primary/20 text-primary' 
                            : user.role === 'lead_detective'
                            ? 'bg-warning/20 text-warning'
                            : user.role === 'detective'
                            ? 'bg-info/20 text-info'
                            : 'bg-muted text-muted-foreground'
                        }`}>
                          {user.role?.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {user.role === 'system_admin' ? (
                          <span className="text-xs text-muted-foreground italic">Protected</span>
                        ) : (
                          <div className="flex items-center justify-end gap-2">
                            <select
                              value={user.role || 'officer'}
                              onChange={(e) => {
                                updateRoleMutation.mutate({ 
                                  userId: user.user_id, 
                                  newRole: e.target.value as AppRole 
                                });
                              }}
                              className="h-8 px-2 rounded-md bg-muted border border-border text-foreground text-xs"
                            >
                              {availableRoleOptions.map(option => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => revokeAccessMutation.mutate({ userId: user.user_id })}
                              className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            >
                              Revoke
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View - visible only on mobile */}
            <div className="md:hidden space-y-3">
              {approvedUsers.map((user) => (
                <div key={user.id} className="glass-panel p-3">
                  {/* User Header */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        value={nameEdits[user.id] ?? user.full_name}
                        onChange={(e) => setNameEdits(prev => ({ ...prev, [user.id]: e.target.value }))}
                        onBlur={() => handleNameBlur(user.id, user.full_name)}
                        className="h-9 px-2 rounded-md bg-muted border border-border text-foreground text-sm font-medium w-full"
                      />
                      {showDepartment && user.departmentInfo && (
                        <p className="text-xs text-muted-foreground mt-1 px-2">
                          {user.departmentInfo.name}
                        </p>
                      )}
                    </div>
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-[10px] font-medium flex-shrink-0 ${
                      user.role === 'system_admin'
                        ? 'bg-destructive/20 text-destructive'
                        : user.role === 'admin' 
                        ? 'bg-primary/20 text-primary' 
                        : user.role === 'lead_detective'
                        ? 'bg-warning/20 text-warning'
                        : user.role === 'detective'
                        ? 'bg-info/20 text-info'
                        : 'bg-muted text-muted-foreground'
                    }`}>
                      {user.role?.replace('_', ' ')}
                    </span>
                  </div>

                  {/* Department Transfer (for system admins) */}
                  {showDepartment && departments && departments.length > 0 && (
                    <div className="mb-3">
                      <label className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1 block">Department</label>
                      <select
                        value={user.department_id || ''}
                        onChange={(e) => {
                          transferDepartmentMutation.mutate({ 
                            profileId: user.id, 
                            newDepartmentId: e.target.value 
                          });
                        }}
                        className="h-10 px-2 rounded-md bg-muted border border-border text-foreground text-xs w-full"
                      >
                        {departments.map(dept => (
                          <option key={dept.id} value={dept.id}>
                            {dept.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Rank & Badge */}
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div>
                      <label className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1 block">Rank</label>
                      <select
                        value={user.rank}
                        onChange={(e) => {
                          updateRankMutation.mutate({ 
                            profileId: user.id, 
                            newRank: e.target.value 
                          });
                        }}
                        className="h-10 px-2 rounded-md bg-muted border border-border text-foreground text-xs w-full"
                      >
                        {(user.department_id && ranksByDepartment[user.department_id]?.length > 0 
                          ? ranksByDepartment[user.department_id] 
                          : defaultRanks
                        ).map(rank => (
                          <option key={rank} value={rank}>
                            {rank}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1 block">Badge</label>
                      <input
                        type="text"
                        value={badgeEdits[user.id] ?? user.badge_number}
                        onChange={(e) => setBadgeEdits(prev => ({ ...prev, [user.id]: e.target.value }))}
                        onBlur={() => handleBadgeBlur(user.id, user.badge_number)}
                        className="h-10 px-2 rounded-md bg-muted border border-border text-foreground text-xs font-mono w-full"
                      />
                    </div>
                  </div>

                  {/* Actions */}
                  {user.role === 'system_admin' ? (
                    <div className="pt-2 border-t border-border text-center">
                      <span className="text-xs text-muted-foreground italic">Protected Account</span>
                    </div>
                  ) : (
                    <div className="flex gap-2 pt-2 border-t border-border">
                      <select
                        value={user.role || 'officer'}
                        onChange={(e) => {
                          updateRoleMutation.mutate({ 
                            userId: user.user_id, 
                            newRole: e.target.value as AppRole 
                          });
                        }}
                        className="h-10 px-2 rounded-md bg-muted border border-border text-foreground text-xs flex-1"
                      >
                        {availableRoleOptions.map(option => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => revokeAccessMutation.mutate({ userId: user.user_id })}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 h-10 px-3"
                      >
                        Revoke
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="glass-panel p-6 sm:p-8 text-center">
            <p className="text-sm text-muted-foreground">No approved users yet</p>
          </div>
        )}
      </div>
    </div>
  );
}

function DepartmentManagement({ departments }: { departments: any[] | undefined }) {
  const queryClient = useQueryClient();
  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null);
  const [editingDept, setEditingDept] = useState<any | null>(null);
  const [newRankName, setNewRankName] = useState('');
  const [isAddingDept, setIsAddingDept] = useState(false);
  const [newDept, setNewDept] = useState({ name: '', short_name: '', case_prefix: '', division: '' });
  const [uploadingLogoFor, setUploadingLogoFor] = useState<string | null>(null);

  // Upload logo mutation
  const uploadLogoMutation = useMutation({
    mutationFn: async ({ deptId, file }: { deptId: string; file: File }) => {
      setUploadingLogoFor(deptId);
      const fileExt = file.name.split('.').pop();
      const fileName = `${deptId}.${fileExt}`;
      
      // Upload to storage
      const { error: uploadError } = await supabase.storage
        .from('department-logos')
        .upload(fileName, file, { upsert: true });
      
      if (uploadError) throw uploadError;
      
      // Get public URL
      const { data: urlData } = supabase.storage
        .from('department-logos')
        .getPublicUrl(fileName);
      
      // Update department with logo URL
      const { error: updateError } = await supabase
        .from('departments')
        .update({ logo_url: urlData.publicUrl })
        .eq('id', deptId);
      
      if (updateError) throw updateError;
      
      return urlData.publicUrl;
    },
    onSuccess: (publicUrl) => {
      queryClient.invalidateQueries({ queryKey: ['admin-departments'] });
      setEditingDept((prev: any) => (prev ? { ...prev, logo_url: `${publicUrl}?t=${Date.now()}` } : prev));
      toast.success('Logo uploaded successfully');
      setUploadingLogoFor(null);
    },
    onError: (error) => {
      toast.error(`Failed to upload logo: ${error.message}`);
      setUploadingLogoFor(null);
    },
  });

  const handleLogoUpload = (deptId: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }
    
    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be less than 2MB');
      return;
    }
    
    uploadLogoMutation.mutate({ deptId, file });
  };

  // Fetch ranks for selected department
  const { data: deptRanks, isLoading: ranksLoading } = useQuery({
    queryKey: ['department-ranks', selectedDeptId],
    queryFn: async () => {
      if (!selectedDeptId) return [];
      const { data, error } = await supabase
        .from('department_ranks')
        .select('*')
        .eq('department_id', selectedDeptId)
        .order('sort_order');
      if (error) throw error;
      return data;
    },
    enabled: !!selectedDeptId,
  });

  // Create department mutation
  const createDeptMutation = useMutation({
    mutationFn: async (dept: typeof newDept) => {
      const { error } = await supabase
        .from('departments')
        .insert({
          name: dept.name,
          short_name: dept.short_name,
          case_prefix: dept.case_prefix,
          division: dept.division || null,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-departments'] });
      setIsAddingDept(false);
      setNewDept({ name: '', short_name: '', case_prefix: '', division: '' });
      toast.success('Department created successfully');
    },
    onError: (error) => toast.error(`Failed to create department: ${error.message}`),
  });

  // Update department mutation
  const updateDeptMutation = useMutation({
    mutationFn: async (dept: any) => {
      const { error } = await supabase
        .from('departments')
        .update({
          name: dept.name,
          short_name: dept.short_name,
          case_prefix: dept.case_prefix,
          division: dept.division || null,
        })
        .eq('id', dept.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-departments'] });
      setEditingDept(null);
      toast.success('Department updated successfully');
    },
    onError: (error) => toast.error(`Failed to update department: ${error.message}`),
  });

  // Add rank mutation
  const addRankMutation = useMutation({
    mutationFn: async ({ deptId, rankName }: { deptId: string; rankName: string }) => {
      const maxOrder = deptRanks?.length ? Math.max(...deptRanks.map(r => r.sort_order || 0)) : 0;
      const { error } = await supabase
        .from('department_ranks')
        .insert({
          department_id: deptId,
          rank_name: rankName,
          sort_order: maxOrder + 1,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['department-ranks', selectedDeptId] });
      setNewRankName('');
      toast.success('Rank added successfully');
    },
    onError: (error) => toast.error(`Failed to add rank: ${error.message}`),
  });

  // Delete rank mutation
  const deleteRankMutation = useMutation({
    mutationFn: async (rankId: string) => {
      const { error } = await supabase
        .from('department_ranks')
        .delete()
        .eq('id', rankId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['department-ranks', selectedDeptId] });
      toast.success('Rank deleted');
    },
    onError: (error) => toast.error(`Failed to delete rank: ${error.message}`),
  });

  // Update rank order mutation
  const updateRankOrderMutation = useMutation({
    mutationFn: async ({ rankId, newOrder }: { rankId: string; newOrder: number }) => {
      const { error } = await supabase
        .from('department_ranks')
        .update({ sort_order: newOrder })
        .eq('id', rankId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['department-ranks', selectedDeptId] });
    },
    onError: (error) => toast.error(`Failed to reorder rank: ${error.message}`),
  });

  const moveRank = (rankId: string, direction: 'up' | 'down') => {
    if (!deptRanks) return;
    const idx = deptRanks.findIndex(r => r.id === rankId);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= deptRanks.length) return;
    
    const currentOrder = deptRanks[idx].sort_order || idx;
    const swapOrder = deptRanks[swapIdx].sort_order || swapIdx;
    
    updateRankOrderMutation.mutate({ rankId: deptRanks[idx].id, newOrder: swapOrder });
    updateRankOrderMutation.mutate({ rankId: deptRanks[swapIdx].id, newOrder: currentOrder });
  };

  if (!departments) {
    return (
      <div className="glass-panel p-8 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  const selectedDept = departments.find(d => d.id === selectedDeptId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <Building2 className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold text-foreground">Departments</h2>
          <span className="ml-2 px-2 py-0.5 rounded-full bg-primary/20 text-primary text-xs font-medium">
            {departments.length}
          </span>
        </div>
        <Button
          onClick={() => setIsAddingDept(true)}
          size="sm"
          className="gap-2"
        >
          <Plus className="w-4 h-4" />
          Add Department
        </Button>
      </div>

      {/* Add Department Form */}
      {isAddingDept && (
        <div className="glass-panel p-4 space-y-4">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <Plus className="w-4 h-4" />
            New Department
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs text-muted-foreground">Name *</label>
              <input
                type="text"
                value={newDept.name}
                onChange={(e) => setNewDept({ ...newDept, name: e.target.value })}
                placeholder="San Andreas State Police"
                className="w-full mt-1 h-9 px-3 rounded-md bg-muted border border-border text-foreground text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Short Name *</label>
              <input
                type="text"
                value={newDept.short_name}
                onChange={(e) => setNewDept({ ...newDept, short_name: e.target.value })}
                placeholder="SASP"
                className="w-full mt-1 h-9 px-3 rounded-md bg-muted border border-border text-foreground text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Case Prefix *</label>
              <input
                type="text"
                value={newDept.case_prefix}
                onChange={(e) => setNewDept({ ...newDept, case_prefix: e.target.value })}
                placeholder="SASP"
                className="w-full mt-1 h-9 px-3 rounded-md bg-muted border border-border text-foreground text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Division</label>
              <input
                type="text"
                value={newDept.division}
                onChange={(e) => setNewDept({ ...newDept, division: e.target.value })}
                placeholder="Criminal Investigation Division"
                className="w-full mt-1 h-9 px-3 rounded-md bg-muted border border-border text-foreground text-sm"
              />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="ghost" size="sm" onClick={() => setIsAddingDept(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => createDeptMutation.mutate(newDept)}
              disabled={!newDept.name || !newDept.short_name || !newDept.case_prefix || createDeptMutation.isPending}
            >
              {createDeptMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create'}
            </Button>
          </div>
        </div>
      )}

      {/* Departments Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {departments.map((dept) => (
          <div 
            key={dept.id} 
            className={`glass-panel p-4 cursor-pointer transition-all hover:ring-2 hover:ring-primary/50 ${
              selectedDeptId === dept.id ? 'ring-2 ring-primary' : ''
            }`}
            onClick={() => setSelectedDeptId(selectedDeptId === dept.id ? null : dept.id)}
          >
            {editingDept?.id === dept.id ? (
              <div className="space-y-3" onClick={(e) => e.stopPropagation()}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs text-muted-foreground">Name</label>
                    <input
                      type="text"
                      value={editingDept.name}
                      onChange={(e) => setEditingDept({ ...editingDept, name: e.target.value })}
                      className="w-full mt-1 h-8 px-2 rounded-md bg-muted border border-border text-foreground text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Short Name</label>
                    <input
                      type="text"
                      value={editingDept.short_name}
                      onChange={(e) => setEditingDept({ ...editingDept, short_name: e.target.value })}
                      className="w-full mt-1 h-8 px-2 rounded-md bg-muted border border-border text-foreground text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Case Prefix</label>
                    <input
                      type="text"
                      value={editingDept.case_prefix}
                      onChange={(e) => setEditingDept({ ...editingDept, case_prefix: e.target.value })}
                      className="w-full mt-1 h-8 px-2 rounded-md bg-muted border border-border text-foreground text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Division</label>
                    <input
                      type="text"
                      value={editingDept.division || ''}
                      onChange={(e) => setEditingDept({ ...editingDept, division: e.target.value })}
                      className="w-full mt-1 h-8 px-2 rounded-md bg-muted border border-border text-foreground text-sm"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {editingDept.logo_url ? (
                    <img
                      src={editingDept.logo_url}
                      alt={`${editingDept.name} logo`}
                      className="w-12 h-12 rounded-lg object-contain bg-muted flex-shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Building2 className="w-6 h-6 text-primary" />
                    </div>
                  )}
                  <label className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-border bg-muted text-sm cursor-pointer hover:bg-muted/70">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleLogoUpload(editingDept.id, e)}
                      disabled={uploadingLogoFor === editingDept.id}
                    />
                    {uploadingLogoFor === editingDept.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    {editingDept.logo_url ? 'Replace logo' : 'Upload logo'}
                  </label>
                </div>
                <div className="flex gap-2 justify-end">
                  <Button variant="ghost" size="sm" onClick={() => setEditingDept(null)}>
                    Cancel
                  </Button>
                  <Button 
                    size="sm" 
                    onClick={() => updateDeptMutation.mutate(editingDept)}
                    disabled={updateDeptMutation.isPending}
                  >
                    {updateDeptMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <div className="relative group/logo">
                  {dept.logo_url ? (
                    <img 
                      src={dept.logo_url} 
                      alt={`${dept.name} logo`}
                      className="w-12 h-12 rounded-lg object-contain bg-muted flex-shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Building2 className="w-6 h-6 text-primary" />
                    </div>
                  )}
                  <label 
                    className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-lg opacity-0 group-hover/logo:opacity-100 transition-opacity cursor-pointer"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleLogoUpload(dept.id, e)}
                      disabled={uploadingLogoFor === dept.id}
                    />
                    {uploadingLogoFor === dept.id ? (
                      <Loader2 className="w-5 h-5 animate-spin text-white" />
                    ) : (
                      <Upload className="w-5 h-5 text-white" />
                    )}
                  </label>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-foreground">{dept.name}</h3>
                      {dept.division && (
                        <p className="text-sm text-muted-foreground">{dept.division}</p>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingDept({ ...dept });
                      }}
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="px-2 py-0.5 rounded bg-muted text-xs font-mono">
                      {dept.short_name}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-muted text-xs font-mono">
                      {dept.case_prefix}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Department Details / Ranks Management */}
      {selectedDeptId && selectedDept && (
        <div className="glass-panel p-4 space-y-4">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Settings className="w-5 h-5 text-primary" />
            <h3 className="font-semibold text-foreground">{selectedDept.name} - Ranks</h3>
          </div>

          {ranksLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Add Rank Form */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newRankName}
                  onChange={(e) => setNewRankName(e.target.value)}
                  placeholder="Enter new rank name..."
                  className="flex-1 h-9 px-3 rounded-md bg-muted border border-border text-foreground text-sm"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newRankName.trim()) {
                      addRankMutation.mutate({ deptId: selectedDeptId, rankName: newRankName.trim() });
                    }
                  }}
                />
                <Button
                  size="sm"
                  onClick={() => {
                    if (newRankName.trim()) {
                      addRankMutation.mutate({ deptId: selectedDeptId, rankName: newRankName.trim() });
                    }
                  }}
                  disabled={!newRankName.trim() || addRankMutation.isPending}
                >
                  {addRankMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                </Button>
              </div>

              {/* Ranks List */}
              {deptRanks && deptRanks.length > 0 ? (
                <div className="space-y-2">
                  {deptRanks.map((rank, idx) => (
                    <div 
                      key={rank.id} 
                      className="flex items-center gap-2 p-2 rounded-md bg-muted/50 group"
                    >
                      <div className="flex flex-col gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5"
                          disabled={idx === 0}
                          onClick={() => moveRank(rank.id, 'up')}
                        >
                          <ChevronUp className="w-3 h-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5"
                          disabled={idx === deptRanks.length - 1}
                          onClick={() => moveRank(rank.id, 'down')}
                        >
                          <ChevronDown className="w-3 h-3" />
                        </Button>
                      </div>
                      <span className="text-sm text-muted-foreground w-6">{idx + 1}.</span>
                      <span className="flex-1 text-foreground">{rank.rank_name}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 opacity-0 group-hover:opacity-100 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => deleteRankMutation.mutate(rank.id)}
                        disabled={deleteRankMutation.isPending}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No ranks configured for this department. Add ranks above.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default AdminPanel;