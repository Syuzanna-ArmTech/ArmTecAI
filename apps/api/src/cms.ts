import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from './db.js';
import { actor, roles, HttpError } from './auth.js';
const versionInput = z
  .object({
    title: z.string().min(3).max(160),
    statement: z.string().min(20).max(12000),
    objective: z.string().min(3).max(600),
    difficulty: z.number().int().min(1).max(3),
    starterCode: z.string().max(30000),
    examples: z
      .array(z.object({ input: z.unknown(), output: z.unknown() }))
      .min(1)
      .max(10),
    hintPlan: z.array(z.string().min(10).max(1200)).length(3),
    referenceSolution: z.string().min(10).max(30000),
    tags: z.array(z.string().max(40)).max(20),
    tests: z
      .array(
        z.object({
          visibility: z.enum(['PUBLIC', 'HIDDEN']),
          input: z.unknown(),
          expected: z.unknown(),
          weight: z.number().int().min(1).max(100),
        }),
      )
      .min(2)
      .max(100),
  })
  .strict()
  .refine(
    (x) =>
      x.tests.some((t) => t.visibility === 'PUBLIC') &&
      x.tests.some((t) => t.visibility === 'HIDDEN'),
    'Public and hidden tests required',
  );
export async function registerCms(app: FastifyInstance) {
  const success = (req: any, data: any) => ({
    ok: true,
    data,
    requestId: req.id,
  });
  async function authorizedCourse(user: any, courseId: string) {
    const course = await db.course.findFirst({
      where: {
        id: courseId,
        ...(user.role === 'ADMIN'
          ? {}
          : { groups: { some: { teacherId: user.id } } }),
      },
    });
    if (!course)
      throw new HttpError(404, 'NOT_FOUND', 'Դասընթացը հասանելի չէ։');
  }
  app.get('/api/teacher/topics', async (req) => {
    const user = await actor(req);
    roles(user, ['TEACHER', 'ADMIN']);
    return success(
      req,
      await db.topic.findMany({
        where:
          user.role === 'ADMIN'
            ? {}
            : { course: { groups: { some: { teacherId: user.id } } } },
        select: { id: true, title: true },
        take: 100,
      }),
    );
  });
  app.post('/api/teacher/tasks', async (req, reply) => {
    const user = await actor(req);
    roles(user, ['TEACHER', 'ADMIN']);
    const input = z
      .object({ topicId: z.string().uuid(), content: versionInput })
      .strict()
      .parse(req.body);
    const topic = await db.topic.findUnique({ where: { id: input.topicId } });
    if (!topic) throw new HttpError(404, 'NOT_FOUND', 'Թեման չի գտնվել։');
    await authorizedCourse(user, topic.courseId);
    const { tests, ...content } = input.content;
    const task = await db.$transaction(async (tx) => {
      const task = await tx.task.create({
        data: {
          topicId: topic.id,
          versions: {
            create: {
              ...content,
              examples: content.examples as any,
              version: 1,
              tests: { create: tests as any },
            },
          },
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          role: user.role,
          action: 'TASK_CREATE',
          target: task.id,
          requestId: req.id,
          summary: { version: 1, status: 'DRAFT' },
        },
      });
      return task;
    });
    reply.code(201);
    return success(req, { id: task.id });
  });
  app.get('/api/teacher/tasks/:id', async (req) => {
    const user = await actor(req);
    roles(user, ['TEACHER', 'ADMIN']);
    const task = await db.task.findUnique({
      where: {
        id: z
          .string()
          .uuid()
          .parse((req.params as any).id),
      },
      include: {
        topic: true,
        versions: {
          orderBy: { version: 'desc' },
          take: 1,
          include: { tests: true },
        },
      },
    });
    if (!task) throw new HttpError(404, 'NOT_FOUND', 'Առաջադրանքը չի գտնվել։');
    await authorizedCourse(user, task.topic.courseId);
    return success(req, task);
  });
  app.post('/api/teacher/tasks/:id/versions', async (req, reply) => {
    const user = await actor(req);
    roles(user, ['TEACHER', 'ADMIN']);
    const taskId = z
        .string()
        .uuid()
        .parse((req.params as any).id),
      input = versionInput.parse(req.body);
    const task = await db.task.findUnique({
      where: { id: taskId },
      include: { topic: true },
    });
    if (!task) throw new HttpError(404, 'NOT_FOUND', 'Առաջադրանքը չի գտնվել։');
    await authorizedCourse(user, task.topic.courseId);
    const { tests, ...content } = input;
    const version = await db.$transaction(async (tx) => {
      const last = await tx.taskVersion.findFirst({
        where: { taskId },
        orderBy: { version: 'desc' },
      });
      const version = await tx.taskVersion.create({
        data: {
          ...content,
          examples: content.examples as any,
          taskId,
          version: (last?.version ?? 0) + 1,
          tests: { create: tests as any },
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          role: user.role,
          action: 'TASK_VERSION_CREATE',
          target: taskId,
          requestId: req.id,
          summary: { version: version.version },
        },
      });
      return version;
    });
    reply.code(201);
    return success(req, { id: version.id, version: version.version });
  });
  app.post('/api/teacher/tasks/:id/archive', async (req) => {
    const user = await actor(req);
    roles(user, ['TEACHER', 'ADMIN']);
    const input = z
      .object({ confirm: z.literal(true) })
      .strict()
      .parse(req.body);
    void input;
    const task = await db.task.findUnique({
      where: {
        id: z
          .string()
          .uuid()
          .parse((req.params as any).id),
      },
      include: { topic: true },
    });
    if (!task) throw new HttpError(404, 'NOT_FOUND', 'Առաջադրանքը չի գտնվել։');
    await authorizedCourse(user, task.topic.courseId);
    await db.$transaction([
      db.task.update({ where: { id: task.id }, data: { status: 'ARCHIVED' } }),
      db.auditLog.create({
        data: {
          actorId: user.id,
          role: user.role,
          action: 'TASK_ARCHIVE',
          target: task.id,
          requestId: req.id,
          summary: { status: 'ARCHIVED' },
        },
      }),
    ]);
    return success(req, {});
  });
}
