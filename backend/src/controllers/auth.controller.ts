import type { Request, RequestHandler } from 'express';
import { z } from 'zod';

import { authOf } from '../middleware/auth.js';
import * as auth from '../services/auth.service.js';

// ───────────────────────────── validation ─────────────────────────────

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address').max(254));
/** NIST SP 800-63B: length matters, composition rules don't. */
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters');
const code = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code');
const refreshToken = z.string().min(20).max(200);

function ageOn(dob: Date, today: Date) {
  let age = today.getUTCFullYear() - dob.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < dob.getUTCMonth() ||
    (today.getUTCMonth() === dob.getUTCMonth() && today.getUTCDate() < dob.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

const dateOfBirth = z.iso
  .date('Enter your date of birth as YYYY-MM-DD')
  .transform((s) => new Date(`${s}T00:00:00Z`))
  .refine((d) => ageOn(d, new Date()) >= 18, 'You must be at least 18 to use LoveMap')
  .refine((d) => ageOn(d, new Date()) <= 120, 'Enter a valid date of birth');

const RegisterBody = z.object({
  email,
  password,
  fullName: z.string().trim().min(1, 'Enter your name').max(80),
  displayName: z.string().trim().min(1).max(30).optional(),
  dateOfBirth,
});
const LoginBody = z.object({ email, password: z.string().min(1).max(128) });
const RefreshBody = z.object({ refreshToken });
const VerifyEmailBody = z.object({ code });
const ForgotPasswordBody = z.object({ email });
const ResetPasswordBody = z.object({ email, code, newPassword: password });
const ChangePasswordBody = z.object({ currentPassword: z.string().min(1).max(128), newPassword: password });
const DeleteAccountBody = z.object({ password: z.string().min(1).max(128) });

function clientInfo(req: Request): auth.ClientInfo {
  return { userAgent: req.get('user-agent'), ipAddress: req.ip };
}

// ───────────────────────────── handlers ─────────────────────────────

export const register: RequestHandler = async (req, res) => {
  const body = RegisterBody.parse(req.body);
  const result = await auth.register(
    { ...body, displayName: body.displayName ?? body.fullName.split(/\s+/)[0]!.slice(0, 30) },
    clientInfo(req),
  );
  res.status(201).json(result);
};

export const login: RequestHandler = async (req, res) => {
  const body = LoginBody.parse(req.body);
  res.json(await auth.login(body.email, body.password, clientInfo(req)));
};

export const refresh: RequestHandler = async (req, res) => {
  const body = RefreshBody.parse(req.body);
  res.json(await auth.refreshSession(body.refreshToken, clientInfo(req)));
};

export const logout: RequestHandler = async (req, res) => {
  const body = RefreshBody.parse(req.body);
  await auth.logout(body.refreshToken);
  res.status(204).end();
};

export const logoutAll: RequestHandler = async (req, res) => {
  await auth.logoutAll(authOf(req).userId, clientInfo(req));
  res.status(204).end();
};

export const verifyEmail: RequestHandler = async (req, res) => {
  const body = VerifyEmailBody.parse(req.body);
  res.json({ user: await auth.verifyEmail(authOf(req).userId, body.code) });
};

export const resendEmailVerification: RequestHandler = async (req, res) => {
  await auth.resendEmailVerification(authOf(req).userId);
  res.status(202).json({ sent: true });
};

export const forgotPassword: RequestHandler = async (req, res) => {
  const body = ForgotPasswordBody.parse(req.body);
  await auth.requestPasswordReset(body.email, clientInfo(req));
  // Same response whether or not the account exists.
  res.status(202).json({ message: 'If an account exists for this email, a reset code has been sent.' });
};

export const resetPassword: RequestHandler = async (req, res) => {
  const body = ResetPasswordBody.parse(req.body);
  await auth.resetPassword(body.email, body.code, body.newPassword, clientInfo(req));
  res.status(204).end();
};

export const changePassword: RequestHandler = async (req, res) => {
  const body = ChangePasswordBody.parse(req.body);
  const { userId, sessionId } = authOf(req);
  await auth.changePassword(userId, sessionId, body.currentPassword, body.newPassword, clientInfo(req));
  res.status(204).end();
};

export const getMe: RequestHandler = async (req, res) => {
  res.json({ user: await auth.getAccount(authOf(req).userId) });
};

export const deleteAccount: RequestHandler = async (req, res) => {
  const body = DeleteAccountBody.parse(req.body);
  await auth.deleteAccount(authOf(req).userId, body.password, clientInfo(req));
  res.status(204).end();
};
