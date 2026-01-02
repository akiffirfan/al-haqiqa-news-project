export type AppRole = 'journalist' | 'editor' | 'administrator';

export type ArticleState = 'draft' | 'pending_review' | 'approved' | 'rejected' | 'published';

export type SignatureType = 'submission' | 'approval';

export type AuditAction = 
  | 'login' | 'logout' | 'signup'
  | 'article_create' | 'article_update' | 'article_delete'
  | 'article_submit' | 'article_approve' | 'article_reject' | 'article_publish'
  | 'user_create' | 'user_update' | 'user_delete' | 'role_change'
  | 'security_event';

export interface Profile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  assigned_at: string;
  assigned_by: string | null;
  is_active: boolean;
}

export interface Article {
  id: string;
  title: string;
  summary: string | null;
  content: string;
  featured_image_url: string | null;
  category: string;
  author_id: string;
  workflow_state: ArticleState;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
  submitted_at: string | null;
  approved_at: string | null;
  published_at: string | null;
  approved_by: string | null;
  author?: Profile;
  signatures?: ArticleSignature[];
}

export interface ArticleSignature {
  id: string;
  article_id: string;
  user_id: string;
  signature_type: SignatureType;
  signature_hash: string;
  created_at: string;
  signer?: Profile;
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  action: AuditAction;
  resource_type: string | null;
  resource_id: string | null;
  details: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
  user?: Profile;
}

export interface SecurityEvent {
  id: string;
  event_type: string;
  user_id: string | null;
  details: Record<string, unknown> | null;
  severity: string;
  created_at: string;
}

export interface CmsSetting {
  id: string;
  setting_key: string;
  setting_value: Record<string, unknown>;
  updated_at: string;
  updated_by: string | null;
}