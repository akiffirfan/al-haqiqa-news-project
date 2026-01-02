-- Drop and recreate the journalist view policy to include published articles
DROP POLICY IF EXISTS "Journalists can view own articles" ON public.articles;

CREATE POLICY "Journalists can view own articles"
ON public.articles
FOR SELECT
USING (
  (auth.uid() = author_id) AND has_role(auth.uid(), 'journalist'::app_role)
);