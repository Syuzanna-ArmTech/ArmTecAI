# Gradient design and public learning update

## Implemented

- Shared reusable blue/light/orange/panel gradient tokens: `apps/web/src/app/gradients.css`, imported after component styles.
- Homepage full-width flow: blue hero → light journey → blue assistant → light curriculum → blue skills → light teacher/FAQ → blue CTA/footer.
- Existing CodeMirror editor, bounded local demo interpreter, typing, replay and reduced-motion behavior preserved.
- Gradient cards, controls, header/footer, authentication/app shell, course catalogue, course detail, lesson header, notes, practice and assistant.
- Public Armenian JavaScript sample: six substantive lessons, 12 examples, 24 self-check questions, manual local reading progress and previous/next/outline navigation. Source is public curriculum data, not a fake database seed.
- Server-side lesson-aware Responses API adapter with explicit opt-in configuration and user consent, strict requests, bounded payloads, trusted context projection, process-local spending guard and authored outage fallback.

## Verification performed

- Web TypeScript check: passed.
- ESLint with cached tooling: passed.
- Native tests: 48 passed, including 14 learning/OpenAI adapter tests using mock transport.
- Existing public browser suite: 12 passed across desktop and 360px mobile, including editing, Run output, blocked host operations, typing interruption, replay, navigation and reduced motion.
- New learning browser suite: four passed across the same sizes. Course and six lesson links exist; first lesson has real theory, two examples and four questions; no horizontal overflow; real fallback endpoint returns 200 and foreign Origin returns 403.
- Inspected full-page homepage desktop and lesson mobile screenshots locally.

## Limits

No live OpenAI key/request; fallback is labeled. No PostgreSQL migration/seed executed for these public lessons. Browser-local marks are not authenticated grades. Existing DB, isolated runner and deployment acceptance blockers remain. No claim of WCAG certification, measured performance SLA or production readiness. Production build was not rerun for this visual update; validation used the cached Next development runtime.

## Next action

Configure approved OpenAI credentials/model/data policy and validate a consented live lesson request if desired. For the original broader platform, restore package/DB access, run reproducible production build and database integration checks, then complete and security-test the dedicated runner before publishing graded tasks.
