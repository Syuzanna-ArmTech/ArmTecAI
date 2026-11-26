import { setTimeout as delay } from 'node:timers/promises';

const quotaCodes = new Set([
  'insufficient_quota',
  'credit_balance_exhausted',
  'project_spend_limit_exceeded',
  'organization_spend_limit_exceeded',
  'organization_usage_limit_exceeded',
]);
const billingCodes = new Set([
  'billing_hard_limit_reached',
  'billing_not_active',
]);
const temporaryCodes = new Set(['rate_limit_exceeded', 'slow_down']);
const networkCodes = new Set([
  'EACCES', 'EPERM', 'ENETUNREACH', 'ECONNREFUSED', 'ECONNRESET',
  'ETIMEDOUT', 'ENOTFOUND', 'UND_ERR_CONNECT_TIMEOUT',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'SELF_SIGNED_CERT_IN_CHAIN',
  'DEPTH_ZERO_SELF_SIGNED_CERT', 'CERT_HAS_EXPIRED',
]);
export function networkFailureCode(error) {
  // SDK -> fetch TypeError -> OS/TLS cause. Never inspect/log raw messages.
  for (let current = error, depth = 0; current && depth < 5; current = current.cause, depth++) {
    if (networkCodes.has(current.code)) return current.code;
  }
  return undefined;
}
export function providerFields(error) {
  return {
    code: error?.code ?? error?.error?.code,
    type: error?.type ?? error?.error?.type,
  };
}
export function providerFailureKind(error) {
  const { code, type } = providerFields(error);
  if (billingCodes.has(code)) return 'billing';
  if (quotaCodes.has(code) || type === 'insufficient_quota') return 'quota';
  if (
    error?.status === 429 &&
    (temporaryCodes.has(code) || type === 'rate_limit_error')
  )
    return 'temporary';
  return 'other';
}
function header(error, name) {
  return error?.headers?.get?.(name) ?? error?.headers?.[name];
}
export function retryAfterSeconds(error, now = Date.now()) {
  const ms = header(error, 'retry-after-ms');
  const raw = header(error, 'retry-after');
  let seconds;
  if (ms != null && Number.isFinite(Number(ms))) seconds = Number(ms) / 1000;
  else if (raw != null && String(raw).trim()) {
    seconds = Number.isFinite(Number(raw))
      ? Number(raw)
      : (Date.parse(raw) - now) / 1000;
  }
  return Number.isFinite(seconds) && seconds >= 0
    ? Math.ceil(Math.min(seconds, 2147483647))
    : undefined;
}
export function sanitizedProviderDiagnostic(error) {
  const { code, type } = providerFields(error);
  const id =
    error?.requestID ?? error?.request_id ?? header(error, 'x-request-id');
  return {
    providerStatus: Number.isInteger(error?.status) ? error.status : undefined,
    providerCode: [
      ...quotaCodes,
      ...billingCodes,
      ...temporaryCodes,
      'model_not_found',
      'invalid_api_key',
    ].includes(code)
      ? code
      : code
        ? 'unknown'
        : undefined,
    providerType: [
      'insufficient_quota',
      'rate_limit_error',
      'invalid_request_error',
      'server_error',
      'tokens',
      'requests',
    ].includes(type)
      ? type
      : type
        ? 'unknown'
        : undefined,
    providerRequestId:
      typeof id === 'string' && /^req_[a-zA-Z0-9_-]{1,100}$/.test(id)
        ? id
        : undefined,
    retryAfterSeconds: retryAfterSeconds(error),
    networkCode: networkFailureCode(error),
  };
}

// The SDK has retries disabled. This is the only automatic retry layer, and only
// known temporary 429s qualify. Billing, unknown 429s and timeouts never replay.
export async function responsesWithBackoff(
  client,
  payload,
  {
    timeoutMs = 20000,
    signal,
    requestId,
    log = () => {},
    now = Date.now,
    random = Math.random,
    sleep = (ms, signal) =>
      delay(ms, undefined, { signal: signal ?? undefined }),
  } = {},
) {
  const deadline = now() + timeoutMs;
  for (let attempt = 0; ; attempt++) {
    try {
      signal?.throwIfAborted();
      return await client.responses.create(payload, {
        signal: signal ?? undefined,
        timeout: Math.max(1, deadline - now()),
        maxRetries: 0,
      });
    } catch (error) {
      const retryMs = Math.max(
        (retryAfterSeconds(error, now()) ?? 0) * 1000,
        500 * 2 ** attempt + Math.floor(random() * 250),
      );
      if (
        providerFailureKind(error) !== 'temporary' ||
        attempt >= 2 ||
        signal?.aborted ||
        retryMs + 1000 >= deadline - now()
      )
        throw error;
      log({
        event: 'lesson_ai_retry',
        requestId,
        attempt: attempt + 1,
        delayMs: retryMs,
        ...sanitizedProviderDiagnostic(error),
      });
      await sleep(retryMs, signal);
    }
  }
}
