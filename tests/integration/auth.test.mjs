import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { URLSearchParams } from 'node:url';

if (
  process.env.ARMTEC_API_TEST !== 'true' ||
  !new URL(process.env.DATABASE_URL).pathname.endsWith('_test')
)
  throw Error('Dedicated test database required');
const { app } = await import('../../apps/api/dist/apps/api/src/server.js');
const { db } = await import('../../apps/api/dist/apps/api/src/db.js');
const { deliverPasswordResets, maintainAuthentication } = await import(
  '../../apps/api/dist/apps/api/src/password-recovery.js'
);
app.log.level = 'silent';
const run = randomBytes(8).toString('hex'),
  users = [],
  courses = [],
  groups = [];
const pass = 'ArmTec-test-' + randomBytes(20).toString('base64url');
let address = 1;
const email = (name) => `auth-${run}-${name}@example.test`;
const digest = (token) => createHash('sha256').update(token).digest('hex');
const session = (response) =>
  response.cookies.find((cookie) => cookie.name === 'armtec_session')?.value;
async function call(method, url, payload, token, extra = {}) {
  return app.inject({
    method,
    url,
    payload,
    remoteAddress: `192.0.2.${(address++ % 250) + 1}`,
    headers: {
      origin: 'http://localhost:3000',
      ...(method !== 'GET' ? { 'content-type': 'application/json' } : {}),
      ...(token ? { cookie: `armtec_session=${token}` } : {}),
    },
    ...extra,
  });
}
async function register(name, overrides = {}) {
  const response = await call('POST', '/api/auth/register', {
    firstName: ' Test ',
    lastName: ' Learner ',
    email: email(name),
    password: pass,
    confirmPassword: pass,
    consent: true,
    ...overrides,
  });
  if (response.statusCode === 201) users.push(response.json().data.id);
  return response;
}
let alice, bob;
test('guest session introspection never clears a newer in-flight login cookie', async () => {
  const response = await call('GET', '/api/auth/me');
  assert.equal(response.statusCode, 401);
  assert.equal(response.headers['set-cookie'], undefined);
});
test('registration commits a normalized learner, Argon2id hash, consent and hashed session', async () => {
  alice = await register('alice', {
    email: `  ${email('alice').toUpperCase()}  `,
    preferredLanguage: 'en',
  });
  assert.equal(alice.statusCode, 201);
  const user = alice.json().data;
  assert.equal(user.email, email('alice'));
  assert.equal(user.firstName, 'Test');
  assert.equal(user.role, 'LEARNER');
  assert.equal(user.preferredLanguage, 'en');
  assert.equal(user.passwordHash, undefined);
  const stored = await db.user.findUnique({ where: { id: user.id } });
  assert.match(stored.passwordHash, /^\$argon2id\$/);
  assert.ok(stored.termsAcceptedAt);
  assert.equal(stored.emailVerifiedAt, null);
  assert.equal(
    await db.researchParticipant.count({ where: { userId: user.id } }),
    0,
  );
  const cookie = alice.cookies.find((c) => c.name === 'armtec_session');
  assert.equal(cookie.httpOnly, true);
  assert.equal(cookie.sameSite.toLowerCase(), 'strict');
  assert.equal(cookie.maxAge, undefined);
  const row = await db.session.findUnique({
    where: { tokenHash: digest(session(alice)) },
  });
  assert.equal(row.userId, user.id);
  assert.ok(row.expiresAt > new Date());
  assert.notEqual(row.tokenHash, session(alice));
});
test('duplicate normalized email is rejected without creating another user', async () => {
  const response = await register('alice', {
    email: email('alice').toUpperCase(),
  });
  assert.equal(response.statusCode, 409);
  assert.equal(await db.user.count({ where: { email: email('alice') } }), 1);
});
test('server rejects empty, malformed, weak, mismatched and privilege-escalating registration input', async () => {
  for (const input of [
    { firstName: ' ' },
    { lastName: '' },
    { email: 'invalid' },
    { password: 'short', confirmPassword: 'short' },
    { password: 'x'.repeat(129) },
    { confirmPassword: 'different-long-password' },
    { consent: false },
    { role: 'ADMIN' },
    { blocked: false },
    { preferredLanguage: 'xx' },
  ]) {
    const response = await register(randomUUID(), input);
    assert.equal(response.statusCode, 400);
    assert.equal(session(response), undefined);
  }
});
test('CSRF origin, JSON format and oversized body protections reject requests', async () => {
  assert.equal(
    (
      await call('POST', '/api/auth/login', {}, null, {
        headers: {
          origin: 'https://evil.example',
          'content-type': 'application/json',
        },
      })
    ).statusCode,
    403,
  );
  assert.equal(
    (
      await call('POST', '/api/auth/login', 'a=b', null, {
        headers: {
          origin: 'http://localhost:3000',
          'content-type': 'text/plain',
        },
      })
    ).statusCode,
    415,
  );
  assert.equal(
    (await call('POST', '/api/auth/register', { firstName: 'x'.repeat(9000) }))
      .statusCode,
    413,
  );
});
test('unknown, incorrect and disabled accounts share safe failure without new sessions', async () => {
  const wrong = await call('POST', '/api/auth/login', {
    email: email('alice'),
    password: pass + 'wrong',
  });
  const missing = await call('POST', '/api/auth/login', {
    email: email('unknown'),
    password: pass,
  });
  await db.user.update({
    where: { id: alice.json().data.id },
    data: { blocked: true },
  });
  const blocked = await call('POST', '/api/auth/login', {
    email: email('alice'),
    password: pass,
  });
  assert.equal(
    (await call('GET', '/api/me', undefined, session(alice))).statusCode,
    401,
  );
  await db.user.update({
    where: { id: alice.json().data.id },
    data: { blocked: false },
  });
  for (const response of [wrong, missing, blocked]) {
    assert.equal(response.statusCode, 401);
    assert.equal(response.json().error.code, 'INVALID_CREDENTIALS');
    assert.equal(session(response), undefined);
  }
  assert.equal(wrong.json().error.message, missing.json().error.message);
  assert.equal(wrong.json().error.message, blocked.json().error.message);
});
test('login rotates the presented session and supports a bounded persistent secure cookie', async () => {
  const response = await call(
    'POST',
    '/api/auth/login',
    { email: email('alice'), password: pass, remember: true },
    session(alice),
  );
  assert.equal(response.statusCode, 200);
  assert.notEqual(session(response), session(alice));
  assert.equal(
    (await call('GET', '/api/auth/me', undefined, session(alice))).statusCode,
    401,
  );
  assert.equal(
    response.cookies.find((c) => c.name === 'armtec_session').maxAge,
    2592000,
  );
  alice = response;
  process.env.NODE_ENV = 'production';
  try {
    const secure = await call('POST', '/api/auth/login', {
      email: email('alice'),
      password: pass,
    });
    assert.equal(secure.cookies[0].secure, true);
  } finally {
    process.env.NODE_ENV = 'test';
  }
});

