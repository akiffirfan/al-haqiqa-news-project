import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { StateBadge, VerifiedBadge } from '@/components/ui/status-badges';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Article, Profile } from '@/types/database';
import { useToast } from '@/hooks/use-toast';
import { logAuditEvent } from '@/lib/audit';
import { 
  ClipboardList, CheckCircle, XCircle, Globe, User, Calendar, FileSignature, Eye, History, Trash2
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { formatSignatureForDisplay, generateSignatureHash } from '@/lib/signatures';

type ArticleWithAuthor = Article & { 
  profiles: Profile;
  article_signatures: { signature_type: string; signature_hash: string; user_id: string }[];
};

export default function ReviewQueue() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedArticle, setSelectedArticle] = useState<ArticleWithAuthor | null>(null);
  const [viewMode, setViewMode] = useState<'review' | 'reject' | 'view' | 'delete' | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const { data: articles = [], isLoading } = useQuery({
    queryKey: ['review-queue'],
    queryFn: async () => {
      const { data: articlesData, error: articlesError } = await supabase
        .from('articles')
        .select('*, article_signatures(*)')
        .in('workflow_state', ['pending_review', 'approved'])
        .order('submitted_at', { ascending: true });
      
      if (articlesError) throw articlesError;
      if (!articlesData || articlesData.length === 0) return [];

      // Fetch profiles for all authors
      const authorIds = [...new Set(articlesData.map(a => a.author_id))];
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url')
        .in('id', authorIds);

      const profilesMap = new Map(profilesData?.map(p => [p.id, p]) || []);
      
      return articlesData.map(article => ({
        ...article,
        profiles: profilesMap.get(article.author_id) || null
      })) as unknown as ArticleWithAuthor[];
    },
  });

  const { data: historyArticles = [], isLoading: historyLoading } = useQuery({
    queryKey: ['article-history'],
    queryFn: async () => {
      const { data: articlesData, error: articlesError } = await supabase
        .from('articles')
        .select('*, article_signatures(*)')
        .in('workflow_state', ['approved', 'published'])
        .order('published_at', { ascending: false, nullsFirst: false });
      
      if (articlesError) throw articlesError;
      if (!articlesData || articlesData.length === 0) return [];

      // Fetch profiles for all authors
      const authorIds = [...new Set(articlesData.map(a => a.author_id))];
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url')
        .in('id', authorIds);

      const profilesMap = new Map(profilesData?.map(p => [p.id, p]) || []);
      
      return articlesData.map(article => ({
        ...article,
        profiles: profilesMap.get(article.author_id) || null
      })) as unknown as ArticleWithAuthor[];
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (article: ArticleWithAuthor) => {
      if (!user) throw new Error('Not authenticated');

      // Update article state
      const { error: updateError } = await supabase
        .from('articles')
        .update({ 
          workflow_state: 'approved',
          approved_at: new Date().toISOString(),
          approved_by: user.id
        })
        .eq('id', article.id);

      if (updateError) throw updateError;

      // Add approval signature using secure hash
      const signatureHash = await generateSignatureHash(article.id, user!.id, new Date().toISOString());
      
      const { error: sigError } = await supabase
        .from('article_signatures')
        .insert([{
          article_id: article.id,
          user_id: user.id,
          signature_type: 'approval',
          signature_hash: signatureHash
        }]);

      if (sigError) throw sigError;

      return { article, signatureHash };
    },
    onSuccess: async ({ article, signatureHash }) => {
      await logAuditEvent('article_approve', 'article', article.id, { title: article.title, signature: signatureHash } as Record<string, string>);
      queryClient.invalidateQueries({ queryKey: ['review-queue'] });
      toast({ title: 'Article Approved', description: 'Your approval signature has been added.' });
      setSelectedArticle(null);
      setViewMode(null);
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ article, reason }: { article: ArticleWithAuthor; reason: string }) => {
      const { error } = await supabase
        .from('articles')
        .update({ 
          workflow_state: 'rejected',
          rejection_reason: reason
        })
        .eq('id', article.id);

      if (error) throw error;
      return article;
    },
    onSuccess: async (article) => {
      await logAuditEvent('article_reject', 'article', article.id, { title: article.title, reason: rejectionReason } as Record<string, string>);
      queryClient.invalidateQueries({ queryKey: ['review-queue'] });
      toast({ title: 'Article Rejected', description: 'The article has been sent back for revision.' });
      setSelectedArticle(null);
      setViewMode(null);
      setRejectionReason('');
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const publishMutation = useMutation({
    mutationFn: async (article: ArticleWithAuthor) => {
      const { error } = await supabase
        .from('articles')
        .update({ 
          workflow_state: 'published',
          published_at: new Date().toISOString()
        })
        .eq('id', article.id);

      if (error) throw error;
      return article;
    },
    onSuccess: async (article) => {
      await logAuditEvent('article_publish', 'article', article.id, { title: article.title } as Record<string, string>);
      queryClient.invalidateQueries({ queryKey: ['review-queue'] });
      queryClient.invalidateQueries({ queryKey: ['article-history'] });
      toast({ title: 'Article Published!', description: 'The article is now live on the portal.' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (article: ArticleWithAuthor) => {
      const { error } = await supabase
        .from('articles')
        .delete()
        .eq('id', article.id);

      if (error) throw error;
      return article;
    },
    onSuccess: async (article) => {
      await logAuditEvent('article_delete', 'article', article.id, { title: article.title } as Record<string, string>);
      queryClient.invalidateQueries({ queryKey: ['article-history'] });
      queryClient.invalidateQueries({ queryKey: ['review-queue'] });
      toast({ title: 'Article Deleted', description: 'The published article has been removed.' });
      setSelectedArticle(null);
      setViewMode(null);
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const pendingReview = articles.filter(a => a.workflow_state === 'pending_review');
  const approved = articles.filter(a => a.workflow_state === 'approved');
  const publishedHistory = historyArticles.filter(a => a.workflow_state === 'published');

  const getSubmissionSignature = (article: ArticleWithAuthor) => {
    return article.article_signatures?.find(s => s.signature_type === 'submission');
  };

  const getApprovalSignature = (article: ArticleWithAuthor) => {
    return article.article_signatures?.find(s => s.signature_type === 'approval');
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
        <div>
          <h1 className="text-3xl font-serif font-bold">Review Queue</h1>
          <p className="text-muted-foreground">Review and approve submitted articles</p>
        </div>

        {/* Pending Review Section */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-warning" />
            Pending Review ({pendingReview.length})
          </h2>
          
          {pendingReview.length === 0 ? (
            <Card className="p-8 text-center">
              <ClipboardList className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="font-semibold mb-2">No Articles Pending</h3>
              <p className="text-muted-foreground">All caught up! Check back later.</p>
            </Card>
          ) : (
            <div className="grid gap-4">
              {pendingReview.map((article) => {
                const subSig = getSubmissionSignature(article);
                return (
                  <Card key={article.id} className="hover:shadow-md transition-shadow">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <StateBadge state={article.workflow_state} />
                            <span className="text-xs text-muted-foreground capitalize">{article.category}</span>
                          </div>
                          <CardTitle className="font-serif text-xl">{article.title}</CardTitle>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-muted-foreground line-clamp-2">
                        {article.summary || article.content.substring(0, 200)}...
                      </p>
                      
                      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <User className="h-4 w-4" />
                          {article.profiles?.full_name || 'Unknown Author'}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          Submitted {new Date(article.submitted_at!).toLocaleDateString()}
                        </span>
                        {subSig && (
                          <span className="flex items-center gap-1 text-success">
                            <FileSignature className="h-4 w-4" />
                            {formatSignatureForDisplay(subSig.signature_hash)}
                          </span>
                        )}
                      </div>

                      <div className="flex gap-2 pt-2">
                        <Button 
                          variant="outline" 
                          onClick={() => { setSelectedArticle(article); setViewMode('review'); }}
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          Review
                        </Button>
                        <Button 
                          variant="default"
                          onClick={() => approveMutation.mutate(article)}
                          disabled={approveMutation.isPending}
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Approve & Sign
                        </Button>
                        <Button 
                          variant="destructive"
                          onClick={() => { setSelectedArticle(article); setViewMode('reject'); }}
                        >
                          <XCircle className="h-4 w-4 mr-2" />
                          Reject
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Approved Section */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-success" />
            Approved - Ready to Publish ({approved.length})
          </h2>
          
          {approved.length === 0 ? (
            <Card className="p-8 text-center">
              <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="font-semibold mb-2">No Approved Articles</h3>
              <p className="text-muted-foreground">Approve articles to see them here</p>
            </Card>
          ) : (
            <div className="grid gap-4">
              {approved.map((article) => {
                const subSig = getSubmissionSignature(article);
                const aprSig = getApprovalSignature(article);
                return (
                  <Card key={article.id} className="hover:shadow-md transition-shadow border-success/50">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <StateBadge state={article.workflow_state} />
                            <VerifiedBadge 
                              hasSubmissionSignature={!!subSig} 
                              hasApprovalSignature={!!aprSig} 
                            />
                          </div>
                          <CardTitle className="font-serif text-xl">{article.title}</CardTitle>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <User className="h-4 w-4" />
                          {article.profiles?.full_name || 'Unknown Author'}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          Approved {new Date(article.approved_at!).toLocaleDateString()}
                        </span>
                      </div>

                      <div className="flex gap-2 pt-2">
                        <Button 
                          onClick={() => publishMutation.mutate(article)}
                          disabled={publishMutation.isPending}
                        >
                          <Globe className="h-4 w-4 mr-2" />
                          Publish Now
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Article History Section */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            Article History ({publishedHistory.length})
          </h2>
          
          {historyLoading ? (
            <Card className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
            </Card>
          ) : publishedHistory.length === 0 ? (
            <Card className="p-8 text-center">
              <History className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="font-semibold mb-2">No Published Articles</h3>
              <p className="text-muted-foreground">Published articles will appear here</p>
            </Card>
          ) : (
            <div className="grid gap-4">
              {publishedHistory.map((article) => {
                const subSig = getSubmissionSignature(article);
                const aprSig = getApprovalSignature(article);
                return (
                  <Card key={article.id} className="hover:shadow-md transition-shadow">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <StateBadge state={article.workflow_state} />
                            <VerifiedBadge 
                              hasSubmissionSignature={!!subSig} 
                              hasApprovalSignature={!!aprSig} 
                            />
                          </div>
                          <CardTitle className="font-serif text-xl">{article.title}</CardTitle>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-muted-foreground line-clamp-2">
                        {article.summary || article.content.substring(0, 200)}...
                      </p>
                      
                      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <User className="h-4 w-4" />
                          {article.profiles?.full_name || 'Unknown Author'}
                        </span>
                        {article.published_at && (
                          <span className="flex items-center gap-1">
                            <Globe className="h-4 w-4" />
                            Published {new Date(article.published_at).toLocaleDateString()}
                          </span>
                        )}
                        {subSig && (
                          <span className="flex items-center gap-1 text-success">
                            <FileSignature className="h-4 w-4" />
                            {formatSignatureForDisplay(subSig.signature_hash)}
                          </span>
                        )}
                      </div>

                      <div className="flex gap-2 pt-2">
                        <Button 
                          variant="outline" 
                          onClick={() => { setSelectedArticle(article); setViewMode('view'); }}
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          Read Article
                        </Button>
                        <Button 
                          variant="destructive"
                          onClick={() => { setSelectedArticle(article); setViewMode('delete'); }}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Review Dialog */}
        <Dialog open={viewMode === 'review' && !!selectedArticle} onOpenChange={() => { setSelectedArticle(null); setViewMode(null); }}>
          <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-serif text-2xl">{selectedArticle?.title}</DialogTitle>
              <DialogDescription>
                By {selectedArticle?.profiles?.full_name} • {selectedArticle?.category}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              {selectedArticle?.summary && (
                <div>
                  <Label className="text-muted-foreground">Summary</Label>
                  <p className="mt-1">{selectedArticle.summary}</p>
                </div>
              )}
              <div>
                <Label className="text-muted-foreground">Content</Label>
                <div className="mt-2 p-4 bg-muted rounded-lg whitespace-pre-wrap">
                  {selectedArticle?.content}
                </div>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="destructive" onClick={() => setViewMode('reject')}>
                <XCircle className="h-4 w-4 mr-2" />
                Reject
              </Button>
              <Button onClick={() => selectedArticle && approveMutation.mutate(selectedArticle)}>
                <CheckCircle className="h-4 w-4 mr-2" />
                Approve & Sign
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* View Article Dialog */}
        <Dialog open={viewMode === 'view' && !!selectedArticle} onOpenChange={() => { setSelectedArticle(null); setViewMode(null); }}>
          <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-serif text-2xl">{selectedArticle?.title}</DialogTitle>
              <DialogDescription>
                By {selectedArticle?.profiles?.full_name} • {selectedArticle?.category} • 
                Published {selectedArticle?.published_at ? new Date(selectedArticle.published_at).toLocaleDateString() : 'N/A'}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              {selectedArticle?.summary && (
                <div>
                  <Label className="text-muted-foreground">Summary</Label>
                  <p className="mt-1">{selectedArticle.summary}</p>
                </div>
              )}
              <div>
                <Label className="text-muted-foreground">Content</Label>
                <div className="mt-2 p-4 bg-muted rounded-lg whitespace-pre-wrap">
                  {selectedArticle?.content}
                </div>
              </div>
              {selectedArticle && (
                <div className="flex flex-wrap gap-4 text-sm text-muted-foreground border-t pt-4">
                  {getSubmissionSignature(selectedArticle) && (
                    <span className="flex items-center gap-1 text-success">
                      <FileSignature className="h-4 w-4" />
                      Submission: {formatSignatureForDisplay(getSubmissionSignature(selectedArticle)!.signature_hash)}
                    </span>
                  )}
                  {getApprovalSignature(selectedArticle) && (
                    <span className="flex items-center gap-1 text-success">
                      <CheckCircle className="h-4 w-4" />
                      Approval: {formatSignatureForDisplay(getApprovalSignature(selectedArticle)!.signature_hash)}
                    </span>
                  )}
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setSelectedArticle(null); setViewMode(null); }}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog open={viewMode === 'delete' && !!selectedArticle} onOpenChange={() => { setSelectedArticle(null); setViewMode(null); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Published Article</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete this published article? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="p-4 bg-destructive/10 rounded-lg border border-destructive/20">
                <p className="font-medium">{selectedArticle?.title}</p>
                <p className="text-sm text-muted-foreground">By {selectedArticle?.profiles?.full_name}</p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setSelectedArticle(null); setViewMode(null); }}>
                Cancel
              </Button>
              <Button 
                variant="destructive" 
                onClick={() => selectedArticle && deleteMutation.mutate(selectedArticle)}
                disabled={deleteMutation.isPending}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Article
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Reject Dialog */}
        <Dialog open={viewMode === 'reject' && !!selectedArticle} onOpenChange={() => { setSelectedArticle(null); setViewMode(null); setRejectionReason(''); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reject Article</DialogTitle>
              <DialogDescription>
                Provide a reason for rejection. This will be sent to the author.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Article: {selectedArticle?.title}</Label>
              </div>
              <div>
                <Label htmlFor="reason">Rejection Reason *</Label>
                <Textarea
                  id="reason"
                  placeholder="Please explain why this article needs revision..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  rows={4}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setSelectedArticle(null); setViewMode(null); setRejectionReason(''); }}>
                Cancel
              </Button>
              <Button 
                variant="destructive" 
                onClick={() => selectedArticle && rejectMutation.mutate({ article: selectedArticle, reason: rejectionReason })}
                disabled={!rejectionReason.trim() || rejectMutation.isPending}
              >
                Reject Article
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}