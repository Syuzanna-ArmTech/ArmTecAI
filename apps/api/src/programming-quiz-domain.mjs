import { randomInt, randomUUID } from 'node:crypto';
export const QUIZ_SECONDS = 300;
export const QUIZ_SIZE = 10;
export const MIN_BANK = 80;
export function shuffle(values, random = randomInt) {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function validateQuestion(q) {
  if (!q || ![1, 2, 3].includes(q.difficulty) || !q.semanticKey || !q.topicId)
    throw Error('QUESTION_INVALID');
  let ids;
  for (const locale of ['hy', 'en', 'ru']) {
    const c = q.content?.[locale];
    if (
      !c ||
      typeof c.prompt !== 'string' ||
      !c.prompt.trim() ||
      typeof c.explanation !== 'string' ||
      !c.explanation.trim() ||
      (c.code !== undefined && typeof c.code !== 'string') ||
      !Array.isArray(c.options) ||
      c.options.length !== 4
    )
      throw Error('QUESTION_TRANSLATION_INVALID');
    if (locale !== 'hy' && (c.code || '') !== (q.content.hy.code || ''))
      throw Error('QUESTION_CODE_TRANSLATION_INVALID');
    const optionIds = c.options.map((o) => o.id);
    if (
      new Set(optionIds).size !== 4 ||
      c.options.some(
        (o) =>
          typeof o.id !== 'string' ||
          !o.id ||
          typeof o.text !== 'string' ||
          !o.text.trim(),
      ) ||
      new Set(c.options.map((o) => o.text)).size !== 4 ||
      optionIds.filter((id) => id === q.correctOptionId).length !== 1
    )
      throw Error('QUESTION_OPTIONS_INVALID');
    if (
      ids &&
      JSON.stringify([...ids].sort()) !== JSON.stringify([...optionIds].sort())
    )
      throw Error('QUESTION_OPTION_IDENTITIES_INVALID');
    ids = optionIds;
  }
  return q;
}
export function selectQuestions(
  questions,
  exposures = [],
  distribution = [4, 4, 2],
  random = randomInt,
) {
  if (
    distribution.length !== 3 ||
    distribution.some((n) => !Number.isInteger(n) || n < 0) ||
    distribution.reduce((a, b) => a + b, 0) !== 10
  )
    throw Error('DISTRIBUTION_INVALID');
  const seen = new Map(
    exposures.map((e) => [e.questionId, new Date(e.lastSeenAt).getTime()]),
  );
  const unique = new Map();
  for (const q of shuffle(
    questions.filter((q) => q.active && q.verified),
    random,
  ))
    if (!unique.has(q.semanticKey)) unique.set(q.semanticKey, q);
  const pool = [...unique.values()],
    selected = [],
    used = new Set(),
    topics = new Map();
  if (pool.length < 10) throw Error('BANK_INSUFFICIENT');
  for (const [index, count] of distribution.entries())
    for (let i = 0; i < count; i++) {
      let candidates = pool.filter(
        (q) => !used.has(q.id) && q.difficulty === index + 1,
      );
      // Documented fallback: borrow nearest difficulty, never duplicate semantic keys.
      if (!candidates.length) {
        const rest = pool.filter((q) => !used.has(q.id));
        const distance = Math.min(
          ...rest.map((q) => Math.abs(q.difficulty - index - 1)),
        );
        candidates = rest.filter(
          (q) => Math.abs(q.difficulty - index - 1) === distance,
        );
      }
      const fresh = candidates.filter((q) => !seen.has(q.id));
      if (fresh.length) candidates = fresh;
      else {
        const oldestDay = Math.min(
          ...candidates.map((q) => Math.floor(seen.get(q.id) / 86400000)),
        );
        candidates = candidates.filter(
          (q) => Math.floor(seen.get(q.id) / 86400000) === oldestDay,
        );
      }
      const leastTopic = Math.min(
        ...candidates.map((q) => topics.get(q.topicId) || 0),
      );
      const choice = shuffle(
        candidates.filter((q) => (topics.get(q.topicId) || 0) === leastTopic),
        random,
      )[0];
      selected.push(choice);
      used.add(choice.id);
      topics.set(choice.topicId, (topics.get(choice.topicId) || 0) + 1);
    }
  return shuffle(selected, random).map((q) => ({
    question: q,
    optionOrder: shuffle(
      q.content.hy.options.map((o) => o.id),
      random,
    ),
  }));
}
export function gradeItems(items) {
  let correct = 0,
    incorrect = 0,
    unanswered = 0;
  for (const item of items) {
    if (!item.answer) unanswered++;
    else if (item.answer.optionId === item.snapshot.correctOptionId) correct++;
    else incorrect++;
  }
  return { correct, incorrect, unanswered, score: correct, maxScore: 10 };
}
export function snapshotQuestion(q, order) {
  const ids = new Map(q.content.hy.options.map((o) => [o.id, randomUUID()]));
  return {
    snapshot: {
      content: Object.fromEntries(
        Object.entries(q.content).map(([locale, c]) => [
          locale,
          {
            ...c,
            options: c.options.map((o) => ({ ...o, id: ids.get(o.id) })),
          },
        ]),
      ),
      correctOptionId: ids.get(q.correctOptionId),
      topicId: q.topicId,
      difficulty: q.difficulty,
      version: q.version,
    },
    optionOrder: order.map((id) => ids.get(id)),
  };
}
export function attemptView(attempt, locale = 'hy', now = new Date()) {
  const finished = attempt.status === 'FINISHED';
  return {
    id: attempt.id,
    languageSlug: attempt.languageSlug,
    status: attempt.status,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    finishedAt: attempt.finishedAt,
    serverNow: now,
    ...(finished
      ? {
          ...gradeItems(attempt.items),
          timeUsed: Math.min(
            300,
            Math.max(
              0,
              Math.round(
                (new Date(attempt.finishedAt) - new Date(attempt.startedAt)) /
                  1000,
              ),
            ),
          ),
        }
      : {}),
    questions: attempt.items.map((item) => {
      const snapshot = item.snapshot;
      const available = snapshot.content[locale];
      const c = available || snapshot.content.hy;
      return {
        id: item.id,
        position: item.position,
        topicId: snapshot.topicId,
        difficulty: snapshot.difficulty,
        prompt: c.prompt,
        code: c.code || '',
        options: item.optionOrder.map((id) =>
          c.options.find((o) => o.id === id),
        ),
        selectedOptionId: item.answer?.optionId || null,
        translationFallback: !available,
        ...(finished
          ? {
              correctOptionId: snapshot.correctOptionId,
              explanation: c.explanation,
              state: !item.answer
                ? 'unanswered'
                : item.answer.optionId === snapshot.correctOptionId
                  ? 'correct'
                  : 'incorrect',
            }
          : {}),
      };
    }),
  };
}
