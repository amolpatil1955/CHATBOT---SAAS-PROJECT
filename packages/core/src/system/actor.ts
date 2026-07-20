import { prisma } from '@chatbot-pro/database';

import { resolveDashboardOrg } from '../billing/service';

import type { Role } from '@chatbot-pro/shared/rbac';

/**
 * The principal acting on a dashboard request: the organization it belongs to
 * and the role that governs what it may do (see `@chatbot-pro/shared/rbac`).
 */
export interface DashboardActor {
  organizationId: string;
  role: Role;
}

function normalizeRole(value: string | undefined): Role | null {
  return value === 'OWNER' || value === 'ADMIN' || value === 'MEMBER' ? value : null;
}

/**
 * Resolve the acting principal for the standalone dashboard.
 *
 * The dashboard is a single-operator admin surface bound to one organization
 * (there is no interactive multi-user login yet). The actor's role is taken
 * from that organization's owner `User` when present, otherwise defaults to
 * OWNER. Setting `DASHBOARD_ACTOR_ROLE` pins a more restrictive role so an
 * operator can run a read-mostly console — the RBAC checks are real either way.
 */
export async function resolveDashboardActor(): Promise<DashboardActor> {
  const organizationId = await resolveDashboardOrg();

  const override = normalizeRole(process.env.DASHBOARD_ACTOR_ROLE);
  if (override) return { organizationId, role: override };

  const owner = await prisma.user.findFirst({
    where: { organizationId },
    orderBy: { createdAt: 'asc' },
    select: { role: true },
  });

  return { organizationId, role: owner?.role ?? 'OWNER' };
}
