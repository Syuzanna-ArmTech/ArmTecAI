# Interactive homepage hero

The homepage now embeds a real lazy-loaded CodeMirror editor, editable example, progressive typing/replay, Run interaction, result/error console and explicitly authored helper. Initial example produces `[2, 3, 4]`; edits affect the result. Browser-only preview works without database/API/AI services.

## Safe execution scope

`apps/web/src/lib/hero-demo.mjs` parses code with Acorn and interprets an allowlisted JavaScript **subset**. Source strings never reach eval, Function, Node vm, dynamic import, an iframe, the API or the authoritative runner. Interpreter values have no browser/host capabilities. This is a bounded learning demo, not arbitrary JavaScript execution or task grading.

Supported: named functions, const/let initializers, return, arrow functions, primitive/array literals, numeric arithmetic/comparisons, string concatenation, array map/filter/length, console.log. Unsupported syntax and host access produce Armenian errors; syntax errors include line locations. No DOM, network, timers, imports, object mutation, loops, constructors or property traversal. The UI documents the supported subset.

Limits: 5,000 source characters, 1,000 syntax nodes, AST depth 32, 4,000 interpreter steps, 20 nested calls, 128 array items, 1,000-character strings, 8 output lines/1,200 characters per line, bounded 256-value/12-level rendering. Each run has fresh state. Infinite loops are rejected before interpretation; recursion and expansion terminate with errors. This does not satisfy AC-03/AC-13 for the server grader, which remains unavailable.

## Interaction and motion

- Typing begins when CodeMirror is ready, stops on focus/edit, and never resumes over user edits. Replay explicitly overwrites the demo; external typing updates are excluded from undo history.
- Reduced-motion users get complete code immediately. Live preference changes stop typing and decorative animations.
- Run has a short loading state, then computes the actual edited source; old results are labeled stale after edits. Only output/error changes are announced, not every typed character.
- Helper is positioned below the editor, never over code. Its gentle motion pauses while interacting with the editor and includes stable intervals for click targets. It is labeled authored support, not live AI.
- CSS entrance/stagger effects, glow, hover states, keyboard-aware mobile navigation and one-shot IntersectionObserver section reveals use no animation library. Content remains visible without observer support. Keyboard focus and reduced motion bypass hidden reveal states.
- Syntax colors follow blue/orange/neutral tokens; local Noto Sans Armenian 400/700/800 WOFF2 assets (OFL license included) avoid external font requests and serif fallbacks.

## Development fix

Existing CSP prevented React/Next development code from hydrating. The Next config now permits unsafe-eval **only when NODE_ENV=development**, as documented in the installed Next CSP guide. Production policy retains its previous restriction. The demo interpreter never uses eval in either mode.

## Verification

Executed with recovered cached tools: TypeScript 5.9.3, ESLint 9.39.4, Playwright 1.64.1 against the existing Next 16.4.2 local preview. Declared project dependency installation/production build remain unverified.

- Native suite: 34 tests passed, including 10 interpreter tests for real edits/results, syntax errors, host/code-generation denial, loop/recursion/output limits and fresh run state.
- Public Playwright suite: **12 passed** on the final run (55.8s), desktop 1440px and mobile 360px; Run/edit/result/error, no forbidden network request, typing interruption, replay/reduced motion, menu Escape/focus, no horizontal overflow and public navigation. Screenshots were visually inspected and are written to ignored test-results.
- Full web TypeScript and cached-tool lint passed after the implementation.
- Prettier check passed. Direct CSP assertions passed for both development and production: unsafe-eval is present only in development. Initial browser failures (development CSP and continuously moving click target) were fixed before the successful final run.

Normal setup: install workspace dependencies (including newly declared acorn and @lezer/highlight), then `pnpm dev`, `pnpm test`, `pnpm test:e2e`. Current machine preview: `node scripts/dev-offline.mjs`, http://127.0.0.1:3000. The temporary cached Playwright config targets the running server and does not pretend database/auth/runner are operational.
