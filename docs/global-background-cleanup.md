# Shared background and top banner cleanup — 2026-10-18

## Changes

- Removed the conditional offline information banner JSX, its wrapper and its inline styling from `apps/web/src/app/layout.tsx`. Navigation is the first visible element, directly at viewport y=0. The keyboard skip link remains available on focus and does not occupy layout space.
- Shared `--page-gradient` in `apps/web/src/app/gradients.css` uses the existing navigation palette: 100deg, white → #F2F7FF → #DFEBFF. Header and light-surface tokens reference this single value.
- `html` and `body` paint the common viewport-aligned gradient. Light page wrappers and homepage light bands are transparent, preventing per-section gradient restarts. Dark hero/feature panels, footer and content-card gradients remain intentional distinct surfaces.
- `apps/web/src/app/header.css` references the shared gradient for sticky navigation and mobile menu, preserving link order, type, active underline, far-right login, decorative geometry, mobile behavior and focus handling.
- Cleaned root and learning-main background definitions in `globals.css` and `learning.css`; auth/public/application wrappers use the same page backdrop.
- `.notice` remains because it is a shared in-page notification style used by task, CMS, data and reset-password pages. Only the removed banner's markup/inline styles were unused; important notices were not deleted.

No backend API, authentication, AI integration, course content, database or environment configuration changes.

## Verification

- Web TypeScript: passed.
- ESLint: passed.
- Formatting/whitespace checks: passed.
- New `tests/e2e/global-layout.spec.ts` covers 375px, 768px, 1440px and 1920px. Each viewport checks six representative routes (home, courses, lesson, login, features, reset-password): no banner; header y=0; main begins immediately after header; stable header height after font loading; header/body gradient equality; no horizontal overflow; unchanged navigation/login; mobile keyboard close; transparent light wrappers and preserved dark hero; visible in-page notice.
- Narrow homepage screenshot inspected. An initial notice assertion used the contact page, which has ordinary contact text; corrected the fixture to the existing reset-password notice and reran all cases. No product notification was removed to satisfy a test.
- Production build attempted through `node scripts/web.mjs build --webpack` with separate `.next-build` output. Blocked by the existing missing installed `@tailwindcss/postcss` dependency; no build success or production readiness claim. Normal dependency installation remains necessary in an environment with permitted registry access.

Final browser result appended below. Existing authenticated workspace routes were not exercised against a database; their shared background selectors were updated without changing their logic.

Final browser result: all four viewport cases passed (59.7 seconds), covering 24 route/viewport combinations.
