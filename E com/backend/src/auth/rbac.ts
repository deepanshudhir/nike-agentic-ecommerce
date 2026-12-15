import { AnyRole, AuthPrincipal, Permission } from '../types';
import { execute } from '../db/database';

export const ROLE_PERMISSIONS: Record<AnyRole, Permission[]> = {
  ADMIN: [
    'products:read',
    'products:write',
    'products:delete',
    'inventory:adjust',
    'sales:read',
    'sales:write',
    'excel:upload',
    'excel:download',
    'prompt:crud',
    'prompt:transfer',
    'prompt:dashboard',
    'users:manage',
    'agents:manage',
    'audit:read',
  ],
  INVENTORY_MANAGER: [
    'products:read',
    'products:write',
    'inventory:adjust',
    'sales:read',
    'excel:upload',
    'excel:download',
    'prompt:crud',
    'prompt:transfer',
    'prompt:dashboard',
  ],
  ANALYST: [
    'products:read',
    'sales:read',
    'excel:download',
    'prompt:transfer',
    'prompt:dashboard',
  ],
  AGENT_READONLY: [
    'products:read',
    'sales:read',
    'excel:download',
    'prompt:dashboard',
  ],
  AGENT_OPERATOR: [
    'products:read',
    'products:write',
    'inventory:adjust',
    'sales:read',
    'excel:upload',
    'excel:download',
    'prompt:crud',
    'prompt:transfer',
    'prompt:dashboard',
  ],
  AGENT_ADMIN: [
    'products:read',
    'products:write',
    'products:delete',
    'inventory:adjust',
    'sales:read',
    'sales:write',
    'excel:upload',
    'excel:download',
    'prompt:crud',
    'prompt:transfer',
    'prompt:dashboard',
    'audit:read',
  ],
};

export function hasPermission(role: AnyRole, permission: Permission): boolean {
  const perms = ROLE_PERMISSIONS[role] || [];
  return perms.includes(permission);
}

export function logAudit(params: {
  principal?: AuthPrincipal | null;
  actorType?: 'HUMAN' | 'AGENT';
  actorId?: string;
  actorRole?: string;
  action: string;
  resource: string;
  details?: string;
  status: 'ALLOWED' | 'DENIED' | 'ERROR';
}): void {
  try {
    execute(
      `INSERT INTO audit_logs (actor_type, actor_id, actor_role, action, resource, details, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        params.principal?.actorType ?? params.actorType ?? 'HUMAN',
        params.principal?.id ?? params.actorId ?? 'anonymous',
        params.principal?.role ?? params.actorRole ?? 'UNKNOWN',
        params.action,
        params.resource,
        params.details ?? '',
        params.status,
      ]
    );
  } catch {
    // Non-fatal if audit log fails during bootstrap
  }
}
