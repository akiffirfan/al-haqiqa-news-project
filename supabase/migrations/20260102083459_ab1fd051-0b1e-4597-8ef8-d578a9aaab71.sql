-- Fix journalist submission: allow updating own article from draft/rejected to pending_review
-- The previous UPDATE policy only allowed rows where workflow_state stayed in ('draft','rejected'),
-- which blocks changing workflow_state to 'pending_review' and triggers: new row violates RLS.

-- Recreate UPDATE policies as PERMISSIVE and include an explicit WITH CHECK.
DROP POLICY IF EXISTS "Journalists can update own drafts" ON public.articles;
DROP POLICY IF EXISTS "Editors can update articles for review" ON public.articles;

-- Journalists: can update their own articles up to pending_review (cannot self-approve/publish)
CREATE POLICY "Journalists can update own articles (draft/rejected/pending_review)"
ON public.articles
AS PERMISSIVE
FOR UPDATE
TO authenticated
USING (
  auth.uid() = author_id
  AND has_role(auth.uid(), 'journalist'::app_role)
  AND workflow_state = ANY (ARRAY['draft'::article_state, 'rejected'::article_state, 'pending_review'::article_state])
)
WITH CHECK (
  auth.uid() = author_id
  AND has_role(auth.uid(), 'journalist'::app_role)
  AND workflow_state = ANY (ARRAY['draft'::article_state, 'rejected'::article_state, 'pending_review'::article_state])
);

-- Editors: can update any submitted articles through editorial workflow
CREATE POLICY "Editors can update articles for review"
ON public.articles
AS PERMISSIVE
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'editor'::app_role)
  AND workflow_state = ANY (ARRAY['pending_review'::article_state, 'approved'::article_state, 'rejected'::article_state, 'published'::article_state])
)
WITH CHECK (
  has_role(auth.uid(), 'editor'::app_role)
  AND workflow_state = ANY (ARRAY['pending_review'::article_state, 'approved'::article_state, 'rejected'::article_state, 'published'::article_state])
);
