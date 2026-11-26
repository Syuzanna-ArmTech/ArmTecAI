# Multilingual UI and public lessons — 2026-10-18

Armenian (`hy`) is the default. English (`en`) and Russian (`ru`) use the same pages, components, lesson IDs, answer values and progress records. No external translation service is called when rendering a page.

## Architecture

- `apps/web/messages/hy.json`, `en.json`, `ru.json`: 832 matching message keys per language for public pages, the existing application shells, forms, status/role labels, validation, server failures, sample lesson narratives, questions, answer labels, practice instructions and AI controls.
- `src/lib/locale.ts`: finite locale allowlist, default selection, interpolation, dictionaries and translation of known authored source strings. Unknown content is never machine-translated. `source-index.json` connects existing authored Armenian content and legacy API messages to reviewed catalog entries. New component copy should use `t(key)` directly.
- `src/lib/server-locale.ts`: reads the validated `armtec_locale` preference cookie. The root layout server-renders the selected language, `<html lang>`, title, description and Open Graph locale.
- `src/components/LocaleProvider.tsx`: React context updates client copy immediately. The one-year, root-scoped, SameSite=Lax cookie survives refreshes and navigation; Secure is applied on HTTPS. `router.refresh()` updates server-rendered copy and metadata without changing the URL, query, hash, component keys, entered form values or quiz state. A short fade respects reduced-motion preferences.
- The switcher is in the public header and authenticated application header, including error/not-found states. Its native language names are accessible labels; the selected button uses `aria-pressed` and a blue/orange treatment.
- Existing local Noto Armenian fonts remain; Segoe UI/Arial cover Latin and Cyrillic. Responsive buttons/navigation wrap to accommodate longer translations. The WebGL laptop screen and orbiting card textures update with the locale; JavaScript source/output remain intact.
- Hero CTA anchors preserve the locale cookie and use native navigation while the animated demo is active. Replay typing has cancellation/version guards; the demo editor prioritizes focused edits over pending animation props, while normal task editors retain controlled external updates. Editor locale/ARIA changes do not reset the document. Network failures and invalid JSON authoring input use localized UI messages.

This uses Next.js cookies and React context instead of adding next-intl or moving every route. There are no locale prefixes or new language URL routes, and no redirect is necessary for existing links.

## Routes

All existing routes retain their URLs and share the preference:

- `/`, `/how-it-works`, `/features`, `/faq`, `/contact`, `/privacy`, `/terms`.
- `/login`, `/register`, `/forgot-password`, `/reset-password`.
- `/courses`, `/courses/javascript-himunqner`, and `/courses/javascript-himunqner/{variables,conditions,loops,functions,arrays,objects}`.
- Existing sample aliases beneath `/learn/courses`.
- Existing `/learn/*`, `/teacher/*`, `/admin/*` routes retain their authorization and workflow limitations. Their shells, UI labels and service failure states are localized. Localization does not implement missing dashboard workflows.
- `/api/ai/chat` accepts a validated locale and localizes readiness/error notices; the API URL is unchanged.

## Educational content and database integrity

All six public JavaScript lessons have authored English and Russian translations, including objectives, explanations, example descriptions, notes, all 24 self-check questions and their answer labels/explanations, and practice instructions. Original Armenian source stays in `learning-content.ts`. Executable examples and their expected output are unchanged; Armenian names or string literals inside those examples are intentional. Only practice starter comments are translated.

Quiz selections retain their original canonical values. Correct-answer comparison and question/lesson IDs do not change when language changes. Existing browser reading-progress storage keeps its original key and IDs. It remains reading progress, not an official grade.

The inspected Prisma schema has Course, Topic, Skill, immutable TaskVersion and Assessment models, but no database Lesson model. No migration, seed, schema change, user/profile mutation, student duplication, submission change or assessment-attempt change was performed.

`messages/content.json` adds a public-content translation registry keyed by entity type and stable slug/immutable version ID, with original source fields and both translations. `content-localization.ts` permits only public title/description/statement/objective fields and invalidates a translation if its source changes. It is used by the course catalog/course lists and task workspace; original IDs and all grading data remain untouched. The known public seeded course has a source-matched translation. Never put private tests, reference solutions, hint plans or learner code in this registry or in client catalogs.

**Incomplete content:** the database is unavailable (`/ready` reports `database: unavailable`), so actual stored/custom content could not be audited. Seed fixtures define 30 draft assignments; their private grading material was not imported into translation catalogs, and their public statements still require teacher-approved translations. Unknown/changed database content retains its original Armenian with an explicit translation notice. Custom content, teacher-editable originals, arbitrary group names, user names, student code and previous AI replies are not silently rewritten. Empty translation registries for topics/skills/task versions/assessments are not a claim that these contents are translated. Profile-based, cross-device language preference storage is not implemented; browser preference is.

## AI language and safety

