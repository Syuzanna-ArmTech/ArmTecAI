import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apiOrigin } from '../apps/web/src/server/api-origin.mjs';

test('proxy and server fetches use the same configured API origin', () => {
  assert.equal(apiOrigin({}), 'http://127.0.0.1:4000');
  assert.equal(apiOrigin({ API_PORT: '4100' }), 'http://127.0.0.1:4100');
  assert.equal(apiOrigin({ PORT: '3000' }), 'http://127.0.0.1:4000');
  assert.equal(apiOrigin({ API_INTERNAL_URL: 'http://localhost:4200/', API_PORT: '4100' }), 'http://localhost:4200');
  for (const value of ['file:///tmp', 'http://user:password@localhost:4000', 'http://localhost:4000/api', 'http://localhost:4000/?token=secret'])
    assert.throws(() => apiOrigin({ API_INTERNAL_URL: value }));
});
