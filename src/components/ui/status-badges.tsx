import { AppRole, ArticleState } from '@/types/database';
import { Badge } from '@/components/ui/badge';
import { 
  User, 
  Edit3, 
  Shield,
  FileText,
  Clock,
  CheckCircle,
  XCircle,
  Globe
} from 'lucide-react';

interface RoleBadgeProps {
  role: AppRole;
  className?: string;
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  const config = {
    journalist: {
      label: 'Journalist',
      icon: User,
      className: 'role-badge-journalist',
    },
    editor: {
      label: 'Editor',
      icon: Edit3,
      className: 'role-badge-editor',
    },
    administrator: {
      label: 'Administrator',
      icon: Shield,
      className: 'role-badge-admin',
    },
  };

  const { label, icon: Icon, className: badgeClass } = config[role];

  return (
    <span className={`role-badge ${badgeClass} ${className || ''}`}>
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

interface StateBadgeProps {
  state: ArticleState;
  className?: string;
}

export function StateBadge({ state, className }: StateBadgeProps) {
  const config = {
    draft: {
      label: 'Draft',
      icon: FileText,
      className: 'state-draft',
    },
    pending_review: {
      label: 'Pending Review',
      icon: Clock,
      className: 'state-pending',
    },
    approved: {
      label: 'Approved',
      icon: CheckCircle,
      className: 'state-approved',
    },
    rejected: {
      label: 'Rejected',
      icon: XCircle,
      className: 'state-rejected',
    },
    published: {
      label: 'Published',
      icon: Globe,
      className: 'state-published',
    },
  };

  const { label, icon: Icon, className: badgeClass } = config[state];

  return (
    <span className={`state-badge ${badgeClass} ${className || ''}`}>
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

interface VerifiedBadgeProps {
  hasSubmissionSignature: boolean;
  hasApprovalSignature: boolean;
  className?: string;
}

export function VerifiedBadge({ hasSubmissionSignature, hasApprovalSignature, className }: VerifiedBadgeProps) {
  const isFullyVerified = hasSubmissionSignature && hasApprovalSignature;
  
  if (!hasSubmissionSignature && !hasApprovalSignature) {
    return null;
  }

  return (
    <span className={`verified-badge ${className || ''}`}>
      <CheckCircle className="h-3 w-3" />
      {isFullyVerified ? 'Verified' : 'Partially Verified'}
    </span>
  );
}