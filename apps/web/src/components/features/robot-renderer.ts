import {
  roundedBox,
  torus,
  plane,
  type Geometry,
} from '../cinematic/webgl/geometry';
import {
  multiply,
  translation,
  scale,
  rotateX,
  rotateY,
  rotateZ,
  lookAt,
  perspective,
  type Mat4,
  type Vec3,
} from '../cinematic/webgl/math';

const vertex = `#version 300 es
layout(location=0) in vec3 position; layout(location=1) in vec3 normal; layout(location=2) in vec2 uv;
uniform mat4 model; uniform mat4 vp; out vec3 n; out vec3 world; out vec2 tex;
void main(){vec4 p=model*vec4(position,1.); world=p.xyz; n=normalize(transpose(inverse(mat3(model)))*normal); tex=uv; gl_Position=vp*p;}`;
const fragment = `#version 300 es
precision highp float;
in vec3 n; in vec3 world; in vec2 tex; uniform vec3 color; uniform vec3 eye; uniform float glow; uniform int mode; out vec4 result;
void main(){
 if(mode==1){float r=length((tex-.5)*2.);result=vec4(color,exp(-r*r*4.)*(1.-smoothstep(.6,1.,r))*.38);return;}
 vec3 N=normalize(n),V=normalize(eye-world),L=normalize(vec3(-3.,5.,6.)-world),B=normalize(vec3(4.,2.,-2.)-world);
 float d=max(dot(N,L),0.),b=max(dot(N,B),0.),s=pow(max(dot(reflect(-L,N),V),0.),90.),rim=pow(1.-abs(dot(N,V)),3.);
 vec3 c=color*(.35+.72*d)+vec3(.12,.34,.72)*b*.25+vec3(.8,.9,1.)*s*.65+vec3(.12,.38,.85)*rim*.18+color*glow;
 result=vec4(c,1.);
}`;

function sphere(): Geometry {
  const vertices: number[] = [],
    indices: number[] = [];
  const rows = 16,
    cols = 24;
  for (let y = 0; y <= rows; y++)
    for (let x = 0; x <= cols; x++) {
      const a = (x / cols) * Math.PI * 2,
        b = (y / rows) * Math.PI;
      const p = [
        Math.sin(b) * Math.cos(a),
        Math.cos(b),
        Math.sin(b) * Math.sin(a),
      ];
      vertices.push(...p, ...p, x / cols, y / rows);
    }
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const a = y * (cols + 1) + x,
        b = a + cols + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  return { vertices, indices };
}
const compose = (...matrices: Mat4[]) => matrices.reduce(multiply);

