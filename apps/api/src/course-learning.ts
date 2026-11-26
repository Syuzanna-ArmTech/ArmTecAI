import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { isDeepStrictEqual } from 'node:util';
import { db } from './db.js';
import { actor, roles, HttpError, throttle } from './auth.js';
import { validateAttachment, gradeQuiz } from './learning-rules.mjs';
import { courseSummaries } from './course-summaries.js';

const localized = z
  .object({
    hy: z.string().min(1).max(16000),
    en: z.string().min(1).max(16000),
    ru: z.string().min(1).max(16000),
  })
  .strict();
const localizedList = z
  .object({
    hy: z.array(z.string().min(1).max(1200)).min(1).max(50),
    en: z.array(z.string().min(1).max(1200)).min(1).max(50),
    ru: z.array(z.string().min(1).max(1200)).min(1).max(50),
  })
  .strict();
const section = z
  .object({
    title: z.string().min(1).max(300),
    paragraphs: z.array(z.string().min(1).max(12000)).min(1).max(20),
  })
  .strict();
const material = z
  .object({
    title: z.string().min(1).max(300),
    summary: z.string().min(1).max(2000),
    objectives: z.array(z.string().min(1).max(1200)).min(1).max(15),
    sections: z.array(section).min(1).max(20),
    examples: z
      .array(
        z
          .object({
            title: z.string().min(1).max(300),
            code: z.string().max(20000),
            explanation: z.string().min(1).max(5000),
          })
          .strict(),
      )
      .min(1)
      .max(15),
  })
  .strict();
const questionSchema = z
  .object({
    sortOrder: z.number().int().min(0).max(100),
    prompt: localized,
    options: localizedList,
    correctOption: z.number().int().min(0).max(9),
    explanation: localized,
  })
  .strict()
  .refine((q) =>
    ['hy', 'en', 'ru'].every(
      (locale) =>
        q.options[locale as 'hy'].length === q.options.hy.length &&
        q.correctOption < q.options[locale as 'hy'].length &&
        q.options.hy.length >= 2,
    ),
  );
const assignmentSchema = z
  .object({
    kind: z.enum(['CODE', 'TEXT', 'DESIGN']),
    instructions: localized,
    fields: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-z][a-z0-9_]{0,30}$/),
            label: localized,
          })
          .strict(),
      )
      .min(1)
      .max(8),
    rubric: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-z][a-z0-9_]{0,30}$/),
            label: localized,
            max: z.number().int().min(1).max(10),
          })
          .strict(),
      )
      .min(1)
      .max(8),
  })
  .strict()
  .refine(
    (a) =>
      new Set(a.fields.map((f) => f.id)).size === a.fields.length &&
      new Set(a.rubric.map((r) => r.id)).size === a.rubric.length,
  );
const lessonInput = z
  .object({
    slug: z.string().regex(/^[a-z0-9-]{1,80}$/),
    sortOrder: z.number().int().min(0).max(1000),
    estimatedMinutes: z.number().int().min(5).max(600),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
    content: z.object({ hy: material, en: material, ru: material }).strict(),
    questions: z.array(questionSchema).min(1).max(20),
    assignment: assignmentSchema,
  })
  .strict()
  .refine(
    (l) =>
      new Set(l.questions.map((q) => q.sortOrder)).size === l.questions.length,
  );
const questionSelect = {
  id: true,
  sortOrder: true,
  prompt: true,
  options: true,
} as const;
const assignmentSelect = {
  id: true,
  kind: true,
  instructions: true,
  fields: true,
  rubric: true,
} as const;
const summarySelect = {
  id: true,
  slug: true,
  sortOrder: true,
  estimatedMinutes: true,
  content: true,
} as const;
const submissionSelect = {
  id: true,
  assignmentId: true,
  userId: true,
  response: true,
  fileName: true,
  mimeType: true,
  status: true,
  feedback: true,
  rubricScores: true,
  createdAt: true,
  reviewedAt: true,
} as const;
const getId = (params: unknown) =>
  z.object({ id: z.string().uuid() }).parse(params).id;
