import test from 'node:test';
import assert from 'node:assert/strict';
import {
  scoreEvidence,
  recommend,
  fallbackHint,
  canAccess,
  csvCell,
  assessmentChange,
  publicTask,
} from '../packages/shared/src/domain.mjs';
test('missing evidence remains unknown, not zero', () =>
  assert.deepEqual(scoreEvidence({}), {
    score: null,
    provisional: true,
    evidenceCount: 0,
    ruleVersion: 'provisional-1',
  }));
test('weights renormalize available evidence', () =>
  assert.equal(scoreEvidence({ tests: 80 }).score, 80));
test('all components use documented weights', () =>
  assert.equal(
    scoreEvidence({ tests: 100, independent: 0, assessment: 100, count: 4 })
      .score,
    75,
  ));
test('invalid evidence rejected', () =>
  assert.throws(() => scoreEvidence({ tests: 101 }), RangeError));
const candidates = [1, 2, 3].map((difficulty) => ({
  id: String(difficulty),
  difficulty,
  published: true,
  prerequisitesMet: true,
  completed: false,
}));
test('diagnostic for unknown', () =>
  assert.equal(
    recommend({ score: null, candidates }).reasonCode,
    'DIAGNOSTIC',
  ));
test('low scores select easier available problem', () =>
  assert.equal(
    recommend({ score: 30, currentDifficulty: 2, candidates }).task.difficulty,
    1,
  ));
test('repeated errors override high score', () =>
  assert.equal(
    recommend({
      score: 95,
      repeatedErrors: 2,
      currentDifficulty: 2,
      candidates,
    }).reasonCode,
    'REVIEW',
  ));
test('high score needs independent evidence to advance', () =>
  assert.equal(
    recommend({
      score: 90,
      currentDifficulty: 2,
      lastTwoIndependent: false,
      candidates,
    }).task.difficulty,
    2,
  ));
test('advancement with independent solutions', () =>
  assert.equal(
    recommend({
      score: 90,
      currentDifficulty: 2,
      lastTwoIndependent: true,
      candidates,
    }).task.difficulty,
    3,
  ));
test('never recommend inaccessible/complete/draft tasks', () =>
  assert.equal(
    recommend({
      score: null,
      candidates: [
        { ...candidates[0], published: false },
        { ...candidates[1], prerequisitesMet: false },
        { ...candidates[2], completed: true },
      ],
    }).task,
    null,
  ));
test('hints require levels one through three', () => {
  for (const n of [0, 4, 1.5])
    assert.throws(() => fallbackHint(n, ['a', 'b', 'c']));
});
test('fallback labels source and honest unknown', () => {
  const h = fallbackHint(1, ['a', 'b', 'c']);
  assert.equal(h.category, 'unknown');
  assert.equal(h.confidence, 0);
  assert.equal(h.source, 'teacher_fallback');
  assert.equal(h.contains_full_solution, false);
});
test('syntax requires explicit runtime evidence', () =>
  assert.equal(fallbackHint(1, ['a'], { kind: 'syntax' }).category, 'syntax'));
test('learner ownership enforced by domain helper', () => {
  assert.equal(canAccess({ id: 'a', role: 'LEARNER' }, 'b'), false);
  assert.equal(canAccess({ id: 'a', role: 'LEARNER' }, 'a'), true);
});
test('teacher scope cannot be assumed', () => {
  assert.equal(canAccess({ id: 'a', role: 'TEACHER' }, 'b', false), false);
  assert.equal(canAccess({ id: 'a', role: 'TEACHER' }, 'b', true), true);
});
test('CSV prevents spreadsheet formulas and escapes quotes', () => {
  assert.equal(csvCell('=SUM(A1)'), `"'=SUM(A1)"`);
  assert.equal(csvCell(' a"b'), '" a""b"');
  assert.equal(csvCell('  +1'), `"'  +1"`);
});
test('paired change handles missing observations', () => {
  assert.equal(assessmentChange(null, 70), null);
  assert.equal(assessmentChange(50, 70), 20);
});
test('public task projection never leaks hidden cases/solutions/hints', () => {
  const result = publicTask({
    id: 'v',
    taskId: 't',
    title: 'x',
    statement: 's',
    objective: 'o',
    difficulty: 1,
    starterCode: '',
    examples: [],
    referenceSolution: 'SECRET',
    hintPlan: ['secret'],
    tests: [
      { id: '1', visibility: 'PUBLIC', input: 1, expected: 2 },
      { id: '2', visibility: 'HIDDEN', input: 'HIDDEN', expected: 'HIDDEN' },
    ],
  });
  const json = JSON.stringify(result);
  assert.ok(!json.includes('SECRET'));
  assert.ok(!json.includes('HIDDEN'));
  assert.ok(!json.includes('hintPlan'));
  assert.equal(result.tests.length, 1);
});