export function createRobotRenderer(
  canvas: HTMLCanvasElement,
  onFailure: () => void,
) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
    premultipliedAlpha: false,
  });
  if (!gl) throw new Error('WEBGL_UNAVAILABLE');
  const buffers: WebGLBuffer[] = [],
    arrays: WebGLVertexArrayObject[] = [],
    shaders: WebGLShader[] = [];
  const program = gl.createProgram()!;
  let frame = 0,
    disposed = false,
    visible = true,
    reduced = false,
    raf = 0;
  let width = 1,
    height = 1,
    last = 0,
    time = 0,
    lastDraw = 0,
    px = 0,
    py = 0,
    targetX = 0,
    targetY = 0;
  function release() {
    cancelAnimationFrame(raf);
    buffers.forEach((buffer) => gl!.deleteBuffer(buffer));
    arrays.forEach((array) => gl!.deleteVertexArray(array));
    shaders.forEach((shader) => gl!.deleteShader(shader));
    gl!.deleteProgram(program);
  }
  try {
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error('ROBOT_SHADER_UNAVAILABLE');
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error('ROBOT_PROGRAM_UNAVAILABLE');
  } catch (error) {
    release();
    throw error;
  }
  const uniforms = Object.fromEntries(
    ['model', 'vp', 'color', 'eye', 'glow', 'mode'].map((key) => [
      key,
      gl.getUniformLocation(program, key),
    ]),
  );
  function mesh(geometry: Geometry) {
    const vao = gl!.createVertexArray()!,
      vbo = gl!.createBuffer()!,
      ebo = gl!.createBuffer()!;
    arrays.push(vao);
    buffers.push(vbo, ebo);
    gl!.bindVertexArray(vao);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, vbo);
    gl!.bufferData(
      gl!.ARRAY_BUFFER,
      new Float32Array(geometry.vertices),
      gl!.STATIC_DRAW,
    );
    gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, ebo);
    gl!.bufferData(
      gl!.ELEMENT_ARRAY_BUFFER,
      new Uint16Array(geometry.indices),
      gl!.STATIC_DRAW,
    );
    [3, 3, 2].forEach((size, i) => {
      gl!.enableVertexAttribArray(i);
      gl!.vertexAttribPointer(i, size, gl!.FLOAT, false, 32, [0, 12, 24][i]);
    });
    return { vao, count: geometry.indices.length };
  }
  const ball = mesh(sphere()),
    head = mesh(roundedBox(1.9, 1.36, 1.14, 0.32, 10));
  const visor = mesh(roundedBox(1.64, 0.86, 0.16, 0.25, 10)),
    eyeShape = mesh(roundedBox(0.29, 0.25, 0.08, 0.11, 8));
  const arm = mesh(roundedBox(0.26, 0.66, 0.3, 0.12, 5)),
    finger = mesh(roundedBox(0.08, 0.25, 0.1, 0.04, 3));
  const smile = mesh(torus(0.24, 0.022, 0, Math.PI, 32)),
    ring = mesh(torus(0.68, 0.025, 0, Math.PI * 2, 64)),
    quad = mesh(plane());
  const white: Vec3 = [0.82, 0.9, 0.98],
    blue: Vec3 = [0.06, 0.22, 0.48],
    dark: Vec3 = [0.018, 0.055, 0.13],
    orange: Vec3 = [1, 0.29, 0.1],
    cyan: Vec3 = [0.15, 0.65, 1];
  const eye: Vec3 = [2.9, 1.8, 7.4];
  function draw(
    object: typeof ball,
    model: Mat4,
    color: Vec3,
    glow = 0,
    mode = 0,
  ) {
    gl!.uniformMatrix4fv(uniforms.model, false, model);
    gl!.uniform3fv(uniforms.color, color);
    gl!.uniform1f(uniforms.glow, glow);
    gl!.uniform1i(uniforms.mode, mode);
    gl!.bindVertexArray(object.vao);
    gl!.drawElements(gl!.TRIANGLES, object.count, gl!.UNSIGNED_SHORT, 0);
  }
  function render(now: number) {
    raf = 0;
    if (disposed || !visible) return;
    const compact = width < 480;
    if (!reduced && now - lastDraw < (compact ? 42 : 33)) {
      request();
      return;
    }
    if (last && !reduced) time += Math.min((now - last) / 1000, 0.08);
    last = now;
    lastDraw = now;
    px += (targetX - px) * 0.065;
    py += (targetY - py) * 0.065;
    const t = reduced ? 0 : time;
    const bob = Math.sin(t * 0.8) * 0.09;
    const yaw = reduced ? -0.06 : Math.sin(t * 0.45) * 0.12 + px * 0.2;
    const blink = reduced
      ? 1
      : 1 - 0.94 * Math.exp(-Math.pow(((t % 5.6) - 2.5) / 0.105, 2));
    const greeting = Math.pow(Math.max(0, Math.sin(t * 0.55 + 0.6)), 6);
    const wave = reduced
      ? 1.9
      : 0.25 + greeting * (1.95 + Math.sin(t * 4.5) * 0.14);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    gl!.enable(gl!.DEPTH_TEST);
    gl!.disable(gl!.CULL_FACE);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.SRC_ALPHA, gl!.ONE_MINUS_SRC_ALPHA);
    gl!.useProgram(program);
    const vp = multiply(
      perspective(0.64, width / height, 0.1, 40),
      lookAt(eye, [0, 0.3, 0]),
    );
    gl!.uniformMatrix4fv(uniforms.vp, false, vp);
    gl!.uniform3fv(uniforms.eye, eye);
    draw(
      quad,
      compose(
        translation(0, -1.5, 0),
        rotateX(-Math.PI / 2),
        scale(4.1, 2.7, 1),
      ),
      [0.01, 0.03, 0.08],
      0,
      1,
    );
    const root = translation(0, bob, 0);
    draw(
      ball,
      compose(root, translation(0, -0.28, 0), scale(0.73, 0.86, 0.52)),
      white,
    );
    draw(
      ball,
      compose(root, translation(0, -0.34, 0.38), scale(0.48, 0.55, 0.2)),
      blue,
    );
    draw(
      ball,
      compose(root, translation(0, -0.1, 0.575), scale(0.13, 0.13, 0.04)),
      orange,
      0.4,
    );
    draw(
      ring,
      compose(root, translation(0, -0.97, 0), scale(1, 0.9, 0.72)),
      cyan,
      0.18,
    );
    for (const side of [-1, 1]) {
      draw(
        ball,
        compose(
          root,
          translation(side * 0.37, -1.17, 0.1),
          scale(0.27, 0.17, 0.38),
        ),
        blue,
      );
      const joint = compose(
        root,
        translation(side * 0.79, 0.02, 0),
        rotateZ(side === 1 ? wave : -0.24),
      );
      draw(ball, compose(joint, scale(0.2)), blue);
      draw(arm, compose(joint, translation(0, -0.37, 0)), white);
      draw(
        ball,
        compose(joint, translation(0, -0.77, 0.015), scale(0.2, 0.22, 0.17)),
        white,
      );
      for (let i = 0; i < 3; i++)
        draw(
          finger,
          compose(
            joint,
            translation((i - 1) * 0.1, -0.98, 0.02),
            rotateZ((i - 1) * 0.12),
          ),
          i === 0 ? orange : white,
        );
    }
    const headRoot = compose(
      root,
      translation(0, 1.05, 0),
      rotateY(yaw),
      rotateX(reduced ? 0 : -py * 0.09 + Math.sin(t * 0.6) * 0.025),
    );
    draw(head, headRoot, white);
    draw(visor, compose(headRoot, translation(0, 0.01, 0.58)), dark);
    for (const side of [-1, 1]) {
      draw(
        ball,
        compose(
          headRoot,
          translation(side * 1.0, 0, 0),
          scale(0.14, 0.3, 0.32),
        ),
        blue,
      );
      draw(
        ball,
        compose(
          headRoot,
          translation(side * 1.12, 0, 0),
          scale(0.045, 0.15, 0.17),
        ),
        orange,
        0.1,
      );
      draw(
        eyeShape,
        compose(
          headRoot,
          translation(
            side * 0.38 + (reduced ? 0 : px * 0.07 + Math.sin(t * 1.2) * 0.012),
            0.12 + (reduced ? 0 : py * 0.04),
            0.7,
          ),
          scale(1, blink, 1),
        ),
        cyan,
        0.7,
      );
    }
    draw(
      smile,
      compose(headRoot, translation(0, -0.12, 0.7), rotateX(Math.PI / 2)),
      cyan,
      0.3,
    );
    draw(
      arm,
      compose(headRoot, translation(0, 0.85, -0.08), scale(0.23, 0.6, 0.23)),
      blue,
    );
    draw(
      ball,
      compose(headRoot, translation(0, 1.09, -0.08), scale(0.09)),
      orange,
      0.5,
    );
    const particles = compact ? 6 : 10;
    for (let i = 0; i < particles; i++) {
      const a = i * 2.4 + t * (i % 2 ? 0.07 : -0.06),
        radius = 1.65 + (i % 3) * 0.12;
      draw(
        ball,
        compose(
          translation(
            Math.cos(a) * radius,
            -0.85 + (i % 5) * 0.65 + Math.sin(t * 0.5 + i) * 0.03,
            Math.sin(a) * 0.8 - 0.4,
          ),
          scale(i % 3 ? 0.022 : 0.034),
        ),
        i % 3 ? cyan : orange,
        0.65,
      );
    }
    frame++;
    canvas.dataset.renderer = 'webgl2';
    canvas.dataset.frame = String(frame);
    canvas.dataset.phase = t.toFixed(3);
    canvas.dataset.blink = blink.toFixed(3);
    canvas.dataset.head = yaw.toFixed(3);
    canvas.dataset.wave = wave.toFixed(3);
    canvas.dataset.motion = reduced ? 'static' : 'running';
    if (!reduced) request();
  }
  function request() {
    if (!raf && !disposed && visible) raf = requestAnimationFrame(render);
  }
  const lost = (event: Event) => {
    event.preventDefault();
    onFailure();
  };
  canvas.addEventListener('webglcontextlost', lost);
  return {
    resize(w: number, h: number) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      const ratio = Math.min(devicePixelRatio || 1, width < 480 ? 1 : 1.25);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      lastDraw = 0;
      request();
    },
    setPointer(x: number, y: number) {
      if (!reduced) {
        targetX = x;
        targetY = y;
        request();
      }
    },
    setReduced(value: boolean) {
      reduced = value;
      last = 0;
      lastDraw = 0;
      if (value) {
        px = py = targetX = targetY = 0;
      }
      request();
    },
    setVisible(value: boolean) {
      visible = value;
      last = 0;
      if (!value) {
        cancelAnimationFrame(raf);
        raf = 0;
        canvas.dataset.motion = 'paused';
      } else {
        lastDraw = 0;
        request();
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      canvas.removeEventListener('webglcontextlost', lost);
      release();
    },
  };
}
