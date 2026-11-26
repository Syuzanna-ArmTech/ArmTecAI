import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { quizBank, quizTopics } from '../../prisma/programming-quiz-bank.mjs';
if (
  process.env.ARMTEC_API_TEST !== 'true' ||
  !new URL(process.env.DATABASE_URL).pathname.endsWith('_test')
)
  throw Error('Dedicated test database only');
const { app } = await import('../../apps/api/dist/apps/api/src/server.js');
const { db } = await import('../../apps/api/dist/apps/api/src/db.js');
app.log.level = 'silent';
const users = [],
  tokens = {},
  run = randomBytes(8).toString('hex');
let counter = 0;
async function call(method, url, body, who = 'learner') {
  return app.inject({
    method,
    url,
    payload: body,
    remoteAddress: `192.0.2.${(++counter % 250) + 1}`,
    headers: {
      origin: 'http://localhost:3001',
      'content-type': 'application/json',
      ...(tokens[who] ? { cookie: `armtec_session=${tokens[who]}` } : {}),
    },
  });
}
before(async () => {
  await db.programmingQuizLanguage.upsert({
    where: { slug: 'javascript' },
    create: {
      slug: 'javascript',
      name: 'JavaScript',
      description: { hy: 'JS', en: 'JS', ru: 'JS' },
      enabled: true,
    },
    update: { enabled: true },
  });
  for (const t of quizTopics)
    await db.programmingQuizTopic.upsert({
      where: { id: t.id },
      create: t,
      update: {},
    });
  for (const q of quizBank)
    await db.programmingQuizQuestion.upsert({
      where: { id: q.id },
      create: q,
      update: {},
    });
  for (const [name, role] of [
    ['learner', 'LEARNER'],
    ['other', 'LEARNER'],
    ['admin', 'ADMIN'],
  ]) {
    const password = randomBytes(24).toString('base64url');
    const u = await db.user.create({
      data: {
        email: `quiz-${run}-${name}@example.test`,
        firstName: 'Quiz',
        lastName: 'Test',
        role,
        passwordHash: await argon2.hash(password),
      },
    });
    users.push(u.id);
    const login = await call(
      'POST',
      '/api/auth/login',
      { email: u.email, password },
      'guest',
    );
    assert.equal(login.statusCode, 200);
    tokens[name] = login.cookies.find((c) => c.name === 'armtec_session').value;
  }
});
after(async () => {
  await db.user.deleteMany({ where: { id: { in: users } } });
  await app.close();
  await db.$disconnect();
});
let first, second;
test('guest denied; language eligibility and zero-data statistics are real', async () => {
  assert.equal(
    (await call('GET', '/api/programming-tests/languages', undefined, 'guest'))
      .statusCode,
    401,
  );
  const languages = (
    await call('GET', '/api/programming-tests/languages')
  ).json().data.languages;
  assert.ok(
    languages.some((l) => l.slug === 'javascript' && l.questionCount >= 80),
  );
  assert.ok(!languages.some((l) => l.slug === 'python'));
  const s = (await call('GET', '/api/programming-tests/statistics')).json()
    .data;
  assert.equal(s.summary.total, 0);
  assert.equal(s.summary.average, null);
});
test('concurrent starts create one attempt with 10 unique snapshots, four opaque options and no secrets', async () => {
  const results = await Promise.all([
    call('POST', '/api/programming-tests/start', {
      languageSlug: 'javascript',
    }),
    call('POST', '/api/programming-tests/start', {
      languageSlug: 'javascript',
    }),
  ]);
  results.forEach((r) => assert.equal(r.statusCode, 200));
  first = results[0].json().data;
  assert.equal(first.id, results[1].json().data.id);
  assert.equal(first.questions.length, 10);
  assert.equal(new Date(first.expiresAt) - new Date(first.startedAt), 300000);
  const stored = await db.programmingQuizAttempt.findUnique({
    where: { id: first.id },
    include: { items: true },
  });
  assert.equal(new Set(stored.items.map((i) => i.questionId)).size, 10);
  assert.deepEqual(
    [1, 2, 3].map(
      (d) => stored.items.filter((i) => i.snapshot.difficulty === d).length,
    ),
    [4, 4, 2],
  );
  assert.equal(new Set(first.questions.map((i) => i.topicId)).size, 10);
  for (const q of first.questions) {
    assert.equal(q.options.length, 4);
    assert.equal(q.correctOptionId, undefined);
    assert.equal(q.explanation, undefined);
    assert.ok(q.options.every((o) => !/^o\d$/.test(o.id)));
  }
});
test('answers persist through retrieval and locale changes; cross-owner and foreign-option access is rejected', async () => {
  const item = first.questions[0];
  const answer = item.options[1].id;
  assert.equal(
    (
      await call('PUT', `/api/programming-tests/attempts/${first.id}/answer`, {
        itemId: item.id,
        optionId: answer,
      })
    ).statusCode,
    200,
  );
  for (const locale of ['hy', 'en', 'ru']) {
    const a = (
      await call(
        'GET',
        `/api/programming-tests/attempts/${first.id}?locale=${locale}`,
      )
    ).json().data;
    assert.equal(a.expiresAt, first.expiresAt);
    assert.equal(a.questions[0].selectedOptionId, answer);
  }
  assert.equal(
    (
      await call(
        'GET',
        `/api/programming-tests/attempts/${first.id}`,
        undefined,
        'other',
      )
    ).statusCode,
    404,
  );
  assert.equal(
    (
      await call('PUT', `/api/programming-tests/attempts/${first.id}/answer`, {
        itemId: item.id,
        optionId: 'o0',
      })
    ).statusCode,
    400,
  );
});
test('idempotent concurrent finalization scores saved answers and preserves immutable review snapshots', async () => {
  const items = await db.programmingQuizItem.findMany({
    where: { attemptId: first.id },
    orderBy: { position: 'asc' },
  });
  for (let i = 0; i < 6; i++)
    await call('PUT', `/api/programming-tests/attempts/${first.id}/answer`, {
      itemId: items[i].id,
      optionId: items[i].snapshot.correctOptionId,
    });
  const wrong = items[6].optionOrder.find(
    (id) => id !== items[6].snapshot.correctOptionId,
  );
  await call('PUT', `/api/programming-tests/attempts/${first.id}/answer`, {
    itemId: items[6].id,
    optionId: wrong,
  });
  const results = await Promise.all([
    call('POST', `/api/programming-tests/attempts/${first.id}/finish`, {}),
    call('POST', `/api/programming-tests/attempts/${first.id}/finish`, {}),
  ]);
  for (const r of results) {
    const a = r.json().data;
    assert.equal(a.score, 6);
    assert.equal(a.incorrect, 1);
    assert.equal(a.unanswered, 3);
    assert.ok(a.questions.every((q) => q.explanation && q.correctOptionId));
  }
  const before = results[0].json().data;
  assert.equal(
    (
      await call('PUT', `/api/programming-tests/attempts/${first.id}/answer`, {
        itemId: items[0].id,
        optionId: 'foreign-option',
      })
    ).statusCode,
    400,
  );
  await call('PUT', `/api/programming-tests/attempts/${first.id}/answer`, {
    itemId: items[7].id,
    optionId: items[7].snapshot.correctOptionId,
  });
  assert.equal(
    (await call('GET', `/api/programming-tests/attempts/${first.id}`)).json()
      .data.score,
    6,
  );
  const original = await db.programmingQuizQuestion.findUnique({
    where: { id: items[0].questionId },
  });
  try {
    await db.programmingQuizQuestion.update({
      where: { id: original.id },
      data: {
        content: {
          ...original.content,
          hy: {
            ...original.content.hy,
            explanation: 'Updated bank explanation',
          },
        },
      },
    });
    assert.equal(
      (await call('GET', `/api/programming-tests/attempts/${first.id}`)).json()
        .data.questions[0].explanation,
      before.questions[0].explanation,
    );
  } finally {
    await db.programmingQuizQuestion.update({
      where: { id: original.id },
      data: { content: original.content },
    });
  }
  const s = (await call('GET', '/api/programming-tests/statistics')).json()
    .data;
  assert.equal(s.summary.total, 1);
  assert.equal(s.summary.correct, 6);
  assert.equal(s.summary.incorrect, 1);
  assert.equal(s.summary.unanswered, 3);
  assert.equal(
    s.topics.reduce((n, t) => n + t.answered, 0),
    7,
  );
});
test('next attempt prioritizes unseen questions, and server expiry rejects late changes and finalizes unanswered items', async () => {
  second = (
    await call('POST', '/api/programming-tests/start', {
      languageSlug: 'javascript',
    })
  ).json().data;
  const old = await db.programmingQuizItem.findMany({
      where: { attemptId: first.id },
    }),
    fresh = await db.programmingQuizItem.findMany({
      where: { attemptId: second.id },
    });
  assert.ok(
    fresh.every((i) => !old.some((j) => j.questionId === i.questionId)),
  );
  const start = new Date(Date.now() - 301000);
  await db.programmingQuizAttempt.update({
    where: { id: second.id },
    data: { startedAt: start, expiresAt: new Date(start.getTime() + 300000) },
  });
  const r = await call(
    'PUT',
    `/api/programming-tests/attempts/${second.id}/answer`,
    {
      itemId: second.questions[0].id,
      optionId: second.questions[0].options[0].id,
    },
  );
  assert.equal(r.json().data.status, 'FINISHED');
  assert.equal(r.json().data.score, 0);
  assert.equal(r.json().data.unanswered, 10);
  assert.equal(r.json().data.timeUsed, 300);
  assert.equal(
    (await call('GET', `/api/programming-tests/attempts/${first.id}`))
      .statusCode,
    200,
  );
  assert.equal(
    (
      await call(
        'GET',
        `/api/programming-tests/attempts/${second.id}`,
        undefined,
        'other',
      )
    ).statusCode,
    404,
  );
});
test('background sweep expires idle attempts without a learner request and is idempotent', async () => {
  const { sweepProgrammingQuizzes } = await import('../../apps/api/dist/apps/api/src/programming-quizzes.js');
  await db.programmingQuizAttempt.update({
    where: { id: second.id },
    data: { status: 'ACTIVE', finishedAt: null, score: null },
  });
  await Promise.all([sweepProgrammingQuizzes(), sweepProgrammingQuizzes()]);
  const expired = await db.programmingQuizAttempt.findUniqueOrThrow({ where: { id: second.id } });
  assert.equal(expired.status, 'FINISHED');
  assert.equal(expired.score, 0);
  assert.equal(+expired.finishedAt, +expired.expiresAt);
  await sweepProgrammingQuizzes();
  assert.deepEqual(await db.programmingQuizAttempt.findUniqueOrThrow({ where: { id: second.id } }), expired);
});
test('admin validation and audit logging preserve role boundaries', async () => {
  assert.equal(
    (await call('GET', '/api/admin/programming-tests')).statusCode,
    403,
  );
  const q = { ...quizBank[0], id: `test-${run}`, semanticKey: `test-${run}` };
  delete q.version;
  try {
    assert.equal(
      (await call('PUT', '/api/admin/programming-tests/question', q))
        .statusCode,
      403,
    );
    assert.equal(
      (await call('PUT', '/api/admin/programming-tests/question', q, 'admin'))
        .statusCode,
      200,
    );
    const invalid = globalThis.structuredClone(q);
    invalid.content.en.options.pop();
    assert.equal(
      (
        await call(
          'PUT',
          '/api/admin/programming-tests/question',
          invalid,
          'admin',
        )
      ).statusCode,
      400,
    );
    assert.ok(
      await db.auditLog.findFirst({
        where: { action: 'QUIZ_QUESTION_SAVE', target: q.id },
      }),
    );
  } finally {
    await db.programmingQuizQuestion.deleteMany({ where: { id: q.id } });
    await db.auditLog.deleteMany({ where: { target: q.id } });
  }
});
