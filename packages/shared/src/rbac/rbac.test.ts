import { describe, expect, it } from 'vitest';

import { ALL_PERMISSIONS, can, permissionsFor, assertCan } from './index';

describe('rbac', () => {
  it('grants the owner every permission', () => {
    for (const permission of ALL_PERMISSIONS) {
      expect(can('OWNER', permission)).toBe(true);
    }
  });

  it('withholds owner-only permissions from admins', () => {
    expect(can('ADMIN', 'knowledge:manage')).toBe(true);
    expect(can('ADMIN', 'apikeys:manage')).toBe(true);
    expect(can('ADMIN', 'billing:manage')).toBe(false);
    expect(can('ADMIN', 'members:manage')).toBe(false);
    expect(can('ADMIN', 'org:delete')).toBe(false);
  });

  it('limits members to content + view permissions', () => {
    expect(can('MEMBER', 'knowledge:manage')).toBe(true);
    expect(can('MEMBER', 'analytics:view')).toBe(true);
    expect(can('MEMBER', 'apikeys:manage')).toBe(false);
    expect(can('MEMBER', 'settings:manage')).toBe(false);
    expect(can('MEMBER', 'billing:manage')).toBe(false);
  });

  it('permissionsFor returns a role snapshot; assertCan throws on denial', () => {
    expect(permissionsFor('OWNER')).toHaveLength(ALL_PERMISSIONS.length);
    expect(() => assertCan('OWNER', 'billing:manage')).not.toThrow();
    expect(() => assertCan('MEMBER', 'billing:manage')).toThrow(/Forbidden/);
  });
});
