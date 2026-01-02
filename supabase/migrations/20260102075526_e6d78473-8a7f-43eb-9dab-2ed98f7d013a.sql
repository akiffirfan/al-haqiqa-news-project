-- Drop existing restrictive policies on articles and recreate as permissive
DROP POLICY IF EXISTS "Journalists can create own drafts" ON public.articles;
DROP POLICY IF EXISTS "Journalists can update own drafts" ON public.articles;
DROP POLICY IF EXISTS "Journalists can delete own drafts" ON public.articles;
DROP POLICY IF EXISTS "Journalists can view own articles" ON public.articles;
DROP POLICY IF EXISTS "Editors can view submitted articles" ON public.articles;
DROP POLICY IF EXISTS "Editors can update articles for review" ON public.articles;
DROP POLICY IF EXISTS "Public can view published articles" ON public.articles;

-- Recreate as PERMISSIVE policies (default)
CREATE POLICY "Journalists can create own drafts" 
ON public.articles 
FOR INSERT 
TO authenticated
WITH CHECK (
  (auth.uid() = author_id) 
  AND has_role(auth.uid(), 'journalist'::app_role) 
  AND (workflow_state = 'draft'::article_state)
);

CREATE POLICY "Journalists can update own drafts" 
ON public.articles 
FOR UPDATE 
TO authenticated
USING (
  (auth.uid() = author_id) 
  AND has_role(auth.uid(), 'journalist'::app_role) 
  AND (workflow_state = ANY (ARRAY['draft'::article_state, 'rejected'::article_state]))
);

CREATE POLICY "Journalists can delete own drafts" 
ON public.articles 
FOR DELETE 
TO authenticated
USING (
  (auth.uid() = author_id) 
  AND has_role(auth.uid(), 'journalist'::app_role) 
  AND (workflow_state = 'draft'::article_state)
);

CREATE POLICY "Journalists can view own articles" 
ON public.articles 
FOR SELECT 
TO authenticated
USING (
  (auth.uid() = author_id) 
  AND has_role(auth.uid(), 'journalist'::app_role)
);

CREATE POLICY "Editors can view submitted articles" 
ON public.articles 
FOR SELECT 
TO authenticated
USING (
  has_role(auth.uid(), 'editor'::app_role) 
  AND (workflow_state = ANY (ARRAY['pending_review'::article_state, 'approved'::article_state, 'rejected'::article_state, 'published'::article_state]))
);

CREATE POLICY "Editors can update articles for review" 
ON public.articles 
FOR UPDATE 
TO authenticated
USING (
  has_role(auth.uid(), 'editor'::app_role) 
  AND (workflow_state = ANY (ARRAY['pending_review'::article_state, 'approved'::article_state]))
);

CREATE POLICY "Public can view published articles" 
ON public.articles 
FOR SELECT 
TO anon, authenticated
USING (workflow_state = 'published'::article_state);

-- Fix article_signatures policies
DROP POLICY IF EXISTS "Authenticated users can view signatures" ON public.article_signatures;
DROP POLICY IF EXISTS "Journalists can create submission signatures" ON public.article_signatures;
DROP POLICY IF EXISTS "Editors can create approval signatures" ON public.article_signatures;

CREATE POLICY "Authenticated users can view signatures" 
ON public.article_signatures 
FOR SELECT 
TO authenticated
USING (true);

CREATE POLICY "Journalists can create submission signatures" 
ON public.article_signatures 
FOR INSERT 
TO authenticated
WITH CHECK (
  (auth.uid() = user_id) 
  AND (signature_type = 'submission'::signature_type) 
  AND has_role(auth.uid(), 'journalist'::app_role)
);

CREATE POLICY "Editors can create approval signatures" 
ON public.article_signatures 
FOR INSERT 
TO authenticated
WITH CHECK (
  (auth.uid() = user_id) 
  AND (signature_type = 'approval'::signature_type) 
  AND has_role(auth.uid(), 'editor'::app_role)
);