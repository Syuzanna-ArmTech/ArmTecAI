# Five-course learning platform

The existing JavaScript course is preserved. PostgreSQL now also holds the authored six JavaScript lessons and four new courses:

| Course | Slug | Lessons | Estimated study time |
| --- | --- | ---: | ---: |
| JavaScript Fundamentals | javascript | 6 | 126 minutes |
| Node.js | nodejs | 8 | 360 minutes |
| React.js | reactjs | 10 | 465 minutes |
| Social Media Marketing | smm | 10 | 480 minutes |
| Graphic Design | graphic-design | 10 | 480 minutes |

Study times are curriculum planning estimates including exercises, not observed completion statistics. Every lesson has Armenian, English and Russian theory, a practical example, a multiple-choice knowledge check, an open-ended reasoning question and a practical assignment. Programming examples remain code. SMM and design use written project responses; design projects additionally require an export. The introductory curriculum includes official further-reading links and does not promise professional certification or marketing outcomes.

## Database and seeds

Two additive migrations extend the existing Course, Enrollment and LessonProgress architecture. New models are LearningLesson, LearningQuestion, LearningAssignment, LearningSubmission and LearningQuizAttempt. Course metadata and lesson material use locale-indexed JSON; quiz correct options remain server-only columns. Stable question IDs and numeric option indices preserve grading across language switches. Quiz attempts retain the actual answers, quiz revision, score and timestamp. Open-ended work is graded by staff against three explicit rubric criteria, not by JavaScript tests.

Deployment sequence:

```sh
npm run db:generate
npx prisma migrate deploy
npm run db:seed
```

The existing Prisma seed now invokes the new learning seed. To seed only the authored learning content, use `npm run db:seed:learning`. Courses are upserted by slug and lessons by course/slug. Existing records, staff edits, enrollment, submissions and progress are not overwritten on reruns. The legacy JavaScript slug `javascript-himunqner`, lesson IDs and guest sample experience continue working; the new catalog progress also recognizes existing authenticated `js-*` lesson completions.

Saving unchanged lesson questions does not reset completion. Changing a quiz increments its revision and requires a fresh quiz pass; previous answers and attempt history remain stored. Once an assignment has submissions, its type, field structure and rubric are protected from in-place changes: create a new lesson for a changed assessment structure. This prevents existing work from silently acquiring a different rubric.

## Routes and interfaces

- `/courses` and `/learn/courses`: the existing animated hero and five database-backed course cards, with real lesson totals, estimated duration and authenticated progress.
- `/courses/{slug}` and `/learn/courses/{slug}`: overview, prerequisites, objectives, ordered lessons, enrollment, progress and start/continue navigation.
- The same routes followed by `/{lessonSlug}`: theory, examples, server-graded quiz, typed project submission, assistant and next lesson.
- `/teacher/academy` and `/admin/academy`: authorized course/lesson authoring, questions, publishing/archiving, project review and actual learner progress. The structured JSON editor validates all three languages and complete quiz/assignment schemas on the server. To add a lesson, select an existing lesson as an authoring template, replace its content/slug/order and create a draft before publication.

Existing staff group-management interfaces assign teachers and learner enrollments to groups. Teachers see only their assigned courses and projects belonging to their learners in the matching course group. Administrators can manage all courses. No administrative role is granted by a public endpoint.

New APIs are under `/api/academy` and `/api/teacher/academy`. Existing enrollment, session and CSRF policies are reused. Public material never includes correct-option columns, reference solutions, hidden tests or learner records. Mutating learning endpoints require a verified session and enrollment. Completion requires every quiz answer to be correct for the current revision and the latest practical submission to be approved. Different learner records remain isolated in database queries.

## Attachments

Design uploads accept PNG, JPEG and PDF, up to 5 MiB. The API bounds the JSON/base64 request, validates encoding, filename extension, MIME allowlist and file signature, and rate-limits submissions. Bytes are stored in private PostgreSQL records, never in a public directory. Downloads require the owner or authorized staff, use attachment disposition and `nosniff`, and never render or execute the submitted file. Files are not sent to OpenAI. Include these records in private database backup/retention policies. Signature checks are not antivirus scanning; a malware-scanning service is not configured or claimed.

## Execution and AI boundaries

