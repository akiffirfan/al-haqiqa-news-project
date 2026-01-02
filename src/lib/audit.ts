import { supabase } from '@/integrations/supabase/client';
import { AuditAction } from '@/types/database';
import { Json } from '@/integrations/supabase/types';

export async function logAuditEvent(
  action: AuditAction,
  resourceType?: string,
  resourceId?: string,
  details?: Json
) {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) return;

  await supabase.from('audit_logs').insert([{
    user_id: user.id,
    action,
    resource_type: resourceType,
    resource_id: resourceId,
    details
  }]);
}

export async function logSecurityEvent(
  eventType: string,
  details?: Json,
  severity: 'low' | 'medium' | 'high' | 'critical' = 'low'
) {
  const { data: { user } } = await supabase.auth.getUser();

  await supabase.from('security_events').insert([{
    event_type: eventType,
    user_id: user?.id,
    details,
    severity
  }]);
}