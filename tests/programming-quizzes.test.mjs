import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quizBank, quizTopics } from '../prisma/programming-quiz-bank.mjs';
import {
  validateQuestion,
  selectQuestions,
  snapshotQuestion,
  attemptView,
  gradeItems,
} from '../apps/api/src/programming-quiz-domain.mjs';
test('96 distinct reviewed trilingual questions, four unique answers, valid taxonomy and difficulty coverage', () => {
  assert.equal(quizBank.length, 96);
  assert.equal(quizTopics.length, 12);
  quizBank.forEach(validateQuestion);
  assert.equal(new Set(quizBank.map((q) => q.semanticKey)).size, 96);
  assert.equal(new Set(quizBank.map((q) => q.content.en.code)).size, 96);
  for (const locale of ['hy', 'en', 'ru'])
    for (const q of quizBank)
      assert.ok(q.content[locale].explanation.length > 20);
});
test('sampling produces exactly 4/4/2 across ten topics, with fresh questions and independent option shuffles', () => {
  const first = selectQuestions(quizBank);
  assert.equal(new Set(first.map((i) => i.question.id)).size, 10);
  assert.deepEqual(
    [1, 2, 3].map(
      (d) => first.filter((i) => i.question.difficulty === d).length,
    ),
    [4, 4, 2],
  );
  assert.equal(new Set(first.map((i) => i.question.topicId)).size, 10);
  const next = selectQuestions(
    quizBank,
    first.map((i) => ({ questionId: i.question.id, lastSeenAt: new Date() })),
  );
  assert.ok(
    next.every((i) => !first.some((old) => old.question.id === i.question.id)),
  );
  const orders = new Set(
    Array.from({ length: 20 }, () =>
      selectQuestions(quizBank)[0].optionOrder.join(','),
    ),
  );
  assert.ok(orders.size > 1);
});
test('oldest exposures are reused when exhausted; difficulty fallback never duplicates questions', () => {
  const recent = new Date(),
    old = new Date(Date.now() - 86400000 * 30);
  const first = quizBank.slice(0, 10);
  const items = selectQuestions(
    quizBank,
    quizBank.map((q) => ({
      questionId: q.id,
      lastSeenAt: first.includes(q) ? old : recent,
    })),
  );
  assert.ok(items.filter((i) => first.includes(i.question)).length > 0);
  const fallback = selectQuestions(
    quizBank.slice(0, 12).map((q) => ({ ...q, difficulty: 1 })),
  );
  assert.equal(fallback.length, 10);
  assert.equal(new Set(fallback.map((i) => i.question.semanticKey)).size, 10);
  assert.throws(() => selectQuestions(quizBank.slice(0, 9)));
  assert.throws(() => selectQuestions(quizBank, [], [3, 3, 3]));
});
test('snapshots have fresh option IDs, active projection excludes all grading secrets and snapshots survive source edits', () => {
  const source = globalThis.structuredClone(quizBank[0]);
  const saved = snapshotQuestion(source, ['o2', 'o0', 'o1', 'o3']);
  assert.ok(saved.optionOrder.every((id) => !/^o\d$/.test(id)));
  const a = {
    id: 'test',
    languageSlug: 'javascript',
    status: 'ACTIVE',
    startedAt: new Date(),
    expiresAt: new Date(),
    items: [{ id: 'item', position: 0, ...saved, answer: null }],
  };
  const active = attemptView(a, 'en');
  assert.equal(active.questions[0].options.length, 4);
  assert.equal(JSON.stringify(active).includes('correctOptionId'), false);
  assert.equal(JSON.stringify(active).includes('explanation'), false);
  source.content.en.explanation = 'Changed source';
  assert.notEqual(saved.snapshot.content.en.explanation, 'Changed source');
  const result = attemptView(
    { ...a, status: 'FINISHED', finishedAt: new Date() },
    'en',
  );
  assert.equal(
    result.questions[0].explanation,
    quizBank[0].content.en.explanation,
  );
});
test('scoring uses one point per correct answer and zero for wrong or unanswered', () => {
  assert.deepEqual(
    gradeItems([
      { snapshot: { correctOptionId: 'a' }, answer: { optionId: 'a' } },
      { snapshot: { correctOptionId: 'b' }, answer: { optionId: 'a' } },
      { snapshot: { correctOptionId: 'c' }, answer: null },
    ]),
    { correct: 1, incorrect: 1, unanswered: 1, score: 1, maxScore: 10 },
  );
});
test('validation rejects missing translations, duplicate options and ambiguous answer identities', () => {
  for (const mutate of [
    (q) => {
      q.content.en.code = 'console.log(999);';
    },
    (q) => {
      delete q.content.ru;
    },
    (q) => q.content.hy.options.pop(),
    (q) => {
      q.correctOptionId = 'bad';
    },
    (q) => {
      q.content.en.options[1].id = 'o0';
    },
    (q) => {
      q.content.hy.options[1].text = q.content.hy.options[0].text;
    },
  ]) {
    const q = globalThis.structuredClone(quizBank[0]);
    mutate(q);
    assert.throws(() => validateQuestion(q));
  }
});
