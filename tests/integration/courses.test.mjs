import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
if (
  process.env.ARMTEC_API_TEST !== 'true' ||
  !new URL(process.env.DATABASE_URL).pathname.endsWith('_test')
)
  throw Error('Dedicated test database required');
const { app } = await import('../../apps/api/dist/apps/api/src/server.js');
const { db } = await import('../../apps/api/dist/apps/api/src/db.js');
app.log.level = 'silent';
let address = 1;
const run = randomBytes(8).toString('hex'),
  password = 'Test-' + randomBytes(20).toString('base64url'),
  userIds = [],
  groupIds = [];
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
const token = (r) => r.cookies.find((c) => c.name === 'armtec_session')?.value;
async function register(name, role = 'LEARNER') {
  const email = `courses-${run}-${name}@example.test`;
  const r = await call('POST', '/api/auth/register', {
    firstName: 'Course',
    lastName: 'Tester',
    email,
    password,
    confirmPassword: password,
    consent: true,
  });
  assert.equal(r.statusCode, 201, r.body);
  const id = r.json().data.id;
  userIds.push(id);
  if (role !== 'LEARNER')
    await db.user.update({ where: { id }, data: { role } });
  return { id, email, token: token(r) };
}
let alice, bob, teacher, outsider, admin, courses;
test('five real courses contain 44 complete published trilingual lessons and no private answers leak', async () => {
  const r = await call('GET', '/api/academy/courses');
  assert.equal(r.statusCode, 200);
  courses = r.json().data;
  assert.equal(courses.length, 5);
  assert.deepEqual(
    courses.map((c) => c.lessons.length).sort((a, b) => a - b),
    [6, 8, 10, 10, 10],
  );
  for (const c of courses) {
    const detail = await call('GET', '/api/academy/courses/' + c.slug);
    assert.equal(detail.statusCode, 200);
    for (const l of c.lessons) {
      const response = await call('GET', '/api/academy/lessons/' + l.id);
      assert.equal(response.statusCode, 200);
      const data = response.json().data;
      assert.ok(data.questions.length);
      assert.ok(!response.body.includes('correctOption'));
      assert.ok(!response.body.includes('referenceSolution'));
      for (const locale of ['hy', 'en', 'ru']) {
        assert.ok(data.content[locale].sections[0].paragraphs[0].length > 100);
        assert.ok(data.content[locale].examples.length);
        assert.ok(data.questions[0].options[locale].length >= 2);
        assert.ok(data.assignment.instructions[locale].length > 30);
      }
    }
  }
  alice = await register('alice');
  bob = await register('bob');
  teacher = await register('teacher', 'TEACHER');
  outsider = await register('outsider', 'TEACHER');
  admin = await register('admin', 'ADMIN');
});
test('enrollment is required, role and origin boundaries hold, quiz answers and reviewed projects persist', async () => {
  for (const course of courses) {
    const lesson = course.lessons[0],
      full = await db.learningLesson.findUnique({
        where: { id: lesson.id },
        include: { questions: true, assignment: true },
      });
    const correct = Object.fromEntries(
      full.questions.map((q) => [q.id, q.correctOption]),
    );
    assert.equal(
      (
        await call('POST', `/api/academy/lessons/${lesson.id}/quiz`, {
          answers: correct,
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await call(
          'POST',
          `/api/academy/lessons/${lesson.id}/quiz`,
          { answers: correct },
          alice.token,
        )
      ).statusCode,
      404,
    );
    assert.equal(
      (await call('POST', `/api/courses/${course.id}/enroll`, {}, alice.token))
        .statusCode,
      201,
    );
    const group = await db.group.create({
      data: {
        title: 'Course acceptance ' + run,
        courseId: course.id,
        teacherId: teacher.id,
      },
    });
    groupIds.push(group.id);
    await db.enrollment.update({
      where: { userId_courseId: { userId: alice.id, courseId: course.id } },
      data: { groupId: group.id },
    });
    const wrong = Object.fromEntries(
      full.questions.map((q) => [
        q.id,
        (q.correctOption + 1) % q.options.hy.length,
      ]),
    );
    assert.equal(
      (
        await call(
          'POST',
          `/api/academy/lessons/${lesson.id}/quiz`,
          { answers: wrong },
          alice.token,
        )
      ).json().data.passed,
      false,
    );
    assert.equal(
      (
        await call(
          'POST',
          `/api/academy/lessons/${lesson.id}/quiz`,
          { answers: correct },
          alice.token,
        )
      ).json().data.passed,
      true,
    );
    const response = Object.fromEntries(
      full.assignment.fields.map((f) => [
        f.id,
        f.id === 'work' && full.assignment.kind === 'CODE'
          ? 'throw new Error("This submitted code must never execute");'
          : 'Acceptance fixture: reasoned work, practical checks and limitations.',
      ]),
    );
    const payload = { response };
    if (full.assignment.kind === 'DESIGN')
      payload.attachment = {
        name: 'project.png',
        mime: 'image/png',
        base64:
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aMr8AAAAASUVORK5CYII=',
      };
    const submitted = await call(
      'POST',
      `/api/academy/lessons/${lesson.id}/submissions`,
      payload,
      alice.token,
    );
    assert.equal(submitted.statusCode, 201, submitted.body);
    const row = submitted.json().data;
    assert.equal(
      (
        await db.lessonProgress.findUnique({
          where: { userId_lessonId: { userId: alice.id, lessonId: lesson.id } },
        })
      ).completed,
      false,
    );
    const review = {
      status: 'APPROVED',
      feedback:
        'Reviewed against all rubric criteria in the acceptance workflow.',
      rubricScores: Object.fromEntries(
        full.assignment.rubric.map((r) => [r.id, r.max]),
      ),
    };
    assert.equal(
      (
        await call(
          'POST',
          '/api/teacher/academy/submissions/' + row.id + '/review',
          review,
          bob.token,
        )
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await call(
          'POST',
          '/api/teacher/academy/submissions/' + row.id + '/review',
          review,
          outsider.token,
        )
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await call(
          'POST',
          '/api/teacher/academy/submissions/' + row.id + '/review',
          review,
          teacher.token,
        )
      ).statusCode,
      200,
    );
    assert.equal(
      (
        await db.lessonProgress.findUnique({
          where: { userId_lessonId: { userId: alice.id, lessonId: lesson.id } },
        })
      ).completed,
      true,
    );
    assert.equal(
      await db.learningQuizAttempt.count({
        where: { userId: alice.id, lessonId: lesson.id },
      }),
      2,
    );
    const stored = await db.lessonProgress.findUnique({
      where: { userId_lessonId: { userId: alice.id, lessonId: lesson.id } },
    });
    assert.deepEqual(stored.answers.answers, correct);
    if (full.assignment.kind === 'DESIGN') {
      assert.equal(
        (
          await call(
            'GET',
            '/api/academy/submissions/' + row.id + '/file',
            undefined,
            bob.token,
          )
        ).statusCode,
        403,
      );
      assert.equal(
        (
          await call(
            'GET',
            '/api/academy/submissions/' + row.id + '/file',
            undefined,
            outsider.token,
          )
        ).statusCode,
        404,
      );
      const file = await call(
        'GET',
        '/api/academy/submissions/' + row.id + '/file',
        undefined,
        teacher.token,
      );
      assert.equal(file.statusCode, 200);
      assert.match(file.headers['content-disposition'], /^attachment;/);
      assert.equal(file.headers['x-content-type-options'], 'nosniff');
      const invalid = await call(
        'POST',
        `/api/academy/lessons/${lesson.id}/submissions`,
        {
          response,
          attachment: {
            name: 'bad.svg',
            mime: 'image/png',
            base64: 'PHN2Zz5iYWQ8L3N2Zz4=',
          },
        },
        alice.token,
      );
      assert.equal(invalid.statusCode, 400);
    }
  }
  assert.equal(
    (await call('GET', '/api/teacher/academy', undefined, alice.token))
      .statusCode,
    403,
  );
  const foreign = await call(
    'GET',
    '/api/teacher/academy/submissions',
    undefined,
    outsider.token,
  );
  assert.deepEqual(foreign.json().data, []);
  assert.equal(
    (
      await call(
        'POST',
        '/api/courses/' + courses[0].id + '/enroll',
        {},
        alice.token,
        {
          headers: {
            origin: 'https://untrusted.invalid',
            'content-type': 'application/json',
            cookie: 'armtec_session=' + alice.token,
          },
        },
      )
    ).statusCode,
    403,
  );
  await call('POST', '/api/auth/logout', {}, alice.token);
  const login = await call('POST', '/api/auth/login', {
    email: alice.email,
    password,
  });
  assert.equal(login.statusCode, 200);
  alice.token = token(login);
  const me = (
    await call('GET', '/api/academy/me', undefined, alice.token)
  ).json().data;
  assert.equal(me.progress.filter((p) => p.completed).length, 5);
  assert.equal(me.submissions.length, 5);
  const other = (
    await call('GET', '/api/academy/me', undefined, bob.token)
  ).json().data;
  assert.equal(other.progress.length, 0);
  assert.equal(other.submissions.length, 0);
});
test('staff editing creates drafts and publishing/archiving enforce public visibility', async () => {
  const course = courses.find((c) => c.slug === 'smm'),
    existing = await db.learningLesson.findFirst({
      where: { courseId: course.id },
      include: { questions: true, assignment: true },
    });
  const input = {
    slug: 'acceptance-' + run,
    sortOrder: 999,
    estimatedMinutes: 30,
    status: 'DRAFT',
    content: existing.content,
    questions: existing.questions.map(
      ({ sortOrder, prompt, options, correctOption, explanation }) => ({
        sortOrder,
        prompt,
        options,
        correctOption,
        explanation,
      }),
    ),
    assignment: {
      kind: existing.assignment.kind,
      instructions: existing.assignment.instructions,
      fields: existing.assignment.fields,
      rubric: existing.assignment.rubric,
    },
  };
  const denied = await call(
    'POST',
    `/api/teacher/academy/courses/${course.id}/lessons`,
    input,
    outsider.token,
  );
  assert.equal(denied.statusCode, 404);
  const created = await call(
    'POST',
    `/api/teacher/academy/courses/${course.id}/lessons`,
    input,
    teacher.token,
  );
  assert.equal(created.statusCode, 201, created.body);
  const id = created.json().data.id;
  try {
    assert.equal(
      (await call('GET', '/api/academy/lessons/' + id)).statusCode,
      404,
    );
    input.status = 'PUBLISHED';
    assert.equal(
      (
        await call(
          'PUT',
          '/api/teacher/academy/lessons/' + id,
          input,
          teacher.token,
        )
      ).statusCode,
      200,
    );
    assert.equal(
      (await call('GET', '/api/academy/lessons/' + id)).statusCode,
      200,
    );
    input.status = 'ARCHIVED';
    assert.equal(
      (
        await call(
          'PUT',
          '/api/teacher/academy/lessons/' + id,
          input,
          admin.token,
        )
      ).statusCode,
      200,
    );
    assert.equal(
      (await call('GET', '/api/academy/lessons/' + id)).statusCode,
      404,
    );
  } finally {
    await db.learningAssignment.deleteMany({ where: { lessonId: id } });
    await db.learningQuestion.deleteMany({ where: { lessonId: id } });
    await db.learningLesson.delete({ where: { id } });
  }
  assert.ok(
    await db.auditLog.count({
      where: { actorId: teacher.id, action: 'LESSON_CREATE' },
    }),
  );
});
test('no-op edits preserve completion, quiz changes retain answer history, and used rubrics cannot be rewritten', async () => {
  const course = courses.find((c) => c.slug === 'smm');
  const lesson = await db.learningLesson.findFirstOrThrow({
    where: { courseId: course.id },
    orderBy: { sortOrder: 'asc' },
    include: { questions: { orderBy: { sortOrder: 'asc' } }, assignment: true },
  });
  const before = await db.lessonProgress.findMany({
    where: { lessonId: lesson.id },
  });
  const attempts = await db.learningQuizAttempt.count({
    where: { lessonId: lesson.id },
  });
  const input = {
    slug: lesson.slug,
    sortOrder: lesson.sortOrder,
    estimatedMinutes: lesson.estimatedMinutes,
    status: lesson.status,
    content: lesson.content,
    questions: lesson.questions.map(
      ({ sortOrder, prompt, options, correctOption, explanation }) => ({
        sortOrder,
        prompt,
        options,
        correctOption,
        explanation,
      }),
    ),
    assignment: {
      kind: lesson.assignment.kind,
      instructions: lesson.assignment.instructions,
      fields: lesson.assignment.fields,
      rubric: lesson.assignment.rubric,
    },
  };
  try {
    assert.equal(
      (
        await call(
          'PUT',
          '/api/teacher/academy/lessons/' + lesson.id,
          input,
          teacher.token,
        )
      ).statusCode,
      200,
    );
    assert.deepEqual(
      await db.lessonProgress.findMany({ where: { lessonId: lesson.id } }),
      before,
    );
    const changed = JSON.parse(JSON.stringify(input));
    changed.questions[0].prompt.en += ' (revised wording)';
    assert.equal(
      (
        await call(
          'PUT',
          '/api/teacher/academy/lessons/' + lesson.id,
          changed,
          teacher.token,
        )
      ).statusCode,
      200,
    );
    const after = await db.lessonProgress.findMany({
      where: { lessonId: lesson.id },
    });
    assert.ok(after.every((p) => !p.completed));
    assert.deepEqual(
      after.map((p) => p.answers),
      before.map((p) => p.answers),
    );
    assert.equal(
      await db.learningQuizAttempt.count({ where: { lessonId: lesson.id } }),
      attempts,
    );
    const protectedRubric = JSON.parse(JSON.stringify(changed));
    protectedRubric.assignment.rubric[0].max = 5;
    assert.equal(
      (
        await call(
          'PUT',
          '/api/teacher/academy/lessons/' + lesson.id,
          protectedRubric,
          teacher.token,
        )
      ).statusCode,
      409,
    );
  } finally {
    await db.learningLesson.update({
      where: { id: lesson.id },
      data: { revision: lesson.revision },
    });
    for (const q of lesson.questions)
      await db.learningQuestion.update({
        where: { id: q.id },
        data: { prompt: q.prompt },
      });
    for (const p of before)
      await db.lessonProgress.update({
        where: { userId_lessonId: { userId: p.userId, lessonId: p.lessonId } },
        data: {
          completed: p.completed,
          answers: p.answers,
          updatedAt: p.updatedAt,
        },
      });
  }
});
test('repeated seed does not duplicate lessons or overwrite real learner progress', async () => {
  const before = await db.lessonProgress.findMany({
    where: { userId: alice.id },
    orderBy: { lessonId: 'asc' },
  });
  const ids = (
    await db.learningLesson.findMany({
      orderBy: { id: 'asc' },
      select: { id: true },
    })
  ).map((l) => l.id);
  const seed = spawnSync(
    process.execPath,
    ['--import', 'tsx', 'prisma/seed-learning.ts'],
    { env: process.env, encoding: 'utf8', windowsHide: true },
  );
  assert.equal(seed.status, 0, seed.stderr);
  assert.equal(
    await db.course.count({
      where: {
        slug: {
          in: ['javascript', 'nodejs', 'reactjs', 'smm', 'graphic-design'],
        },
      },
    }),
    5,
  );
  assert.deepEqual(
    (
      await db.learningLesson.findMany({
        orderBy: { id: 'asc' },
        select: { id: true },
      })
    ).map((l) => l.id),
    ids,
  );
  assert.deepEqual(
    await db.lessonProgress.findMany({
      where: { userId: alice.id },
      orderBy: { lessonId: 'asc' },
    }),
    before,
  );
});
test('content bursts cannot exhaust session/progress read buckets, which retain their own limits', async () => {
  const remoteAddress = '198.51.100.91';
  let burst;
  for (let index = 0; index < 101; index++)
    burst = await call('GET', '/api/courses', undefined, undefined, {
      remoteAddress,
    });
  assert.equal(burst.statusCode, 429);
  for (const path of ['/api/auth/me', '/api/me', '/api/academy/me']) {
    const response = await call('GET', path, undefined, alice.token, {
      remoteAddress,
    });
    assert.equal(response.statusCode, 200, path);
  }
  let sessionLimit;
  for (let index = 0; index < 100; index++)
    sessionLimit = await call('GET', '/api/auth/me', undefined, alice.token, {
      remoteAddress,
    });
  assert.equal(sessionLimit.statusCode, 429);
  assert.ok(Number(sessionLimit.headers['retry-after']) > 0);
  assert.equal(
    (
      await call('GET', '/api/academy/me', undefined, alice.token, {
        remoteAddress,
      })
    ).statusCode,
    200,
  );
});
after(async () => {
  await db.learningSubmission.deleteMany({
    where: { userId: { in: userIds } },
  });
  await db.learningQuizAttempt.deleteMany({
    where: { userId: { in: userIds } },
  });
  await db.lessonProgress.deleteMany({ where: { userId: { in: userIds } } });
  await db.enrollment.deleteMany({ where: { userId: { in: userIds } } });
  await db.group.deleteMany({ where: { id: { in: groupIds } } });
  await db.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
  await db.session.deleteMany({ where: { userId: { in: userIds } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await app.close();
  await db.$disconnect();
});
