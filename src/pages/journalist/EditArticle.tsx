import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { logAuditEvent } from '@/lib/audit';
import { generateSignatureHash } from '@/lib/signatures';
import { Article } from '@/types/database';
import { ArrowLeft, Save, Send, Loader2 } from 'lucide-react';
import { z } from 'zod';

const articleSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(200),
  summary: z.string().max(500).optional(),
  content: z.string().min(50, 'Content must be at least 50 characters'),
  category: z.string().min(1, 'Please select a category'),
});

const CATEGORIES = [
  'politics', 'business', 'technology', 'sports', 'entertainment', 
  'health', 'science', 'world', 'local', 'opinion'
];

export default function EditArticle() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('');
  const [featuredImageUrl, setFeaturedImageUrl] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const { data: article, isLoading } = useQuery({
    queryKey: ['article', id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('articles')
        .select('*')
        .eq('id', id)
        .single();
      
      if (error) throw error;
      return data as Article;
    },
    enabled: !!id,
  });

  useEffect(() => {
    if (article) {
      setTitle(article.title);
      setSummary(article.summary || '');
      setContent(article.content);
      setCategory(article.category || 'general');
      setFeaturedImageUrl(article.featured_image_url || '');
    }
  }, [article]);

  const validateForm = () => {
    const result = articleSchema.safeParse({ title, summary, content, category });
    if (!result.success) {
      const newErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) newErrors[err.path[0] as string] = err.message;
      });
      setErrors(newErrors);
      return false;
    }
    setErrors({});
    return true;
  };

  const handleSaveDraft = async () => {
    if (!user || !id) return;
    
    if (!title.trim()) {
      toast({ title: 'Title Required', description: 'Please add a title before saving.', variant: 'destructive' });
      return;
    }

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('articles')
        .update({
          title: title.trim(),
          summary: summary.trim() || null,
          content: content.trim() || 'Draft content...',
          category: category || 'general',
          featured_image_url: featuredImageUrl || null,
        })
        .eq('id', id);

      if (error) throw error;

      await logAuditEvent('article_update', 'article', id, { title } as Record<string, string>);

      toast({ title: 'Draft Saved', description: 'Your changes have been saved.' });
      navigate('/dashboard/articles');
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitForReview = async () => {
    if (!user || !id) return;
    if (!validateForm()) return;

    setIsSaving(true);
    try {
      const { error: updateError } = await supabase
        .from('articles')
        .update({
          title: title.trim(),
          summary: summary.trim() || null,
          content: content.trim(),
          category,
          featured_image_url: featuredImageUrl || null,
          workflow_state: 'pending_review',
          submitted_at: new Date().toISOString(),
          rejection_reason: null
        })
        .eq('id', id);

      if (updateError) throw updateError;

      // Create submission signature using secure hash
      const signatureHash = await generateSignatureHash(id!, user.id, new Date().toISOString());
      
      await supabase
        .from('article_signatures')
        .insert([{
          article_id: id,
          user_id: user.id,
          signature_type: 'submission',
          signature_hash: signatureHash
        }]);

      await logAuditEvent('article_submit', 'article', id, { title, signature: signatureHash } as Record<string, string>);

      toast({ 
        title: 'Article Submitted', 
        description: 'Your article has been submitted for editorial review.' 
      });
      navigate('/dashboard/articles');
    } catch (error: unknown) {
      const err = error as Error;
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  if (!article) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <h2 className="text-2xl font-bold">Article Not Found</h2>
          <Button className="mt-4" onClick={() => navigate('/dashboard/articles')}>
            Back to Articles
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const canEdit = article.workflow_state === 'draft' || article.workflow_state === 'rejected';

  if (!canEdit) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <h2 className="text-2xl font-bold">Cannot Edit This Article</h2>
          <p className="text-muted-foreground mt-2">
            This article is currently {article.workflow_state.replace('_', ' ')} and cannot be edited.
          </p>
          <Button className="mt-4" onClick={() => navigate('/dashboard/articles')}>
            Back to Articles
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate('/dashboard/articles')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Articles
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="font-serif text-2xl">Edit Article</CardTitle>
            <CardDescription>
              {article.workflow_state === 'rejected' && (
                <span className="text-destructive">
                  This article was rejected. Please address the feedback and resubmit.
                </span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {article.rejection_reason && (
              <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
                <p className="font-semibold text-destructive">Rejection Reason:</p>
                <p className="mt-1">{article.rejection_reason}</p>
              </div>
            )}

            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input
                id="title"
                placeholder="Enter a compelling headline..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={errors.title ? 'border-destructive' : ''}
              />
              {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
            </div>

            {/* Category */}
            <div className="space-y-2">
              <Label htmlFor="category">Category *</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className={errors.category ? 'border-destructive' : ''}>
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat} className="capitalize">
                      {cat.charAt(0).toUpperCase() + cat.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.category && <p className="text-xs text-destructive">{errors.category}</p>}
            </div>

            {/* Summary */}
            <div className="space-y-2">
              <Label htmlFor="summary">Summary (Optional)</Label>
              <Textarea
                id="summary"
                placeholder="Brief summary of the article..."
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                rows={2}
              />
            </div>

            {/* Featured Image URL */}
            <div className="space-y-2">
              <Label htmlFor="image">Featured Image URL (Optional)</Label>
              <Input
                id="image"
                type="url"
                placeholder="https://example.com/image.jpg"
                value={featuredImageUrl}
                onChange={(e) => setFeaturedImageUrl(e.target.value)}
              />
            </div>

            {/* Content */}
            <div className="space-y-2">
              <Label htmlFor="content">Article Content *</Label>
              <Textarea
                id="content"
                placeholder="Write your article content here..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={15}
                className={`font-sans ${errors.content ? 'border-destructive' : ''}`}
              />
              {errors.content && <p className="text-xs text-destructive">{errors.content}</p>}
              <p className="text-xs text-muted-foreground">
                {content.length} characters
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t">
              <Button variant="outline" onClick={handleSaveDraft} disabled={isSaving}>
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </Button>
              <Button onClick={handleSubmitForReview} disabled={isSaving}>
                <Send className="h-4 w-4 mr-2" />
                Sign & Submit for Review
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}