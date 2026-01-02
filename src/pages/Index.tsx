import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Newspaper, CheckCircle, ArrowRight, Users, FileText } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Article } from '@/types/database';

export default function Index() {
  const { user } = useAuth();

  // Fetch published articles for public viewing
  const { data: articles = [] } = useQuery({
    queryKey: ['published-articles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('articles')
        .select('*')
        .eq('workflow_state', 'published')
        .order('published_at', { ascending: false })
        .limit(6);
      
      if (error) throw error;
      return data as Article[];
    },
  });

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-2">
            <Newspaper className="h-8 w-8 text-primary" />
            <span className="font-serif text-2xl font-bold text-primary">Al-Haqiqa</span>
          </div>
          <div className="flex items-center gap-4">
            {user ? (
              <Button asChild>
                <Link to="/dashboard">Dashboard</Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" asChild>
                  <Link to="/auth">Login</Link>
                </Button>
                <Button asChild>
                  <Link to="/auth">Get Started</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-4 bg-gradient-to-b from-primary/5 to-background">
        <div className="container text-center space-y-6 max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-6xl font-serif font-bold text-balance">
            Truth Through <span className="text-primary">Verified</span> Journalism
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Al-Haqiqa delivers trusted news with digital verification, ensuring every article is authenticated and traceable.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
            <Button size="lg" asChild>
              <Link to="/auth">
                Start Publishing
                <ArrowRight className="h-4 w-4 ml-2" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <a href="#latest-news">Read Latest News</a>
            </Button>
          </div>
        </div>
      </section>

      {/* Latest News */}
      <section id="latest-news" className="py-16">
        <div className="container">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-serif font-bold">Latest News</h2>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <FileText className="h-4 w-4" />
              {articles.length} Published Articles
            </div>
          </div>
          
          {articles.length === 0 ? (
            <Card className="p-12 text-center">
              <Newspaper className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">No Articles Yet</h3>
              <p className="text-muted-foreground mb-4">
                Be the first to publish! Join as a journalist and start writing.
              </p>
              <Button asChild>
                <Link to="/auth">Become a Journalist</Link>
              </Button>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {articles.map((article) => (
                <Link key={article.id} to={`/article/${article.id}`}>
                  <Card className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer h-full">
                    {article.featured_image_url && (
                      <div className="aspect-video bg-muted">
                        <img 
                          src={article.featured_image_url} 
                          alt={article.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <CardHeader>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                        <span className="verified-badge">
                          <CheckCircle className="h-3 w-3" />
                          Verified
                        </span>
                        <span>•</span>
                        <span>{new Date(article.published_at!).toLocaleDateString()}</span>
                      </div>
                      <CardTitle className="line-clamp-2 font-serif">{article.title}</CardTitle>
                      <CardDescription className="line-clamp-2">
                        {article.summary || article.content.substring(0, 150)}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Users className="h-4 w-4" />
                        <span>Al-Haqiqa News</span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-primary text-primary-foreground">
        <div className="container text-center space-y-6">
          <h2 className="text-3xl font-serif font-bold">Ready to Share Your Story?</h2>
          <p className="text-primary-foreground/80 max-w-xl mx-auto">
            Join Al-Haqiqa as a journalist and start publishing verified, trusted content.
          </p>
          <Button size="lg" variant="secondary" asChild>
            <Link to="/auth">
              Create Account
              <ArrowRight className="h-4 w-4 ml-2" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t">
        <div className="container text-center text-sm text-muted-foreground">
          <p>© 2024 Al-Haqiqa News Platform. Academic Project for STTKC3033.</p>
        </div>
      </footer>
    </div>
  );
}