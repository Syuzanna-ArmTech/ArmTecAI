import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  gradeQuiz,
  validateAttachment,
} from '../apps/api/src/learning-rules.mjs';
import { newCurriculum } from '../prisma/catalog-curriculum.ts';
import fs from 'node:fs';
import { academyLessonContext } from '../apps/web/src/server/academy-ai.mjs';
import { openAILessonPayload } from '../apps/web/src/server/lesson-ai.mjs';

test('38 authored lessons have distinct trilingual theory, examples, assignments and answer choices', () => {
  assert.deepEqual(
    newCurriculum.map((c) => c.lessons.length),
    [8, 10, 10, 10],
  );
  for (const course of newCurriculum) {
    assert.equal(
      new Set(course.lessons.map((l) => l.slug)).size,
      course.lessons.length,
    );
    for (const locale of ['hy', 'en', 'ru']) {
      assert.ok(course.description[locale].length > 90);
      const theories = new Set();
      for (const l of course.lessons) {
        assert.ok(l.title[locale].length > 3);
        assert.ok(l.theory[locale].length > 210);
        assert.ok(l.example[locale].length > 40);
        assert.ok(l.task[locale].length > 60);
        assert.ok(l.question[locale].length > 15);
        assert.equal(l.choices.length, 3);
        assert.equal(new Set(l.choices.map((c) => c[locale])).size, 3);
        theories.add(l.theory[locale]);
        if (course.kind === 'CODE') assert.ok(l.code?.length > 40);
        else assert.equal(l.code, undefined);
      }
      assert.equal(theories.size, course.lessons.length);
    }
  }
});
test('quiz grading uses canonical numeric options, fails closed for empty and partial attempts', () => {
  const q = [
    { id: 'a', correctOption: 1 },
    { id: 'b', correctOption: 0 },
  ];
  assert.deepEqual(gradeQuiz(q, { a: 1, b: 0 }), { correct: 2, passed: true });
  assert.equal(gradeQuiz(q, { a: 1 }).passed, false);
  assert.equal(gradeQuiz(q, { a: '1', b: 0 }).passed, false);
  assert.equal(gradeQuiz([], {}).passed, false);
});
test('private attachment validation rejects type spoofing, SVG, oversize and invalid base64', () => {
  const png =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aMr8AAAAASUVORK5CYII=';
  assert.ok(
    validateAttachment({ name: 'art.png', mime: 'image/png', base64: png })
      .length > 12,
  );
  assert.throws(() =>
    validateAttachment({ name: 'art.jpg', mime: 'image/jpeg', base64: png }),
  );
  assert.throws(() =>
    validateAttachment({
      name: 'art.svg',
      mime: 'image/svg+xml',
      base64: Buffer.from('<svg>unsafe</svg>').toString('base64'),
    }),
  );
  assert.throws(() =>
    validateAttachment({
      name: 'art.png',
      mime: 'image/png',
      base64: png + '!',
    }),
  );
  assert.throws(() =>
    validateAttachment({
      name: 'art.png',
      mime: 'image/png',
      base64: Buffer.alloc(5 * 1024 * 1024 + 1).toString('base64'),
    }),
  );
});
test('every new interface label is translated and no corrupted question-mark placeholders remain', () => {
  const dictionaries = ['hy', 'en', 'ru'].map((l) =>
    JSON.parse(
      fs.readFileSync(
        new URL(`../apps/web/messages/${l}.json`, import.meta.url),
        'utf8',
      ),
    ),
  );
  const keys = Object.keys(dictionaries[0]).filter((k) =>
    k.startsWith('Academy.'),
  );
  assert.ok(keys.length > 40);
  for (const d of dictionaries)
    for (const key of keys) {
      assert.equal(typeof d[key], 'string');
      assert.ok(!/\?{3,}/.test(d[key]));
    }
});
test('all subjects reach the tutor with selected-language public context and no grading secrets', () => {
  for (const course of newCurriculum)
    for (const locale of ['hy', 'en', 'ru']) {
      const unit = course.lessons[0],
        material = {
          title: unit.title[locale],
          summary: unit.task[locale],
          objectives: [unit.task[locale]],
          sections: [
            { title: unit.title[locale], paragraphs: [unit.theory[locale]] },
          ],
          examples: [
            {
              title: 'Example',
              code: unit.code ?? '',
              explanation: unit.example[locale],
            },
          ],
        };
      const context = academyLessonContext(
        {
          id: 'lesson',
          course: { slug: course.slug, metadata: { title: course.title } },
          content: { [locale]: material },
          questions: [
            {
              prompt: unit.question,
              options: { [locale]: unit.choices.map((c) => c[locale]) },
              correctOption: 0,
              referenceSolution: 'PRIVATE_REFERENCE',
            },
          ],
          assignment: {
            instructions: unit.task,
            privateRubric: 'PRIVATE_RUBRIC',
          },
          hiddenTests: 'PRIVATE_TESTS',
        },
        locale,
      );
      const payload = openAILessonPayload(
        context,
        { locale, message: 'Explain the concept', action: 'ask', history: [] },
        'configured-model',
      );
      const data = JSON.parse(payload.input);
      assert.equal(data.lesson.subject, course.slug);
      assert.equal(data.lesson.courseTitle, course.title[locale]);
      assert.equal(data.lesson.title, unit.title[locale]);
      assert.ok(!payload.input.includes('PRIVATE_'));
      assert.ok(!payload.input.includes('correctOption'));
      assert.ok(
        payload.instructions.includes(
          { hy: 'Armenian', en: 'English', ru: 'Russian' }[locale],
        ),
      );
    }
});
