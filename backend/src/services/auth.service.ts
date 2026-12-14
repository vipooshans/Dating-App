import { randomUUID } from 'node:crypto';

import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { Prisma, type User, type VerificationType } from '../generated/prisma/client.js';
import { HttpError } from '../utils/http-error.js';
import { hashPassword, verifyAgainstDummy, verifyPassword } from '../utils/password.js';
import {
  codeMatches,
  generateCode,
  generateRefreshToken,
  hashCode,
  sha256,
  signAccessToken,
} from '../utils/tokens.js';
import { sendMail } from './mail.service.js';

/**
 * Account lifecycle: registration, sessions (access + rotating refresh tokens), email verification,
 * password reset and change, and account deletion.
 *
 * Sessions: each sign-in starts a refresh-token *family* (its id is the session id `sid` in access
 * tokens). Every refresh revokes the presented token and issues a new one in the same family. A
 * revoked token presented again means it was copied, so the whole family is revoked.
 */

const CODE_TTL_MS = 15 * 60_000;
const CODE_MAX_ATTEMPTS = 5;
const CODE_RESEND_COOLDOWN_MS = 60_000;

export interface ClientInfo {
  userAgent?: string;
  ipAddress?: string;
}

/** The signed-in user's own account. Never sent to other users. */
export interface Account {
  id: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  displayName: string;
  /** YYYY-MM-DD */
  dateOfBirth: string;
  gender: User['gender'];
  role: User['role'];
  status: User['status'];
  isVerified: boolean;
  createdAt: string;
}

export interface SessionTokens {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

export interface AuthResult {
  user: Account;
  tokens: SessionTokens;
}

export function toAccount(user: User): Account {
  return {
    id: user.id,
    email: user.email,
    emailVerified: user.emailVerifiedAt !== null,
    fullName: user.fullName,
    displayName: user.displayName,
    dateOfBirth: user.dateOfBirth.toISOString().slice(0, 10),
    gender: user.gender,
    role: user.role,
    status: user.status,
    isVerified: user.isVerified,
    createdAt: user.createdAt.toISOString(),
  };
}

// ───────────────────────────── helpers ─────────────────────────────

const invalidCredentials = () => new HttpError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
const invalidRefresh = () => new HttpError(401, 'INVALID_REFRESH_TOKEN', 'Your session has ended. Please sign in again.');

/** Throws when the account may not hold a session. DELETED accounts are treated as non-existent. */
export function assertCanSignIn(user: Pick<User, 'status'>) {
  switch (user.status) {
    case 'ACTIVE':
    case 'PENDING_PROFILE':
      return;
    case 'SUSPENDED':
      throw new HttpError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended. Contact support for help.');
    case 'BANNED':
      throw new HttpError(403, 'ACCOUNT_BANNED', 'This account has been banned for violating our community rules.');
    case 'DELETED':
      throw invalidCredentials();
  }
}

async function audit(action: string, actorId: string | null, client: ClientInfo = {}, metadata?: Prisma.InputJsonValue) {
  await prisma.auditLog.create({
    data: { action, actorId, targetType: 'User', targetId: actorId, metadata, ipAddress: client.ipAddress?.slice(0, 64) },
  });
}

async function startSession(user: User, client: ClientInfo, familyId: string = randomUUID()) {
  const refreshToken = generateRefreshToken();
  const refreshTokenExpiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86_400_000);
  const row = await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: sha256(refreshToken),
      familyId,
      expiresAt: refreshTokenExpiresAt,
      userAgent: client.userAgent?.slice(0, 255),
      ipAddress: client.ipAddress?.slice(0, 64),
    },
  });
  const access = await signAccessToken({ sub: user.id, role: user.role, sid: familyId });
  const tokens: SessionTokens = {
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt.toISOString(),
    refreshToken,
    refreshTokenExpiresAt: refreshTokenExpiresAt.toISOString(),
  };
  return { row, tokens };
}

function revokeFamily(familyId: string) {
  return prisma.refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } });
}

function revokeAllSessions(userId: string, exceptFamilyId?: string) {
  return prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null, ...(exceptFamilyId ? { familyId: { not: exceptFamilyId } } : {}) },
    data: { revokedAt: new Date() },
  });
}

// ───────────────────────────── one-time codes ─────────────────────────────

type CodeType = Extract<VerificationType, 'EMAIL' | 'PASSWORD_RESET'>;

