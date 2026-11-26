# Cinematic homepage hero

Implemented 2026-10-18. The scene is actual procedural WebGL2, not a looping image or CSS orbit. Three.js/R3F were absent; an attempted pinned Three.js installation was denied by the environment's network policy (EACCES). No new dependencies, external 3D models, remote textures or asset licenses are required. A supplied reference screenshot was not available in this session; composition follows the written art direction.

## Modules

- `apps/web/src/components/cinematic/CinematicHero.tsx`: Armenian hero copy, working registration/how-it-works links, visibility-triggered client-only scene import, accessible live editor.
- `LaptopScene3D.tsx`: WebGL lifecycle, ResizeObserver, intersection/document visibility, pointer input, pause control and reduced-motion preference changes.
- `webgl/renderer.ts`: WebGL2 shaders, depth-tested meshes, metallic laptop/keyboard/trackpad, camera-facing textured cards in independent opposing elliptical 3D orbits, neon rings, curved moving light ribbons, particles, blue/orange illumination and a separate mirrored-camera framebuffer for planar reflection.
- `webgl/math.ts`, `geometry.ts`: camera/matrix operations, billboards, bounded merged geometry and deterministic orbital paths.
- `webgl/textures.ts`: locally rendered screen/card textures. Screen receives real editor source and bounded demo execution output; visual learning indicators are illustrative, not learner statistics.
- `HeroFallback.tsx`: static code-native SVG only for loading/WebGL failure. The HTML CodeMirror editor and Run remain available.
- `apps/web/src/app/cinematic-hero.css`: scoped responsive cinematic composition and coordinated CSS entrance.

## Safety and accessibility

No new execution endpoint or arbitrary `eval`/`Function` is introduced. `HeroInteractiveEditor` still uses the existing bounded Acorn-based educational interpreter. It reports code/output snapshots to the visual screen only. The screen is a texture, while editing, Run, errors and explanations remain real semantic HTML below the scene.

Continuous motion can be paused. Reduced-motion draws a static 3D composition and preserves editor use. Rendering stops off-screen/in hidden tabs. Device pixel ratio is capped (desktop 1.25, compact 1); compact scenes use fewer particles and a smaller reflection texture. Continuous draws are limited to desktop 30fps / compact 24fps, with reflection refreshed every sixth drawn frame. Sustained slow rendering reduces pixel ratio, then falls back if still overloaded. GPU buffers, textures, framebuffers, renderbuffers, shaders/programs, RAFs and observers are cleaned up. React Strict Mode cleanup does not deliberately lose the shared canvas context, so reinitialization works. Context loss displays fallback.

Existing header, alternating homepage sections, section reveals, card hover/nav transitions, courses, authentication, AI integration and database are preserved. No counts or success percentages were invented.

## Verification

- TypeScript no-emit check: passed using cached compiler.
- Changed-source ESLint: passed using cached ESLint configuration.
- `node --test tests/*.test.mjs`: 55 passed, including 3 new geometry/orbit/camera checks and existing bounded execution checks.
- Browser tests use cached Playwright Chromium with explicit SwiftShader software WebGL for headless QA. This verifies real WebGL commands/screenshots, not physical mobile GPU performance. Desktop and reduced-motion mobile scene/Run/fallback checks passed in the first clean four-test run. Expanded regression results are recorded in acceptance-report.md.
- Production build attempted with `ARMTEC_NEXT_DIST_DIR=.next-build` and `node scripts/web.mjs build --webpack`: blocked by existing missing `@tailwindcss/postcss`. No dependency was removed to conceal this failure.
- A separate reduced-motion browser diagnostic returned WebGL `getError() === 0` and no browser console/page errors. No production Core Web Vitals or physical Safari/iOS/Android GPU measurements are claimed.

## Next bounded deployment action

Install the repository's declared dependencies in a network-enabled environment (`pnpm install`) and retain the generated lockfile, rerun the documented production build, then review scene quality/performance on physical iOS/Android devices and desktop GPUs. The cached offline dev runtime differs from declared production dependencies; successful dev verification is not a production-build pass.
