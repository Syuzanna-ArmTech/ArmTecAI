import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { L, newCurriculum } from './catalog-curriculum.js';
import {
  sampleCourse,
  sampleLessons,
} from '../apps/web/src/lib/learning-content.js';
import { translateText } from '../apps/web/src/lib/locale.js';

const db = new PrismaClient();
const locales = ['hy', 'en', 'ru'] as const;
const translated = (value: string) =>
  Object.fromEntries(
    locales.map((locale) => [locale, translateText(value, locale)]),
  );
const fields = [
  {
    id: 'work',
    label: L('Լուծում / նախագիծ', 'Solution / project', 'Решение / проект'),
  },
  {
    id: 'explanation',
    label: L(
      'Կարճ պատասխան․ ինչո՞ւ ընտրեցիր այս մոտեցումը։',
      'Short answer: why did you choose this approach?',
      'Краткий ответ: почему выбран этот подход?',
    ),
  },
  {
    id: 'checks',
    label: L(
      'Ստուգումներ, աղբյուրներ և սահմանափակումներ',
      'Checks, sources and limitations',
      'Проверки, источники и ограничения',
    ),
  },
];
const rubric = [
  {
    id: 'accuracy',
    label: L(
      'Հասկացությունների ճշտություն',
      'Conceptual accuracy',
      'Точность понятий',
    ),
    max: 4,
  },
  {
    id: 'application',
    label: L(
      'Առաջադրանքի ամբողջական կիրառում',
      'Complete practical application',
      'Полнота практического применения',
    ),
    max: 4,
  },
  {
    id: 'reasoning',
    label: L(
      'Հիմնավորում և ինքնաստուգում',
      'Reasoning and self-checks',
      'Обоснование и самопроверка',
    ),
    max: 4,
  },
];
try {
  const js = await db.course.upsert({
    where: { slug: 'javascript' },
    update: {},
    create: {
      slug: 'javascript',
      title: sampleCourse.title,
      description: sampleCourse.description,
      status: 'PUBLISHED',
    },
  });
  // Only add metadata to legacy courses once; preserve staff edits on every rerun.
  if (!Object.keys(js.metadata as object).length)
    await db.course.update({
      where: { id: js.id },
      data: {
        metadata: {
          version: 1,
          category: 'programming',
          symbol: 'JS',
          title: translated(sampleCourse.title),
          description: translated(sampleCourse.description),
          difficulty: L('Սկսնակ', 'Beginner', 'Начальный'),
          prerequisite: L(
            'Նախնական գիտելիք չի պահանջվում։',
            'No prior knowledge required.',
            'Предварительные знания не требуются.',
          ),
          objectives: Object.fromEntries(
            locales.map((locale) => [
              locale,
              sampleCourse.outcomes.map((translate) =>
                translateText(translate, locale),
              ),
            ]),
          ),
          sources: [
            'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide',
          ],
        },
      },
    });
  for (const [index, source] of sampleLessons.entries()) {
    const existing = await db.learningLesson.findUnique({
      where: { courseId_slug: { courseId: js.id, slug: source.slug } },
    });
    if (existing) continue;
    const content = Object.fromEntries(
      locales.map((locale) => [
        locale,
        {
          title: translateText(source.title, locale),
          summary: translateText(source.summary, locale),
          objectives: source.objectives.map((s) => translateText(s, locale)),
          sections: source.sections.map((s) => ({
            title: translateText(s.title, locale),
            paragraphs: s.paragraphs.map((p) => translateText(p, locale)),
          })),
          examples: source.examples.map((e) => ({
            title: translateText(e.title, locale),
            code: e.code,
            explanation: translateText(e.explanation, locale),
          })),
        },
      ]),
    );
    await db.learningLesson.create({
      data: {
        courseId: js.id,
        slug: source.slug,
        sortOrder: index,
        estimatedMinutes: source.estimatedMinutes,
        status: 'PUBLISHED',
        content,
        questions: {
          create: source.questions
            .filter((q) => q.type === 'choice')
            .map((q, order) => ({
              sortOrder: order,
              prompt: translated(q.question),
              options: Object.fromEntries(
                locales.map((locale) => [
                  locale,
                  q.options!.map((o) => translateText(o, locale)),
                ]),
              ),
              correctOption: q.options!.indexOf(q.correctAnswer),
              explanation: translated(q.explanation),
            })),
        },
        assignment: {
          create: {
            kind: 'CODE',
            instructions: translated(source.practice.prompt),
            fields,
            rubric,
          },
        },
      },
    });
  }
  for (const source of newCurriculum) {
    const course = await db.course.upsert({
      where: { slug: source.slug },
      update: {},
      create: {
        slug: source.slug,
        title: source.title.hy,
        description: source.description.hy,
        status: 'PUBLISHED',
        metadata: {
          version: 1,
          category: source.category,
          symbol: source.symbol,
          title: source.title,
          description: source.description,
          difficulty: L('Սկսնակ', 'Beginner', 'Начальный'),
          prerequisite: source.prerequisite,
          objectives: Object.fromEntries(
            locales.map((locale) => [
              locale,
              source.lessons.map((lesson) => lesson.task[locale]),
            ]),
          ),
          sources: source.sources,
        },
      },
    });
    for (const [index, lesson] of source.lessons.entries()) {
      const shift = index % lesson.choices.length;
      const choices = [
        ...lesson.choices.slice(shift),
        ...lesson.choices.slice(0, shift),
      ];
      await db.learningLesson.upsert({
        where: { courseId_slug: { courseId: course.id, slug: lesson.slug } },
        update: {},
        create: {
          courseId: course.id,
          slug: lesson.slug,
          sortOrder: index,
          estimatedMinutes: lesson.minutes,
          status: 'PUBLISHED',
          content: Object.fromEntries(
            locales.map((locale) => [
              locale,
              {
                title: lesson.title[locale],
                summary: lesson.task[locale],
                objectives: [lesson.task[locale]],
                sections: [
                  {
                    title: lesson.title[locale],
                    paragraphs: [lesson.theory[locale]],
                  },
                ],
                examples: [
                  {
                    title: L(
                      'Գործնական օրինակ',
                      'Practical example',
                      'Практический пример',
                    )[locale],
                    code: lesson.code ?? '',
                    explanation: lesson.example[locale],
                  },
                ],
              },
            ]),
          ),
          questions: {
            create: {
              sortOrder: 0,
              prompt: lesson.question,
              options: Object.fromEntries(
                locales.map((locale) => [
                  locale,
                  choices.map((c) => c[locale]),
                ]),
              ),
              correctOption:
                (lesson.choices.length - shift) % lesson.choices.length,
              explanation: lesson.theory,
            },
          },
          assignment: {
            create: {
              kind: source.kind,
              instructions: lesson.task,
              fields,
              rubric,
            },
          },
        },
      });
    }
  }
  console.log(
    'Learning seed complete: five courses, 44 ordered lessons, quizzes and rubric-based assignments. Existing progress and staff edits preserved.',
  );
} finally {
  await db.$disconnect();
}
