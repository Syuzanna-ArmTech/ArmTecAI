import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { db } from './db.js';
import { digest, HttpError, throttle } from './auth.js';
import hy from '../../web/messages/hy.json' with { type: 'json' };
import en from '../../web/messages/en.json' with { type: 'json' };
import ru from '../../web/messages/ru.json' with { type: 'json' };

function configuration() {
  const secret = process.env.SESSION_SECRET ?? '';
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  let base: URL;
  try {
    base = new URL(process.env.APP_BASE_URL ?? '');
  } catch {
    return null;
  }
  if (
    !apiKey ||
    !from ||
    secret.length < 32 ||
    (base.protocol !== 'https:' &&
      !(
        process.env.NODE_ENV !== 'production' &&
        base.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(base.hostname)
      ))
  )
    return null;
  return {
    apiKey,
    from,
    base: base.origin,
    key: createHash('sha256').update(secret).digest(),
  };
}
function encrypt(token: string, key: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url');
}
function decrypt(value: string, key: Buffer) {
  const data = Buffer.from(value, 'base64url');
  const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([
    decipher.update(data.subarray(28)),
    decipher.final(),
  ]).toString('utf8');
}
export async function requestPasswordReset(
  email: string,
  locale: 'hy' | 'en' | 'ru',
) {
  const config = configuration();
  if (!config)
    throw new HttpError(
      503,
      'EMAIL_NOT_CONFIGURED',
      'Password recovery email is not configured.',
    );
  // Shared per-account throttling also applies to unknown accounts. The response is identical.
  try {
    await throttle(`reset:${email}`, 3, 3600000);
  } catch (error) {
    if (error instanceof HttpError && error.statusCode === 429) return;
    throw error;
  }
  const user = await db.user.findUnique({ where: { email } });
  if (!user || user.blocked) return;
  const token = randomBytes(32).toString('base64url');
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id}::uuid FOR UPDATE`;
    await tx.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await tx.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: digest(token),
        expiresAt: new Date(Date.now() + 1800000),
        delivery: {
          create: { locale, encryptedToken: encrypt(token, config.key) },
        },
      },
    });
  });
}

export async function deliverPasswordResets(send = fetch) {
  const config = configuration();
  if (!config) return;
  const now = new Date();
  const job = await db.passwordResetDelivery.findFirst({
    where: {
      encryptedToken: { not: null },
      sentAt: null,
      attempts: { lt: 5 },
      nextAttemptAt: { lte: now },
      OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }],
      reset: { usedAt: null, expiresAt: { gt: now }, user: { blocked: false } },
    },
    include: { reset: { include: { user: true } } },
    orderBy: { nextAttemptAt: 'asc' },
  });
  if (!job) return;
  const claimed = await db.passwordResetDelivery.updateMany({
    where: {
      id: job.id,
      sentAt: null,
      OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }],
    },
    data: {
      leaseUntil: new Date(Date.now() + 60000),
      attempts: { increment: 1 },
    },
  });
  if (!claimed.count) return;
  try {
    const token = decrypt(job.encryptedToken!, config.key);
    const messages = job.locale === 'en' ? en : job.locale === 'ru' ? ru : hy;
    // Fragment keeps recovery tokens out of HTTP access logs and Referer headers.
    const url = `${config.base}/reset-password#token=${encodeURIComponent(token)}`;
    const response = await send('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `password-reset/${job.id}`,
      },
      body: JSON.stringify({
        from: config.from,
        to: [job.reset.user.email],
        subject: messages['auth.emailSubject'],
        text: `${messages['auth.emailBody']}\n\n${url}`,
      }),
    });
    if (!response.ok) throw new Error('EMAIL_DELIVERY_FAILED');
    await db.passwordResetDelivery.update({
      where: { id: job.id },
      data: { sentAt: new Date(), encryptedToken: null, leaseUntil: null },
    });
  } catch {
    // Never log provider bodies, recipients, secrets, or recovery links.
    await db.passwordResetDelivery.updateMany({
      where: { id: job.id },
      data: {
        leaseUntil: null,
        nextAttemptAt: new Date(Date.now() + 60000 * 2 ** job.attempts),
      },
    });
  }
}
export async function maintainAuthentication() {
  const now = new Date();
  await db.passwordResetToken.deleteMany({ where: { expiresAt: { lte: now } } });
  await db.authThrottle.deleteMany({ where: { expiresAt: { lte: now } } });
  await db.session.deleteMany({ where: { expiresAt: { lte: now } } });
}
export function startRecoveryWorker(
  onFailure: (error: unknown) => void,
  onRecovery: () => void = () => {},
) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      // Cleanup must not depend on email provider configuration or delivery success.
      await maintainAuthentication();
      await deliverPasswordResets();
      onRecovery();
    } catch (error) {
      onFailure(error);
    } finally {
      running = false;
    }
  };
  const timer = setInterval(() => {
    void tick();
  }, 15000);
  timer.unref();
  void tick();
  return () => clearInterval(timer);
}
