export const RULE_VERSION = 'provisional-1';
export function scoreEvidence({
  tests = null,
  independent = null,
  assessment = null,
  count = 0,
}) {
  const components = [
    [tests, 0.6],
    [independent, 0.25],
    [assessment, 0.15],
  ].filter(([v]) => v !== null);
  for (const [v] of components)
    if (!Number.isFinite(v) || v < 0 || v > 100)
      throw new RangeError('Invalid evidence');
  const weight = components.reduce((s, [, w]) => s + w, 0);
  return {
    score: weight
      ? Math.round(components.reduce((s, [v, w]) => s + v * w, 0) / weight)
      : null,
    provisional: count < 3 || components.length < 3,
    evidenceCount: count,
    ruleVersion: RULE_VERSION,
  };
}
export function recommend({
  score,
  repeatedErrors = 0,
  lastTwoIndependent = false,
  candidates,
  currentDifficulty = 1,
}) {
  const available = candidates.filter(
    (t) => t.published && t.prerequisitesMet && !t.completed,
  );
  let reasonCode = 'DIAGNOSTIC',
    reason = 'Սկսեք կարճ ախտորոշիչ առաջադրանքից․ տվյալները դեռ բավարար չեն։',
    difficulty = 1;
  if (score !== null) {
    if (score < 50 || repeatedErrors >= 2) {
      reasonCode = 'REVIEW';
      reason = 'Ամրապնդեք նույն հմտությունը ավելի պարզ առաջադրանքով։';
      difficulty = Math.max(1, currentDifficulty - 1);
    } else if (score >= 80 && lastTwoIndependent) {
      reasonCode = 'ADVANCE';
      reason =
        'Վերջին երկու ինքնուրույն լուծումներից հետո փորձեք ավելի բարդ առաջադրանք։';
      difficulty = Math.min(3, currentDifficulty + 1);
    } else {
      reasonCode = 'PRACTICE';
      reason = 'Նույն բարդության նոր առաջադրանքը կօգնի ամրապնդել հմտությունը։';
      difficulty = currentDifficulty;
    }
  }
  const task =
    available.sort(
      (a, b) =>
        Math.abs(a.difficulty - difficulty) -
          Math.abs(b.difficulty - difficulty) || a.id.localeCompare(b.id),
    )[0] ?? null;
  return {
    task,
    reasonCode: task ? reasonCode : 'NO_TASK',
    reason: task
      ? reason
      : 'Հասանելի հաջորդ առաջադրանք չկա։ Դիմեք դասավանդողին։',
    ruleVersion: RULE_VERSION,
    scoreSnapshot: score,
  };
}
export function fallbackHint(level, plan, error = null) {
  if (!Number.isInteger(level) || level < 1 || level > 3)
    throw new RangeError('Hint limit');
  const syntax = error?.kind === 'syntax';
  return {
    category: syntax ? 'syntax' : 'unknown',
    confidence: syntax ? 1 : 0,
    explanation: syntax
      ? 'Ստուգեք փակագծերը և արտահայտության կառուցվածքը նշված տողում։'
      : 'Պատճառը հստակ չի որոշվել',
    hint_level: level,
    hint: plan[level - 1],
    relevant_skill_ids: [],
    contains_full_solution: false,
    source: 'teacher_fallback',
  };
}
export function canAccess(actor, ownerId, assigned = false) {
  return (
    actor?.role === 'ADMIN' ||
    actor?.id === ownerId ||
    (actor?.role === 'TEACHER' && assigned)
  );
}
export function csvCell(value) {
  let s = String(value ?? '');
  if (/^[\s]*[=+@\-\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function assessmentChange(pre, post) {
  return pre === null || post === null ? null : post - pre;
}
export function publicTask(version) {
  return {
    id: version.id,
    taskId: version.taskId,
    title: version.title,
    statement: version.statement,
    objective: version.objective,
    difficulty: version.difficulty,
    starterCode: version.starterCode,
    examples: version.examples,
    tests: version.tests
      .filter((t) => t.visibility === 'PUBLIC')
      .map((t) => ({ id: t.id, input: t.input, expected: t.expected })),
  };
}
