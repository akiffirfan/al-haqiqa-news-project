import { useAuth } from '@/contexts/AuthContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RoleBadge } from '@/components/ui/status-badges';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { 
  FileText, 
  Clock, 
  CheckCircle, 
  Users, 
  Shield,
  PenTool,
  ClipboardList,
  Settings,
  TrendingUp
} from 'lucide-react';

export default function Dashboard() {
  const { profile, role } = useAuth();

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-serif font-bold">
              Welcome, {profile?.full_name || 'User'}
            </h1>
            <p className="text-muted-foreground mt-1">
              {role && <RoleBadge role={role} />}
            </p>
          </div>
          {role === 'journalist' && (
            <Button asChild>
              <Link to="/dashboard/articles/new">
                <PenTool className="h-4 w-4 mr-2" />
                Write Article
              </Link>
            </Button>
          )}
        </div>

        {/* Role-specific Dashboard Content */}
        {role === 'journalist' && <JournalistDashboard />}
        {role === 'editor' && <EditorDashboard />}
        {role === 'administrator' && <AdminDashboard />}
      </div>
    </DashboardLayout>
  );
}

function JournalistDashboard() {
  const { user } = useAuth();

  const { data: articles = [] } = useQuery({
    queryKey: ['journalist-articles', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('articles')
        .select('id, workflow_state')
        .eq('author_id', user!.id);
      
      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
  });

  const draftsCount = articles.filter(a => a.workflow_state === 'draft' || a.workflow_state === 'rejected').length;
  const pendingCount = articles.filter(a => a.workflow_state === 'pending_review').length;
  const publishedCount = articles.filter(a => a.workflow_state === 'published').length;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">My Drafts</CardTitle>
          <FileText className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{draftsCount}</div>
          <p className="text-xs text-muted-foreground">Articles in progress</p>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Pending Review</CardTitle>
          <Clock className="h-4 w-4 text-warning" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{pendingCount}</div>
          <p className="text-xs text-muted-foreground">Awaiting editor approval</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Published</CardTitle>
          <CheckCircle className="h-4 w-4 text-success" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{publishedCount}</div>
          <p className="text-xs text-muted-foreground">Live on the portal</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Articles</CardTitle>
          <TrendingUp className="h-4 w-4 text-primary" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{articles.length}</div>
          <p className="text-xs text-muted-foreground">All your articles</p>
        </CardContent>
      </Card>

      <Card className="md:col-span-2 lg:col-span-4">
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Get started with your journalism work</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/dashboard/articles/new">
              <PenTool className="h-4 w-4 mr-2" />
              Write New Article
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/dashboard/articles">
              <FileText className="h-4 w-4 mr-2" />
              View My Articles
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function EditorDashboard() {
  const { data: articles = [] } = useQuery({
    queryKey: ['editor-articles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('articles')
        .select('id, workflow_state, approved_at, published_at');
      
      if (error) throw error;
      return data || [];
    },
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  weekAgo.setHours(0, 0, 0, 0);

  const reviewQueueCount = articles.filter(a => a.workflow_state === 'pending_review').length;
  const approvedTodayCount = articles.filter(a => {
    if (!a.approved_at) return false;
    const approvedDate = new Date(a.approved_at);
    return approvedDate >= today;
  }).length;
  const publishedThisWeekCount = articles.filter(a => {
    if (!a.published_at) return false;
    const publishedDate = new Date(a.published_at);
    return publishedDate >= weekAgo;
  }).length;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Review Queue</CardTitle>
          <ClipboardList className="h-4 w-4 text-warning" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{reviewQueueCount}</div>
          <p className="text-xs text-muted-foreground">Articles awaiting review</p>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Approved Today</CardTitle>
          <CheckCircle className="h-4 w-4 text-success" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{approvedTodayCount}</div>
          <p className="text-xs text-muted-foreground">Articles approved</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Published This Week</CardTitle>
          <TrendingUp className="h-4 w-4 text-success" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{publishedThisWeekCount}</div>
          <p className="text-xs text-muted-foreground">Articles published</p>
        </CardContent>
      </Card>

      <Card className="md:col-span-2 lg:col-span-3">
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Manage content</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/dashboard/review">
              <ClipboardList className="h-4 w-4 mr-2" />
              Review Articles
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function AdminDashboard() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card className="md:col-span-2 lg:col-span-4">
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>System administration</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/dashboard/users">
              <Users className="h-4 w-4 mr-2" />
              Manage Users
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/dashboard/settings">
              <Settings className="h-4 w-4 mr-2" />
              System Settings
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}