import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { RoleBadge } from '@/components/ui/status-badges';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Profile, UserRole, AppRole } from '@/types/database';
import { useToast } from '@/hooks/use-toast';
import { logAuditEvent } from '@/lib/audit';
import { Users, UserCheck, UserX, Calendar, Search, Shield } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

type UserWithRole = Profile & { user_roles: UserRole[] };

export default function UserManagement() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleChangeUser, setRoleChangeUser] = useState<{ id: string; currentRole: AppRole; newRole: AppRole } | null>(null);
  const [toggleUser, setToggleUser] = useState<{ id: string; isActive: boolean } | null>(null);

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['all-users'],
    queryFn: async () => {
      const { data: profiles, error: pError } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (pError) throw pError;
      
      const { data: roles } = await supabase.from('user_roles').select('*');
      
      return (profiles || []).map(p => ({ ...p, user_roles: (roles || []).filter(r => r.user_id === p.id) })) as UserWithRole[];
    },
  });

  const changeRoleMutation = useMutation({
    mutationFn: async ({ userId, newRole }: { userId: string; newRole: AppRole }) => {
      // First deactivate current role
      await supabase
        .from('user_roles')
        .update({ is_active: false })
        .eq('user_id', userId);

      // Check if new role exists
      const { data: existingRole } = await supabase
        .from('user_roles')
        .select('*')
        .eq('user_id', userId)
        .eq('role', newRole)
        .maybeSingle();

      if (existingRole) {
        // Reactivate existing role
        const { error } = await supabase
          .from('user_roles')
          .update({ is_active: true, assigned_by: user?.id })
          .eq('id', existingRole.id);
        if (error) throw error;
      } else {
        // Create new role
        const { error } = await supabase
          .from('user_roles')
          .insert([{ user_id: userId, role: newRole, assigned_by: user?.id }]);
        if (error) throw error;
      }

      return { userId, newRole };
    },
    onSuccess: async ({ userId, newRole }) => {
      await logAuditEvent('role_change', 'user', userId, { new_role: newRole } as Record<string, string>);
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
      toast({ title: 'Role Changed', description: `User role has been changed to ${newRole}.` });
      setRoleChangeUser(null);
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ userId, isActive }: { userId: string; isActive: boolean }) => {
      const { error } = await supabase
        .from('user_roles')
        .update({ is_active: !isActive })
        .eq('user_id', userId)
        .eq('is_active', isActive);

      if (error) throw error;
      return { userId, newStatus: !isActive };
    },
    onSuccess: async ({ userId, newStatus }) => {
      await logAuditEvent('user_update', 'user', userId, { action: newStatus ? 'activated' : 'deactivated' } as Record<string, string>);
      queryClient.invalidateQueries({ queryKey: ['all-users'] });
      toast({ 
        title: newStatus ? 'User Activated' : 'User Deactivated',
        description: `The user account has been ${newStatus ? 'activated' : 'deactivated'}.`
      });
      setToggleUser(null);
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const filteredUsers = users.filter(u => 
    u.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    u.id.toLowerCase().includes(search.toLowerCase())
  );

  const getUserRole = (userItem: UserWithRole): AppRole | null => {
    const activeRole = userItem.user_roles?.find(r => r.is_active);
    return activeRole?.role || null;
  };

  const isUserActive = (userItem: UserWithRole): boolean => {
    return userItem.user_roles?.some(r => r.is_active) || false;
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  const roleCount = {
    journalist: users.filter(u => getUserRole(u) === 'journalist').length,
    editor: users.filter(u => getUserRole(u) === 'editor').length,
    administrator: users.filter(u => getUserRole(u) === 'administrator').length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="text-3xl font-serif font-bold">User Management</h1>
          <p className="text-muted-foreground">Manage all users and their roles</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{users.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Journalists</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-role-journalist">{roleCount.journalist}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Editors</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-role-editor">{roleCount.editor}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Administrators</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-role-admin">{roleCount.administrator}</div>
            </CardContent>
          </Card>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Users List */}
        <div className="grid gap-4">
          {filteredUsers.map((userItem) => {
            const role = getUserRole(userItem);
            const isActive = isUserActive(userItem);
            const isCurrentUser = userItem.id === user?.id;

            return (
              <Card key={userItem.id} className={`${!isActive ? 'opacity-60' : ''}`}>
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-4">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={userItem.avatar_url || undefined} />
                      <AvatarFallback>
                        {userItem.full_name?.charAt(0) || 'U'}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{userItem.full_name || 'Unnamed User'}</h3>
                        {role && <RoleBadge role={role} />}
                        {!isActive && (
                          <span className="text-xs bg-muted px-2 py-0.5 rounded">Inactive</span>
                        )}
                        {isCurrentUser && (
                          <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">You</span>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          Joined {new Date(userItem.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  {!isCurrentUser && (
                    <div className="flex items-center gap-2">
                      <Select
                        value={role || ''}
                        onValueChange={(newRole) => {
                          if (role && newRole !== role) {
                            setRoleChangeUser({ id: userItem.id, currentRole: role, newRole: newRole as AppRole });
                          }
                        }}
                      >
                        <SelectTrigger className="w-[140px]">
                          <SelectValue placeholder="Change role" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="journalist">Journalist</SelectItem>
                          <SelectItem value="editor">Editor</SelectItem>
                          <SelectItem value="administrator">Administrator</SelectItem>
                        </SelectContent>
                      </Select>
                      
                      <Button
                        variant={isActive ? 'outline' : 'default'}
                        size="sm"
                        onClick={() => setToggleUser({ id: userItem.id, isActive })}
                      >
                        {isActive ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Role Change Confirmation */}
        <AlertDialog open={!!roleChangeUser} onOpenChange={() => setRoleChangeUser(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Change User Role?
              </AlertDialogTitle>
              <AlertDialogDescription>
                This will change the user's role from <strong>{roleChangeUser?.currentRole}</strong> to <strong>{roleChangeUser?.newRole}</strong>.
                This action will be logged in the audit trail.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => roleChangeUser && changeRoleMutation.mutate({ userId: roleChangeUser.id, newRole: roleChangeUser.newRole })}
              >
                Change Role
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Toggle Confirmation */}
        <AlertDialog open={!!toggleUser} onOpenChange={() => setToggleUser(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {toggleUser?.isActive ? 'Deactivate User?' : 'Activate User?'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {toggleUser?.isActive 
                  ? 'This user will no longer be able to access the platform.'
                  : 'This user will regain access to the platform.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => toggleUser && toggleActiveMutation.mutate({ userId: toggleUser.id, isActive: toggleUser.isActive })}
              >
                {toggleUser?.isActive ? 'Deactivate' : 'Activate'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}