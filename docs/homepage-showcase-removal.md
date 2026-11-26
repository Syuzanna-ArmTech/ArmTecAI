# Homepage showcase and FAQ removal ? 2026-10-18

Removed only the promotional AI assistance block (Home.017?025), six-topic preview (Home.026?032) and homepage FAQ (Home.047?054) from Home.tsx. Removed the AI/topic exclusive wrappers, FAQ accordion data, topics import and exclusive styles/reveal targets. The remaining homepage has five contiguous blocks: cinematic hero, four steps, skills preview, teacher preview and final CTA. Existing alternating backgrounds remain intact.

Navigation now contains four links in the existing order:

| Item | Destination |
| --- | --- |
| Home | / |
| How it works | /#journey |
| Topics | /courses |
| AI features | /features |

The shared menu supplies desktop/mobile navigation. FAQ was removed from it, active-route/scroll tracking and the footer. Only existing homepage anchors participate in scroll tracking; course and feature links use route detection. Login, registration, authenticated account controls and the language switcher are unchanged.

The standalone /faq page remains available for saved URLs; its shared details/summary styles and translations are preserved because the task only removes the homepage section and navigation. Shared accordion styling is also required by lesson practice hints and account/mobile menus.

## Files

- apps/web/src/components/Home.tsx
- apps/web/src/components/Header.tsx
- apps/web/src/components/HomepageMotion.tsx
- apps/web/src/app/{globals,gradients,motion,header}.css
- apps/web/messages/{hy,en,ru,source-index}.json: removed only unused Home.017?032, Home.047?054 and footer Header.010 keys after checking remaining production consumers.
- tests/e2e/{header,global-layout}.spec.ts: updated navigation expectations.
- tests/e2e/homepage-section-removal.spec.ts: localized removal, layout, navigation and lesson coverage.
- This report and acceptance-report.md.

No backend, database, authentication, OpenAI, lesson assistant, grading, code editor, educational content, progress or skills implementation changed. The shared topics data remains available to the learning platform.

## Verification scope

New browser coverage checks HY/EN/RU at 375/768/1440px: removed section DOM, four menu destinations, no obsolete FAQ/footer links, exactly five remaining homepage blocks, no boundary gaps or horizontal overflow, preserved step cards and account/language controls. It navigates to the real course catalog, six-lesson course, lesson quiz/assistant UI and feature information page. Existing cinematic checks exercise actual WebGL rendering, frame progression, reduced motion, fallback, resizing, offscreen suspension and context loss. Lesson assistant response tests use explicitly mocked provider transport; no new live OpenAI or isolated execution success is claimed.

Final command results and remaining infrastructure limitations are in acceptance-report.md.
