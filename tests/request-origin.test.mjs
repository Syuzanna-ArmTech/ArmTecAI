import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acceptsRequestOrigin } from '../apps/api/src/request-origin.mjs';

test('development fallback ports are explicitly allowed, not arbitrary loopback origins', () => {
  for (const environment of [undefined, 'development', 'test']) {
    for (const origin of [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://127.0.0.1:3001',
    ])
      assert.equal(
        acceptsRequestOrigin(origin, 'http://localhost:3000', environment),
        true,
      );
    for (const origin of [
      undefined,
      null,
      ['http://localhost:3001'],
      'null',
      'http://localhost:3002',
      'https://evil.example',
      'http://localhost:3001.evil.example',
      'http://localhost:3001/',
      'http://localhost:3001@evil.example',
    ])
      assert.equal(
        acceptsRequestOrigin(origin, 'http://localhost:3000', environment),
        false,
      );
  }
});

test('production and custom application origins retain exact CSRF matching', () => {
  assert.equal(
    acceptsRequestOrigin(
      'https://learn.example',
      'https://learn.example',
      'production',
    ),
    true,
  );
  for (const origin of [
    undefined,
    'null',
    'http://localhost:3001',
    'https://evil.example',
    'https://learn.example.evil.example',
  ])
    assert.equal(
      acceptsRequestOrigin(origin, 'https://learn.example', 'production'),
      false,
    );
  assert.equal(
    acceptsRequestOrigin(
      'http://localhost:3001',
      'http://localhost:3000',
      'production',
    ),
    false,
  );
  assert.equal(
    acceptsRequestOrigin(
      'http://localhost:3001',
      'https://staging.example',
      'development',
    ),
    false,
  );
});
