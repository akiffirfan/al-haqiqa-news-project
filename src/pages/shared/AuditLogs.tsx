import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { AuditLog, Profile, AuditAction } from '@/types/database';
import { Shield, Search, Calendar, User, FileText, Filter } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';

type AuditLogWithUser = AuditLog & { profiles: Profile | null };

const ACTION_LABELS: Record<AuditAction, { label: string; color: string }> = {
  login: { label: 'Login', color: 'bg-blue-100 text-blue-800' },
  logout: { label: 'Logout', color: 'bg-gray-100 text-gray-800' },
  signup: { label: 'Signup', color: 'bg-green-100 text-green-800' },
  article_create: { label: 'Article Created', color: 'bg-emerald-100 text-emerald-800' },
  article_update: { label: 'Article Updated', color: 'bg-yellow-100 text-yellow-800' },
  article_delete: { label: 'Article Deleted', color: 'bg-red-100 text-red-800' },
  article_submit: { label: 'Article Submitted', color: 'bg-purple-100 text-purple-800' },
  article_approve: { label: 'Article Approved', color: 'bg-green-100 text-green-800' },
  article_reject: { label: 'Article Rejected', color: 'bg-orange-100 text-orange-800' },
  article_publish: { label: 'Article Published', color: 'bg-blue-100 text-blue-800' },
  user_create: { label: 'User Created', color: 'bg-cyan-100 text-cyan-800' },
  user_update: { label: 'User Updated', color: 'bg-indigo-100 text-indigo-800' },
  user_delete: { label: 'User Deleted', color: 'bg-red-100 text-red-800' },
  role_change: { label: 'Role Changed', color: 'bg-pink-100 text-pink-800' },
  security_event: { label: 'Security Event', color: 'bg-red-100 text-red-800' },
};

export default function AuditLogs() {
  const { role } = useAuth();
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);
      
      if (error) throw error;
      return data as unknown as AuditLogWithUser[];
    },
  });

  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.profiles?.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      log.action.toLowerCase().includes(search.toLowerCase()) ||
      JSON.stringify(log.details || {}).toLowerCase().includes(search.toLowerCase());
    
    const matchesAction = actionFilter === 'all' || log.action === actionFilter;
    
    return matchesSearch && matchesAction;
  });

  // Get unique actions for filter
  const availableActions = Array.from(new Set(logs.map(l => l.action)));

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="text-3xl font-serif font-bold flex items-center gap-2">
            <Shield className="h-8 w-8" />
            Audit Logs
          </h1>
          <p className="text-muted-foreground">
            {role === 'administrator' 
              ? 'Complete system audit trail - all actions logged' 
              : 'Editorial audit trail - article-related actions'}
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Total Events</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{logs.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Today</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {logs.filter(l => new Date(l.created_at).toDateString() === new Date().toDateString()).length}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Article Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {logs.filter(l => l.action.startsWith('article_')).length}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">User Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {logs.filter(l => l.action.startsWith('user_') || l.action === 'role_change').length}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search logs..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger className="w-[200px]">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue placeholder="Filter by action" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              {availableActions.map((action) => (
                <SelectItem key={action} value={action}>
                  {ACTION_LABELS[action]?.label || action}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Logs List */}
        {filteredLogs.length === 0 ? (
          <Card className="p-8 text-center">
            <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="font-semibold mb-2">No Logs Found</h3>
            <p className="text-muted-foreground">No audit logs match your search criteria.</p>
          </Card>
        ) : (
          <div className="space-y-2">
            {filteredLogs.map((log) => {
              const actionConfig = ACTION_LABELS[log.action] || { label: log.action, color: 'bg-gray-100 text-gray-800' };
              
              return (
                <Card key={log.id} className="hover:shadow-sm transition-shadow">
                  <CardContent className="flex items-center gap-4 p-4">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={log.profiles?.avatar_url || undefined} />
                      <AvatarFallback>
                        {log.profiles?.full_name?.charAt(0) || 'S'}
                      </AvatarFallback>
                    </Avatar>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium">
                          {log.profiles?.full_name || 'System'}
                        </span>
                        <Badge variant="secondary" className={actionConfig.color}>
                          {actionConfig.label}
                        </Badge>
                        {log.resource_type && (
                          <span className="text-sm text-muted-foreground flex items-center gap-1">
                            <FileText className="h-3 w-3" />
                            {log.resource_type}
                          </span>
                        )}
                      </div>
                      {log.details && (
                        <p className="text-sm text-muted-foreground mt-1 truncate">
                          {typeof log.details === 'object' 
                            ? Object.entries(log.details).map(([k, v]) => `${k}: ${v}`).join(', ')
                            : String(log.details)}
                        </p>
                      )}
                    </div>
                    
                    <div className="text-right text-sm text-muted-foreground whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(log.created_at).toLocaleDateString()}
                      </div>
                      <div>{new Date(log.created_at).toLocaleTimeString()}</div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}