/**
 * Role-based access control. A small, explicit permission matrix keyed by the
 * `Role` enum (mirrors the Prisma `Role`). Delivery layers call `can()` /
 * `assertCan()` to gate actions by the authenticated user's role.
 */
import { ForbiddenError } from '../errors';

export type Role = 'OWNER' | 'ADMIN' | 'MEMBER';

export type Permission =
  | 'billing:manage'
  | 'billing:view'
  | 'apikeys:manage'
  | 'members:manage'
  | 'settings:manage'
  | 'org:delete'
  | 'knowledge:manage'
  | 'knowledge:view'
  | 'agents:manage'
  | 'widget:manage'
  | 'analytics:view'
  | 'conversations:view';

export const ALL_PERMISSIONS: Permission[] = [
  'billing:manage',
  'billing:view',
  'apikeys:manage',
  'members:manage',
  'settings:manage',
  'org:delete',
  'knowledge:manage',
  'knowledge:view',
  'agents:manage',
  'widget:manage',
  'analytics:view',
  'conversations:view',
];

/** Permissions reserved for the organization owner. */
const OWNER_ONLY: Permission[] = ['members:manage', 'billing:manage', 'org:delete'];

const MEMBER_PERMISSIONS: Permission[] = [
  'knowledge:manage',
  'knowledge:view',
  'agents:manage',
  'widget:manage',
  'analytics:view',
  'conversations:view',
  'billing:view',
];

const ROLE_PERMISSIONS: Record<Role, Set<Permission>> = {
  OWNER: new Set(ALL_PERMISSIONS),
  ADMIN: new Set(ALL_PERMISSIONS.filter((permission) => !OWNER_ONLY.includes(permission))),
  MEMBER: new Set(MEMBER_PERMISSIONS),
};

/** Whether `role` grants `permission`. */
export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

/** All permissions granted to a role. */
export function permissionsFor(role: Role): Permission[] {
  return [...(ROLE_PERMISSIONS[role] ?? new Set<Permission>())];
}

/** Throw a `ForbiddenError` (HTTP 403) when the role lacks the permission. */
export function assertCan(role: Role, permission: Permission): void {
  if (!can(role, permission)) {
    throw new ForbiddenError(`Forbidden: role ${role} lacks permission ${permission}`);
  }
}
