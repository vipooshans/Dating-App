import { SignJWT } from 'jose';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { testOutbox } from '../src/services/mail.service.js';
import { upsertUserLocation } from '../src/services/geo.service.js';
import { hashPassword, verifyPassword } from '../src/utils/password.js';
import { resetDatabase } from './helpers/db.js';

const app = createApp();
const PASSWORD = 'correct horse battery';

beforeEach(async () => {
  await resetDatabase();
  testOutbox.length = 0;
});
afterAll(() => prisma.$disconnect());

let seq = 0;
function newEmail() {
  seq += 1;
  return `person${seq}-${Date.now()}@example.com`;
}

async function register(overrides: Record<string, unknown> = {}) {
  const body = {
    email: newEmail(),
    password: PASSWORD,
    fullName: 'Amara Perera',
    dateOfBirth: '1998-05-20',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  return { res, body };
}

function lastCode(kind: 'EMAIL_VERIFICATION' | 'PASSWORD_RESET') {
  const mail = testOutbox.filter((m) => m.kind === kind).at(-1);
  if (!mail) throw new Error(`no ${kind} mail sent`);
  return mail.code;
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('password hashing', () => {
  it('hashes with scrypt and verifies only the right password', async () => {
    const hash = await hashPassword('s3cret-pass');
    expect(hash).toMatch(/^scrypt\$32768\$8\$3\$/);
    expect(hash).not.toContain('s3cret-pass');
    expect(await verifyPassword('s3cret-pass', hash)).toBe(true);
    expect(await verifyPassword('s3cret-pasS', hash)).toBe(false);
    expect(await verifyPassword('anything', 'garbage')).toBe(false);
  });
});

describe('POST /api/auth/register', () => {
  it('creates a PENDING_PROFILE account, signs in and emails a verification code', async () => {
    const { res, body } = await register({ email: '  New.Person@Example.COM ' });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      email: 'new.person@example.com',
      emailVerified: false,
      fullName: 'Amara Perera',
      displayName: 'Amara',
      dateOfBirth: '1998-05-20',
      status: 'PENDING_PROFILE',
      role: 'USER',
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.tokens.accessToken).toEqual(expect.any(String));
    expect(res.body.tokens.refreshToken).toEqual(expect.any(String));

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'new.person@example.com' } });
    expect(stored.passwordHash).not.toContain(body.password);
    expect(lastCode('EMAIL_VERIFICATION')).toMatch(/^\d{6}$/);
    // Refresh tokens are stored hashed, never as issued.
    const tokenRows = await prisma.refreshToken.findMany({ where: { userId: stored.id } });
    expect(tokenRows).toHaveLength(1);
    expect(tokenRows[0]!.tokenHash).not.toBe(res.body.tokens.refreshToken);
  });

  it('rejects duplicate emails regardless of case', async () => {
    const { body } = await register();
    const { res } = await register({ email: body.email.toUpperCase() });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('rejects under-18s, invalid emails and short passwords', async () => {
    const seventeen = new Date();
    seventeen.setUTCFullYear(seventeen.getUTCFullYear() - 17);
    const young = await register({ dateOfBirth: seventeen.toISOString().slice(0, 10) });
    expect(young.res.status).toBe(400);
    expect(JSON.stringify(young.res.body.error.details)).toContain('at least 18');

    expect((await register({ email: 'not-an-email' })).res.status).toBe(400);
    expect((await register({ password: 'short' })).res.status).toBe(400);
    expect((await register({ dateOfBirth: '1998-02-30' })).res.status).toBe(400);
    expect(await prisma.user.count()).toBe(0);
  });
});

