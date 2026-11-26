# Programming tests

## Routes and current availability

- `/tests`: authenticated language catalog with the current user's completed count and best score.
- `/tests/javascript/quiz?attempt=<uuid>`: resumable five-minute attempt. The attempt query parameter survives refresh and points back to the original deadline.
- `/tests/results/<uuid>`: owner-only finalized result and all ten explanations.
- `/tests/statistics`: personal aggregates, language filter, keyboard-focusable SVG score chart, topic accuracy and history.
- `/admin/tests`: existing admin shell with role-protected question editing, translation review, activation, usage/error-rate display, pagination and audit logging.

Only JavaScript is enabled. Its authored bank contains **96 questions across 12 topics**, including error handling and Map/Set beyond the introductory syllabus. Each question has HY/EN/RU narratives, a specific explanation, exactly four canonical options and one answer key. Python, Java, C++, C# and PHP have no sufficiently reviewed banks here and are intentionally not advertised as available. New banks must meet the minimum 80 active/verified questions and pass the same validation/import process before enabling their language record. This feature does not depend on OpenAI.

## Storage and migration

Additive migrations:

1. `202610200001_programming_tests`: seven `ProgrammingQuiz*` tables, foreign keys/indexes, a partial unique index allowing one active attempt per user, 300-second duration and score/status/position checks.
2. `202610200002_quiz_bank_constraints`: four-option JSON checks, verified-before-active constraint, snapshot-order size and completion-window checks.

Questions keep localized options in JSON, consistent with existing authored-content storage. Answers have a separate table; each attempt item captures a full private question/version snapshot and shuffled option order. Fresh UUIDs replace canonical option IDs in every attempt, avoiding answer-key inference from bank IDs. The active projection omits keys and explanations; finalized owner-only projections reveal them. Later bank edits do not change historical results. Deactivation archives a question; used bank records are retained by foreign keys.

Use the existing DATABASE_URL/DIRECT_URL configuration; no new secret is needed. Run:

```powershell
npm.cmd run db:generate
npm.cmd run db:deploy
npm.cmd run db:seed:quizzes
```

On Windows, stop the API before Prisma generation if its engine DLL is locked, then restart it. The seed inserts missing records only, preserving staff edits, attempts, answers and progress. It does not create users or fabricated statistics. `prisma/programming-quiz-bank.mjs` is the reviewed source; `prisma/seed-programming-quizzes.ts` validates before import. Adding a language requires reviewed metadata/topics/questions in the importer and subsequent eligibility checks, rather than a public bank-management endpoint.

## Sampling and deadlines

The default distribution is 4 beginner / 4 intermediate / 2 advanced questions. It is configurable per language in `ProgrammingQuizLanguage.distribution`, a JSON triple whose nonnegative integers must sum to ten. Within each difficulty quota, selection prefers unseen questions, then the oldest encounter-day cohort, while balancing topic coverage and using cryptographic shuffle. Semantic keys are unique and selected questions cannot repeat inside an attempt. Question order and each option order are independently shuffled.

Fallback for a depleted difficulty band borrows from the nearest available difficulty; it never duplicates a question. The finite bank will eventually repeat questions, potentially within a depleted difficulty band before other bands run out. Same-day ties are randomized. Exposures record user/question, last seen time and encounter count. There is no promise of infinite unique attempts.

Starting attempts locks the user row. Answer writes and finalization lock the owned attempt row in PostgreSQL transactions. The server assigns timestamps, accepts only option IDs belonging to that snapshot, checks expiration before writes and grades once. Wrong/unanswered items receive zero; correct items receive one. A finish repeated or raced with expiry returns the same finalized attempt. The API sweeps expired attempts every five seconds; reads/writes also finalize a due attempt, so correctness does not depend on the worker being online at the deadline. Effective finish time for expired attempts is the original expiresAt, not the time the sweep happened.

The client uses serverNow/expiresAt with wall-clock countdown and visibility updates. It never controls grading or extends deadlines. Answers save immediately; pending writes block overlapping UI mutations. Expiry submission uses bounded retries with backoff; the server sweep still finalizes if the browser closes or loses its connection. Reloading or resuming retrieves the persisted attempt. Exit does not erase it.

## Analytics and administration

Only completed attempts belonging to the current actor contribute to statistics. Missing best/average/time data displays a dash, not a fabricated score. Topic accuracy uses answered questions; unanswered counts are separate. Revisit suggestions require at least three answers and two mistakes in a topic. Only known existing JavaScript lesson paths are linked. Skill scores, enrollment, course completion and existing assessment models are not modified by these tests.

The admin editor exposes the validated question JSON including all translations and IDs, plus existing topic IDs. It supports new drafts, updates, review/activation flags and deactivation. Exactly one correct option ID must match across localized option identities. Updates increment the bank version and write an audit entry. The existing session, account-status, CSRF, rate-limit and role checks remain mandatory. Question validation and publication are human authoring responsibilities; no live AI question generation is used.

At very large per-user histories, the current statistics response computes the complete history in memory; future high-volume deployments should add aggregate queries/history pagination while retaining full-history totals. This is a scaling consideration, not a truncated or invented statistic. The expiry sweep processes batches of 100; request-time checks remain authoritative during a backlog.

## Verification commands

```powershell
node --test tests/*.test.mjs
npm.cmd run test:quizzes
npm.cmd run test:auth
npm.cmd run test:courses
npm.cmd run typecheck
npm.cmd run lint -- --ignore-pattern '**/.next-dev-login/**' --ignore-pattern '**/.next-build-login-check/**'
$env:PW_DISABLE_TS_ESM='1'
$env:E2E_BASE_URL='http://localhost:3001'
npm.cmd exec playwright -- test tests/e2e/programming-quizzes.spec.ts tests/e2e/programming-quiz-bank.spec.ts tests/e2e/homepage-section-removal.spec.ts --workers=1
$env:ARMTEC_NEXT_DIST_DIR='.next-build-login-check'
npm.cmd run build
```

Integration tests enforce a dedicated TEST_DATABASE_URL ending in `_test`. Browser tests create and remove only their own random fixture users/drafts. The bank answer-key test executes only fixed repository-authored snippets in disposable browser contexts with network blocked; it never accepts learner code or runs snippets in web/API processes. The application has no new code-execution endpoint.
