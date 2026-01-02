import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Article } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Newspaper, CheckCircle, ArrowLeft, Calendar, Tag } from 'lucide-react';

export default function ArticleView() {
  const { id } = useParams<{ id: string }>();

  const { data: article, isLoading, error } = useQuery({
    queryKey: ['article', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('articles')
        .select('*')
        .eq('id', id)
        .eq('workflow_state', 'published')
        .single();
      
      if (error) throw error;
      return data as Article;
    },
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading article...</div>
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur">
          <div className="container flex h-16 items-center">
            <Link to="/" className="flex items-center gap-2">
              <Newspaper className="h-8 w-8 text-primary" />
              <span className="font-serif text-2xl font-bold text-primary">Al-Haqiqa</span>
            </Link>
          </div>
        </header>
        <div className="container py-16 text-center">
          <h1 className="text-2xl font-bold mb-4">Article Not Found</h1>
          <p className="text-muted-foreground mb-6">This article may have been removed or is not yet published.</p>
          <Button asChild>
            <Link to="/">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Home
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="container flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <Newspaper className="h-8 w-8 text-primary" />
            <span className="font-serif text-2xl font-bold text-primary">Al-Haqiqa</span>
          </Link>
          <Button variant="ghost" asChild>
            <Link to="/">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to News
            </Link>
          </Button>
        </div>
      </header>

      {/* Article Content */}
      <article className="container max-w-3xl py-12">
        {/* Featured Image */}
        {article.featured_image_url && (
          <div className="aspect-video rounded-lg overflow-hidden mb-8 bg-muted">
            <img 
              src={article.featured_image_url} 
              alt={article.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        {/* Article Header */}
        <header className="mb-8 space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 text-primary rounded-full font-medium">
              <CheckCircle className="h-3.5 w-3.5" />
              Verified Article
            </span>
            {article.category && (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Tag className="h-3.5 w-3.5" />
                {article.category}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" />
              {new Date(article.published_at!).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}
            </span>
          </div>

          <h1 className="text-3xl md:text-4xl font-serif font-bold leading-tight">
            {article.title}
          </h1>

          {article.summary && (
            <p className="text-xl text-muted-foreground leading-relaxed">
              {article.summary}
            </p>
          )}
        </header>

        {/* Article Body */}
        <Card>
          <CardContent className="prose prose-lg max-w-none py-8">
            <div className="whitespace-pre-wrap leading-relaxed text-foreground">
              {article.content}
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <footer className="mt-12 pt-8 border-t">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Published by Al-Haqiqa News Platform
            </p>
            <Button variant="outline" asChild>
              <Link to="/">
                <ArrowLeft className="h-4 w-4 mr-2" />
                More Articles
              </Link>
            </Button>
          </div>
        </footer>
      </article>
    </div>
  );
}
