import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

import { prisma } from '@chatbot-pro/database';

import type { Role } from '@chatbot-pro/shared/rbac';

/**
 * Credential authentication use-case for the dashboard. Passwords are hashed
 * with scrypt (salted, constant-time verified) — no external dependency. The
 * delivery layer turns a successful result into a signed session cookie.
 */

const scryptAsync = promisify(scrypt);
const KEYLEN = 64;

/** Hash a password as `scrypt$<saltHex>$<hashHex>`. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = (await scryptAsync(password, salt, KEYLEN)) as Buffer;
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

/** Constant-time verify a password against a stored `scrypt$salt$hash`. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const salt = Buffer.from(parts[1]!, 'hex');
  const expected = Buffer.from(parts[2]!, 'hex');
  const derived = (await scryptAsync(password, salt, expected.length || KEYLEN)) as Buffer;
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

export interface AuthenticatedUser {
  userId: string;
  organizationId: string;
  email: string;
  name: string | null;
  role: Role;
}

/**
 * Verify email + password against a user with a password set. Returns the
 * principal on success, or null on any failure (unknown user, no password,
 * bad password) — callers must not distinguish these to avoid user enumeration.
 */
export async function authenticateUser(
  email: string,
  password: string,
): Promise<AuthenticatedUser | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !password) return null;

  const user = await prisma.user.findFirst({
    where: { email: { equals: normalized, mode: 'insensitive' } },
    select: {
      id: true,
      organizationId: true,
      email: true,
      name: true,
      role: true,
      passwordHash: true,
    },
  });
  if (!user?.passwordHash) return null;

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return null;

  await prisma.user
    .update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
    .catch(() => {});

  return {
    userId: user.id,
    organizationId: user.organizationId,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

/** Change a user's password after verifying the current one. */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!newPassword || newPassword.length < 8) {
    return { ok: false, error: 'New password must be at least 8 characters.' };
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!user?.passwordHash) return { ok: false, error: 'No password set for this account.' };
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    return { ok: false, error: 'Current password is incorrect.' };
  }
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(newPassword) },
  });
  return { ok: true };
}