/** Issues a new code, replacing any pending one. Returns null while the resend cooldown runs. */
async function issueCode(userId: string, type: CodeType): Promise<string | null> {
  const latest = await prisma.verification.findFirst({
    where: { userId, type, status: 'PENDING' },
    orderBy: { createdAt: 'desc' },
  });
  if (latest && Date.now() - latest.createdAt.getTime() < CODE_RESEND_COOLDOWN_MS) return null;

  const code = generateCode();
  await prisma.$transaction([
    prisma.verification.updateMany({ where: { userId, type, status: 'PENDING' }, data: { status: 'EXPIRED' } }),
    prisma.verification.create({
      data: { userId, type, codeHash: hashCode(code), expiresAt: new Date(Date.now() + CODE_TTL_MS) },
    }),
  ]);
  return code;
}

/** Checks and consumes a code. Every attempt is counted before comparing, so guesses can't race. */
async function consumeCode(userId: string, type: CodeType, code: string): Promise<void> {
  const pending = await prisma.verification.findFirst({
    where: { userId, type, status: 'PENDING' },
    orderBy: { createdAt: 'desc' },
  });
  if (!pending?.codeHash || !pending.expiresAt || pending.expiresAt <= new Date()) {
    throw new HttpError(400, 'CODE_EXPIRED', 'This code has expired. Request a new one.');
  }

  const counted = await prisma.verification.updateMany({
    where: { id: pending.id, status: 'PENDING', attempts: { lt: CODE_MAX_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count === 0) {
    await prisma.verification.update({ where: { id: pending.id }, data: { status: 'EXPIRED' } });
    throw new HttpError(400, 'TOO_MANY_ATTEMPTS', 'Too many wrong codes. Request a new one.');
  }

  if (!codeMatches(code, pending.codeHash)) {
    if (pending.attempts + 1 >= CODE_MAX_ATTEMPTS) {
      await prisma.verification.update({ where: { id: pending.id }, data: { status: 'EXPIRED' } });
      throw new HttpError(400, 'TOO_MANY_ATTEMPTS', 'Too many wrong codes. Request a new one.');
    }
    throw new HttpError(400, 'INVALID_CODE', 'That code is not correct.');
  }

  const approved = await prisma.verification.updateMany({
    where: { id: pending.id, status: 'PENDING' },
    data: { status: 'APPROVED' },
  });
  if (approved.count === 0) throw new HttpError(400, 'INVALID_CODE', 'That code is not correct.');
}

// ───────────────────────────── registration & sign-in ─────────────────────────────

export interface RegisterInput {
  email: string;
  password: string;
  fullName: string;
  displayName: string;
  dateOfBirth: Date;
}

export async function register(input: RegisterInput, client: ClientInfo): Promise<AuthResult> {
  const passwordHash = await hashPassword(input.password);
  let user: User;
  try {
    user = await prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        fullName: input.fullName,
        displayName: input.displayName,
        dateOfBirth: input.dateOfBirth,
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new HttpError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    }
    throw err;
  }

  const { tokens } = await startSession(user, client);
  const code = await issueCode(user.id, 'EMAIL');
  if (code) await sendMail({ to: user.email, kind: 'EMAIL_VERIFICATION', code });
  await audit('auth.register', user.id, client);
  return { user: toAccount(user), tokens };
}

export async function login(email: string, password: string, client: ClientInfo): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = user ? await verifyPassword(password, user.passwordHash) : await verifyAgainstDummy(password);
  if (!user || !ok) {
    if (user) await audit('auth.login_failed', user.id, client);
    throw invalidCredentials();
  }
  assertCanSignIn(user);

  const updated = await prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } });
  const { tokens } = await startSession(updated, client);
  await audit('auth.login', user.id, client);
  return { user: toAccount(updated), tokens };
}

