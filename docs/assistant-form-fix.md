# Assistant submit-button validity repair

## Root cause

The textarea and checkbox were already controlled and updated correctly. The permanent disable came from `status === 'blocked'` in both the submit button and the `send` handler. Readiness currently reports `AI_SDK_MISSING`, so a valid question could never enable the button. Initial readiness `loading` also blocked otherwise valid consented submissions. There was no seven-character minimum; the actual limit remains 1–1500 trimmed characters.

## Changes

- `apps/web/src/components/learning/LessonAssistant.tsx`: computes trimmed question validity and `canSubmit` directly from current question/consent/busy state. Submit is enabled for 1–1500 non-whitespace characters with consent and no active request. Readiness remains an explicit Armenian advisory with refresh; server-side authentication, validation and provider configuration checks remain unchanged. `send` independently validates empty/oversized text and consent; the synchronous in-flight guard still prevents duplicate pending requests.
- Adds Armenian length instructions, a live validation explanation, accessible description IDs and invalid-input state. The counter follows the actual controlled field; submitted text is trimmed. Existing loading, retry limits, real endpoint response handling and question retention on failure remain intact.
- `apps/web/src/app/learning.css`: scopes enabled pointer styling and clearly differentiated disabled gradient/text/cursor to the assistant submit button. Busy state uses a progress cursor. Existing premium colors remain.
- `tests/e2e/assistant-form.spec.ts`: regression cases for empty/whitespace input, exact seven-character input, consent toggling, 1500-character input, native typing limit, oversized programmatic state, readiness loading/blocked, trimmed request, busy disable/loading indicator, response rendering and actual endpoint failure/question retention. Mobile project uses 375x667.
- Existing learning/QA tests updated to the requested form-validity policy. No backend, database, environment or credential changes.

## Verification

Web TypeScript and ESLint passed; formatting passed. A real 375x667 browser inspection with a seven-character question and consent confirmed `enabled: true`. The actual server still rejects unauthorized requests; the form preserves the question and becomes usable again after the error.

Successful response-rendering tests use explicitly mocked HTTP transport solely in tests. No mock answers were added to application code. A genuine authenticated OpenAI success remains unverified because the previously documented SDK/network/authentication infrastructure blockers remain. This change repairs the form and does not claim those external dependencies have been restored.

Final browser results appended below. A loading-state test initially used the button's idle accessible name while its label correctly changed during sending; the assertion was corrected to use the stable submit selector before rerunning.

Final results: all eight new submit-form cases passed on desktop and 375x667 mobile (35.9 seconds). All 20 existing learning/lesson-QA cases passed in the preceding regression run. The initial loading-assertion selector issue is corrected; all 28 distinct scenarios now pass across those runs. No production provider integration was replaced or bypassed.
