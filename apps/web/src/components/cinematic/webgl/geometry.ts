export type Geometry = { vertices: number[]; indices: number[] };
// Interleaved position, normal, UV. CPU-merged keyboard keeps GPU draw calls bounded.
export function roundedBox(
  w: number,
  h: number,
  d: number,
  r = 0.05,
  n = 4,
): Geometry {
  const vertices: number[] = [],
    indices: number[] = [];
  const half = [w / 2, h / 2, d / 2];
  r = Math.min(r, ...half);
  const faces = [
    { axis: 0, a: 2, b: 1, sign: 1 },
    { axis: 0, a: 2, b: 1, sign: -1 },
    { axis: 1, a: 0, b: 2, sign: 1 },
    { axis: 1, a: 0, b: 2, sign: -1 },
    { axis: 2, a: 0, b: 1, sign: 1 },
    { axis: 2, a: 0, b: 1, sign: -1 },
  ];
  for (const face of faces) {
    const start = vertices.length / 8;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const p = [0, 0, 0];
        p[face.axis] = half[face.axis] * face.sign;
        p[face.a] = ((i / n) * 2 - 1) * half[face.a];
        p[face.b] = ((j / n) * 2 - 1) * half[face.b];
        const q = p.map((v, k) =>
            Math.max(-half[k] + r, Math.min(half[k] - r, v)),
          ),
          normal = p.map((v, k) => v - q[k]),
          len = Math.hypot(...normal) || 1;
        vertices.push(
          ...q.map((v, k) => v + (normal[k] / len) * r),
          ...normal.map((v) => v / len),
          i / n,
          j / n,
        );
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = start + j * (n + 1) + i,
          b = a + 1,
          c = a + n + 1,
          e = c + 1;
        indices.push(a, b, c, b, e, c);
      }
  }
  return { vertices, indices };
}
export function plane(): Geometry {
  return {
    vertices: [
      -0.5, -0.5, 0, 0, 0, 1, 0, 0, 0.5, -0.5, 0, 0, 0, 1, 1, 0, 0.5, 0.5, 0, 0,
      0, 1, 1, 1, -0.5, 0.5, 0, 0, 0, 1, 0, 1,
    ],
    indices: [0, 1, 2, 0, 2, 3],
  };
}
export function torus(
  radius: number,
  tube: number,
  start = 0,
  arc = Math.PI * 2,
  segments = 128,
): Geometry {
  const vertices: number[] = [],
    indices: number[] = [],
    sides = 6;
  for (let i = 0; i <= segments; i++)
    for (let j = 0; j <= sides; j++) {
      const a = start + (arc * i) / segments,
        b = (j / sides) * Math.PI * 2,
        c = Math.cos(b),
        s = Math.sin(b);
      vertices.push(
        (radius + tube * c) * Math.cos(a),
        tube * s,
        (radius + tube * c) * Math.sin(a),
        c * Math.cos(a),
        s,
        c * Math.sin(a),
        i / segments,
        j / sides,
      );
    }
  for (let i = 0; i < segments; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j,
        b = a + sides + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  return { vertices, indices };
}
export function keyboard(): Geometry {
  const key = roundedBox(0.265, 0.048, 0.205, 0.018, 2),
    vertices: number[] = [],
    indices: number[] = [];
  for (let row = 0; row < 5; row++)
    for (let col = 0; col < 14; col++) {
      const x = (col - 6.5) * 0.295,
        z = -0.45 + row * 0.25,
        start = vertices.length / 8;
      for (let i = 0; i < key.vertices.length; i += 8)
        vertices.push(
          key.vertices[i] + x,
          key.vertices[i + 1],
          key.vertices[i + 2] + z,
          ...key.vertices.slice(i + 3, i + 8),
        );
      indices.push(...key.indices.map((i) => i + start));
    }
  return { vertices, indices };
}
export function ribbon(index: number): Geometry {
  const vertices: number[] = [],
    indices: number[] = [],
    count = 100;
  for (let i = 0; i <= count; i++) {
    const t = i / count,
      a = t * Math.PI * 1.45 + index * 2.2,
      x = Math.cos(a) * 3.9,
      y = -0.1 + Math.sin(t * Math.PI) * 1.8 + index * 0.1,
      z = Math.sin(a) * 2.4 - 1;
    for (const side of [-1, 1])
      vertices.push(
        x,
        y + side * (0.015 + Math.sin(t * Math.PI) * 0.012),
        z,
        0,
        0,
        1,
        t,
        (side + 1) / 2,
      );
    if (i < count) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  return { vertices, indices };
}
