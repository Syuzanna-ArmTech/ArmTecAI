# Premium navigation header update

Scope: existing Header component and its styling only; existing homepage sections gained navigation IDs. No backend/database/authentication changes.

- `apps/web/src/components/Header.tsx`: removes header brand/locale/register markup; exact requested five-link order; existing `/login` destination; pathname and homepage scroll active tracking; disclosure mobile menu with Escape/focus return, outside-click close and desktop-resize reset. Existing Footer and authenticated AppShell retained.
- `apps/web/src/app/header.css`: reusable 70px header and active-color tokens; full-width translucent white/light-blue gradient; decorative noninteractive clipped blue pseudo-elements; blue active/hover underlines; gradient login button; sticky scroll shadow; desktop/tablet/mobile layouts; reduced-motion support and sticky anchor offsets.
- `apps/web/src/components/Home.tsx`: existing hero/journey/AI/curriculum/FAQ sections use `home`, `journey`, `ai-features`, `topics`, `faq` IDs. Existing content is retained.
- `apps/web/src/app/layout.tsx`: loads scoped header styles after shared styles.
- `tests/e2e/header.spec.ts` and existing public navigation test: verify exact link order, absent header branding, alignment, approximate height, route/section active state, cross-page anchors, login destination, keyboard/menu behavior and overflow at 360/768/901/1024px.

Validation: web TypeScript, ESLint and formatting passed. Desktop header screenshot inspected. Browser regression results recorded after the completed run below. Production build was not repeated for this scoped visual change; earlier dependency installation blocker remains documented in ai-chat-repair.md. Real authenticated DB sessions were not retested; the existing authenticated workspace and auth routes were not altered.

Final browser regression: 28 cases passed across desktop and mobile (1.4 minutes), including eight new header checks. Sticky section offset uses one combined 90px allowance rather than double-counting scroll padding and margin.
