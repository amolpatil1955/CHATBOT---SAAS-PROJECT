import { type Prisma, prisma } from '@chatbot-pro/database';
import { DEFAULT_CHAT_MODEL } from '@chatbot-pro/shared/constants';
import { permissionsFor, type Permission, type Role } from '@chatbot-pro/shared/rbac';

import { hashPassword } from '../auth';
import { resolveDashboardOrg } from '../billing/service';
import { resolveDashboardStore } from '../store';

/**
 * Settings use-case layer: workspace, profile, members/roles, AI-provider
 * status, branding + notification preferences. Workspace-level preferences are
 * stored in `Organization.settings` (JSON); profile/workspace names map to real
 * columns. Everything persists.
 */

export interface NotificationPrefs {
  emailOnNewConversation: boolean;
  emailOnFailedIngestion: boolean;
  weeklyDigest: boolean;
}
export interface BrandingPrefs {
  primaryColor: string;
  accentColor: string;
  logoUrl: string | null;
}
export interface WorkspacePrefs {
  defaultModel: string;
  notifications: NotificationPrefs;
  branding: BrandingPrefs;
}

const DEFAULT_PREFS: WorkspacePrefs = {
  defaultModel: DEFAULT_CHAT_MODEL,
  notifications: {
    emailOnNewConversation: false,
    emailOnFailedIngestion: true,
    weeklyDigest: true,
  },
  branding: { primaryColor: '#4f46e5', accentColor: '#7c3aed', logoUrl: null },
};

export interface MemberView {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  lastLoginAt: string | null;
  hasPassword: boolean;
}

export interface ProviderStatus {
  id: 'groq' | 'openai' | 'anthropic';
  label: string;
  configured: boolean;
  primary: boolean;
}

export interface WorkspaceSettings {
  profile: { id: string; email: string; name: string | null; role: Role };
  workspace: {
    organizationId: string;
    name: string;
    slug: string;
    plan: string;
    storeName: string;
    storeDomain: string;
    storeEmail: string | null;
  };
  prefs: WorkspacePrefs;
  providers: ProviderStatus[];
  members: MemberView[];
  roles: { role: Role; permissions: Permission[] }[];
}

function mergePrefs(raw: unknown): WorkspacePrefs {
  const s = (raw as Partial<WorkspacePrefs> | null) ?? {};
  return {
    defaultModel: s.defaultModel ?? DEFAULT_PREFS.defaultModel,
    notifications: { ...DEFAULT_PREFS.notifications, ...(s.notifications ?? {}) },
    branding: { ...DEFAULT_PREFS.branding, ...(s.branding ?? {}) },
  };
}

const isRealKey = (v: string | undefined): boolean =>
  !!v && v.trim() !== '' && !/^(dummy|placeholder|changeme|your[-_]|gsk_replace)/i.test(v.trim());

function toMember(u: {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  lastLoginAt: Date | null;
  passwordHash: string | null;
}): MemberView {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
    hasPassword: !!u.passwordHash,
  };
}

/** Everything the Settings page renders. `viewerUserId` marks the current user. */
export async function getWorkspaceSettings(viewerUserId?: string): Promise<WorkspaceSettings> {
  const [orgId, storeId] = [await resolveDashboardOrg(), await resolveDashboardStore()];
  const [org, store, users] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: orgId } }),
    prisma.store.findUniqueOrThrow({ where: { id: storeId } }),
    prisma.user.findMany({ where: { organizationId: orgId }, orderBy: { createdAt: 'asc' } }),
  ]);

  const viewer = (viewerUserId && users.find((u) => u.id === viewerUserId)) || users[0]!;

  return {
    profile: { id: viewer.id, email: viewer.email, name: viewer.name, role: viewer.role },
    workspace: {
      organizationId: org.id,
      name: org.name,
      slug: org.slug,
      plan: org.plan,
      storeName: store.name ?? '',
      storeDomain: store.shopifyDomain,
      storeEmail: store.email,
    },
    prefs: mergePrefs(org.settings),
    providers: [
      {
        id: 'groq',
        label: 'Groq (Llama)',
        configured: isRealKey(process.env.GROQ_API_KEY),
        primary: true,
      },
      {
        id: 'openai',
        label: 'OpenAI',
        configured: isRealKey(process.env.OPENAI_API_KEY),
        primary: false,
      },
      {
        id: 'anthropic',
        label: 'Anthropic (Claude)',
        configured: isRealKey(process.env.ANTHROPIC_API_KEY),
        primary: false,
      },
    ],
    members: users.map(toMember),
    roles: (['OWNER', 'ADMIN', 'MEMBER'] as Role[]).map((role) => ({
      role,
      permissions: permissionsFor(role),
    })),
  };
}

