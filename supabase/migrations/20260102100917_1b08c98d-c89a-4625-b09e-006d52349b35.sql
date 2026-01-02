-- Allow editors to delete published articles
CREATE POLICY "Editors can delete published articles" 
ON public.articles 
FOR DELETE 
USING (has_role(auth.uid(), 'editor'::app_role) AND workflow_state = 'published'::article_state);