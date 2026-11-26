import type { FastifyInstance, FastifyRequest } from 'fastify';
import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { z } from 'zod';
import { credentials, registration } from '@armtec/shared';
import { db } from './db.js';
import {
  actor,
  digest,
  HttpError,
  newSession,
  safeUser,
  setSessionCookie,
  throttle,
} from './auth.js';
import { requestPasswordReset } from './password-recovery.js';

const language = z.enum(['hy', 'en', 'ru']);
const password = z.string().min(12).max(128);
const login = credentials
  .extend({ remember: z.boolean().default(false) })
  .strict();
const change = z
  .object({ currentPassword: password, password, confirmPassword: password })
  .strict()
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
  });
const reset = z
  .object({
    token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    password,
    confirmPassword: password,
  })
  .strict()
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
  });
const options = (max: number) => ({
  bodyLimit: 8192,
  config: { rateLimit: { max, timeWindow: '15 minutes' } },
});
const ok = (req: FastifyRequest, data: unknown) => ({
  ok: true,
  data,
  requestId: req.id,
});
export async function registerAuth(app: FastifyInstance) {
  const dummy = await argon2.hash(randomBytes(32), {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
  const hash = (value: string) =>
    argon2.hash(value, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  app.post('/api/auth/register', options(5), async (req, reply) => {
    const input = registration.parse(req.body);
    const passwordHash = await hash(input.password);
    const result = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email,
          firstName: input.firstName,
          lastName: input.lastName,
          passwordHash,
          role: 'LEARNER',
          preferredLanguage: input.preferredLanguage,
          termsAcceptedAt: new Date(),
          termsVersion: 'terms-2026-10-18',
        },
      });
      const session = newSession(user.id);
      await tx.session.create({ data: session.data });
      return { user, token: session.token };
    });
    setSessionCookie(reply, result.token);
    return reply.code(201).send(ok(req, safeUser(result.user)));
  });
  app.post('/api/auth/login', options(20), async (req, reply) => {
    const input = login.parse(req.body);
    await throttle(`login:${input.email}`, 12);
    const user = await db.user.findUnique({ where: { email: input.email } });
    const valid = await argon2
      .verify(user?.passwordHash ?? dummy, input.password)
      .catch(() => false);
    if (!user || !valid || user.blocked)
      throw new HttpError(
        401,
        'INVALID_CREDENTIALS',
        'Email or password is incorrect, or the account is unavailable.',
      );
    const session = newSession(user.id, input.remember);
    await db.$transaction(async (tx) => {
      // Recheck status/hash under the same user-row lock as password changes.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id}::uuid FOR UPDATE`;
      const current = await tx.user.findUnique({ where: { id: user.id } });
      if (
        !current ||
        current.blocked ||
        current.passwordHash !== user.passwordHash
      )
        throw new HttpError(
          401,
          'INVALID_CREDENTIALS',
          'Email or password is incorrect, or the account is unavailable.',
        );
      if (req.cookies.armtec_session)
        await tx.session.deleteMany({
          where: { tokenHash: digest(req.cookies.armtec_session) },
        });
      await tx.session.create({ data: session.data });
    });
    setSessionCookie(reply, session.token, input.remember);
    return ok(req, safeUser(user));
  });
  app.post('/api/auth/logout', options(40), async (req, reply) => {
    z.object({}).strict().parse(req.body);
    if (req.cookies.armtec_session)
      await db.session.deleteMany({
        where: { tokenHash: digest(req.cookies.armtec_session) },
      });
    reply.clearCookie('armtec_session', { path: '/' });
    return ok(req, {});
  });
  app.post('/api/auth/logout-all', options(10), async (req, reply) => {
    z.object({}).strict().parse(req.body);
    const user = await actor(req);
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id}::uuid FOR UPDATE`;
      await tx.session.deleteMany({ where: { userId: user.id } });
    });
    reply.clearCookie('armtec_session', { path: '/' });
    return ok(req, {});
  });
  const me = async (req: FastifyRequest) => ok(req, safeUser(await actor(req)));
  // Session reads must not consume the shared content/mutation bucket.
  // Keep the same per-IP read limit, and retain actor() on every request.
  const sessionReads = {
    config: { rateLimit: { max: 100, timeWindow: '1 minute' } },
  };
  app.get('/api/me', sessionReads, me);
  app.get('/api/auth/me', sessionReads, me);
  app.patch('/api/me', options(30), async (req) => {
    const user = await actor(req);
    const input = z
      .object({
        firstName: z.string().trim().min(1).max(80),
        lastName: z.string().trim().min(1).max(80),
        preferredLanguage: language.optional(),
      })
      .strict()
      .parse(req.body);
    return ok(
      req,
      safeUser(await db.user.update({ where: { id: user.id }, data: input })),
    );
  });
  app.post('/api/auth/change-password', options(5), async (req, reply) => {
    const user = await actor(req);
    const input = change.parse(req.body);
    if (!(await argon2.verify(user.passwordHash, input.currentPassword)))
      throw new HttpError(
        400,
        'CURRENT_PASSWORD_INVALID',
        'The current password is incorrect.',
      );
    const passwordHash = await hash(input.password);
    const session = newSession(user.id);
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id}::uuid FOR UPDATE`;
      const current = await tx.user.findUnique({ where: { id: user.id } });
      if (
        !current ||
        current.blocked ||
        current.passwordHash !== user.passwordHash
      )
        throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in again.');
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.session.create({ data: session.data });
    });
    setSessionCookie(reply, session.token);
    return ok(req, {});
  });
  app.post('/api/auth/forgot-password', options(5), async (req, reply) => {
    const input = z
      .object({
        email: z.string().trim().toLowerCase().email().max(254),
        preferredLanguage: language.default('hy'),
      })
      .strict()
      .parse(req.body);
    await requestPasswordReset(input.email, input.preferredLanguage);
    return reply.code(202).send(ok(req, { requested: true }));
  });
  app.post('/api/auth/reset-password', options(8), async (req, reply) => {
    const input = reset.parse(req.body);
    const token = await db.passwordResetToken.findUnique({
      where: { tokenHash: digest(input.token) },
    });
    if (!token || token.usedAt || token.expiresAt <= new Date())
      throw new HttpError(
        400,
        'RESET_TOKEN_INVALID',
        'The recovery link is invalid or expired.',
      );
    const passwordHash = await hash(input.password);
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${token.userId}::uuid FOR UPDATE`;
      const user = await tx.user.findUnique({ where: { id: token.userId } });
      if (!user || user.blocked)
        throw new HttpError(
          400,
          'RESET_TOKEN_INVALID',
          'The recovery link is invalid or expired.',
        );
      const consumed = await tx.passwordResetToken.updateMany({
        where: { id: token.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (consumed.count !== 1)
        throw new HttpError(
          400,
          'RESET_TOKEN_INVALID',
          'The recovery link is invalid or expired.',
        );
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.passwordResetToken.deleteMany({
        where: { userId: user.id, id: { not: token.id } },
      });
    });
    reply.clearCookie('armtec_session', { path: '/' });
    return ok(req, {});
  });
}
