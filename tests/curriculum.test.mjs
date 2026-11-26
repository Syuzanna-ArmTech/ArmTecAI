import test from 'node:test';
import assert from 'node:assert/strict';
import { curriculum, seedTasks } from '../prisma/curriculum.mjs';
test('ten topics and thirty meaningful unique fixtures', () => {
  assert.equal(curriculum.length, 10);
  const tasks = seedTasks();
  assert.equal(tasks.length, 30);
  assert.equal(new Set(tasks.map((t) => t.title)).size, 30);
  for (const t of tasks) {
    assert.ok(t.statement.length > 20);
    assert.ok(t.solution.length > 10);
    assert.equal(t.hints.length, 3);
    assert.ok(Object.hasOwn(t, 'edgeExpected'));
  }
});
test('each topic has three difficulties', () => {
  for (const [slug] of curriculum)
    assert.deepEqual(
      seedTasks()
        .filter((t) => t.slug === slug)
        .map((t) => t.difficulty),
      [1, 2, 3],
    );
});
test('DOM explicitly blocked', () => {
  for (const t of seedTasks().filter((t) => t.slug === 'dom'))
    assert.ok(t.disabledReason);
});
