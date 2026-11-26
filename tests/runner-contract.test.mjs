import test from 'node:test';
import assert from 'node:assert/strict';
import { containerArgs, launch } from '../apps/runner/src/launcher.mjs';
test('runner fails closed by default', async () => {
  await assert.rejects(launch({}), /UNAVAILABLE/);
});
test('sandbox args require immutable image and restricted settings', () => {
  const args = containerArgs(
    'armtec-1234',
    'armtec-sandbox@sha256:' + 'a'.repeat(64),
  );
  for (const flag of [
    '--network=none',
    '--runtime=runsc',
    '--read-only',
    '--cap-drop=ALL',
    '--memory=64m',
    '--pids-limit=32',
    '--user=65532:65532',
  ])
    assert.ok(args.includes(flag));
  assert.ok(!args.some((x) => x.includes('docker.sock')));
  assert.ok(!args.includes('--privileged'));
});
test('arbitrary image/job injection refused', () => {
  assert.throws(() => containerArgs('evil', 'node:latest'));
});
