import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StateBadge } from '@/components/ui/status-badges';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Article, ArticleState } from '@/types/database';
import { useToast } from '@/hooks/use-toast';
import { logAuditEvent } from '@/lib/audit';
import { 
  PenTool, FileText, Clock, CheckCircle, XCircle, Globe, Trash2, Edit, MoreVertical 
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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

export default function MyArticles() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data: articles = [], isLoading } = useQuery({
    queryKey: ['my-articles', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from('articles')
        .select('*, article_signatures(*)')
        .eq('author_id', user.id)
        .order('updated_at', { ascending: false });
      
      if (error) throw error;
      return data as (Article & { article_signatures: { signature_type: string }[] })[];
    },
    enabled: !!user,
  });

  const deleteMutation = useMutation({
    mutationFn: async (articleId: string) => {
      const { error } = await supabase
        .from('articles')
        .delete()
        .eq('id', articleId);
      if (error) throw error;
      return articleId;
    },
    onSuccess: async (articleId) => {
      await logAuditEvent('article_delete', 'article', articleId);
      queryClient.invalidateQueries({ queryKey: ['my-articles'] });
      toast({ title: 'Article Deleted', description: 'The draft has been deleted.' });
      setDeleteId(null);
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const filterByState = (state: ArticleState | ArticleState[]) => {
    const states = Array.isArray(state) ? state : [state];
    return articles.filter(a => states.includes(a.workflow_state));
  };

  const drafts = filterByState(['draft', 'rejected']);
  const pending = filterByState('pending_review');
  const approved = filterByState('approved');
  const published = filterByState('published');

  const getStateIcon = (state: ArticleState) => {
    switch (state) {
      case 'draft': return FileText;
      case 'pending_review': return Clock;
      case 'approved': return CheckCircle;
      case 'rejected': return XCircle;
      case 'published': return Globe;
    }
  };

  const ArticleCard = ({ article }: { article: Article & { article_signatures: { signature_type: string }[] } }) => {
    const Icon = getStateIcon(article.workflow_state);
    const canEdit = article.workflow_state === 'draft' || article.workflow_state === 'rejected';
    const canDelete = article.workflow_state === 'draft';

    return (
      <Card className="hover:shadow-md transition-shadow">
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <StateBadge state={article.workflow_state} />
                <span className="text-xs text-muted-foreground capitalize">{article.category}</span>
              </div>
              <CardTitle className="font-serif text-lg line-clamp-2">{article.title}</CardTitle>
            </div>
            {(canEdit || canDelete) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {canEdit && (
                    <DropdownMenuItem asChild>
                      <Link to={`/dashboard/articles/${article.id}/edit`}>
                        <Edit className="h-4 w-4 mr-2" />
                        Edit
                      </Link>
                    </DropdownMenuItem>
                  )}
                  {canDelete && (
                    <DropdownMenuItem 
                      className="text-destructive" 
                      onClick={() => setDeleteId(article.id)}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
            {article.summary || article.content.substring(0, 150)}...
          </p>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Updated {new Date(article.updated_at).toLocaleDateString()}</span>
            {article.article_signatures?.length > 0 && (
              <span className="verified-badge">
                <CheckCircle className="h-3 w-3" />
                Signed
              </span>
            )}
          </div>
          {article.workflow_state === 'rejected' && article.rejection_reason && (
            <div className="mt-3 p-2 bg-destructive/10 rounded text-sm text-destructive">
              <strong>Rejection Reason:</strong> {article.rejection_reason}
            </div>
          )}
        </CardContent>
      </Card>
    );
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

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-serif font-bold">My Articles</h1>
            <p className="text-muted-foreground">Manage your articles and track their status</p>
          </div>
          <Button asChild>
            <Link to="/dashboard/articles/new">
              <PenTool className="h-4 w-4 mr-2" />
              Write New Article
            </Link>
          </Button>
        </div>

        <Tabs defaultValue="drafts">
          <TabsList>
            <TabsTrigger value="drafts" className="gap-2">
              <FileText className="h-4 w-4" />
              Drafts ({drafts.length})
            </TabsTrigger>
            <TabsTrigger value="pending" className="gap-2">
              <Clock className="h-4 w-4" />
              Pending ({pending.length})
            </TabsTrigger>
            <TabsTrigger value="approved" className="gap-2">
              <CheckCircle className="h-4 w-4" />
              Approved ({approved.length})
            </TabsTrigger>
            <TabsTrigger value="published" className="gap-2">
              <Globe className="h-4 w-4" />
              Published ({published.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="drafts" className="mt-6">
            {drafts.length === 0 ? (
              <Card className="p-8 text-center">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="font-semibold mb-2">No Drafts</h3>
                <p className="text-muted-foreground mb-4">Start writing your first article</p>
                <Button asChild>
                  <Link to="/dashboard/articles/new">
                    <PenTool className="h-4 w-4 mr-2" />
                    Write Article
                  </Link>
                </Button>
              </Card>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {drafts.map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="pending" className="mt-6">
            {pending.length === 0 ? (
              <Card className="p-8 text-center">
                <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="font-semibold mb-2">No Pending Articles</h3>
                <p className="text-muted-foreground">Articles awaiting review will appear here</p>
              </Card>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pending.map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="approved" className="mt-6">
            {approved.length === 0 ? (
              <Card className="p-8 text-center">
                <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="font-semibold mb-2">No Approved Articles</h3>
                <p className="text-muted-foreground">Approved articles awaiting publication</p>
              </Card>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {approved.map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="published" className="mt-6">
            {published.length === 0 ? (
              <Card className="p-8 text-center">
                <Globe className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="font-semibold mb-2">No Published Articles</h3>
                <p className="text-muted-foreground">Your published articles will appear here</p>
              </Card>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {published.map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Draft?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. The draft will be permanently deleted.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => deleteId && deleteMutation.mutate(deleteId)}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}