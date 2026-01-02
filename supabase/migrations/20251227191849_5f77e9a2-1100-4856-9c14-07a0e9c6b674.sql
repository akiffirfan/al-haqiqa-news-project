-- =============================================
-- AL-HAQIQA SECURE NEWS PLATFORM - DATABASE SCHEMA
-- =============================================

-- 1. Create role enum (SEPARATE from profiles to prevent privilege escalation)
CREATE TYPE public.app_role AS ENUM ('journalist', 'editor', 'administrator');

-- 2. Create article workflow state enum
CREATE TYPE public.article_state AS ENUM ('draft', 'pending_review', 'approved', 'rejected', 'published');

-- 3. Create signature type enum
CREATE TYPE public.signature_type AS ENUM ('submission', 'approval');

-- 4. Create audit action enum
CREATE TYPE public.audit_action AS ENUM (
  'login', 'logout', 'signup',
  'article_create', 'article_update', 'article_delete',
  'article_submit', 'article_approve', 'article_reject', 'article_publish',
  'user_create', 'user_update', 'user_delete', 'role_change',
  'security_event'
);

-- =============================================
-- PROFILES TABLE
-- =============================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  avatar_url TEXT,
  bio TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles RLS: Anyone can view profiles, users can update their own
CREATE POLICY "Profiles are viewable by everyone"
  ON public.profiles FOR SELECT
  USING (true);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- =============================================
-- USER ROLES TABLE (SEPARATE - Critical for security!)
-- =============================================
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL DEFAULT 'journalist',
  assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  assigned_by UUID REFERENCES auth.users(id),
  is_active BOOLEAN DEFAULT true NOT NULL,
  UNIQUE(user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- =============================================
-- SECURITY DEFINER FUNCTION - has_role()
-- =============================================
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
      AND is_active = true
  )
$$;

-- Function to get user's active role
CREATE OR REPLACE FUNCTION public.get_user_role(_user_id UUID)
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.user_roles
  WHERE user_id = _user_id
    AND is_active = true
  LIMIT 1
$$;

-- User Roles RLS
CREATE POLICY "Users can view own role"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
  ON public.user_roles FOR SELECT
  USING (public.has_role(auth.uid(), 'administrator'));

CREATE POLICY "Editors can view journalist roles"
  ON public.user_roles FOR SELECT
  USING (
    public.has_role(auth.uid(), 'editor') 
    AND role = 'journalist'
  );

CREATE POLICY "Admins can manage roles"
  ON public.user_roles FOR ALL
  USING (public.has_role(auth.uid(), 'administrator'));

-- =============================================
-- ARTICLES TABLE
-- =============================================
CREATE TABLE public.articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  summary TEXT,
  content TEXT NOT NULL,
  featured_image_url TEXT,
  category TEXT DEFAULT 'general',
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL NOT NULL,
  workflow_state public.article_state DEFAULT 'draft' NOT NULL,
  rejection_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  submitted_at TIMESTAMP WITH TIME ZONE,
  approved_at TIMESTAMP WITH TIME ZONE,
  published_at TIMESTAMP WITH TIME ZONE,
  approved_by UUID REFERENCES auth.users(id)
);

ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;

-- Articles RLS Policies
-- Journalists: CRUD only own drafts
CREATE POLICY "Journalists can view own articles"
  ON public.articles FOR SELECT
  USING (
    auth.uid() = author_id
    AND public.has_role(auth.uid(), 'journalist')
  );

CREATE POLICY "Journalists can create own drafts"
  ON public.articles FOR INSERT
  WITH CHECK (
    auth.uid() = author_id
    AND public.has_role(auth.uid(), 'journalist')
    AND workflow_state = 'draft'
  );

CREATE POLICY "Journalists can update own drafts"
  ON public.articles FOR UPDATE
  USING (
    auth.uid() = author_id
    AND public.has_role(auth.uid(), 'journalist')
    AND workflow_state IN ('draft', 'rejected')
  );

