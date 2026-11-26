// Local development checkpoint: keep the session in memory while the API restarts.
import { randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
process.loadEnvFile('.env');
if (
  process.env.NODE_ENV === 'production' ||
  new URL(process.env.DATABASE_URL).hostname !== '127.0.0.1'
)
  throw Error('Local development database required');
const db = new PrismaClient();
const email = `restart-${randomBytes(8).toString('hex')}@example.test`;
const password = randomBytes(24).toString('base64url');
let userId;
try {
  // Direct API uses its own loopback address, separate from browser proxy limits.
  const response = await fetch('http://127.0.0.1:4000/api/auth/register', {
    method: 'POST',
    headers: {
      Origin: 'http://localhost:3000',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      firstName: 'Restart',
      lastName: 'Verification',
      email,
      password,
      confirmPassword: password,
      consent: true,
    }),
  });
  const body = await response.json();
  if (response.status !== 201)
    throw Error(`Registration failed: ${body.error?.code ?? response.status}`);
  userId = body.data.id;
  const cookie = response.headers
    .getSetCookie()
    .find((value) => value.startsWith('armtec_session='))
    ?.split(';')[0];
  if (!cookie) throw Error('Session cookie missing');
  const saved = await fetch(
    'http://127.0.0.1:4000/api/learning/progress/js-variables',
    {
      method: 'PUT',
      headers: {
        Origin: 'http://localhost:3000',
        Cookie: cookie,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ completed: true }),
    },
  );
  if (!saved.ok) throw Error('Could not save progress');
  console.log(
    'Restart checkpoint ready. Restart the API, then send a newline to continue. No credentials or session tokens are printed.',
  );
  await new Promise((resolve) => process.stdin.once('data', resolve));
  const me = await fetch('http://127.0.0.1:4000/api/auth/me', {
    headers: { Cookie: cookie },
  });
  if (!me.ok || (await me.json()).data.id !== userId)
    throw Error('Session did not survive restart');
  const progress = await fetch('http://127.0.0.1:4000/api/learning/progress', {
    headers: { Cookie: cookie },
  });
  if (
    !(await progress.json()).data.some(
      (row) => row.lessonId === 'js-variables' && row.completed,
    )
  )
    throw Error('Progress did not survive restart');
  console.log(
    'PASS: registration, authenticated session and saved progress survived a real API process restart.',
  );
} finally {
  if (userId) await db.user.delete({ where: { id: userId } });
  await db.$disconnect();
  process.stdin.pause();
}