The client sends `locale` alongside the existing consent, lesson ID, action, bounded history and hint level. The server accepts only `hy`, `en`, `ru`; omitted locale preserves Armenian compatibility, and other values fail validation. A server-owned language-name mapping adds the requested response language to system instructions. User text/history cannot supply system instructions. Existing authentication, origin checks, request size limits, quotas, hint restrictions, `store:false`, SDK configuration and redacted diagnostics remain in place. Only allowlisted public lesson context is supplied; self-check answers/private grading data are excluded.

Mocked SDK and browser transport tests establish the locale wiring. They do **not** establish that a live OpenAI model responded correctly in all languages. No paid provider request was made for verification. The unavailable database prevents real session-backed AI/authentication acceptance. Isolated grading remains unavailable and fails closed.

## Verification

- `node --test tests/*.test.mjs`: **61 passed**. Includes catalog parity/interpolation, removal of the overline, translation coverage of every public lesson narrative, quiz/progress identity, source-matched database translation fallback and strict AI locale instructions via mocked SDK.
- `npm.cmd run typecheck`: passed across the workspace.
- `npm.cmd run lint`: passed on the final source.
- `npm.cmd run build`: production build passed on the final source. Next emits the existing warning that its ESLint plugin is not configured.
- `PW_DISABLE_TS_ESM=1 npm run test:e2e -- --workers=1 --max-failures=3` (PowerShell environment syntax below): **74 passed, 0 failed**, final full run in 8.1 minutes. Includes all 12 dedicated localization cases across desktop/mobile: default HY, HY/EN/RU cycle, refresh/navigation persistence, unchanged URLs, all six EN/RU lessons, no page overflow, stable quiz answers/grading, reading progress, typed hero code, assistant draft, selected AI request locale with mocked responses, and localized registration validation. Existing public navigation, real WebGL rendering, fallback, motion preferences, replay/editing, safe demo and assistant retry tests also pass. Multi-route screenshot coverage uses a 120-second test timeout. Earlier layout/timing failures were resolved before this final run.
- Additional stability runs passed six language cycles and six repeated replay/editing cases. Desktop hero and Russian mobile lesson screenshots were visually inspected.
- Browser tool discovery returned no connected browser. The project's Playwright 1.52 runner was used with its matching Chromium revision 1169, installed for these tests. On this Node 24 machine the legacy Playwright ESM loader stalled before collecting tests. Setting `PW_DISABLE_TS_ESM=1` lets Node handle TypeScript; JSON imports use explicit attributes. PowerShell command: `$env:PW_DISABLE_TS_ESM = '1'; npm.cmd run test:e2e -- --workers=1`.
- `node scripts/load-smoke.mjs`: **failed**, 300/300 requests errored; the database is unavailable. This is not evidence of a passed load or database acceptance check.
- Real DB-backed sign-in/registration, learner/teacher/admin mutations, live OpenAI output language and isolated runner operation remain unverified. Localized public forms and mocked assistant requests can be tested without those services.

## Files changed

- New catalogs: `apps/web/messages/{hy,en,ru,source-index,content}.json`.
- Locale/content utilities: `apps/web/src/lib/{locale,server-locale,content-localization,public-titles,i18n,api}.ts`.
- Provider/switcher: `apps/web/src/components/LocaleProvider.tsx`.
- Shared/public/application components: `Header`, `Home`, `AuthForm`, `PublicPage`, `AppShell`, `DataView`, `TaskForm`, `TaskWorkspace`, `HeroInteractiveEditor`, `CodeEditor`.
- Learning components: `CourseCatalog`, `CourseProgress`, `LearningPages`, `LessonQuestions`, `LessonAssistant`, `CodeSnippet`.
- Cinematic components: `CinematicHero`, `HeroFallback`, `LaptopScene3D`, `webgl/textures.ts`, `webgl/renderer.ts`. The overline wrapper and its responsive CSS rules are removed; the 3D scene and editor remain.
- App files: root layout, catch-all page, error/not-found pages, chat route, `localization.css`, `cinematic-hero.css`, `globals.css`, `motion.css`; `apps/web/tsconfig.json` includes the separately running development output types.
- Server tutor: `apps/web/src/server/lesson-ai.mjs`.
- Tests: `tests/localization.test.mjs`, `tests/e2e/localization.spec.ts`, `tests/e2e/global-layout.spec.ts` (checks the switcher at the right edge, with login beside it), `tests/e2e/public.spec.ts`, `tests/e2e/cinematic.spec.ts`. `playwright.config.ts` now supplies mobile reduced-motion through `contextOptions`, which the pinned Playwright version actually applies; static animation checks inspect scene phase while still allowing live screen redraws.
- Tooling/docs: `.gitignore`, `.prettierignore`, `eslint.config.mjs` ignore `.next-dev`; this report and `docs/acceptance-report.md`. No production dependencies added for localization.

Keep `.next-dev` for the running development process separate from `.next` used by production builds. For a separate local development session: `$env:ARMTEC_NEXT_DIST_DIR = '.next-dev'; npm.cmd run dev`.
