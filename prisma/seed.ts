import 'dotenv/config';
import { PrismaClient, Prisma } from '@prisma/client';
import { curriculum, seedTasks } from './curriculum.mjs';
const db = new PrismaClient();
try {
  const course = await db.course.upsert({
    where: { slug: 'javascript' },
    update: {},
    create: {
      slug: 'javascript',
      title: 'JavaScript․ գաղափարից մինչև լուծում',
      description: 'Տասը թեմա, երեք բարդության մակարդակ և գործնական խնդիրներ։',
      status: 'PUBLISHED',
    },
  });
  for (const [index, [slug, title]] of curriculum.entries()) {
    const topic = await db.topic.upsert({
      where: { slug },
      update: {},
      create: { slug, title, sortOrder: index, courseId: course.id },
    });
    let skill = await db.skill.findFirst({ where: { topicId: topic.id } });
    if (!skill)
      skill = await db.skill.create({ data: { topicId: topic.id, title } });
    for (const fixture of seedTasks().filter((t) => t.slug === slug)) {
      const prior = await db.task.findFirst({
        where: { topicId: topic.id, sortOrder: fixture.difficulty },
      });
      if (prior) continue;
      await db.task.create({
        data: {
          topicId: topic.id,
          sortOrder: fixture.difficulty,
          status: 'DRAFT',
          versions: {
            create: {
              version: 1,
              title: fixture.title,
              statement: fixture.statement,
              objective: title,
              difficulty: fixture.difficulty,
              starterCode: fixture.starterCode,
              examples: [{ input: fixture.input, output: fixture.expected }],
              hintPlan: fixture.hints,
              referenceSolution: fixture.solution,
              tags: [slug],
              skills: { create: { skillId: skill.id } },
              tests: {
                create: [
                  {
                    visibility: 'PUBLIC',
                    input: fixture.input,
                    expected:
                      fixture.expected === null
                        ? Prisma.JsonNull
                        : fixture.expected,
                  },
                  {
                    visibility: 'HIDDEN',
                    input: fixture.edge,
                    expected:
                      fixture.edgeExpected === null
                        ? Prisma.JsonNull
                        : fixture.edgeExpected,
                    weight: 2,
                  },
                ],
              },
            },
          },
        },
      });
    }
  }
  let group = await db.group.findFirst({
    where: { title: 'Ցուցադրական խումբ', courseId: course.id },
  });
  if (!group)
    group = await db.group.create({
      data: { title: 'Ցուցադրական խումբ', courseId: course.id },
    });
  for (const kind of ['PRE', 'POST']) {
    if (
      !(await db.assessment.findFirst({
        where: { pairKey: 'js-baseline-1', kind },
      }))
    )
      await db.assessment.create({
        data: {
          title: kind === 'PRE' ? 'Նախնական գնահատում' : 'Վերջնական գնահատում',
          kind,
          pairKey: 'js-baseline-1',
          groupId: group.id,
          startsAt: new Date('2030-01-01'),
          endsAt: new Date('2030-12-31'),
          durationMinutes: 30,
        },
      });
  }
  console.log(
    'Seed created: course, 10 topics, 30 DRAFT tasks, synthetic empty group, assessment shells. No users/passwords or graded outcomes created.',
  );
} finally {
  await db.$disconnect();
}
await import('./seed-learning.js');
