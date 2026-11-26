export type Vec3 = [number, number, number];
export type Mat4 = Float32Array;
export const identity = (): Mat4 =>
  new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
}
export function translation(x: number, y: number, z: number): Mat4 {
  const m = identity();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}
export function scale(x: number, y = x, z = x): Mat4 {
  const m = identity();
  m[0] = x;
  m[5] = y;
  m[10] = z;
  return m;
}
export function rotateX(a: number): Mat4 {
  const m = identity(),
    c = Math.cos(a),
    s = Math.sin(a);
  m[5] = c;
  m[6] = s;
  m[9] = -s;
  m[10] = c;
  return m;
}
export function rotateY(a: number): Mat4 {
  const m = identity(),
    c = Math.cos(a),
    s = Math.sin(a);
  m[0] = c;
  m[2] = -s;
  m[8] = s;
  m[10] = c;
  return m;
}
export function rotateZ(a: number): Mat4 {
  const m = identity(),
    c = Math.cos(a),
    s = Math.sin(a);
  m[0] = c;
  m[1] = s;
  m[4] = -s;
  m[5] = c;
  return m;
}
export const dot = (a: Vec3, b: Vec3) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const normalize = (v: Vec3): Vec3 => {
  const d = Math.hypot(...v) || 1;
  return v.map((x) => x / d) as Vec3;
};
export function lookAt(eye: Vec3, target: Vec3, up: Vec3 = [0, 1, 0]): Mat4 {
  const z = normalize(eye.map((v, i) => v - target[i]) as Vec3),
    x = normalize(cross(up, z)),
    y = cross(z, x);
  return new Float32Array([
    x[0],
    y[0],
    z[0],
    0,
    x[1],
    y[1],
    z[1],
    0,
    x[2],
    y[2],
    z[2],
    0,
    -dot(x, eye),
    -dot(y, eye),
    -dot(z, eye),
    1,
  ]);
}
export function perspective(
  fov: number,
  aspect: number,
  near = 0.1,
  far = 60,
): Mat4 {
  const f = 1 / Math.tan(fov / 2),
    m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}
export function billboard(
  position: Vec3,
  eye: Vec3,
  width: number,
  height: number,
  tilt = 0,
): Mat4 {
  const z = normalize(eye.map((v, i) => v - position[i]) as Vec3),
    x = normalize(cross([0, 1, 0], z)),
    y = cross(z, x);
  const m = new Float32Array([
    x[0] * width,
    x[1] * width,
    x[2] * width,
    0,
    y[0] * height,
    y[1] * height,
    y[2] * height,
    0,
    z[0],
    z[1],
    z[2],
    0,
    ...position,
    1,
  ]);
  return multiply(m, rotateZ(tilt));
}
export const orbitSpeeds = [0.13, -0.09, 0.105, -0.14, 0.075, -0.085];
export function orbitPosition(
  index: number,
  time: number,
  compact = false,
): Vec3 {
  const phase = (index * Math.PI) / 3 + 0.28 + time * orbitSpeeds[index],
    radius = compact ? 2.72 : 3.2;
  return [
    Math.cos(phase) * radius,
    1.15 + (index % 3) * 0.57 + Math.sin(phase * 1.25 + index) * 0.22,
    Math.sin(phase) * 1.85,
  ];
}
export function projected(position: Vec3, m: Mat4): Vec3 {
  const [x, y, z] = position,
    w = m[3] * x + m[7] * y + m[11] * z + m[15];
  return [
    (m[0] * x + m[4] * y + m[8] * z + m[12]) / w,
    (m[1] * x + m[5] * y + m[9] * z + m[13]) / w,
    (m[2] * x + m[6] * y + m[10] * z + m[14]) / w,
  ];
}
