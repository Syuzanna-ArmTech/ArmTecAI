import { dictionaries, resolveLocale, translator } from './locale';
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}
function failure(code: string, fallback: string, status = 0) {
  const locale = resolveLocale(
    typeof document === 'undefined' ? undefined : document.documentElement.lang,
  );
  const key = `auth.error.${code}`;
  return new ApiError(
    code,
    dictionaries[locale][key] ? translator(locale)(key) : fallback,
    status,
  );
}
const pendingReads = new Map<string, Promise<any>>();
const sharedReads = new Set(['/learning/progress', '/academy/me', '/auth/me']);
// Only concurrent identical reads are shared. No resolved private data is cached.
// Writes invalidate pending entries both before and after the mutation, so a
// later refresh cannot join a read started before an account/progress change.
export function api(path: string, options: RequestInit = {}): Promise<any> {
  const mutation = !['GET', 'HEAD'].includes((options.method || 'GET').toUpperCase());
  if (mutation) pendingReads.clear();
  const share = sharedReads.has(path) && Object.keys(options).length === 0;
  const existing = share ? pendingReads.get(path) : undefined;
  if (existing) return existing;
  const request = requestApi(path, options).finally(() => {
    if (mutation) pendingReads.clear();
    else if (pendingReads.get(path) === request) pendingReads.delete(path);
  });
  if (share) pendingReads.set(path, request);
  return request;
}
async function requestApi(path: string, options: RequestInit) {
  let response;
  try {
    response = await fetch('/api' + path, {
      ...options,
      credentials: 'same-origin',
      cache: 'no-store',
      signal: options.signal ?? AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch {
    throw failure(
      'NETWORK_ERROR',
      'Ծառայությունը միացված չէ։ Փորձեք ավելի ուշ։',
    );
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw failure(
      'SERVICE_UNAVAILABLE',
      'Ծառայությունը միացված չէ։ Փորձեք ավելի ուշ։',
      response.status,
    );
  }
  if (!result.ok)
    throw failure(
      result.error?.code ?? 'SERVICE_UNAVAILABLE',
      result.error?.message || 'Ծառայությունը հասանելի չէ։',
      response.status,
    );
  return result.data;
}