const fail = () => new HttpError(404, 'NOT_FOUND', 'Not found.');
async function staffCourse(
  user: { id: string; role: string },
  courseId: string,
) {
  roles(user, ['ADMIN', 'TEACHER']);
  const course = await db.course.findFirst({
    where: {
      id: courseId,
      ...(user.role === 'ADMIN'
        ? {}
        : { groups: { some: { teacherId: user.id } } }),
    },
  });
  if (!course) throw fail();
  return course;
}
async function enrolledLesson(userId: string, lessonId: string) {
  const lesson = await db.learningLesson.findFirst({
    where: {
      id: lessonId,
      status: 'PUBLISHED',
      course: { status: 'PUBLISHED', enrollments: { some: { userId } } },
    },
    include: { questions: { orderBy: { sortOrder: 'asc' } }, assignment: true },
  });
  if (!lesson) throw fail();
  return lesson;
}
async function syncCompletion(userId: string, lessonId: string) {
  const [lesson, progress] = await Promise.all([
    db.learningLesson.findUnique({
      where: { id: lessonId },
      include: { questions: true, assignment: true },
    }),
    db.lessonProgress.findUnique({
      where: { userId_lessonId: { userId, lessonId } },
    }),
  ]);
  if (!lesson) return;
  const quiz = progress?.answers as
    | { answers?: Record<string, number>; revision?: number }
    | undefined;
  const passed =
    quiz?.revision === lesson.revision &&
    gradeQuiz(lesson.questions, quiz?.answers ?? {}).passed;
  const approved = lesson.assignment
    ? await db.learningSubmission.findFirst({
        where: { userId, assignmentId: lesson.assignment.id },
        orderBy: { createdAt: 'desc' },
        select: { status: true },
      })
    : null;
  await db.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    create: {
      userId,
      lessonId,
      completed: passed && approved?.status === 'APPROVED',
    },
    update: { completed: passed && approved?.status === 'APPROVED' },
  });
}
export async function registerCourseLearning(app: FastifyInstance) {
  const ok = (req: { id: string }, data: unknown) => ({
    ok: true,
    data,
    requestId: req.id,
  });
  const publicReadLimit = {
    config: { rateLimit: { max: 240, timeWindow: '1 minute' } },
  };
  app.get('/api/academy/catalog', publicReadLimit, async (req) => {
    const { after, limit } = z.object({
      after: z.string().max(80).optional(),
      limit: z.coerce.number().int().min(1).max(48).default(24),
    }).parse(req.query);
    const rows = await courseSummaries({ after, take: limit + 1 });
    const hasMore = rows.length > limit;
    const courses = rows.slice(0, limit);
    return ok(req, { courses, nextCursor: hasMore ? courses.at(-1)!.slug : null });
  });
  app.get('/api/academy/courses', publicReadLimit, async (req) =>
    ok(
      req,
      await db.course.findMany({
        where: {
          status: 'PUBLISHED',
          lessons: { some: { status: 'PUBLISHED' } },
        },
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          metadata: true,
          lessons: {
            where: { status: 'PUBLISHED' },
            select: summarySelect,
            orderBy: { sortOrder: 'asc' },
          },
        },
        orderBy: { slug: 'asc' },
      }),
    ),
  );
  app.get('/api/academy/courses/:slug', publicReadLimit, async (req) => {
    const { slug } = z.object({ slug: z.string().max(80) }).parse(req.params);
    const { view } = z.object({ view: z.literal('summary').optional() }).parse(req.query);
    if (view === 'summary') {
      const [course] = await courseSummaries({ slug, take: 1 });
      if (!course) throw fail();
      return ok(req, course);
    }
    const course = await db.course.findFirst({
      where: {
        OR: [
          { slug },
          ...(/^[0-9a-f-]{36}$/i.test(slug) ? [{ id: slug }] : []),
        ],
        status: 'PUBLISHED',
      },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        metadata: true,
        lessons: {
          where: { status: 'PUBLISHED' },
          select: summarySelect,
          orderBy: { sortOrder: 'asc' },
        },
      },
    });
    if (!course) throw fail();
    return ok(req, course);
  });
  app.get('/api/academy/lessons/:id', publicReadLimit, async (req) => {
    const lesson = await db.learningLesson.findFirst({
      where: {
        id: getId(req.params),
        status: 'PUBLISHED',
        course: { status: 'PUBLISHED' },
      },
      select: {
        ...summarySelect,
        courseId: true,
        course: { select: { slug: true, metadata: true } },
        questions: { select: questionSelect, orderBy: { sortOrder: 'asc' } },
        assignment: { select: assignmentSelect },
      },
    });
    if (!lesson) throw fail();
    return ok(req, lesson);
  });
  app.get(
    '/api/academy/me',
    { config: { rateLimit: { max: 100, timeWindow: '1 minute' } } },
    async (req) => {
      const user = await actor(req);
      const [enrollments, progress, submissions] = await Promise.all([
        db.enrollment.findMany({
          where: { userId: user.id },
          select: { courseId: true },
        }),
        db.lessonProgress.findMany({
          where: { userId: user.id },
          select: { lessonId: true, completed: true, answers: true },
        }),
        db.learningSubmission.findMany({
          where: { userId: user.id },
          select: submissionSelect,
          orderBy: { createdAt: 'desc' },
          take: 200,
        }),
      ]);
      return ok(req, { enrollments, progress, submissions });
    },
  );
  app.post(
    '/api/academy/lessons/:id/quiz',
    { bodyLimit: 8192 },
    async (req) => {
      const user = await actor(req),
        lesson = await enrolledLesson(user.id, getId(req.params));
      await throttle(`quiz:${user.id}`, 100, 3600000);
      const { answers } = z
        .object({
          answers: z.record(z.string().uuid(), z.number().int().min(0).max(9)),
        })
        .strict()
        .parse(req.body);
      if (
        Object.keys(answers).length !== lesson.questions.length ||
        Object.keys(answers).some(
          (id) =>
            !lesson.questions.some(
              (q) =>
                q.id === id &&
                answers[id] < (q.options as { hy: string[] }).hy.length,
            ),
        )
      )
        throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid quiz answers.');
      const grade = gradeQuiz(lesson.questions, answers);
      await db.$transaction([
        db.learningQuizAttempt.create({
          data: {
            userId: user.id,
            lessonId: lesson.id,
            revision: lesson.revision,
            answers,
            correct: grade.correct,
            total: lesson.questions.length,
          },
        }),
        db.lessonProgress.upsert({
          where: { userId_lessonId: { userId: user.id, lessonId: lesson.id } },
          create: {
            userId: user.id,
            lessonId: lesson.id,
            answers: {
              answers,
              correct: grade.correct,
              total: lesson.questions.length,
              revision: lesson.revision,
            },
          },
          update: {
            answers: {
              answers,
              correct: grade.correct,
              total: lesson.questions.length,
              revision: lesson.revision,
            },
          },
        }),
      ]);
      await syncCompletion(user.id, lesson.id);
      return ok(req, {
        correct: grade.correct,
        total: lesson.questions.length,
        passed: grade.passed,
      });
    },
  );
  app.post(
    '/api/academy/lessons/:id/submissions',
    { bodyLimit: 7100000 },
    async (req, reply) => {
      const user = await actor(req),
        lesson = await enrolledLesson(user.id, getId(req.params));
      await throttle(`project:${user.id}`, 20, 3600000);
      if (!lesson.assignment) throw fail();
      const input = z
        .object({
          response: z.record(
            z.string().max(31),
            z.string().trim().min(10).max(30000),
          ),
          attachment: z
            .object({
              name: z.string().max(120),
              mime: z.enum(['image/png', 'image/jpeg', 'application/pdf']),
              base64: z.string().max(6990510),
            })
            .strict()
            .optional(),
        })
        .strict()
        .parse(req.body);
      const fields = lesson.assignment.fields as { id: string }[];
      if (
        Object.keys(input.response).length !== fields.length ||
        fields.some((f) => !input.response[f.id])
      )
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          'Complete all assignment fields.',
        );
      if (input.attachment && lesson.assignment.kind !== 'DESIGN')
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          'Attachments are only accepted for design projects.',
        );
      let file: Buffer | undefined;
      if (input.attachment) {
        try {
          file = validateAttachment(input.attachment);
        } catch {
          throw new HttpError(400, 'INVALID_ATTACHMENT', 'Invalid attachment.');
        }
      }
      if (lesson.assignment.kind === 'DESIGN' && !file)
        throw new HttpError(
          400,
          'INVALID_ATTACHMENT',
          'Attach a design export.',
        );
      const row = await db.learningSubmission.create({
        data: {
          assignmentId: lesson.assignment.id,
          userId: user.id,
          response: input.response,
          ...(file
            ? {
                file,
                fileName: input.attachment!.name.replace(
                  /[^\p{L}\p{N}_. -]/gu,
                  '_',
                ),
                mimeType: input.attachment!.mime,
              }
            : {}),
        },
        select: submissionSelect,
      });
      await syncCompletion(user.id, lesson.id);
      reply.code(201);
      return ok(req, row);
    },
  );
  app.get('/api/academy/submissions/:id/file', async (req, reply) => {
    const user = await actor(req);
    const row = await db.learningSubmission.findUnique({
      where: { id: getId(req.params) },
      include: { assignment: { include: { lesson: true } } },
    });
    if (!row?.file) throw fail();
    if (row.userId !== user.id) {
      await staffCourse(user, row.assignment.lesson.courseId);
      if (
        user.role === 'TEACHER' &&
        !(await db.enrollment.findFirst({
          where: {
            userId: row.userId,
            courseId: row.assignment.lesson.courseId,
            group: { teacherId: user.id },
          },
        }))
      )
        throw fail();
    }
    reply
      .header('Content-Type', 'application/octet-stream')
      .header(
        'Content-Disposition',
        `attachment; filename="project.${row.mimeType === 'image/png' ? 'png' : row.mimeType === 'image/jpeg' ? 'jpg' : 'pdf'}"`,
      )
      .header('X-Content-Type-Options', 'nosniff');
    return reply.send(Buffer.from(row.file));
  });
  app.get('/api/teacher/academy', async (req) => {
    const user = await actor(req);
    roles(user, ['TEACHER', 'ADMIN']);
    return ok(
      req,
      await db.course.findMany({
        where:
          user.role === 'ADMIN'
            ? {}
            : { groups: { some: { teacherId: user.id } } },
        include: {
          lessons: {
            orderBy: { sortOrder: 'asc' },
            include: {
              questions: { orderBy: { sortOrder: 'asc' } },
              assignment: true,
            },
          },
        },
      }),
    );
  });
  app.patch(
    '/api/teacher/academy/courses/:id',
    { bodyLimit: 100000 },
    async (req) => {
      const user = await actor(req),
        course = await staffCourse(user, getId(req.params));
      const input = z
        .object({
          status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
          metadata: z
            .object({
              version: z.literal(1),
              title: localized,
              description: localized,
              category: z.enum([
                'programming',
                'backend',
                'frontend',
                'marketing',
                'design',
              ]),
              symbol: z.string().min(1).max(10),
              difficulty: localized,
              prerequisite: localized,
              objectives: localizedList,
              sources: z
                .array(
                  z
                    .string()
                    .url()
                    .refine((s) => s.startsWith('https://')),
                )
                .max(10),
            })
            .strict(),
        })
        .strict()
        .parse(req.body);
      await db.$transaction([
        db.course.update({
          where: { id: course.id },
          data: {
            ...input,
            title: input.metadata.title.hy,
            description: input.metadata.description.hy,
          },
        }),
        db.auditLog.create({
          data: {
            actorId: user.id,
            role: user.role,
            action: 'COURSE_CONTENT_UPDATE',
            target: course.id,
            requestId: req.id,
            summary: { status: input.status },
          },
        }),
      ]);
      return ok(req, {});
    },
  );
  app.post(
    '/api/teacher/academy/courses/:id/lessons',
    { bodyLimit: 700000 },
    async (req, reply) => {
      const user = await actor(req),
        course = await staffCourse(user, getId(req.params));
      const input = lessonInput.parse(req.body),
        { questions, assignment, ...data } = input;
      const lesson = await db.$transaction(async (tx) => {
        const row = await tx.learningLesson.create({
          data: {
            ...data,
            courseId: course.id,
            questions: { create: questions },
            assignment: { create: assignment },
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            role: user.role,
            action: 'LESSON_CREATE',
            target: row.id,
            requestId: req.id,
            summary: { status: row.status },
          },
        });
        return row;
      });
      reply.code(201);
      return ok(req, { id: lesson.id });
    },
  );
  app.put(
    '/api/teacher/academy/lessons/:id',
    { bodyLimit: 700000 },
    async (req) => {
      const user = await actor(req),
        lesson = await db.learningLesson.findUnique({
          where: { id: getId(req.params) },
          include: { assignment: true, questions: true },
        });
      if (!lesson) throw fail();
      await staffCourse(user, lesson.courseId);
      const input = lessonInput.parse(req.body),
        { questions, assignment, ...data } = input;
      const previousQuestions = lesson.questions
        .map(({ sortOrder, prompt, options, correctOption, explanation }) => ({
          sortOrder,
          prompt,
          options,
          correctOption,
          explanation,
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const quizChanged = !isDeepStrictEqual(
        previousQuestions,
        [...questions].sort((a, b) => a.sortOrder - b.sortOrder),
      );
      if (
        lesson.assignment &&
        (await db.learningSubmission.count({
          where: { assignmentId: lesson.assignment.id },
        })) &&
        (!isDeepStrictEqual(lesson.assignment.fields, assignment.fields) ||
          !isDeepStrictEqual(lesson.assignment.rubric, assignment.rubric) ||
          lesson.assignment.kind !== assignment.kind)
      )
        throw new HttpError(
          409,
          'CONTENT_IN_USE',
          'Create a new lesson to change an assignment structure that already has submissions.',
        );

      // Preserve question identities and submission links. Existing quizzes are invalidated when edited.
      await db.$transaction(async (tx) => {
        await tx.learningLesson.update({
          where: { id: lesson.id },
          data: {
            ...data,
            ...(quizChanged ? { revision: { increment: 1 } } : {}),
          },
        });
        await tx.learningQuestion.deleteMany({
          where: {
            lessonId: lesson.id,
            sortOrder: { notIn: questions.map((q) => q.sortOrder) },
          },
        });
        for (const question of questions)
          await tx.learningQuestion.upsert({
            where: {
              lessonId_sortOrder: {
                lessonId: lesson.id,
                sortOrder: question.sortOrder,
              },
            },
            create: { ...question, lessonId: lesson.id },
            update: question,
          });
        await tx.learningAssignment.upsert({
          where: { lessonId: lesson.id },
          create: { ...assignment, lessonId: lesson.id },
          update: assignment,
        });
        if (quizChanged)
          await tx.lessonProgress.updateMany({
            where: { lessonId: lesson.id },
            data: { completed: false },
          });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            role: user.role,
            action: 'LESSON_UPDATE',
            target: lesson.id,
            requestId: req.id,
            summary: { status: input.status, quizRequiresRecheck: quizChanged },
          },
        });
      });
      return ok(req, {});
    },
  );
  app.get('/api/teacher/academy/submissions', async (req) => {
    const user = await actor(req);
    roles(user, ['ADMIN', 'TEACHER']);
    const scope =
      user.role === 'ADMIN'
        ? []
        : await db.enrollment.findMany({
            where: { group: { teacherId: user.id } },
            select: { userId: true, courseId: true },
          });
    return ok(
      req,
      await db.learningSubmission.findMany({
        where:
          user.role === 'ADMIN'
            ? {}
            : {
                OR: scope.map((pair) => ({
                  userId: pair.userId,
                  assignment: { lesson: { courseId: pair.courseId } },
                })),
              },
        select: {
          ...submissionSelect,
          user: { select: { firstName: true, lastName: true } },
          assignment: {
            select: {
              ...assignmentSelect,
              lesson: { select: { id: true, courseId: true, content: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
    );
  });
  app.get('/api/teacher/academy/progress', async (req) => {
    const user = await actor(req);
    roles(user, ['ADMIN', 'TEACHER']);
    const enrollments = await db.enrollment.findMany({
      where: user.role === 'ADMIN' ? {} : { group: { teacherId: user.id } },
      select: {
        userId: true,
        courseId: true,
        user: {
          select: {
            firstName: true,
            lastName: true,
            lessonProgress: { select: { lessonId: true, completed: true } },
          },
        },
        course: {
          select: {
            metadata: true,
            lessons: { where: { status: 'PUBLISHED' }, select: { id: true } },
          },
        },
      },
    });
    return ok(
      req,
      enrollments.map((e) => {
        const lessonIds = new Set(e.course.lessons.map((l) => l.id));
        return ({
        userId: e.userId,
        courseId: e.courseId,
        name: `${e.user.firstName} ${e.user.lastName}`,
        metadata: e.course.metadata,
        total: e.course.lessons.length,
        completed: e.user.lessonProgress.filter(
          (p) =>
            p.completed && lessonIds.has(p.lessonId),
        ).length,
      });
      }),
    );
  });
  app.post('/api/teacher/academy/submissions/:id/review', async (req) => {
    const user = await actor(req);
    roles(user, ['ADMIN', 'TEACHER']);
    const row = await db.learningSubmission.findUnique({
      where: { id: getId(req.params) },
      include: { assignment: { include: { lesson: true } } },
    });
    if (!row) throw fail();
    await staffCourse(user, row.assignment.lesson.courseId);
    if (row.userId === user.id)
      throw new HttpError(403, 'FORBIDDEN', 'Self-review is not permitted.');
    if (
      user.role === 'TEACHER' &&
      !(await db.enrollment.findFirst({
        where: {
          userId: row.userId,
          courseId: row.assignment.lesson.courseId,
          group: { teacherId: user.id },
        },
      }))
    )
      throw fail();
    const input = z
      .object({
        status: z.enum(['REVISION', 'APPROVED']),
        feedback: z.string().trim().min(10).max(5000),
        rubricScores: z.record(
          z.string().max(31),
          z.number().int().min(0).max(10),
        ),
      })
      .strict()
      .parse(req.body);
    const rubric = row.assignment.rubric as { id: string; max: number }[];
    if (
      Object.keys(input.rubricScores).length !== rubric.length ||
      rubric.some(
        (r) =>
          input.rubricScores[r.id] === undefined ||
          input.rubricScores[r.id] > r.max,
      )
    )
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid rubric scores.');
    await db.$transaction([
      db.learningSubmission.update({
        where: { id: row.id },
        data: { ...input, reviewerId: user.id, reviewedAt: new Date() },
      }),
      db.auditLog.create({
        data: {
          actorId: user.id,
          role: user.role,
          action: 'PROJECT_REVIEW',
          target: row.id,
          requestId: req.id,
          summary: { status: input.status },
        },
      }),
    ]);
    await syncCompletion(row.userId, row.assignment.lessonId);
    return ok(req, {});
  });
}
