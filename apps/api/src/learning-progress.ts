import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { actor, HttpError } from './auth.js';
import { db } from './db.js';
import {
  sampleLessons,
  checkLessonAnswer,
} from '../../web/src/lib/learning-content.js';

export async function registerLearningProgress(app: FastifyInstance) {
  app.get('/api/learning/progress', async (req) => {
    const user = await actor(req);
    return {
      ok: true,
      data: await db.lessonProgress.findMany({
        where: { userId: user.id },
        select: { lessonId: true, completed: true, answers: true },
      }),
      requestId: req.id,
    };
  });
  app.put(
    '/api/learning/progress/:lessonId',
    { bodyLimit: 8192 },
    async (req) => {
      const user = await actor(req);
      const { lessonId } = z
        .object({ lessonId: z.string().max(80) })
        .parse(req.params);
      const lesson = sampleLessons.find((l) => l.id === lessonId);
      if (!lesson) throw new HttpError(404, 'NOT_FOUND', 'Lesson not found.');
      const input = z
        .object({
          completed: z.boolean().optional(),
          answers: z.record(z.string().max(80), z.string().max(400)).optional(),
          checked: z.array(z.string().max(80)).max(10).optional(),
        })
        .strict()
        .parse(req.body);
      if (
        input.answers &&
        (Object.keys(input.answers).length > lesson.questions.length ||
          Object.keys(input.answers).some(
            (id) => !lesson.questions.some((q) => q.id === id),
          ))
      )
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid question.');
      if (
        input.checked?.some((id) => !lesson.questions.some((q) => q.id === id))
      )
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid question.');
      const quiz = input.answers
        ? {
            answers: input.answers,
            checked: input.checked ?? [],
            correct: lesson.questions.filter(
              (q) =>
                input.checked?.includes(q.id) &&
                checkLessonAnswer(q, input.answers?.[q.id] ?? ''),
            ).length,
          }
        : undefined;
      const data = {
        ...(input.completed !== undefined
          ? { completed: input.completed }
          : {}),
        ...(quiz ? { answers: quiz } : {}),
      };
      const row = await db.lessonProgress.upsert({
        where: { userId_lessonId: { userId: user.id, lessonId } },
        create: { userId: user.id, lessonId, ...data },
        update: data,
        select: { lessonId: true, completed: true, answers: true },
      });
      return { ok: true, data: row, requestId: req.id };
    },
  );
}
