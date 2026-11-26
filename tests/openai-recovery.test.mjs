import test from 'node:test';
import assert from 'node:assert/strict';
import {
  providerFailureKind,
  retryAfterSeconds,
  responsesWithBackoff,
  sanitizedProviderDiagnostic,
  networkFailureCode,
} from '../apps/web/src/server/openai-recovery.mjs';
import {
  mapProviderError,
  isRetryableLessonAIError,
  createLessonLimiter,
  lessonAIConfiguration,
} from '../apps/web/src/server/lesson-ai.mjs';
import { dictionaries, translateText } from '../apps/web/src/lib/locale.ts';

test('provider credentials and billing use accurate HTTP statuses rather than generic 502', () => {
  assert.equal(mapProviderError({ status: 401 }).status, 401);
  for (const code of ['billing_not_active', 'billing_hard_limit_reached', 'insufficient_quota']) {
    const mapped = mapProviderError({ status: 400, code });
    assert.equal(mapped.status, 429);
    assert.equal(isRetryableLessonAIError(mapped.code), false);
  }
});

test('blocked outbound access and TLS errors have localized nonretryable diagnostics', () => {
  for (const [code, expected, key] of [
    ['EACCES', 'AI_NETWORK_BLOCKED', 'lesson_ai.network_blocked'],
    ['EPERM', 'AI_NETWORK_BLOCKED', 'lesson_ai.network_blocked'],
    ['UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'AI_TLS_ERROR', 'lesson_ai.tls_error'],
    ['SELF_SIGNED_CERT_IN_CHAIN', 'AI_TLS_ERROR', 'lesson_ai.tls_error'],
  ]) {
    const error = { name: 'APIConnectionError', message: 'SECRET', cause: { cause: { code, message: 'SECRET' } } };
    const mapped = mapProviderError(error);
    assert.equal(networkFailureCode(error), code);
    assert.equal(mapped.code, expected);
    assert.equal(mapped.status, 503);
    assert.equal(isRetryableLessonAIError(mapped.code), false);
    for (const locale of ['hy', 'en', 'ru'])
      assert.equal(translateText(mapped.message, locale), dictionaries[locale][key]);
    const diagnostic = sanitizedProviderDiagnostic(error);
    assert.equal(diagnostic.networkCode, code);
    assert.ok(!JSON.stringify(diagnostic).includes('SECRET'));
  }
  assert.equal(networkFailureCode({ cause: { code: 'SECRET' } }), undefined);
});

test('observed credit exhaustion and all known quota/spend failures are nonretryable, including nested SDK bodies', async () => {
  for (const code of [
    'credit_balance_exhausted',
    'insufficient_quota',
    'project_spend_limit_exceeded',
    'organization_spend_limit_exceeded',
    'organization_usage_limit_exceeded',
  ]) {
    for (const error of [
      { status: 429, code, type: 'insufficient_quota' },
      { status: 429, error: { code, type: 'insufficient_quota' } },
    ]) {
      const mapped = mapProviderError(error);
      assert.equal(mapped.code, 'AI_QUOTA_EXCEEDED');
      assert.equal(isRetryableLessonAIError(mapped.code), false);
      for (const locale of ['hy', 'en', 'ru'])
        assert.equal(
          translateText(mapped.message, locale),
          dictionaries[locale]['lesson_ai.016'],
        );
      let calls = 0;
      await assert.rejects(
        responsesWithBackoff(
          {
            responses: {
              create: async () => {
                calls++;
                throw error;
              },
            },
          },
          {},
          { sleep: () => assert.fail('quota must never sleep/retry') },
        ),
      );
      assert.equal(calls, 1);
    }
  }
  assert.equal(
    providerFailureKind({
      status: 429,
      code: 'new_quota_code',
      type: 'insufficient_quota',
    }),
    'quota',
  );
});

test('unknown 429 is never described or retried as a temporary rate limit', async () => {
  const error = { status: 429, code: 'unknown_limit' };
  const mapped = mapProviderError(error);
  assert.equal(mapped.code, 'AI_PROVIDER_LIMIT_UNKNOWN');
  assert.equal(isRetryableLessonAIError(mapped.code), false);
  for (const locale of ['hy', 'en', 'ru'])
    assert.equal(
      translateText(mapped.message, locale),
      dictionaries[locale]['lesson_ai.limit_unknown'],
    );
  let calls = 0;
  await assert.rejects(
    responsesWithBackoff(
      {
        responses: {
          create: async () => {
            calls++;
            throw error;
          },
        },
      },
      {},
      { sleep: () => assert.fail() },
    ),
  );
  assert.equal(calls, 1);
});

test('temporary limits respect Retry-After, jitter, cancellation and total deadline with at most two retries', async () => {
  let time = 0,
    calls = 0;
  const waits = [],
    logs = [];
  const error = {
    status: 429,
    code: 'rate_limit_exceeded',
    headers: new globalThis.Headers({ 'retry-after': '2' }),
  };
  const result = await responsesWithBackoff(
    {
      responses: {
        create: async (_payload, options) => {
          calls++;
          assert.equal(options.maxRetries, 0);
          assert.ok(options.timeout <= 20000);
          if (calls < 3) throw error;
          return 'real-transport-result';
        },
      },
    },
    {},
    {
      now: () => time,
      random: () => 0.5,
      sleep: async (ms) => {
        waits.push(ms);
        time += ms;
      },
      log: (x) => logs.push(x),
    },
  );
  assert.equal(result, 'real-transport-result');
  assert.equal(calls, 3);
  assert.deepEqual(waits, [2000, 2000]);
  assert.equal(logs.length, 2);
  calls = 0;
  await assert.rejects(
    responsesWithBackoff(
      {
        responses: {
          create: async () => {
            calls++;
            throw {
              ...error,
              headers: new globalThis.Headers({ 'retry-after': '60' }),
            };
          },
        },
      },
      {},
      {
        timeoutMs: 20000,
        sleep: () => assert.fail('do not truncate a long Retry-After'),
      },
    ),
  );
  assert.equal(calls, 1);
  calls = 0;
  await assert.rejects(
    responsesWithBackoff(
      {
        responses: {
          create: async () => {
            calls++;
            throw { ...error, headers: undefined };
          },
        },
      },
      {},
      { now: () => 0, sleep: async () => {} },
    ),
  );
  assert.equal(calls, 3);
  const abort = new globalThis.AbortController();
  abort.abort();
  await assert.rejects(
    responsesWithBackoff(
      { responses: { create: () => assert.fail() } },
      {},
      { signal: abort.signal },
    ),
    (e) => e.name === 'AbortError',
  );
});

test('Retry-After seconds, dates and milliseconds are parsed; invalid headers are ignored', () => {
  const error = (value) => ({ headers: new globalThis.Headers(value) });
  assert.equal(retryAfterSeconds(error({ 'retry-after': '3.1' })), 4);
  assert.equal(retryAfterSeconds(error({ 'retry-after-ms': '1200' })), 2);
  assert.equal(
    retryAfterSeconds(
      error({ 'retry-after': new Date(5000).toUTCString() }),
      1000,
    ),
    4,
  );
  for (const value of ['invalid', '-1', 'Infinity', ''])
    assert.equal(retryAfterSeconds(error({ 'retry-after': value })), undefined);
});

test('sanitized diagnostics support current SDK requestID without leaking error messages, bodies or arbitrary fields', () => {
  const safe = sanitizedProviderDiagnostic({
    status: 429,
    code: 'credit_balance_exhausted',
    type: 'insufficient_quota',
    requestID: 'req_safe123',
    message: 'SECRET',
    error: { message: 'SECRET' },
    headers: new globalThis.Headers({ authorization: 'SECRET' }),
  });
  assert.equal(safe.providerRequestId, 'req_safe123');
  assert.equal(safe.providerCode, 'credit_balance_exhausted');
  assert.ok(!JSON.stringify(safe).includes('SECRET'));
  const unsafe = sanitizedProviderDiagnostic({
    code: 'SECRET',
    type: 'SECRET',
    requestID: 'SECRET',
  });
  assert.ok(!JSON.stringify(unsafe).includes('SECRET'));
  assert.equal(
    sanitizedProviderDiagnostic({ cause: { cause: { code: 'EACCES' } } })
      .networkCode,
    'EACCES',
  );
});

test('actual SDK-style error subclasses retain connection/timeout diagnosis even when name is Error', () => {
  class APIConnectionError extends Error {}
  class APIConnectionTimeoutError extends Error {}
  assert.equal(
    mapProviderError(new APIConnectionError()).code,
    'AI_NETWORK_ERROR',
  );
  assert.equal(
    mapProviderError(new APIConnectionTimeoutError()).code,
    'AI_TIMEOUT',
  );
});

test('app limiter isolates authenticated users and supplies retry timing while maintaining aggregate concurrency cap', () => {
  let now = 0;
  const reserve = createLessonLimiter({
    maxRequests: 1,
    maxConcurrent: 1,
    windowMs: 10000,
    now: () => now,
  });
  const release = reserve('learner-a');
  assert.throws(
    () => reserve('learner-a'),
    (e) => e.origin === 'application' && e.retryAfterSeconds === 10,
  );
  reserve('learner-b')();
  release();
  assert.throws(() => reserve('learner-a'));
  now = 10001;
  reserve('learner-a')();
  const global = createLessonLimiter();
  const releases = [];
  for (let i = 0; i < 8; i++) releases.push(global('learner-' + i));
  assert.throws(
    () => global('learner-9'),
    (e) => e.status === 429,
  );
  releases.forEach((fn) => fn());
  global('learner-9')();
});

test('organization and project are explicit server configuration, leaving key defaults when unset', () => {
  const config = lessonAIConfiguration({
    OPENAI_API_KEY: 'not-real',
    OPENAI_MODEL: 'test',
    OPENAI_ORG_ID: ' org-test ',
    OPENAI_PROJECT_ID: ' proj-test ',
  });
  assert.equal(config.organization, 'org-test');
  assert.equal(config.project, 'proj-test');
  assert.equal(lessonAIConfiguration({}).project, undefined);
});
