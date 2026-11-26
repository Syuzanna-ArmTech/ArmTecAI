# AI Features page implementation

The existing `/features` route renders the unchanged robot hero and workflow through `FeaturesIntroduction`, followed by `FeaturesDetails` inside a scoped article. The informational article contains exactly three h2 groups: learning support, personalized learning/progress, and a practical example. Repeated introductory explanations were merged into six compact labels and descriptions. The hero remains the single h1; navigation, footer, homepage and course catalog are preserved.

## Robot

`components/features/FeaturesContent.tsx` lazily loads the client-only `RobotScene.tsx`. The isolated `robot-renderer.ts` uses native WebGL2 and the project's unchanged geometry/matrix helpers. No Three.js package, model download or external asset is required. Procedural rounded geometry forms the head, visor, eyes, smiling mouth, body, articulated arms, hands and antenna. Studio lighting, specular highlights, a soft floor shadow, restrained particles and translucent educational badges use the ArmTec palette.

Independent floating, head turning, blinking, eye movement and periodic hand waving run with pointer tracking. Rendering is capped, pixel ratio is limited to 1 on compact screens and 1.25 otherwise, and fewer particles are drawn on mobile. Offscreen/hidden rendering pauses. Reduced motion renders a stable pose and stops CSS motion. `RobotFallback.tsx` supplies an accessible lightweight CSS robot when WebGL is unavailable or lost. Cleanup cancels animation, removes observers/listeners and deletes GPU resources without forcibly losing a reusable context during React development remounts.

The robot is explicitly a visual representation. Neither it nor the authored example starts a conversation, executes learner code or sends an OpenAI request.

## Source-backed explanations

- `apps/web/src/app/api/ai/chat/route.ts`, `server/academy-ai.mjs`, `server/lesson-ai.mjs` and `components/learning/LessonAssistant.tsx`: session/consent checks, allowlisted selected language, public lesson context, completed conversation history, progressive hint levels and actual provider failures. Private grading keys and uploaded work are excluded from tutor context.
- `apps/api/src/course-learning.ts`: actual course enrollment, server quiz grading/history, private practical submissions, scoped rubric review and completion. A current quiz pass plus approval of the latest practical submission determines completed lessons.
- `apps/api/src/server.ts`: stored skill-score reads, diagnostic next-task recommendations and group-scoped teacher analytics. The next-task handler explicitly lacks authoritative grading/skill evidence for full adaptation; the page describes that limitation.
- Existing runner boundaries: no learner code is executed in web/API. Node/React projects are teacher-reviewed; automatic runtime checking requires separately verified isolated infrastructure.

The six-step workflow names all five courses and differentiates programming, SMM and design activities. New capability explanations cover errors, contextual tutoring, hints, diagnostic adaptation, stored skills/progress and teacher review. The ungraded arrays/map example links to `/courses/javascript/arrays`, explains missing callback returns and is labeled as an authored demonstration rather than a live response or execution result.

All copy and accessibility text use the existing HY/EN/RU message catalogs, with Armenian remaining the default. The shortened informational copy preserves code-execution restrictions, teacher assessment, recorded progress and limited adaptation. The map example shows both a missing return and the corrected implicit-return expression, labeled as a predefined demonstration. The separate AI-availability callout was subsequently removed from JSX along with its unused translations, CSS and preceding reserved margin. This UI removal does not change provider configuration, billing requirements or runtime error handling, and does not establish that the previously observed billing problem has been resolved.

## Original robot implementation verification

- New feature-page E2E: **10/10 passed**, desktop/mobile, all three languages at 375/768/1440px, preserved original headings, full-width hero, valid CTA/lesson destinations, no overflow, real WebGL motion/blinks/wave/pointer tracking, reduced motion, offscreen pause/resume, context-loss and unavailable-WebGL fallbacks. Tests observed no AI POSTs or page errors in the localized workflows.
- Existing public navigation/localization regression: **8/8 passed**, including other public routes and lesson narratives.
- TypeScript, ESLint, **74/74 domain checks** and final production build passed. Existing nonblocking Next.js ESLint-plugin warning remains.
- Desktop/mobile robot and fallback screenshots were visually reviewed. Artifacts: `test-results/features-robot-final` and `test-results/features-existing-navigation`.

