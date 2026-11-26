import 'dotenv/config';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { randomUUID } from 'node:crypto';
import { z, ZodError } from 'zod';
import { codeInput, draftInput } from '@armtec/shared';
import {
  publicTask,
  fallbackHint,
  recommend,
  csvCell,
} from '@armtec/shared/domain';
import { db } from './db.js';
import { assertDatabaseReady } from './database-status.mjs';
import { maintenanceStatus } from './maintenance-status.mjs';
import { actor, roles, HttpError } from './auth.js';
import { registerCms } from './cms.js';
import { registerAuth } from './auth-routes.js';
import { registerProgrammingQuizzes } from './programming-quizzes.js';
import { registerLearningProgress } from './learning-progress.js';
import { registerCourseLearning } from './course-learning.js';
import { startRecoveryWorker } from './password-recovery.js';
import { acceptsRequestOrigin } from './request-origin.mjs';

const applicationOrigin = new URL(
  process.env.APP_BASE_URL || 'http://localhost:3000',
).origin;
if (
  process.env.NODE_ENV === 'production' &&
  !applicationOrigin.startsWith('https://')
)
  throw new Error('Production APP_BASE_URL must use HTTPS');

export const app = Fastify({
  // Opt in only behind an edge that overwrites client-supplied forwarding headers.
  trustProxy:
    process.env.TRUSTED_PROXY_CIDRS?.split(',')
      .map((value) => value.trim())
      .filter(Boolean) || false,
  bodyLimit: 65536,
  genReqId: () => randomUUID(),
  logger: {
    redact: [
      'req.headers.cookie',
      'req.headers.authorization',
      'password',
      'req.body',
      'res.headers.set-cookie',
      'req.url',
      'code',
    ],
  },
});
await app.register(cookie);
await app.register(helmet);
await app.register(rateLimit, { max: 100, timeWindow: '1 minute' });
const ok = (req: any, data: any) => ({ ok: true, data, requestId: req.id });
const params = (req: any) => req.params as Record<string, string>;
const id = (req: any) => z.string().uuid().parse(params(req).id);
app.setErrorHandler((error, req, reply) => {
  if (!(error instanceof HttpError) && !(error instanceof ZodError)) {
    // Allowlist diagnostic categories; never log exception messages, SQL or credentials.
    const value = (error as any).code ?? (error as any).errorCode;
    const codes = ['P1000', 'P1001', 'P1002', 'P1010', 'P2021', 'P2022', 'P2024'];
    app.log.error({ requestId: req.id, category: codes.includes(value) ? value : 'INTERNAL_ERROR' },
      'Request failed; check database readiness and pnpm db:check');
  }
  const status =
    error instanceof ZodError
      ? 400
      : (error as any).code === 'P2002'
        ? 409
        : ((error as any).statusCode ?? 503);
  reply.code(status).send({
    ok: false,
    error: {
      code:
        error instanceof ZodError
          ? 'VALIDATION_ERROR'
          : error instanceof HttpError
            ? error.code
            : status === 409
              ? 'CONFLICT'
              : status === 429
                ? 'RATE_LIMITED'
                : status >= 500
                  ? 'SERVICE_UNAVAILABLE'
                  : 'INVALID_REQUEST',
      message:
        error instanceof HttpError
          ? error.message
          : status >= 500
            ? 'Ծառայությունը հասանելի չէ։ Փորձեք կրկին ավելի ուշ։'
            : error instanceof ZodError
              ? 'Ստուգեք մուտքագրված տվյալները։'
              : status === 429
                ? 'Հարցումները շատ հաճախ են։ Փորձեք ավելի ուշ։'
                : 'Հարցումը չի հաջողվել։ Ստուգեք տվյալները։',
    },
    requestId: req.id,
  });
});
app.addHook('onRequest', async (req, reply) => {
  reply.header('Cache-Control', 'no-store');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    if (
      !acceptsRequestOrigin(
        req.headers.origin,
        applicationOrigin,
        process.env.NODE_ENV,
      )
    )
      throw new HttpError(
        403,
        'ORIGIN_REJECTED',
        'Հարցման աղբյուրը թույլատրված չէ։',
      );
    if (!req.headers['content-type']?.startsWith('application/json'))
      throw new HttpError(415, 'CONTENT_TYPE', 'Պահանջվում է JSON ձևաչափ։');
  }
});
app.get('/health', async (req) =>
  ok(req, { service: 'api', runner: 'unavailable', ai: 'teacher_fallback' }),
);
app.get('/ready', async (req, reply) => {
  try {
    await assertDatabaseReady(db);
    return ok(req, { database: 'ready' });
  } catch {
    reply.code(503);
    return ok(req, { database: 'unavailable' });
  }
});
await registerAuth(app);
await registerProgrammingQuizzes(app);
await registerLearningProgress(app);
await registerCourseLearning(app);
app.get('/api/courses', async (req) =>
  ok(
    req,
    await db.course.findMany({
      where: { status: 'PUBLISHED' },
      select: { id: true, title: true, description: true, slug: true },
      take: 100,
    }),
  ),
);
app.get('/api/courses/:id/topics', async (req) =>
  ok(
    req,
    await db.topic.findMany({
      where: { courseId: id(req), course: { status: 'PUBLISHED' } },
      select: {
        id: true,
        title: true,
        sortOrder: true,
        skills: { select: { id: true, title: true } },
        tasks: {
          where: { status: 'PUBLISHED' },
          select: {
            id: true,
            versions: {
              where: { publishedAt: { not: null } },
              orderBy: { version: 'desc' },
              take: 1,
              select: { id: true, title: true, difficulty: true },
            },
          },
        },
      },
      orderBy: { sortOrder: 'asc' },
    }),
  ),
);
app.post('/api/courses/:id/enroll', async (req, reply) => {
  const user = await actor(req);
  const course = await db.course.findFirst({
    where: { id: id(req), status: 'PUBLISHED' },
  });
  if (!course) throw new HttpError(404, 'NOT_FOUND', 'Դասընթացը չի գտնվել։');
  const enrollment = await db.enrollment.upsert({
    where: { userId_courseId: { userId: user.id, courseId: course.id } },
    create: { userId: user.id, courseId: course.id },
    update: {},
  });
  reply.code(201);
  return ok(req, enrollment);
});
async function taskFor(userId: string, taskId: string) {
  const version = await db.taskVersion.findFirst({
    where: {
      taskId,
      publishedAt: { not: null },
      task: {
        status: 'PUBLISHED',
        topic: { course: { enrollments: { some: { userId } } } },
      },
    },
    orderBy: { version: 'desc' },
    include: { tests: true, skills: true },
  });
  if (!version)
    throw new HttpError(
      404,
      'NOT_FOUND',
      'Առաջադրանքը հասանելի չէ։ Նախ միացեք դասընթացին։',
    );
  return version;
}
app.get('/api/tasks/:id', async (req) => {
  const user = await actor(req);
  return ok(req, publicTask(await taskFor(user.id, id(req))));
});
app.get('/api/tasks/:id/draft', async (req) => {
  const user = await actor(req);
  const version = await taskFor(user.id, id(req));
  return ok(
    req,
    await db.draftCode.findUnique({
      where: {
        userId_taskVersionId: { userId: user.id, taskVersionId: version.id },
      },
    }),
  );
});
app.put('/api/tasks/:id/draft', async (req) => {
  const user = await actor(req),
    input = draftInput.parse(req.body),
    version = await taskFor(user.id, id(req));
  if (version.id !== input.taskVersionId)
    throw new HttpError(
      409,
      'VERSION_CONFLICT',
      'Առաջադրանքի տարբերակը փոխվել է։ Վերբեռնեք էջը։',
    );
  const saved = await db.$transaction(async (tx) => {
    if (input.revision === 0)
      return tx.draftCode.create({
        data: { userId: user.id, taskVersionId: version.id, code: input.code },
      });
    const updated = await tx.draftCode.updateMany({
      where: {
        userId: user.id,
        taskVersionId: version.id,
        revision: input.revision,
      },
      data: { code: input.code, revision: { increment: 1 } },
    });
    if (!updated.count)
      throw new HttpError(
        409,
        'DRAFT_CONFLICT',
        'Սևագիրը փոխվել է այլ պատուհանում։ Պահպանեք ձեր պատճենը։',
      );
    return tx.draftCode.findUnique({
      where: {
        userId_taskVersionId: { userId: user.id, taskVersionId: version.id },
      },
    });
  });
  return ok(req, saved);
});
for (const mode of ['run', 'submit'])
  app.post(
    `/api/tasks/:id/${mode}`,
    { config: { rateLimit: { max: 15, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const user = await actor(req),
        input = codeInput.parse(req.body),
        version = await taskFor(user.id, id(req));
      if (input.taskVersionId !== version.id)
        throw new HttpError(
          409,
          'VERSION_CONFLICT',
          'Առաջադրանքը թարմացվել է։ Վերբեռնեք էջը։',
        );
      const result = await db.$transaction(async (tx) => {
        const prior = await tx.submission.findUnique({
          where: {
            userId_idempotencyKey: {
              userId: user.id,
              idempotencyKey: input.idempotencyKey,
            },
          },
        });
        if (prior) {
          if (
            prior.taskVersionId !== version.id ||
            prior.mode !== mode ||
            prior.code !== input.code
          )
            throw new HttpError(
              409,
              'IDEMPOTENCY_CONFLICT',
              'Հարցման նույնացուցիչը արդեն օգտագործվել է։',
            );
          return prior;
        }
        const submission = await tx.submission.create({
          data: {
            userId: user.id,
            taskVersionId: version.id,
            code: input.code,
            idempotencyKey: input.idempotencyKey,
            mode,
            status: 'UNAVAILABLE',
          },
        });
        await tx.analyticsEvent.create({
          data: {
            id: randomUUID(),
            actorId: user.id,
            type: mode === 'run' ? 'code_run' : 'code_submitted',
            taskVersionId: version.id,
            metrics: { submissionId: submission.id },
          },
        });
        return submission;
      });
      reply.code(202);
      return ok(req, {
        id: result.id,
        status: result.status,
        message: 'Ստուգման ծառայությունը ժամանակավորապես անհասանելի է',
      });
    },
  );
async function ownSubmission(req: any) {
  const user = await actor(req);
  const sub = await db.submission.findFirst({
    where: { id: id(req), userId: user.id },
    include: {
      hints: true,
      taskVersion: true,
      results: { include: { testCase: true } },
    },
  });
  if (!sub) throw new HttpError(404, 'NOT_FOUND', 'Ներկայացումը չի գտնվել։');
  return sub;
}
app.get('/api/submissions/:id', async (req) => {
  const sub = await ownSubmission(req);
  return ok(req, {
    id: sub.id,
    status: sub.status,
    score: sub.score,
    mode: sub.mode,
    hints: sub.hints,
    publicResults: sub.results
      .filter((r) => r.testCase.visibility === 'PUBLIC')
      .map((r) => ({
        testId: r.testCaseId,
        passed: r.passed,
        durationMs: r.durationMs,
      })),
    hiddenSummary: {
      total: sub.results.filter((r) => r.testCase.visibility === 'HIDDEN')
        .length,
      passed: sub.results.filter(
        (r) => r.testCase.visibility === 'HIDDEN' && r.passed,
      ).length,
    },
  });
});
app.post('/api/submissions/:id/hints', async (req) => {
  const sub = await ownSubmission(req);
  const { level } = z
    .object({ level: z.number().int().min(1).max(3) })
    .strict()
    .parse(req.body);
  const existing = sub.hints.find((h) => h.level === level);
  if (existing) return ok(req, existing);
  if (level !== sub.hints.length + 1)
    throw new HttpError(
      409,
      'HINT_ORDER',
      'Հուշումները բացեք հերթականությամբ։',
    );
  const feedback = fallbackHint(level, sub.taskVersion.hintPlan as string[]);
  return ok(
    req,
    await db.$transaction(async (tx) => {
      const hint = await tx.hint.create({
        data: {
          submissionId: sub.id,
          level,
          text: feedback.hint,
          source: 'teacher_fallback',
        },
      });
      await tx.aIFeedback.create({
        data: {
          submissionId: sub.id,
          provider: 'teacher_fallback',
          model: 'rules-1',
          payload: feedback,
        },
      });
      await tx.analyticsEvent.create({
        data: {
          id: randomUUID(),
          actorId: sub.userId,
          type: 'hint_requested',
          taskVersionId: sub.taskVersionId,
          metrics: { level, submissionId: sub.id },
        },
      });
      return hint;
    }),
  );
});
app.post('/api/hints/:id/feedback', async (req) => {
  const user = await actor(req);
  const data = z.object({ helpful: z.boolean() }).strict().parse(req.body);
  const hint = await db.hint.findFirst({
    where: { id: id(req), submission: { userId: user.id } },
  });
  if (!hint) throw new HttpError(404, 'NOT_FOUND', 'Հուշումը չի գտնվել։');
  return ok(
    req,
    await db.hintFeedback.create({ data: { hintId: hint.id, ...data } }),
  );
});
app.get('/api/learners/me/history', async (req) => {
  const user = await actor(req);
  return ok(
    req,
    await db.submission.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        status: true,
        mode: true,
        score: true,
        createdAt: true,
        taskVersion: { select: { title: true, version: true, taskId: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
  );
});
app.get('/api/learners/me/skills', async (req) => {
  const user = await actor(req);
  return ok(
    req,
    await db.userSkillScore.findMany({
      where: { userId: user.id },
      include: { skill: { select: { title: true } } },
    }),
  );
});
app.get('/api/learners/me/next-task', async (req) => {
  const user = await actor(req);
  const versions = await db.taskVersion.findMany({
    where: {
      publishedAt: { not: null },
      task: {
        status: 'PUBLISHED',
        topic: { course: { enrollments: { some: { userId: user.id } } } },
      },
    },
    select: { id: true, taskId: true, title: true, difficulty: true },
    take: 100,
  });
  const result = recommend({
    score: null,
    candidates: versions.map((t) => ({
      ...t,
      published: true,
      prerequisitesMet: true,
      completed: false,
    })),
  });
  // Diagnostic only until authoritative grader/skill evidence exists. Do not claim advanced adaptation.
  if (result.task)
    await db.nextTaskRecommendation.create({
      data: {
        userId: user.id,
        taskVersionId: result.task.id,
        reasonCode: result.reasonCode,
        reason: result.reason,
        ruleVersion: result.ruleVersion,
        scoreSnapshot: null,
      },
    });
  return ok(req, result);
});
async function scopedGroup(req: any) {
  const user = await actor(req);
  roles(user, ['TEACHER', 'ADMIN']);
  const group = await db.group.findFirst({
    where: {
      id: id(req),
      ...(user.role === 'ADMIN' ? {} : { teacherId: user.id }),
    },
    include: { enrollments: { select: { userId: true } } },
  });
  if (!group) throw new HttpError(404, 'NOT_FOUND', 'Խումբը չի գտնվել։');
  return { user, group };
}
app.get('/api/teacher/groups', async (req) => {
  const user = await actor(req);
  roles(user, ['TEACHER', 'ADMIN']);
  return ok(
    req,
    await db.group.findMany({
      where: user.role === 'ADMIN' ? {} : { teacherId: user.id },
      select: {
        id: true,
        title: true,
        _count: { select: { enrollments: true } },
      },
      take: 100,
    }),
  );
});
app.get('/api/teacher/groups/:id/analytics', async (req) => {
  const { group } = await scopedGroup(req);
  const ids = group.enrollments.map((e) => e.userId);
  const rows = await db.submission.groupBy({
    by: ['status', 'errorCategory'],
    where: { userId: { in: ids }, mode: 'submit' },
    _count: true,
    _avg: { activeMs: true, score: true },
  });
  return ok(req, { learnerCount: ids.length, rows });
});
app.get('/api/teacher/reports/export', async (req, reply) => {
  const user = await actor(req);
  roles(user, ['TEACHER', 'ADMIN']);
  const query = z
    .object({
      groupId: z.string().uuid(),
      from: z.string().datetime().optional(),
      to: z.string().datetime().optional(),
    })
    .parse(req.query);
  const group = await db.group.findFirst({
    where: {
      id: query.groupId,
      ...(user.role === 'ADMIN' ? {} : { teacherId: user.id }),
    },
    include: { enrollments: { select: { userId: true } } },
  });
  if (!group) throw new HttpError(404, 'NOT_FOUND', 'Խումբը չի գտնվել։');
  const rows = await db.submission.findMany({
    where: {
      mode: 'submit',
      userId: { in: group.enrollments.map((e) => e.userId) },
      createdAt: {
        gte: query.from ? new Date(query.from) : undefined,
        lte: query.to ? new Date(query.to) : undefined,
      },
    },
    select: {
      id: true,
      status: true,
      score: true,
      activeMs: true,
      createdAt: true,
      user: { select: { participant: { select: { id: true } } } },
      taskVersionId: true,
    },
    take: 10000,
  });
  await db.auditLog.create({
    data: {
      actorId: user.id,
      role: user.role,
      action: 'EXPORT',
      target: group.id,
      requestId: req.id,
      summary: { filters: query, count: rows.length, schemaVersion: 1 },
    },
  });
  const timestamp = new Date().toISOString();
  const records = [
    [
      'schema_version',
      'exported_at',
      'group_id',
      'from',
      'to',
      'participant_id',
      'task_version_id',
      'status',
      'score',
      'active_ms',
    ],
    ...rows.map((r) => [
      1,
      timestamp,
      group.id,
      query.from ?? '',
      query.to ?? '',
      r.user.participant?.id ?? '',
      r.taskVersionId,
      r.status,
      r.score,
      r.activeMs,
    ]),
  ];
  reply
    .header('Content-Type', 'text/csv; charset=utf-8')
    .header('Content-Disposition', 'attachment; filename="armtec-report.csv"');
  return '\uFEFF' + records.map((r) => r.map(csvCell).join(',')).join('\r\n');
});
app.get('/api/admin/system', async (req) => {
  const user = await actor(req);
  roles(user, ['ADMIN']);
  return ok(req, {
    runner: 'unavailable',
    ai: 'teacher_fallback',
    database: 'connected',
    queue: 'not_connected',
  });
});
app.get('/api/admin/users', async (req) => {
  const user = await actor(req);
  roles(user, ['ADMIN']);
  return ok(
    req,
    await db.user.findMany({
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        blocked: true,
      },
      take: 100,
      orderBy: { createdAt: 'desc' },
    }),
  );
});
app.get('/api/admin/audit', async (req) => {
  const user = await actor(req);
  roles(user, ['ADMIN']);
  return ok(
    req,
    await db.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
  );
});
app.get('/api/assessments', async (req) => {
  const user = await actor(req);
  return ok(
    req,
    await db.assessment.findMany({
      where: { group: { enrollments: { some: { userId: user.id } } } },
      select: {
        id: true,
        title: true,
        kind: true,
        startsAt: true,
        endsAt: true,
        durationMinutes: true,
        allowHints: true,
      },
    }),
  );
});
app.post('/api/assessments/:id/start', async () => {
  throw new HttpError(
    503,
    'ASSESSMENT_UNAVAILABLE',
    'Գնահատումը դեռ հասանելի չէ․ անհրաժեշտ է ստուգման ծառայության միացում։',
  );
});
app.post('/api/assessments/:id/finish', async () => {
  throw new HttpError(
    503,
    'ASSESSMENT_UNAVAILABLE',
    'Գնահատումը չի կարող ավարտվել առանց ստուգված արդյունքների։',
  );
});
app.get('/api/teacher/tasks', async (req) => {
  const user = await actor(req);
  roles(user, ['TEACHER', 'ADMIN']);
  return ok(
    req,
    await db.task.findMany({
      where:
        user.role === 'ADMIN'
          ? {}
          : { topic: { course: { groups: { some: { teacherId: user.id } } } } },
      include: {
        versions: {
          orderBy: { version: 'desc' },
          take: 1,
          select: {
            id: true,
            title: true,
            difficulty: true,
            version: true,
            validatedAt: true,
          },
        },
      },
      take: 100,
    }),
  );
});
app.post('/api/teacher/tasks/:id/validate', async (req) => {
  const user = await actor(req);
  roles(user, ['TEACHER', 'ADMIN']);
  throw new HttpError(
    503,
    'RUNNER_UNAVAILABLE',
    'Հղումային լուծման ստուգման համար անհրաժեշտ է մեկուսացված ծառայություն։',
  );
});
app.post('/api/teacher/tasks/:id/publish', async (req) => {
  const user = await actor(req);
  roles(user, ['TEACHER', 'ADMIN']);
  throw new HttpError(
    503,
    'PUBLISH_BLOCKED',
    'Հրապարակումը արգելափակված է մինչև հղումային լուծման անվտանգ ստուգումը։',
  );
});
await registerCms(app);
if (process.env.ARMTEC_API_TEST !== 'true') {
  try {
    await assertDatabaseReady(db);
    app.log.info('Application database schema is ready');
  } catch {
    app.log.warn('Application database unavailable or schema incomplete; run pnpm db:setup and check /ready. Startup does not modify the schema.');
  }
  const status = maintenanceStatus(app.log, 'authentication', 15000);
  const stopRecovery = startRecoveryWorker(status.failure, status.success);
  app.addHook('onClose', async () => stopRecovery());
  await app.listen({
    port: Number(process.env.API_PORT || process.env.PORT || 4000),
    host: process.env.API_HOST || '127.0.0.1',
  });
}
