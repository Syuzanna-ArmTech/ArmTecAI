// Server-only transport configuration. Browsers always use same-origin /api.
export function apiOrigin(env = process.env) {
  // Next sets PORT to its own listening port; using it here proxies back to web.
  const url = new URL(env.API_INTERNAL_URL || `http://127.0.0.1:${env.API_PORT || 4000}`);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash)
    throw new Error('API_INTERNAL_URL must be an HTTP(S) origin without credentials, path or query.');
  return url.origin;
}