export async function refreshSession(refreshToken: string, client: ClientInfo): Promise<AuthResult> {
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash: sha256(refreshToken) },
    include: { user: true },
  });
  if (!existing) throw invalidRefresh();

  if (existing.revokedAt) {
    // A rotated-out token came back: someone else holds a copy. End the whole session.
    await revokeFamily(existing.familyId);
    await audit('auth.refresh_token_reuse', existing.userId, client, { familyId: existing.familyId });
    throw invalidRefresh();
  }
  if (existing.expiresAt <= new Date()) throw invalidRefresh();

  try {
    assertCanSignIn(existing.user);
  } catch (err) {
    await revokeAllSessions(existing.userId);
    throw err;
  }

  const user = await prisma.user.update({ where: { id: existing.userId }, data: { lastActiveAt: new Date() } });
  const next = await startSession(user, client, existing.familyId);
  // Claim the old token atomically: of two concurrent refreshes with the same token, only one wins.
  const claimed = await prisma.refreshToken.updateMany({
    where: { id: existing.id, revokedAt: null },
    data: { revokedAt: new Date(), replacedById: next.row.id },
  });
  if (claimed.count === 0) {
    await prisma.refreshToken.delete({ where: { id: next.row.id } });
    throw invalidRefresh();
  }
  return { user: toAccount(user), tokens: next.tokens };
}

/** Ends the session that owns this refresh token. Unknown tokens are ignored (logout is idempotent). */
export async function logout(refreshToken: string): Promise<void> {
  const row = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256(refreshToken) } });
  if (row) await revokeFamily(row.familyId);
}

export async function logoutAll(userId: string, client: ClientInfo): Promise<void> {
  await revokeAllSessions(userId);
  await audit('auth.logout_all', userId, client);
}

export async function getAccount(userId: string): Promise<Account> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw HttpError.unauthorized();
  return toAccount(user);
}

// ───────────────────────────── email verification ─────────────────────────────

export async function resendEmailVerification(userId: string): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.emailVerifiedAt) throw new HttpError(409, 'ALREADY_VERIFIED', 'Your email is already verified');
  const code = await issueCode(user.id, 'EMAIL');
  if (!code) throw new HttpError(429, 'RESEND_TOO_SOON', 'Please wait a minute before requesting another code');
  await sendMail({ to: user.email, kind: 'EMAIL_VERIFICATION', code });
}

export async function verifyEmail(userId: string, code: string): Promise<Account> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.emailVerifiedAt) return toAccount(user);
  await consumeCode(userId, 'EMAIL', code);
  const updated = await prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  await audit('auth.email_verified', userId);
  return toAccount(updated);
}

// ───────────────────────────── passwords ─────────────────────────────

/** Always succeeds from the caller's point of view, so it can't be used to discover accounts. */
export async function requestPasswordReset(email: string, client: ClientInfo): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || (user.status !== 'ACTIVE' && user.status !== 'PENDING_PROFILE')) return;
  const code = await issueCode(user.id, 'PASSWORD_RESET');
  if (!code) return;
  await sendMail({ to: user.email, kind: 'PASSWORD_RESET', code });
  await audit('auth.password_reset_requested', user.id, client);
}

export async function resetPassword(email: string, code: string, newPassword: string, client: ClientInfo): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || (user.status !== 'ACTIVE' && user.status !== 'PENDING_PROFILE')) {
    throw new HttpError(400, 'INVALID_CODE', 'That code is not correct.');
  }
  await consumeCode(user.id, 'PASSWORD_RESET', code);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(newPassword),
      // The code arrived by email, which proves the user controls the address.
      emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
    },
  });
  await revokeAllSessions(user.id);
  await audit('auth.password_reset', user.id, client);
}

/** Changes the password and signs out every other device. The current session stays signed in. */
export async function changePassword(
  userId: string,
  sessionId: string,
  currentPassword: string,
  newPassword: string,
  client: ClientInfo,
): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new HttpError(400, 'WRONG_PASSWORD', 'Your current password is not correct');
  }
  if (currentPassword === newPassword) {
    throw new HttpError(400, 'SAME_PASSWORD', 'Choose a password different from your current one');
  }
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } });
  await revokeAllSessions(userId, sessionId);
  await audit('auth.password_changed', userId, client);
}

// ───────────────────────────── account deletion ─────────────────────────────

/**
 * Soft-deletes the account: it disappears from the app at once and every session ends. The stored
 * location is removed immediately; the rest is purged later by the retention job (docs/database.md).
 */
export async function deleteAccount(userId: string, password: string, client: ClientInfo): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(password, user.passwordHash))) {
    throw new HttpError(400, 'WRONG_PASSWORD', 'Your password is not correct');
  }
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { status: 'DELETED', deletedAt: new Date() } }),
    prisma.userLocation.deleteMany({ where: { userId } }),
    prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  await audit('account.deleted', userId, client);
}
