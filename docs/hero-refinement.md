# Homepage hero refinement ? 2026-10-18

The cinematic hero now uses responsive 800-weight typography with 1.12 line height, intact Armenian words and the existing white/orange treatment. At 1440px the heading measures 51.84px (about 16% below its former 62px), allowing the authored Armenian headline to fit on two lines in the unchanged 43% text column. Desktop size is capped at 60px; smaller viewports have proportional clamps. Heading spacing and the section's trailing padding are reduced.

The homepage demonstration, feature badges and downward anchor were removed from JSX. Its standalone HeroInteractiveEditor component and hero-editor.css stylesheet were deleted. The laptop keeps its authored code texture, localized scene content, animations, orbiting cards and fallback; it no longer depends on the deleted editor's state. The topic ribbon and learning steps follow directly, without replacement content. The only anchor to the deleted block was removed with its link; surviving CTAs still target /register and /how-it-works.

## Files

- apps/web/src/components/cinematic/CinematicHero.tsx
- apps/web/src/app/{cinematic-hero,motion,gradients,localization}.css and layout.tsx
- Deleted: apps/web/src/components/HeroInteractiveEditor.tsx and apps/web/src/app/hero-editor.css
- Updated homepage/cinematic/localization browser expectations; added hero-refinement.spec.ts and learning-editor-preservation.spec.ts
- This report and acceptance-report.md

No backend, schema, educational content, authentication, shared CodeEditor or TaskWorkspace source was changed.

## Verification scope

Responsive checks cover HY/EN/RU at 375/768/1440px, font size/weight/line height, absence of the deleted DOM, no horizontal overflow and a contiguous following section. Screenshots reviewed for Armenian desktop/mobile and Russian tablet. Cinematic checks cover real WebGL2 rendering, motion pause/reduced motion, offscreen sleep, resizing, fallback and context loss. Header tests cover anchors, active state, mobile menu and account destinations. Localization checks cover persistence, course/lesson narratives, quiz state and assistant request language.

The learning-editor preservation test uses a real temporary learner/session and explicitly mocked task/draft transport. It verifies CodeMirror editing, autosave payloads and unchanged Run/Submit code payloads; runner requests return an explicit unavailable response. This does not establish live grading or isolated execution. Test-only users are deleted afterward.

## Existing limitations

A verified isolated runner remains required for real graded code execution. The existing TaskWorkspace initial-load callback names its fetched task t, shadowing the translation function when setting the save-status label; this can produce a caught t-is-not-a-function status error. Editing, autosave and Run/Submit dispatch passed independently. That unrelated component was left unchanged under the homepage-only scope. Live OpenAI behavior and external email delivery were not revalidated here.

Final command results are recorded in acceptance-report.md.