No live paid OpenAI request was made, and no billing restoration or isolated runner availability is claimed. No database, authentication, backend API, homepage, Courses-page or global design-system implementation was changed. The unrelated full application suite was not rerun for this scoped page addition.

## Informational content consolidation — 2026-10-19

The subsequent content edit replaces the overlapping introductory/capability explanations with three groups and shorter equivalent HY/EN/RU copy. Minor concepts remain definition-list labels rather than extra headings. Hero and workflow markup/copy/styles are unchanged. The revised example retains the existing lesson destination and adds the corrected expression without executing it. Scoped article spacing and type sizes make the content more compact; no global style changes were introduced.

Responsive browser coverage now asserts exactly three informational headings, six retained capability labels, the existing workflow layout, unchanged hero behavior and working lesson navigation. Screenshots are saved under `test-results/features-consolidated-final`.

## Wider workflow cards — 2026-10-19

The workflow container now caps at 1360px with two equal desktop columns and a 26px gap. Cards use 26px corners, 40px desktop padding (28px tablet, 24px mobile), soft white/light-blue gradients, restrained navy borders/shadows and peach number badges. Balanced heading wrapping preserves the existing Armenian font. Links remain toward the bottom, while row heights stretch equally. Hover lifts cards by 5px; reduced-motion removes that movement. Below 640px the unchanged single-column breakpoint uses a 20px gap. All six steps, translations and routes are unchanged. Screenshots: `test-results/features-wide-cards`.

## Informational cards and example panel — 2026-10-19

The three informational groups now share the workflow's 1360px alignment. The six existing capability entries render as two three-card grids, adapting to two columns below 1100px and one below 640px. Inline decorative SVGs require no icon dependency. Cards use 24px corners, 30px desktop padding, light gradients, blue titles and black descriptions, with a restrained 5px hover lift disabled under reduced motion. The existing isolated-runner note stays beneath the support cards in a full-width information panel; the removed availability callout remains absent.

The practical example is a two-column panel above 1100px and stacks at narrower sizes. It retains the same original/corrected map snippets, explanatory hint, predefined-demo label and real arrays lesson link. The visible `undefined` values were literal authored translation text, not failed data mapping. Equivalent HY/EN/RU wording now explains the missing return without displaying raw values. A scoped guard provides localized explanatory fallback text for absent, empty or null-like example messages. It does not execute code, call AI or change lesson content.

Responsive assertions cover card columns/equal heights, blue headings, black descriptions, no literal undefined/null in the example, retained three informational headings, the removed callout's absence, no page overflow and the existing lesson destination. Screenshots: `test-results/features-information-cards`.

## Workflow illustrations — 2026-10-20

Steps 01–04 now use four original, locally authored SVG scenes under `public/assets/features`: `course-dashboard.svg`, `assignment-workspace.svg`, `learning-progress.svg` and `ai-learning-assistant.svg`. Shared blue/white surfaces, restrained orange accents, dimensional layers and soft shadows keep the scenes consistent. Together the SVGs are about 15 KB uncompressed and contain no external image dependencies. Course identities are technical labels; every illustration has localized HY/EN/RU alternative text.

The actual `FeaturesIntroduction` mapping renders these assets in a reserved visual area with intrinsic dimensions, lazy loading and asynchronous decoding. Number badges share that visual area, keeping extra card height controlled. Existing text, links, two-column grid, gradients, shadows and steps 05–06 remain intact. A gentle four-pixel CSS float uses staggered timing; reduced-motion disables animation, and card hover adds only a restrained depth effect. The illustrations are explanatory artwork, not live dashboards, grades, code execution or AI conversations.

Browser coverage verifies four distinct successfully loaded SVGs, exact localized alternatives, lazy loading, containment, no title overlap, static reduced-motion rendering and unchanged layout/navigation at mobile/tablet/desktop widths. Screenshots: `test-results/features-workflow-illustrations`.