Node.js and React projects are saved for human review. This page does not execute arbitrary learner code or provide a browser JSX preview. A verified isolated runner/preview service is still required before enabling those features. SMM and graphic design do not use a JavaScript editor or automatic code grading.

The existing server-side OpenAI integration receives only allowlisted current-course/current-lesson public context, plus the validated HY/EN/RU setting. The adapter excludes grading keys and private submissions. It preserves progressive hints, session checks, bounded retries and nonretryable billing errors. Context handling follows the official [OpenAI text generation guidance](https://developers.openai.com/api/docs/guides/text).

Live verification on 2026-10-19 reached the configured model, but the real tutor request returned HTTP 429, provider code `credit_balance_exhausted`, type `insufficient_quota`. The owner must restore credits or the corresponding project billing allowance. No successful live tutor answer or follow-up is claimed; no mock response is substituted.

## Main changed files

- `prisma/schema.prisma`, `prisma/migrations/202610190001_learning_courses/migration.sql`, `prisma/migrations/202610190002_quiz_attempt_history/migration.sql`: additive database structure and constraints.
- `prisma/catalog-curriculum.ts`, `prisma/seed-learning.ts`, `prisma/seed.ts`, `package.json`: authored curriculum and idempotent seeds/check commands.
- `apps/api/src/course-learning.ts`, `apps/api/src/learning-rules.mjs`, `apps/api/src/server.ts`: published material, enrollment checks, quiz grading/history, private files, project submissions and scoped staff management.
- `apps/web/src/components/learning/Academy.tsx`, `AcademyStaff.tsx`, `CourseCatalog.tsx`, `LessonAssistant.tsx`: catalog, learning experience, typed submissions and staff tools.
- `apps/web/src/lib/academy.ts`, `apps/web/src/app/[...path]/page.tsx`, `apps/web/src/components/AppShell.tsx`, `apps/web/src/app/learning.css`: types, routes/metadata, staff navigation and responsive styling.
- `apps/web/messages/{hy,en,ru}.json`: centralized translated interface text.
- `apps/web/src/app/api/ai/chat/route.ts`, `apps/web/src/server/{academy-ai,lesson-ai}.mjs`: selected-subject public tutor context.
- `scripts/test-courses.mjs`, `tests/academy.test.mjs`, `tests/integration/courses.test.mjs`, `tests/e2e/{academy,academy-workflow}.spec.ts`: domain, real database and browser checks. Existing catalog/legacy-learning test selectors were updated to preserve their intended assertions.
- `docs/course-expansion.md`, `docs/acceptance-report.md`: setup, verification evidence and limitations.

## Verification commands

### Current-state recheck — 2026-10-19

On the repeated course-expansion request, a read-only audit of the actual application PostgreSQL database confirmed five published courses and 44 lessons: JavaScript 6, Node.js 8, React.js 10, SMM 10, Graphic Design 10. Every stored lesson has HY/EN/RU titles, theory sections, examples, quiz options and assignment instructions. Assignment kinds are CODE for programming, TEXT for SMM and DESIGN for graphic design. The running catalog API returned HTTP 200 with all five courses and 44 lesson summaries. Prisma schema validation passed and all six existing migrations are up to date. No duplicate course records, curriculum rewrites or new migrations were needed.

The immediately preceding recovery verification passed 136 browser cases with two existing opt-in live OpenAI skips and zero failures, plus 74 domain checks, 15 authentication integration checks, six course integration checks, TypeScript, ESLint and production build. See the final recovery result in `docs/acceptance-report.md`. These results do not claim live paid AI access, an isolated execution/preview service or malware scanning.

```sh
node --test tests/*.test.mjs
npm run typecheck
npm run lint
npm run build
npm run test:auth
npm run test:courses
```

Database integration tests require the existing dedicated `TEST_DATABASE_URL` ending in `_test`; the script refuses a production database. They migrate and seed that test database, verify all 44 lessons, enrollment, grading, ownership, teacher review, private attachments, logout/login persistence and seed idempotence. Browser checks are `academy.spec.ts`, `academy-workflow.spec.ts` and `courses-hero.spec.ts`. On this Windows/Node 24 environment, set `PW_DISABLE_TS_ESM=1` before running Playwright 1.52.