export async function updateProfile(userId: string, name: string): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { name: name.slice(0, 120) } });
}

export async function updateWorkspace(input: {
  name?: string;
  storeName?: string;
  storeEmail?: string;
}): Promise<void> {
  const orgId = await resolveDashboardOrg();
  const storeId = await resolveDashboardStore();
  if (input.name !== undefined) {
    await prisma.organization.update({
      where: { id: orgId },
      data: { name: input.name.slice(0, 120) },
    });
  }
  if (input.storeName !== undefined || input.storeEmail !== undefined) {
    await prisma.store.update({
      where: { id: storeId },
      data: {
        ...(input.storeName !== undefined ? { name: input.storeName.slice(0, 120) } : {}),
        ...(input.storeEmail !== undefined
          ? { email: input.storeEmail.slice(0, 200) || null }
          : {}),
      },
    });
  }
}

/** Deep-merge a preferences patch into `Organization.settings`. */
export async function updateWorkspacePrefs(
  patch: Partial<WorkspacePrefs>,
): Promise<WorkspacePrefs> {
  const orgId = await resolveDashboardOrg();
  const org = await prisma.organization.findUniqueOrThrow({
    where: { id: orgId },
    select: { settings: true },
  });
  const current = mergePrefs(org.settings);
  const next: WorkspacePrefs = {
    defaultModel: patch.defaultModel ?? current.defaultModel,
    notifications: { ...current.notifications, ...(patch.notifications ?? {}) },
    branding: { ...current.branding, ...(patch.branding ?? {}) },
  };
  await prisma.organization.update({
    where: { id: orgId },
    data: { settings: next as unknown as Prisma.InputJsonValue },
  });
  return next;
}

// ── Members ────────────────────────────────────────────────────────────────

export async function listMembers(): Promise<MemberView[]> {
  const orgId = await resolveDashboardOrg();
  const users = await prisma.user.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: 'asc' },
  });
  return users.map(toMember);
}

export async function addMember(input: {
  email: string;
  name?: string;
  role: Role;
  password: string;
}): Promise<MemberView | { error: string }> {
  const orgId = await resolveDashboardOrg();
  const email = input.email.trim().toLowerCase();
  if (!email || !input.password || input.password.length < 8) {
    return { error: 'Email and a password of at least 8 characters are required.' };
  }
  const existing = await prisma.user.findFirst({ where: { organizationId: orgId, email } });
  if (existing) return { error: 'A member with that email already exists.' };

  const user = await prisma.user.create({
    data: {
      organizationId: orgId,
      email,
      name: input.name?.slice(0, 120) ?? null,
      role: input.role,
      passwordHash: await hashPassword(input.password),
    },
  });
  return toMember(user);
}

export async function updateMemberRole(
  userId: string,
  role: Role,
): Promise<{ ok: boolean; notFound?: boolean; error?: string }> {
  const orgId = await resolveDashboardOrg();
  const user = await prisma.user.findFirst({
    where: { id: userId, organizationId: orgId },
    select: { id: true, role: true },
  });
  if (!user) return { ok: false, notFound: true, error: 'Member not found.' };
  if (user.role === 'OWNER' && role !== 'OWNER') {
    const owners = await prisma.user.count({ where: { organizationId: orgId, role: 'OWNER' } });
    if (owners <= 1) return { ok: false, error: 'Cannot demote the last owner.' };
  }
  await prisma.user.update({ where: { id: userId }, data: { role } });
  return { ok: true };
}

export async function removeMember(userId: string): Promise<{ ok: boolean; error?: string }> {
  const orgId = await resolveDashboardOrg();
  const owners = await prisma.user.count({ where: { organizationId: orgId, role: 'OWNER' } });
  const user = await prisma.user.findFirst({
    where: { id: userId, organizationId: orgId },
    select: { role: true },
  });
  if (!user) return { ok: false, error: 'Member not found.' };
  if (user.role === 'OWNER' && owners <= 1)
    return { ok: false, error: 'Cannot remove the last owner.' };
  await prisma.user.delete({ where: { id: userId } });
  return { ok: true };
}
