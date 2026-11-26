import assert from 'node:assert/strict';
import test from 'node:test';
import {
  multiply,
  translation,
  scale,
  projected,
  orbitPosition,
  orbitSpeeds,
  perspective,
  lookAt,
  billboard,
} from '../apps/web/src/components/cinematic/webgl/math.ts';
import {
  roundedBox,
  keyboard,
  torus,
  ribbon,
} from '../apps/web/src/components/cinematic/webgl/geometry.ts';

test('camera and model transforms preserve known coordinates', () => {
  assert.deepEqual(
    projected([1, 2, 3], multiply(translation(4, 5, 6), scale(2))),
    [6, 9, 12],
  );
  const camera = multiply(
    perspective(Math.PI / 3, 1),
    lookAt([0, 0, 5], [0, 0, 0]),
  );
  const center = projected([0, 0, 0], camera);
  assert.equal(center[0], 0);
  assert.equal(center[1], 0);
  assert.ok(center[2] > -1 && center[2] < 1);
  assert.ok(
    [...billboard([1, 2, 3], [0, 0, 5], 1, 0.6)].every(Number.isFinite),
  );
});
test('six independent orbits cross front and back with opposing directions', () => {
  assert.equal(orbitSpeeds.length, 6);
  assert.ok(orbitSpeeds.some((s) => s > 0) && orbitSpeeds.some((s) => s < 0));
  for (let i = 0; i < 6; i++) {
    const points = Array.from({ length: 360 }, (_, t) => orbitPosition(i, t));
    assert.ok(points.every((p) => p.every(Number.isFinite)));
    assert.ok(points.some((p) => p[2] > 1) && points.some((p) => p[2] < -1));
    assert.notDeepEqual(orbitPosition(i, 0), orbitPosition(i, 10));
    assert.ok(Math.abs(orbitPosition(i, 0, true)[0]) <= 2.72);
  }
});
test('procedural GPU geometry has bounded valid vertices and indices', () => {
  for (const geometry of [
    roundedBox(4.8, 0.18, 2.8),
    keyboard(),
    torus(3.15, 0.018),
    ribbon(0),
  ]) {
    assert.equal(geometry.vertices.length % 8, 0);
    assert.equal(geometry.indices.length % 3, 0);
    assert.ok(geometry.vertices.every(Number.isFinite));
    const count = geometry.vertices.length / 8;
    assert.ok(count < 65536);
    assert.ok(
      geometry.indices.every((i) => Number.isInteger(i) && i >= 0 && i < count),
    );
  }
});
