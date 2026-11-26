# Local runtime — 2026-10-17

Homepage update: the hero now has an actual editable CodeMirror demo, bounded client-side subset interpreter, typing/replay and output. See [hero interaction](hero-interaction.md) for safety scope and the newer native/browser checks. Browser tests were run through repository Playwright after the interactive Browser connector reported no available session.

The actual Next.js UI is running at **http://127.0.0.1:3000** in explicit offline-preview mode. It is not a screenshot or alternate static landing page. It serves the existing application routes and styles.

## Observed checks

- HTTP GET `/`: 200, Armenian hero text, ArmTec title and offline notice present.
- GET `/register`, `/courses`, `/features`, `/login`: 200.
- GET `/learn/dashboard`: 200 with service-unavailable content; no authenticated data access is claimed.
- GET `/does-not-exist`: 404.
- Full **web** TypeScript check: exit 0 with recovered TS 5.9.3 and cached runtime/types. This is not a check against exact pinned dependency versions or a full API check.
- Cached-tool ESLint: exit 0.
- Native tests: 24 passed, 0 failed.
- Browser skill setup found no connected browser (discovery returned []), so visual/interactive browser QA was not performed. HTTP inspection is not browser QA.

## Runtime and source changes

The original pnpm installation remains blocked by registry EACCES. Cached Next.js **16.4.2** / React **19.3.1** were recovered into ignored `.cache/` solely for this preview; declared production Next/React versions were not silently replaced. A standard physical `node_modules/next` path was required for Next's loader. `apps/web/node_modules` points to that ignored local runtime. No pnpm lockfile or successful normal installation is claimed.

The UIW editor wrapper was replaced by a direct CodeMirror component using declared CodeMirror dependencies (line numbers, history, brackets, autocomplete, JavaScript syntax and keyboard shortcuts). The UI's styles are custom CSS; an unused Tailwind CSS import was removed. In explicit preview mode only, PostCSS skips the unavailable Tailwind plugin; ordinary builds retain the configured plugin. Added DOM.Iterable to the shared TypeScript lib configuration to fix FormData type errors. The API client now shows an Armenian message when the backend does not return JSON.

## Restart on this machine

```sh
node scripts/dev-offline.mjs
```

This command requires the already-recovered ignored cache and is not a portable installation method. It binds loopback port 3000 and disables Next telemetry. Stop the serving terminal with Ctrl+C before restarting. For ordinary portable setup use the README install instructions after registry access is available.

Database/API persistence, authentication, live AI and secure runner are **not running** in preview mode. The page displays an Armenian notice stating this. No learner code is executed. Production build and full integration/E2E validation remain pending; AC-03/AC-13 remain BLOCKED.