CREATE POLICY "Journalists can delete own drafts"
  ON public.articles FOR DELETE
  USING (
    auth.uid() = author_id
    AND public.has_role(auth.uid(), 'journalist')
    AND workflow_state = 'draft'
  );

-- Editors: Can view and manage submitted articles
CREATE POLICY "Editors can view submitted articles"
  ON public.articles FOR SELECT
  USING (
    public.has_role(auth.uid(), 'editor')
    AND workflow_state IN ('pending_review', 'approved', 'rejected', 'published')
  );

CREATE POLICY "Editors can update articles for review"
  ON public.articles FOR UPDATE
  USING (
    public.has_role(auth.uid(), 'editor')
    AND workflow_state IN ('pending_review', 'approved')
  );

-- Public: Can view only published articles
CREATE POLICY "Public can view published articles"
  ON public.articles FOR SELECT
  USING (workflow_state = 'published');

-- =============================================
-- ARTICLE SIGNATURES TABLE (Simplified demo version)
-- =============================================
CREATE TABLE public.article_signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID REFERENCES public.articles(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL NOT NULL,
  signature_type public.signature_type NOT NULL,
  signature_hash TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  UNIQUE(article_id, signature_type)
);

ALTER TABLE public.article_signatures ENABLE ROW LEVEL SECURITY;

-- Signatures RLS: Insert-only (immutable)
CREATE POLICY "Authenticated users can view signatures"
  ON public.article_signatures FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Journalists can create submission signatures"
  ON public.article_signatures FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND signature_type = 'submission'
    AND public.has_role(auth.uid(), 'journalist')
  );

CREATE POLICY "Editors can create approval signatures"
  ON public.article_signatures FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND signature_type = 'approval'
    AND public.has_role(auth.uid(), 'editor')
  );

-- No UPDATE or DELETE policies = immutable!

-- =============================================
-- AUDIT LOGS TABLE (Immutable)
-- =============================================
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  action public.audit_action NOT NULL,
  resource_type TEXT,
  resource_id UUID,
  details JSONB,
  ip_address TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Audit Logs RLS: Insert-only, view based on role
CREATE POLICY "Authenticated can insert audit logs"
  ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "System can insert audit logs"
  ON public.audit_logs FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Admins can view all audit logs"
  ON public.audit_logs FOR SELECT
  USING (public.has_role(auth.uid(), 'administrator'));

CREATE POLICY "Editors can view editorial audit logs"
  ON public.audit_logs FOR SELECT
  USING (
    public.has_role(auth.uid(), 'editor')
    AND action IN ('article_create', 'article_update', 'article_submit', 'article_approve', 'article_reject', 'article_publish')
  );

-- =============================================
-- SECURITY EVENTS TABLE
-- =============================================
CREATE TABLE public.security_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id),
  details JSONB,
  severity TEXT DEFAULT 'low',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view security events"
  ON public.security_events FOR SELECT
  USING (public.has_role(auth.uid(), 'administrator'));

CREATE POLICY "Anyone can insert security events"
  ON public.security_events FOR INSERT
  WITH CHECK (true);

-- =============================================
-- CMS SETTINGS TABLE (Admin only)
-- =============================================
CREATE TABLE public.cms_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key TEXT UNIQUE NOT NULL,
  setting_value JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_by UUID REFERENCES auth.users(id)
);

ALTER TABLE public.cms_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage settings"
  ON public.cms_settings FOR ALL
  USING (public.has_role(auth.uid(), 'administrator'));

CREATE POLICY "Authenticated can view settings"
  ON public.cms_settings FOR SELECT
  TO authenticated
  USING (true);

-- =============================================
-- TRIGGERS
-- =============================================

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, NEW.raw_user_meta_data ->> 'full_name');
  
  -- Default role is journalist
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'journalist');
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER update_articles_updated_at
  BEFORE UPDATE ON public.articles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at();