import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from './db.js';
import { maintenanceStatus } from './maintenance-status.mjs';
import { actor, roles, HttpError } from './auth.js';
import {
  MIN_BANK,
  selectQuestions,
  validateQuestion,
  gradeItems,
  attemptView,
  snapshotQuestion,
} from './programming-quiz-domain.mjs';
const localeInput = z.enum(['hy', 'en', 'ru']).catch('hy');
const includeItems = {
  items: { include: { answer: true }, orderBy: { position: 'asc' as const } },
};
const attemptId = (req: any) => z.string().uuid().parse(req.params.id);
const locale = (req: any) => localeInput.parse(req.query?.locale);
const fail = (code: string, status = 409): never => {
  throw new HttpError(status, code, code);
};
async function lockAttempt(tx: any, id: string, userId: string) {
  await tx.$queryRaw`SELECT id FROM "ProgrammingQuizAttempt" WHERE id=${id}::uuid AND "userId"=${userId}::uuid FOR UPDATE`;
  const a = await tx.programmingQuizAttempt.findFirst({
    where: { id, userId },
    include: includeItems,
  });
  if (!a) fail('NOT_FOUND', 404);
  return a;
}
async function finish(tx: any, a: any, now = new Date()) {
  if (a.status === 'FINISHED') return a;
  const finishedAt = new Date(Math.min(now.getTime(), a.expiresAt.getTime()));
  await tx.programmingQuizAttempt.update({
    where: { id: a.id },
    data: { status: 'FINISHED', finishedAt, score: gradeItems(a.items).score },
  });
  return { ...a, status: 'FINISHED', finishedAt };
}
async function expire(tx: any, a: any) {
  return a.status === 'ACTIVE' && a.expiresAt <= new Date() ? finish(tx, a) : a;
}
export async function sweepProgrammingQuizzes() {
  const expired = await db.programmingQuizAttempt.findMany({
    where: { status: 'ACTIVE', expiresAt: { lte: new Date() } },
    select: { id: true, userId: true },
    orderBy: [{ expiresAt: 'asc' }, { id: 'asc' }],
    take: 100,
  });
  for (const a of expired)
    await db.$transaction(async (tx) =>
      expire(tx, await lockAttempt(tx, a.id, a.userId)),
    );
}
export async function registerProgrammingQuizzes(app: FastifyInstance) {
  const ok = (req: any, data: any) => ({ ok: true, data, requestId: req.id });
  const read = { config: { rateLimit: { max: 240, timeWindow: '1 minute' } } };
  const mutate = {
    bodyLimit: 8192,
    config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
  };
  app.get('/api/programming-tests/languages', read, async (req) => {
    const user = await actor(req);
    const [languages, history, active] = await Promise.all([
      db.programmingQuizLanguage.findMany({
      where: { enabled: true },
      include: {
        _count: {
          select: { questions: { where: { active: true, verified: true } } },
        },
      },
      }),
      db.programmingQuizAttempt.groupBy({
      by: ['languageSlug'],
      where: { userId: user.id, status: 'FINISHED' },
      _count: { _all: true },
      _max: { score: true },
      }),
      db.programmingQuizAttempt.findFirst({
      where: { userId: user.id, status: 'ACTIVE' },
      select: { id: true, languageSlug: true },
      }),
    ]);
    const summaries = new Map(history.map((row) => [row.languageSlug, row]));
    return ok(req, {
      languages: languages
        .filter((l) => l._count.questions >= MIN_BANK)
        .map((l) => ({
          slug: l.slug,
          name: l.name,
          description:
            (l.description as any)[locale(req)] || (l.description as any).hy,
          completed: summaries.get(l.slug)?._count._all ?? 0,
          best: summaries.get(l.slug)?._max.score ?? null,
          questionCount: l._count.questions,
        })),
      active,
    });
  });
  app.post('/api/programming-tests/start', mutate, async (req) => {
    const user = await actor(req);
    const { languageSlug } = z
      .object({ languageSlug: z.string().regex(/^[a-z0-9-]{1,40}$/) })
      .strict()
      .parse(req.body);
    const result = await db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id=${user.id}::uuid FOR UPDATE`;
        const old = await tx.programmingQuizAttempt.findFirst({
          where: { userId: user.id, status: 'ACTIVE' },
          include: includeItems,
        });
        if (old) {
          const checked = await expire(
            tx,
            await lockAttempt(tx, old.id, user.id),
          );
          if (checked.status === 'ACTIVE') return checked;
        }
        const language = await tx.programmingQuizLanguage.findUnique({
          where: { slug: languageSlug },
        });
        if (!language?.enabled) fail('QUIZ_UNAVAILABLE');
        const questions = await tx.programmingQuizQuestion.findMany({
          where: { languageSlug, active: true, verified: true },
        });
        if (questions.length < MIN_BANK) fail('QUIZ_UNAVAILABLE');
        try {
          questions.forEach(validateQuestion);
        } catch {
          fail('QUIZ_UNAVAILABLE');
        }
        const exposures = await tx.programmingQuizExposure.findMany({
          where: { userId: user.id, question: { languageSlug } },
        });
        let selected;
        try {
          selected = selectQuestions(
            questions,
            exposures,
            language!.distribution as number[],
          );
        } catch {
          fail('QUIZ_UNAVAILABLE');
        }
        const startedAt = new Date(),
          expiresAt = new Date(startedAt.getTime() + 300000);
        const a = await tx.programmingQuizAttempt.create({
          data: {
            userId: user.id,
            languageSlug,
            startedAt,
            expiresAt,
            items: {
              create: selected!.map(
                ({ question: q, optionOrder }: any, position: number) => ({
                  questionId: q.id,
                  position,
                  ...snapshotQuestion(q, optionOrder),
                }),
              ),
            },
          },
          include: includeItems,
        });
        for (const { question: q } of selected!)
          await tx.programmingQuizExposure.upsert({
            where: { userId_questionId: { userId: user.id, questionId: q.id } },
            create: {
              userId: user.id,
              questionId: q.id,
              lastSeenAt: startedAt,
            },
            update: { lastSeenAt: startedAt, count: { increment: 1 } },
          });
        return a;
      },
      { timeout: 15000 },
    );
    return ok(req, attemptView(result, locale(req)));
  });
  app.get('/api/programming-tests/attempts/:id', read, async (req) => {
    const user = await actor(req);
    const a = await db.$transaction(async (tx) =>
      expire(tx, await lockAttempt(tx, attemptId(req), user.id)),
    );
    return ok(req, attemptView(a, locale(req)));
  });
  app.put('/api/programming-tests/attempts/:id/answer', mutate, async (req) => {
    const user = await actor(req);
    const input = z
      .object({
        itemId: z.string().uuid(),
        optionId: z.string().min(1).max(80).nullable(),
      })
      .strict()
      .parse(req.body);
    const a = await db.$transaction(async (tx) => {
      const current = await lockAttempt(tx, attemptId(req), user.id);
      const item = current.items.find((i: any) => i.id === input.itemId);
      if (
        !item ||
        (input.optionId && !item.optionOrder.includes(input.optionId))
      )
        fail('INVALID_ANSWER', 400);
      const checked = await expire(tx, current);
      if (checked.status === 'FINISHED') return checked;
      if (input.optionId)
        await tx.programmingQuizAnswer.upsert({
          where: { itemId: item.id },
          create: { itemId: item.id, optionId: input.optionId },
          update: { optionId: input.optionId },
        });
      else
        await tx.programmingQuizAnswer.deleteMany({
          where: { itemId: item.id },
        });
      return tx.programmingQuizAttempt.findUniqueOrThrow({
        where: { id: current.id },
        include: includeItems,
      });
    });
    return ok(req, attemptView(a, locale(req)));
  });
  app.post(
    '/api/programming-tests/attempts/:id/finish',
    mutate,
    async (req) => {
      z.object({}).strict().parse(req.body);
      const user = await actor(req);
      const a = await db.$transaction(async (tx) =>
        finish(tx, await lockAttempt(tx, attemptId(req), user.id)),
      );
      return ok(req, attemptView(a, locale(req)));
    },
  );
  app.get('/api/programming-tests/statistics', read, async (req) => {
    const user = await actor(req);
    // Finalize this user's due attempt even if a background worker was offline.
    const due = await db.programmingQuizAttempt.findFirst({
      where: {
        userId: user.id,
        status: 'ACTIVE',
        expiresAt: { lte: new Date() },
      },
    });
    if (due)
      await db.$transaction(async (tx) =>
        expire(tx, await lockAttempt(tx, due.id, user.id)),
      );
    const all = await db.programmingQuizAttempt.findMany({
      where: { userId: user.id, status: 'FINISHED' },
      include: includeItems,
      orderBy: [{ finishedAt: 'asc' }, { id: 'asc' }],
    });
    const topics = await db.programmingQuizTopic.findMany({
      include: { language: true },
    });
    const topicStats = topics
      .map((topic) => {
        const items = all
          .flatMap((a) => a.items)
          .filter((i) => (i.snapshot as any).topicId === topic.id);
        const answered = items.filter((i) => i.answer).length,
          correct = items.filter(
            (i) => i.answer?.optionId === (i.snapshot as any).correctOptionId,
          ).length;
        return {
          id: topic.id,
          title: (topic.title as any)[locale(req)] || (topic.title as any).hy,
          languageSlug: topic.languageSlug,
          answered,
          correct,
          incorrect: answered - correct,
          unanswered: items.length - answered,
          accuracy: answered ? Math.round((correct / answered) * 100) : null,
          lessonPath: topic.lessonPath,
        };
      })
      .filter((t) => t.answered || t.unanswered);
    const history = all.map((a) => ({
      id: a.id,
      languageSlug: a.languageSlug,
      finishedAt: a.finishedAt,
      timeUsed: Math.min(
        300,
        Math.round((a.finishedAt!.getTime() - a.startedAt.getTime()) / 1000),
      ),
      ...gradeItems(a.items),
    }));
    const sum = (
      key: 'score' | 'correct' | 'incorrect' | 'unanswered' | 'timeUsed',
    ) => history.reduce((n, a) => n + a[key], 0);
    return ok(req, {
      summary: {
        total: history.length,
        average: history.length ? sum('score') / history.length : null,
        best: history.length ? Math.max(...history.map((a) => a.score)) : null,
        correct: sum('correct'),
        incorrect: sum('incorrect'),
        unanswered: sum('unanswered'),
        averageTime: history.length ? sum('timeUsed') / history.length : null,
      },
      history,
      topics: topicStats,
      byLanguage: [...new Set(history.map((a) => a.languageSlug))].map(
        (languageSlug) => {
          const rows = history.filter((a) => a.languageSlug === languageSlug);
          return {
            languageSlug,
            total: rows.length,
            average: rows.reduce((n, a) => n + a.score, 0) / rows.length,
            best: Math.max(...rows.map((a) => a.score)),
            latest: rows.at(-1)!.score,
          };
        },
      ),
    });
  });
  const questionInput = z
    .object({
      id: z.string().regex(/^[a-zA-Z0-9-]{1,100}$/),
      languageSlug: z.string().max(40),
      topicId: z.string().max(100),
      difficulty: z.number().int().min(1).max(3),
      semanticKey: z.string().min(1).max(120),
      correctOptionId: z.string().min(1).max(80),
      content: z.record(z.unknown()),
      active: z.boolean(),
      verified: z.boolean(),
    })
    .strict();
  app.get('/api/admin/programming-tests', read, async (req) => {
    const user = await actor(req);
    roles(user, ['ADMIN']);
    const { after } = z
      .object({ after: z.string().max(100).optional() })
      .parse(req.query);
    const questions = await db.programmingQuizQuestion.findMany({
      orderBy: { id: 'asc' },
      take: 101,
      ...(after ? { cursor: { id: after }, skip: 1 } : {}),
      include: {
        items: {
          where: { attempt: { status: 'FINISHED' } },
          select: { snapshot: true, answer: { select: { optionId: true } } },
        },
      },
    });
    const nextCursor = questions.length > 100 ? questions[99].id : null;
    if (questions.length > 100) questions.pop();
    return ok(req, {
      nextCursor,
      languages: await db.programmingQuizLanguage.findMany(),
      topics: await db.programmingQuizTopic.findMany(),
      questions: questions.map(({ items, ...q }) => ({
        ...q,
        usage: items.length,
        incorrect: items.filter(
          (i) =>
            i.answer &&
            i.answer.optionId !== (i.snapshot as any).correctOptionId,
        ).length,
        errorRate: items.some((i) => i.answer)
          ? Math.round(
              (items.filter(
                (i) =>
                  i.answer &&
                  i.answer.optionId !== (i.snapshot as any).correctOptionId,
              ).length /
                items.filter((i) => i.answer).length) *
                100,
            )
          : null,
      })),
    });
  });
  app.put(
    '/api/admin/programming-tests/question',
    {
      bodyLimit: 65536,
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    },
    async (req) => {
      const user = await actor(req);
      roles(user, ['ADMIN']);
      const input = questionInput.parse(req.body);
      try {
        validateQuestion(input);
      } catch {
        fail('INVALID_QUESTION', 400);
      }
      const topic = await db.programmingQuizTopic.findFirst({
        where: { id: input.topicId, languageSlug: input.languageSlug },
      });
      if (!topic || (input.active && !input.verified))
        fail('INVALID_QUESTION', 400);
      const q = await db.$transaction(async (tx) => {
        const saved = await tx.programmingQuizQuestion.upsert({
          where: { id: input.id },
          create: input as any,
          update: { ...input, version: { increment: 1 } } as any,
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            role: user.role,
            action: 'QUIZ_QUESTION_SAVE',
            target: saved.id,
            requestId: req.id,
            summary: { version: saved.version, active: saved.active },
          },
        });
        return saved;
      });
      return ok(req, q);
    },
  );
  if (process.env.ARMTEC_API_TEST !== 'true') {
    const status = maintenanceStatus(app.log, 'quiz-expiry', 5000);
    let sweeping = false;
    const tick = () => {
      if (sweeping) return;
      sweeping = true;
      void sweepProgrammingQuizzes()
        .then(status.success, status.failure)
        .finally(() => { sweeping = false; });
    };
    const timer = setInterval(tick, 5000);
    tick();
    timer.unref();
    app.addHook('onClose', async () => clearInterval(timer));
  }
}
