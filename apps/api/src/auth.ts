import { createHash, randomBytes } from 'node:crypto';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { db } from './db.js';
export const digest = (token: string) =>
  createHash('sha256').update(token).digest('hex');
export class HttpError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export async function throttle(key: string, limit: number, windowMs = 900000) {
  const bucket = Math.floor(Date.now() / windowMs);
  const id = digest(`${key}:${bucket}`);
  const row = await db.authThrottle.upsert({
    where: { key: id },
    create: {
      key: id,
      attempts: 1,
      expiresAt: new Date((bucket + 1) * windowMs),
    },
    update: { attempts: { increment: 1 } },
  });
  if (row.attempts > limit)
    throw new HttpError(
      429,
      'RATE_LIMITED',
      'Too many attempts. Try again later.',
    );
}
export async function actor(req: FastifyRequest) {
  const token = req.cookies.armtec_session;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token))
    throw new HttpError(
      401,
      'UNAUTHENTICATED',
      'Մուտք գործեք՝ շարունակելու համար։',
    );
  const session = await db.session.findUnique({
    where: { tokenHash: digest(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt <= new Date() || session.user.blocked)
    throw new HttpError(
      401,
      'UNAUTHENTICATED',
      'Նիստն ավարտվել է։ Կրկին մուտք գործեք։',
    );
  return session.user;
}
export function roles(user: { role: string }, allowed: string[]) {
  if (!allowed.includes(user.role))
    throw new HttpError(403, 'FORBIDDEN', 'Այս գործողության իրավունքը չունեք։');
}
export function newSession(userId: string, remember = false) {
  const token = randomBytes(32).toString('base64url');
  return {
    token,
    data: {
      userId,
      tokenHash: digest(token),
      expiresAt: new Date(
        Date.now() + (remember ? 30 * 86400000 : 8 * 3600000),
      ),
    },
  };
}
export function setSessionCookie(
  reply: FastifyReply,
  token: string,
  remember = false,
) {
  reply.setCookie('armtec_session', token, {
    path: '/',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    ...(remember ? { maxAge: 30 * 86400 } : {}),
  });
}
export const safeUser = (u: {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  preferredLanguage?: string;
}) => ({
  id: u.id,
  firstName: u.firstName,
  lastName: u.lastName,
  email: u.email,
  role: u.role,
  preferredLanguage: u.preferredLanguage ?? 'hy',
});
