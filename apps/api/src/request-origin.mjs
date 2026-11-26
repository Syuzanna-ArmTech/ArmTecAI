// Next dev may fall back to 3001 when 3000 is occupied. Only these explicit
// loopback origins are interchangeable outside production; never trust Host or
// X-Forwarded-* supplied by the request to establish a CSRF origin.
const localOrigins = new Set([
  'http://localhost:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
]);

export function acceptsRequestOrigin(origin, applicationOrigin, environment) {
  if (typeof origin !== 'string') return false;
  if (origin === applicationOrigin) return true;
  return (
    environment !== 'production' &&
    localOrigins.has(applicationOrigin) &&
    localOrigins.has(origin)
  );
}
