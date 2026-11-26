import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maintenanceStatus } from '../apps/api/src/maintenance-status.mjs';

test('maintenance warns once per outage, reports recovery, and reports a later outage', () => {
  const events = [];
  const status = maintenanceStatus({
    warn: (...args) => events.push(['warn', ...args]),
    info: (...args) => events.push(['info', ...args]),
  }, 'authentication', 15000);
  status.success();
  assert.equal(events.length, 0);
  status.failure({ code: 'P2021', message: 'SECRET database URL' });
  for (let i = 0; i < 100; i++) status.failure({ code: 'P2021' });
  assert.equal(events.length, 1);
  assert.match(events[0][1].reason, /tables are missing/);
  assert.equal(events[0][1].retryMs, 15000);
  assert.ok(!JSON.stringify(events).includes('SECRET'));
  status.success();
  status.success();
  assert.equal(events.length, 2);
  assert.equal(events[1][0], 'info');
  status.failure({ errorCode: 'P1000' });
  assert.equal(events.length, 3);
  assert.match(events[2][1].reason, /credentials were rejected/);
});

test('unknown failures never log exception details or arbitrary codes', () => {
  let event;
  const status = maintenanceStatus({ warn: (...args) => { event = args; } }, 'quiz-expiry', 5000);
  status.failure({ code: 'SECRET', message: 'SECRET', stack: 'SECRET' });
  assert.ok(!JSON.stringify(event).includes('SECRET'));
  assert.match(event[0].reason, /check \/ready/);
});