test('Next development fallback port authenticates without accepting forged or missing origins', async () => {
  const response = await call(
    'POST',
    '/api/auth/login',
    {
      email: email('alice'),
      password: pass,
    },
    null,
    {
      headers: {
        origin: 'http://localhost:3001',
        'content-type': 'application/json',
      },
    },
  );
  assert.equal(response.statusCode, 200);
  const token = session(response);
  assert.ok(token);
  assert.equal(
    (await call('GET', '/api/auth/me', undefined, token)).statusCode,
    200,
  );
  for (const origin of [
    undefined,
    'null',
    'http://localhost:3002',
    'https://evil.example',
  ]) {
    const rejected = await call(
      'POST',
      '/api/auth/login',
      {
        email: email('alice'),
        password: pass,
      },
      null,
      {
        headers: {
          ...(origin ? { origin } : {}),
          'content-type': 'application/json',
        },
      },
    );
    assert.equal(rejected.statusCode, 403);
    assert.equal(rejected.json().error.code, 'ORIGIN_REJECTED');
    assert.equal(session(rejected), undefined);
  }
  const logout = await call('POST', '/api/auth/logout', {}, token, {
    headers: {
      origin: 'http://localhost:3001',
      'content-type': 'application/json',
      cookie: `armtec_session=${token}`,
    },
  });
  assert.equal(logout.statusCode, 200);
  assert.equal(
    (await call('GET', '/api/auth/me', undefined, token)).statusCode,
    401,
  );
});
test('profile updates are validated and role escalation is rejected', async () => {
  const response = await call(
    'PATCH',
    '/api/me',
    { firstName: ' New ', lastName: 'Name', preferredLanguage: 'ru' },
    session(alice),
  );
  assert.equal(response.statusCode, 200);
  assert.equal(response.json().data.firstName, 'New');
  assert.equal(response.json().data.preferredLanguage, 'ru');
  assert.equal(
    (
      await call(
        'PATCH',
        '/api/me',
        { firstName: 'X', lastName: 'Y', role: 'ADMIN' },
        session(alice),
      )
    ).statusCode,
    400,
  );
});
test('real enrollment and lesson/quiz progress persist and remain private between learners', async () => {
  bob = await register('bob');
  const course = await db.course.create({
    data: {
      slug: `auth-test-${run}`,
      title: 'Auth test',
      description: 'Integration fixture',
      status: 'PUBLISHED',
    },
  });
  courses.push(course.id);
  assert.equal(
    (await call('POST', `/api/courses/${course.id}/enroll`, {}, session(alice)))
      .statusCode,
    201,
  );
  assert.equal(
    (await call('POST', `/api/courses/${course.id}/enroll`, {}, session(alice)))
      .statusCode,
    201,
  );
  assert.equal(
    await db.enrollment.count({
      where: { userId: alice.json().data.id, courseId: course.id },
    }),
    1,
  );
  const response = await call(
    'PUT',
    '/api/learning/progress/js-variables',
    {
      completed: true,
      answers: { 'variables-choice-1': 'const' },
      checked: [],
    },
    session(alice),
  );
  // Question IDs are server-validated; use the reviewed course's actual identifiers.
  if (response.statusCode !== 200) {
    const { sampleLessons } = await import(
      '../../apps/api/dist/apps/web/src/lib/learning-content.js'
    );
    const question = sampleLessons[0].questions[0];
    assert.equal(
      (
        await call(
          'PUT',
          '/api/learning/progress/js-variables',
          {
            completed: true,
            answers: { [question.id]: question.correctAnswer },
            checked: [question.id],
          },
          session(alice),
        )
      ).statusCode,
      200,
    );
  }
  const rows = (
    await call('GET', '/api/learning/progress', undefined, session(alice))
  ).json().data;
  assert.equal(rows[0].completed, true);
  assert.equal(
    (
      await call('GET', '/api/learning/progress', undefined, session(bob))
    ).json().data.length,
    0,
  );
  assert.equal(
    (
      await call(
        'PUT',
        '/api/learning/progress/js-variables',
        { completed: true, userId: bob.json().data.id },
        session(alice),
      )
    ).statusCode,
    400,
  );
  const fresh = new PrismaClient();
  try {
    assert.equal(
      (
        await fresh.lessonProgress.findUnique({
          where: {
            userId_lessonId: {
              userId: alice.json().data.id,
              lessonId: 'js-variables',
            },
          },
        })
      ).completed,
      true,
    );
  } finally {
    await fresh.$disconnect();
  }
});
test('guest and learner permissions are server-enforced; teachers are scoped to their own groups', async () => {
  assert.equal((await call('GET', '/api/learning/progress')).statusCode, 401);
  assert.equal(
    (await call('GET', '/api/admin/users', undefined, session(alice)))
      .statusCode,
    403,
  );
  assert.equal(
    (await call('GET', '/api/teacher/groups', undefined, session(alice)))
      .statusCode,
    403,
  );
  const teacher1 = await register('teacher1'),
    teacher2 = await register('teacher2');
  for (const teacher of [teacher1, teacher2])
    await db.user.update({
      where: { id: teacher.json().data.id },
      data: { role: 'TEACHER' },
    });
  const group = await db.group.create({
    data: {
      title: 'Scoped group',
      courseId: courses[0],
      teacherId: teacher1.json().data.id,
    },
  });
  groups.push(group.id);
  assert.equal(
    (
      await call(
        'GET',
        `/api/teacher/groups/${group.id}/analytics`,
        undefined,
        session(teacher1),
      )
    ).statusCode,
    200,
  );
  assert.equal(
    (
      await call(
        'GET',
        `/api/teacher/groups/${group.id}/analytics`,
        undefined,
        session(teacher2),
      )
    ).statusCode,
    404,
  );
});
test('password change verifies the old password and invalidates every prior session', async () => {
  assert.equal(
    (
      await call(
        'POST',
        '/api/auth/change-password',
        {
          currentPassword: pass + 'wrong',
          password: pass + 'new',
          confirmPassword: pass + 'new',
        },
        session(alice),
      )
    ).statusCode,
    400,
  );
  const changed = await call(
    'POST',
    '/api/auth/change-password',
    {
      currentPassword: pass,
      password: pass + 'new',
      confirmPassword: pass + 'new',
    },
    session(alice),
  );
  assert.equal(changed.statusCode, 200);
  assert.equal(
    (await call('GET', '/api/me', undefined, session(alice))).statusCode,
    401,
  );
  assert.equal(
    (await call('GET', '/api/me', undefined, session(changed))).statusCode,
    200,
  );
  assert.equal(
    (
      await call('POST', '/api/auth/login', {
        email: email('alice'),
        password: pass,
      })
    ).statusCode,
    401,
  );
  alice = changed;
});
test('recovery configuration is honest; queued provider transport is encrypted, retried and single-use', async () => {
  const previous = {
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    SESSION_SECRET: process.env.SESSION_SECRET,
  };
  delete process.env.RESEND_API_KEY;
  assert.equal(
    (
      await call('POST', '/api/auth/forgot-password', { email: email('alice') })
    ).json().error.code,
    'EMAIL_NOT_CONFIGURED',
  );
  process.env.RESEND_API_KEY = 'test-transport-only';
  process.env.EMAIL_FROM = 'learning@example.test';
  process.env.SESSION_SECRET = randomBytes(32).toString('base64url');
  try {
    const existing = await call('POST', '/api/auth/forgot-password', {
      email: email('alice'),
      preferredLanguage: 'ru',
    });
    const unknown = await call('POST', '/api/auth/forgot-password', {
      email: email('unknown'),
    });
    assert.equal(existing.statusCode, 202);
    assert.deepEqual(existing.json().data, unknown.json().data);
    let job = await db.passwordResetDelivery.findFirst({
      where: { reset: { userId: alice.json().data.id } },
    });
    assert.ok(job.encryptedToken);
    assert.equal(job.sentAt, null);
    await deliverPasswordResets(async () => {
      throw Error('provider unavailable');
    });
    job = await db.passwordResetDelivery.findUnique({ where: { id: job.id } });
    assert.equal(job.sentAt, null);
    assert.equal(job.attempts, 1);
    await db.passwordResetDelivery.update({
      where: { id: job.id },
      data: { nextAttemptAt: new Date(0) },
    });
    let recoveryToken;
    await deliverPasswordResets(async (url, options) => {
      assert.equal(url, 'https://api.resend.com/emails');
      assert.equal(
        options.headers['Idempotency-Key'],
        `password-reset/${job.id}`,
      );
      const body = JSON.parse(options.body);
      assert.match(body.subject, /восстановление/);
      const link = new URL(body.text.split('\n\n').at(-1));
      assert.equal(link.search, '');
      recoveryToken = new URLSearchParams(link.hash.slice(1)).get('token');
      return new Response('{}', { status: 200 });
    });
    assert.ok(recoveryToken);
    const record = await db.passwordResetToken.findUnique({
      where: { tokenHash: digest(recoveryToken) },
    });
    assert.ok(record);
    job = await db.passwordResetDelivery.findUnique({ where: { id: job.id } });
    assert.equal(job.encryptedToken, null);
    assert.ok(job.sentAt);
    const results = await Promise.all(
      [1, 2].map(() =>
        call('POST', '/api/auth/reset-password', {
          token: recoveryToken,
          password: pass + 'reset',
          confirmPassword: pass + 'reset',
        }),
      ),
    );
    assert.deepEqual(results.map((r) => r.statusCode).sort(), [200, 400]);
    assert.equal(
      (await call('GET', '/api/me', undefined, session(alice))).statusCode,
      401,
    );
    assert.equal(
      (
        await call('POST', '/api/auth/login', {
          email: email('alice'),
          password: pass + 'new',
        })
      ).statusCode,
      401,
    );
    alice = await call('POST', '/api/auth/login', {
      email: email('alice'),
      password: pass + 'reset',
    });
    assert.equal(alice.statusCode, 200);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
test('expired recovery links cannot change a password', async () => {
  const token = randomBytes(32).toString('base64url');
  await db.passwordResetToken.create({
    data: {
      userId: bob.json().data.id,
      tokenHash: digest(token),
      expiresAt: new Date(0),
    },
  });
  const response = await call('POST', '/api/auth/reset-password', {
    token,
    password: pass + 'expired',
    confirmPassword: pass + 'expired',
  });
  assert.equal(response.statusCode, 400);
  assert.equal(response.json().error.code, 'RESET_TOKEN_INVALID');
});
test('expiration, current-session logout and logout-all revoke server-side access', async () => {
  const login = () =>
    call('POST', '/api/auth/login', { email: email('bob'), password: pass });
  const expired = await login();
  await db.session.update({
    where: { tokenHash: digest(session(expired)) },
    data: { expiresAt: new Date(0) },
  });
  assert.equal(
    (await call('GET', '/api/me', undefined, session(expired))).statusCode,
    401,
  );
  const one = await login(),
    two = await login();
  assert.equal(
    (await call('POST', '/api/auth/logout', {}, session(one))).statusCode,
    200,
  );
  assert.equal(
    (await call('GET', '/api/me', undefined, session(one))).statusCode,
    401,
  );
  assert.equal(
    (await call('GET', '/api/me', undefined, session(two))).statusCode,
    200,
  );
  await call('POST', '/api/auth/logout-all', {}, session(two));
  assert.equal(
    (await call('GET', '/api/me', undefined, session(two))).statusCode,
    401,
  );
});
test('database-backed account throttling and per-IP throttling reject repeated login attempts', async () => {
  let limited = false;
  for (let i = 0; i < 14; i++)
    if (
      (
        await call('POST', '/api/auth/login', {
          email: email('throttle'),
          password: pass,
        })
      ).statusCode === 429
    )
      limited = true;
  assert.equal(limited, true);
  const results = [];
  for (let i = 0; i < 22; i++)
    results.push(
      await call(
        'POST',
        '/api/auth/login',
        { email: email(`ip-${i}`), password: pass },
        null,
        { remoteAddress: '198.51.100.42' },
      ),
    );
  assert.ok(results.some((result) => result.statusCode === 429));
});
test('authentication maintenance removes expired records and retains valid sessions and throttles', async () => {
  const userId = users[0];
  const past = new Date(Date.now() - 60000), future = new Date(Date.now() + 3600000);
  const expired = await db.session.create({ data: { userId, tokenHash: `${run}-expired`, expiresAt: past } });
  const valid = await db.session.create({ data: { userId, tokenHash: `${run}-valid`, expiresAt: future } });
  const reset = await db.passwordResetToken.create({ data: { userId, tokenHash: `${run}-reset`, expiresAt: past } });
  const keys = [`${run}-expired`, `${run}-valid`];
  try {
    await db.authThrottle.createMany({ data: [{ key: keys[0], expiresAt: past }, { key: keys[1], expiresAt: future }] });
    await maintainAuthentication();
    assert.equal(await db.session.findUnique({ where: { id: expired.id } }), null);
    assert.ok(await db.session.findUnique({ where: { id: valid.id } }));
    assert.equal(await db.passwordResetToken.findUnique({ where: { id: reset.id } }), null);
    assert.equal(await db.authThrottle.findUnique({ where: { key: keys[0] } }), null);
    assert.ok(await db.authThrottle.findUnique({ where: { key: keys[1] } }));
  } finally {
    await db.authThrottle.deleteMany({ where: { key: { in: keys } } });
  }
});
after(async () => {
  await db.enrollment.deleteMany({ where: { userId: { in: users } } });
  await db.group.deleteMany({ where: { id: { in: groups } } });
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.course.deleteMany({ where: { id: { in: courses } } });
  await app.close();
  await db.$disconnect();
});