describe('POST /api/auth/login', () => {
  it('signs in with the right password, case-insensitive email', async () => {
    const { body } = await register();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: body.email.toUpperCase(), password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(body.email);
    expect(res.body.tokens.accessToken).toEqual(expect.any(String));
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const { body } = await register();
    const wrong = await request(app).post('/api/auth/login').send({ email: body.email, password: 'wrong password' });
    const unknown = await request(app).post('/api/auth/login').send({ email: newEmail(), password: PASSWORD });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.body.error).toMatchObject({ code: wrong.body.error.code, message: wrong.body.error.message });
  });

  it('blocks suspended accounts and ends their existing sessions', async () => {
    const { res: reg, body } = await register();
    await prisma.user.update({ where: { email: body.email }, data: { status: 'SUSPENDED' } });

    const login = await request(app).post('/api/auth/login').send({ email: body.email, password: PASSWORD });
    expect(login.status).toBe(403);
    expect(login.body.error.code).toBe('ACCOUNT_SUSPENDED');

    const me = await request(app).get('/api/users/me').set(bearer(reg.body.tokens.accessToken));
    expect(me.status).toBe(401);
    const refresh = await request(app).post('/api/auth/refresh').send({ refreshToken: reg.body.tokens.refreshToken });
    expect(refresh.status).toBe(403);
  });

  it('rate-limits repeated attempts on one account', async () => {
    const { body } = await register();
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const res = await request(app).post('/api/auth/login').send({ email: body.email, password: 'wrong password' });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});

describe('access tokens', () => {
  it('GET /api/users/me requires a valid token', async () => {
    const { res: reg } = await register();

    expect((await request(app).get('/api/users/me')).status).toBe(401);
    expect((await request(app).get('/api/users/me').set(bearer('not.a.jwt'))).status).toBe(401);

    const me = await request(app).get('/api/users/me').set(bearer(reg.body.tokens.accessToken));
    expect(me.status).toBe(200);
    expect(me.body.user.id).toBe(reg.body.user.id);
  });

  it('reports TOKEN_EXPIRED for an expired token, and rejects a forged one', async () => {
    const { res: reg } = await register();
    const sign = (secret: string, exp: number) =>
      new SignJWT({ role: 'USER', sid: 'x' })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(reg.body.user.id)
        .setIssuer('lovemap-api')
        .setAudience('lovemap-app')
        .setExpirationTime(exp)
        .sign(new TextEncoder().encode(secret));

    const expired = await sign(process.env.JWT_ACCESS_SECRET!, Math.floor(Date.now() / 1000) - 60);
    const res = await request(app).get('/api/users/me').set(bearer(expired));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');

    const forged = await sign('some-other-secret-that-is-long-enough-123', Math.floor(Date.now() / 1000) + 600);
    const forgedRes = await request(app).get('/api/users/me').set(bearer(forged));
    expect(forgedRes.status).toBe(401);
    expect(forgedRes.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('refresh tokens', () => {
  it('rotates on every use', async () => {
    const { res: reg } = await register();
    const first = reg.body.tokens.refreshToken;

    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: first });
    expect(res.status).toBe(200);
    expect(res.body.tokens.refreshToken).not.toBe(first);
    const me = await request(app).get('/api/users/me').set(bearer(res.body.tokens.accessToken));
    expect(me.status).toBe(200);
  });

  it('treats reuse of a rotated token as theft and ends the session', async () => {
    const { res: reg } = await register();
    const stolen = reg.body.tokens.refreshToken;
    const rotated = await request(app).post('/api/auth/refresh').send({ refreshToken: stolen });

    const replay = await request(app).post('/api/auth/refresh').send({ refreshToken: stolen });
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe('INVALID_REFRESH_TOKEN');
    expect(await prisma.auditLog.count({ where: { action: 'auth.refresh_token_reuse' } })).toBe(1);

    // The legitimate holder's newer token and access token are revoked too.
    const next = await request(app).post('/api/auth/refresh').send({ refreshToken: rotated.body.tokens.refreshToken });
    expect(next.status).toBe(401);
    const me = await request(app).get('/api/users/me').set(bearer(rotated.body.tokens.accessToken));
    expect(me.status).toBe(401);
  });

  it('logout ends that session only', async () => {
    const { res: reg, body } = await register();
    const other = await request(app).post('/api/auth/login').send({ email: body.email, password: PASSWORD });

    const out = await request(app).post('/api/auth/logout').send({ refreshToken: reg.body.tokens.refreshToken });
    expect(out.status).toBe(204);

    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: reg.body.tokens.refreshToken })).status).toBe(401);
    expect((await request(app).get('/api/users/me').set(bearer(reg.body.tokens.accessToken))).status).toBe(401);
    expect((await request(app).get('/api/users/me').set(bearer(other.body.tokens.accessToken))).status).toBe(200);

    // Logging out twice is harmless.
    expect((await request(app).post('/api/auth/logout').send({ refreshToken: reg.body.tokens.refreshToken })).status).toBe(204);
  });

  it('logout-all ends every session', async () => {
    const { res: reg, body } = await register();
    const other = await request(app).post('/api/auth/login').send({ email: body.email, password: PASSWORD });

    const res = await request(app).post('/api/auth/logout-all').set(bearer(reg.body.tokens.accessToken));
    expect(res.status).toBe(204);
    expect((await request(app).get('/api/users/me').set(bearer(other.body.tokens.accessToken))).status).toBe(401);
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: other.body.tokens.refreshToken })).status).toBe(401);
  });
});

describe('email verification', () => {
  it('verifies with the emailed code', async () => {
    const { res: reg } = await register();
    const token = reg.body.tokens.accessToken;

    const wrong = await request(app).post('/api/auth/verify-email').set(bearer(token)).send({ code: '000000' === lastCode('EMAIL_VERIFICATION') ? '111111' : '000000' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.code).toBe('INVALID_CODE');

    const ok = await request(app).post('/api/auth/verify-email').set(bearer(token)).send({ code: lastCode('EMAIL_VERIFICATION') });
    expect(ok.status).toBe(200);
    expect(ok.body.user.emailVerified).toBe(true);
  });

  it('locks the code after 5 wrong attempts', async () => {
    const { res: reg } = await register();
    const token = reg.body.tokens.accessToken;
    const real = lastCode('EMAIL_VERIFICATION');
    const wrongCode = real === '123456' ? '654321' : '123456';

    const codes: string[] = [];
    for (let i = 0; i < 5; i++) {
      const res = await request(app).post('/api/auth/verify-email').set(bearer(token)).send({ code: wrongCode });
      codes.push(res.body.error.code);
    }
    expect(codes).toEqual(['INVALID_CODE', 'INVALID_CODE', 'INVALID_CODE', 'INVALID_CODE', 'TOO_MANY_ATTEMPTS']);

    // Even the right code no longer works.
    const late = await request(app).post('/api/auth/verify-email').set(bearer(token)).send({ code: real });
    expect(late.status).toBe(400);
  });

  it('enforces a cooldown between resends', async () => {
    const { res: reg } = await register();
    const res = await request(app).post('/api/auth/verify-email/resend').set(bearer(reg.body.tokens.accessToken));
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RESEND_TOO_SOON');
  });
});

describe('password reset', () => {
  it('resets with the emailed code and signs out every device', async () => {
    const { res: reg, body } = await register();

    const forgot = await request(app).post('/api/auth/forgot-password').send({ email: body.email });
    expect(forgot.status).toBe(202);
    const code = lastCode('PASSWORD_RESET');

    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({ email: body.email, code, newPassword: 'a brand new password' });
    expect(reset.status).toBe(204);

    expect((await request(app).post('/api/auth/login').send({ email: body.email, password: PASSWORD })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: body.email, password: 'a brand new password' })).status).toBe(200);
    expect((await request(app).get('/api/users/me').set(bearer(reg.body.tokens.accessToken))).status).toBe(401);

    // The code is single-use.
    const again = await request(app)
      .post('/api/auth/reset-password')
      .send({ email: body.email, code, newPassword: 'yet another password' });
    expect(again.status).toBe(400);
  });

  it('does not reveal whether an email is registered', async () => {
    const res = await request(app).post('/api/auth/forgot-password').send({ email: newEmail() });
    expect(res.status).toBe(202);
    expect(testOutbox).toHaveLength(0);

    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({ email: newEmail(), code: '123456', newPassword: 'whatever password' });
    expect(reset.status).toBe(400);
    expect(reset.body.error.code).toBe('INVALID_CODE');
  });
});

describe('POST /api/auth/change-password', () => {
  it('needs the current password and signs out other devices only', async () => {
    const { res: reg, body } = await register();
    const other = await request(app).post('/api/auth/login').send({ email: body.email, password: PASSWORD });
    const token = reg.body.tokens.accessToken;

    const wrong = await request(app)
      .post('/api/auth/change-password')
      .set(bearer(token))
      .send({ currentPassword: 'nope nope nope', newPassword: 'another good password' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.code).toBe('WRONG_PASSWORD');

    const ok = await request(app)
      .post('/api/auth/change-password')
      .set(bearer(token))
      .send({ currentPassword: PASSWORD, newPassword: 'another good password' });
    expect(ok.status).toBe(204);

    expect((await request(app).get('/api/users/me').set(bearer(token))).status).toBe(200);
    expect((await request(app).get('/api/users/me').set(bearer(other.body.tokens.accessToken))).status).toBe(401);
  });
});

describe('DELETE /api/account', () => {
  it('needs the password, then soft-deletes, removes the location and ends all sessions', async () => {
    const { res: reg, body } = await register();
    const token = reg.body.tokens.accessToken;
    await upsertUserLocation(reg.body.user.id, { latitude: 6.9271, longitude: 79.8437 });

    const wrong = await request(app).delete('/api/account').set(bearer(token)).send({ password: 'not it at all' });
    expect(wrong.status).toBe(400);

    const res = await request(app).delete('/api/account').set(bearer(token)).send({ password: PASSWORD });
    expect(res.status).toBe(204);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: reg.body.user.id } });
    expect(user.status).toBe('DELETED');
    expect(user.deletedAt).not.toBeNull();
    expect(await prisma.userLocation.count({ where: { userId: user.id } })).toBe(0);

    expect((await request(app).get('/api/users/me').set(bearer(token))).status).toBe(401);
    const login = await request(app).post('/api/auth/login').send({ email: body.email, password: PASSWORD });
    expect(login.status).toBe(401);
    expect(login.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});
