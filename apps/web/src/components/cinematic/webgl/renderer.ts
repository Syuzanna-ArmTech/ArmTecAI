import {
  billboard,
  identity,
  lookAt,
  multiply,
  orbitPosition,
  perspective,
  projected,
  rotateX,
  rotateY,
  scale,
  translation,
  type Mat4,
  type Vec3,
} from './math';
import {
  keyboard,
  plane,
  ribbon,
  roundedBox,
  torus,
  type Geometry,
} from './geometry';
import {
  drawKeys,
  drawTechnologyCard,
  drawWorkspace,
  type HeroSnapshot,
} from './textures';

const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;layout(location=1) in vec3 normal;layout(location=2) in vec2 uv;
uniform mat4 model;uniform mat4 vp;out vec3 world;out vec3 n;out vec2 tex;
void main(){vec4 p=model*vec4(position,1.);world=p.xyz;n=normalize(mat3(model)*normal);tex=uv;gl_Position=vp*p;}`;
const fragment = `#version 300 es
precision highp float;
in vec3 world;in vec3 n;in vec2 tex;uniform vec3 color;uniform vec3 eye;uniform sampler2D image;uniform sampler2D reflection;uniform int mode;uniform float time;uniform float opacity;uniform mat4 vp;out vec4 result;
void main(){
if(mode==1){result=texture(image,tex);if(result.a<.05)discard;result.a*=opacity;return;}
if(mode==2){float r=length(tex-.5)*2.;float a=exp(-r*r*4.)*(1.-smoothstep(.65,1.,r));result=vec4(color,a*opacity);return;}
if(mode==3){vec4 p=vp*vec4(world,1.);vec2 uv=p.xy/p.w*.5+.5;float fade=1.-smoothstep(.25,.72,length(tex-.5));vec3 ref=texture(reflection,uv).rgb;result=vec4(ref*.38+color*.2,fade*.55*opacity);return;}
if(mode==4){float pulse=pow(max(0.,cos(tex.x*30.-time*1.8)),18.);result=vec4(color*(1.05+pulse*1.6),(.65+pulse*.35)*opacity);return;}
vec3 normal=normalize(n),view=normalize(eye-world);vec3 l=normalize(vec3(-4.,6.,5.)-world),o=normalize(vec3(5.,2.,1.)-world);float diffuse=max(dot(normal,l),0.);float orange=max(dot(normal,o),0.);float spec=pow(max(dot(reflect(-l,normal),view),0.),65.);float rim=pow(1.-abs(dot(normal,view)),3.);result=vec4(color*(.36+diffuse*.85)+vec3(.08,.31,.65)*rim+vec3(1.,.25,.07)*orange*.12+vec3(.55,.73,1.)*spec*.8,opacity);}`;

type Mesh = {
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  ebo: WebGLBuffer;
  count: number;
};
export function createLaptopRenderer(
  canvas: HTMLCanvasElement,
  initial: HeroSnapshot,
  compact: boolean,
  onFailure: () => void,
) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: false,
    powerPreference: 'low-power',
  });
  if (!gl) throw Error('WEBGL_UNAVAILABLE');
  const meshes: Mesh[] = [],
    textures: WebGLTexture[] = [];
  function shader(type: number, source: string) {
    const s = gl!.createShader(type)!;
    gl!.shaderSource(s, source);
    gl!.compileShader(s);
    if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS)) {
      const diagnostic = gl!.getShaderInfoLog(s);
      gl!.deleteShader(s);
      if (process.env.NODE_ENV === 'development')
        console.warn('Hero shader:', diagnostic);
      throw Error('SHADER_UNAVAILABLE');
    }
    return s;
  }
  const program = gl.createProgram()!,
    vs = shader(gl.VERTEX_SHADER, vertex),
    fs = shader(gl.FRAGMENT_SHADER, fragment);
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error('PROGRAM_UNAVAILABLE');
  const uniforms = Object.fromEntries(
    [
      'model',
      'vp',
      'color',
      'eye',
      'image',
      'reflection',
      'mode',
      'time',
      'opacity',
    ].map((n) => [n, gl.getUniformLocation(program, n)]),
  );
  function mesh(g: Geometry) {
    const vao = gl!.createVertexArray()!,
      vbo = gl!.createBuffer()!,
      ebo = gl!.createBuffer()!;
    gl!.bindVertexArray(vao);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, vbo);
    gl!.bufferData(
      gl!.ARRAY_BUFFER,
      new Float32Array(g.vertices),
      gl!.STATIC_DRAW,
    );
    gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, ebo);
    gl!.bufferData(
      gl!.ELEMENT_ARRAY_BUFFER,
      new Uint16Array(g.indices),
      gl!.STATIC_DRAW,
    );
    [3, 3, 2].forEach((n, i) => {
      gl!.enableVertexAttribArray(i);
      gl!.vertexAttribPointer(i, n, gl!.FLOAT, false, 32, [0, 12, 24][i]);
    });
    const m = { vao, vbo, ebo, count: g.indices.length };
    meshes.push(m);
    return m;
  }
  function upload(source: HTMLCanvasElement, target?: WebGLTexture) {
    const t = target || gl!.createTexture()!;
    if (!target) textures.push(t);
    gl!.bindTexture(gl!.TEXTURE_2D, t);
    gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, true);
    gl!.texImage2D(
      gl!.TEXTURE_2D,
      0,
      gl!.RGBA,
      gl!.RGBA,
      gl!.UNSIGNED_BYTE,
      source,
    );
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    return t;
  }
  const quad = mesh(plane()),
    body = mesh(roundedBox(4.8, 0.18, 2.8, 0.075, 5)),
    lid = mesh(roundedBox(4.7, 2.8, 0.13, 0.06, 5)),
    keys = mesh(keyboard()),
    pad = mesh(roundedBox(1.5, 0.012, 0.58, 0.005, 3)),
    hinge = mesh(roundedBox(3.8, 0.12, 0.15, 0.05)),
    bead = mesh(roundedBox(0.055, 0.055, 0.055, 0.025, 2));
  const rings = [
      mesh(torus(3.15, 0.018)),
      mesh(torus(2.76, 0.025, 0, Math.PI * 1.5)),
      mesh(torus(2.5, 0.012)),
      mesh(torus(3.3, 0.008, 0, Math.PI * 0.8)),
    ],
    trails = [mesh(ribbon(0)), mesh(ribbon(1))];
  const screenCanvas = drawWorkspace(initial),
    screen = upload(screenCanvas),
    labels = upload(drawKeys()),
    cards = Array.from({ length: 6 }, (_, i) =>
      upload(drawTechnologyCard(i, initial.locale)),
    );
  const fb = gl.createFramebuffer()!,
    depth = gl.createRenderbuffer()!,
    reflection = gl.createTexture()!;
  textures.push(reflection);
  gl.bindTexture(gl.TEXTURE_2D, reflection);
  const reflectionSize = compact ? 256 : 512;
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    reflectionSize,
    reflectionSize,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    reflection,
    0,
  );
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorage(
    gl.RENDERBUFFER,
    gl.DEPTH_COMPONENT16,
    reflectionSize,
    reflectionSize,
  );
  gl.framebufferRenderbuffer(
    gl.FRAMEBUFFER,
    gl.DEPTH_ATTACHMENT,
    gl.RENDERBUFFER,
    depth,
  );
  const reflectionReady =
    gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  let disposed = false,
    visible = true,
    motion = true,
    reduced = false,
    raf = 0,
    last = 0,
    lastDraw = 0,
    time = 0,
    frame = 0,
    width = 1,
    height = 1,
    px = 0,
    py = 0,
    targetX = 0,
    targetY = 0,
    dirty = true,
    pending: HeroSnapshot | null = null,
    lastUpload = 0;
  let latestSnapshot = initial;
  let ratio = Math.min(devicePixelRatio || 1, compact ? 1 : 1.25),
    slow = 0;
  void document.fonts.ready.then(() => {
    if (disposed) return;
    cards.forEach((texture, index) =>
      upload(drawTechnologyCard(index, latestSnapshot.locale), texture),
    );
    pending = latestSnapshot;
    request();
  });
  const orange: Vec3 = [1, 0.27, 0.08],
    blue: Vec3 = [0.045, 0.38, 1];
  function draw(
    m: Mesh,
    model: Mat4,
    color: Vec3,
    mode = 0,
    texture?: WebGLTexture,
    opacity = 1,
  ) {
    gl!.uniformMatrix4fv(uniforms.model, false, model);
    gl!.uniform3fv(uniforms.color, color);
    gl!.uniform1i(uniforms.mode, mode);
    gl!.uniform1f(uniforms.opacity, opacity);
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, texture || screen);
    gl!.bindVertexArray(m.vao);
    gl!.drawElements(gl!.TRIANGLES, m.count, gl!.UNSIGNED_SHORT, 0);
  }
  function laptop(root: Mat4) {
    const at = (x: number, y: number, z: number) =>
      multiply(root, translation(x, y, z));
    draw(body, at(0, -0.72, 0.5), [0.055, 0.105, 0.19]);
    draw(hinge, at(0, -0.58, -0.75), [0.12, 0.19, 0.29]);
    draw(keys, at(0, -0.596, 0.16), [0.018, 0.037, 0.075]);
    draw(
      quad,
      multiply(
        multiply(at(0, -0.568, 0.22), rotateX(-Math.PI / 2)),
        scale(4.12, 1.25, 1),
      ),
      [1, 1, 1],
      1,
      labels,
    );
    draw(pad, at(0, -0.622, 1.35), [0.13, 0.21, 0.32]);
    const hingeRoot = multiply(at(0, -0.58, -0.75), rotateX(-0.12));
    draw(lid, multiply(hingeRoot, translation(0, 1.4, 0)), [0.07, 0.13, 0.23]);
    draw(
      quad,
      multiply(
        multiply(hingeRoot, translation(0, 1.42, 0.079)),
        scale(4.35, 2.44, 1),
      ),
      [1, 1, 1],
      1,
      screen,
    );
    draw(
      bead,
      multiply(hingeRoot, translation(0, 2.72, 0.082)),
      [0.18, 0.35, 0.55],
    );
  }
  function scene(now: number) {
    raf = 0;
    if (disposed || !visible) return;
    if (
      motion &&
      !reduced &&
      !dirty &&
      (!pending || now - lastUpload < 120) &&
      now - lastDraw < 1000 / (compact ? 24 : 30)
    ) {
      raf = requestAnimationFrame(scene);
      return;
    }
    lastDraw = now;
    const began = performance.now();
    if (last && motion && !reduced) time += Math.min((now - last) / 1000, 0.05);
    last = now;
    if (pending && (now - lastUpload > 120 || reduced || !motion)) {
      drawWorkspace(pending, screenCanvas);
      upload(screenCanvas, screen);
      pending = null;
      lastUpload = now;
    }
    px += (targetX - px) * 0.055;
    py += (targetY - py) * 0.055;
    const eye: Vec3 = [3.6 + px * 0.35, 3.05 + py * 0.22, compact ? 10.6 : 8.5],
      target: Vec3 = [0, 0.65, 0];
    const camera = multiply(
      perspective(0.71, width / height),
      lookAt(eye, target),
    );
    const rise = reduced || !motion ? 1 : Math.min(1, time / 1.3);
    const root = multiply(
      translation(
        0,
        (motion && !reduced ? Math.sin(time * 0.65) * 0.045 : 0) -
          (1 - rise) * 0.4,
        0,
      ),
      rotateY(-0.11 + px * 0.035),
    );
    gl!.useProgram(program);
    gl!.enable(gl!.DEPTH_TEST);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.SRC_ALPHA, gl!.ONE_MINUS_SRC_ALPHA);
    gl!.uniform1i(uniforms.image, 0);
    gl!.uniform1i(uniforms.reflection, 1);
    gl!.uniform1f(uniforms.time, time);
    gl!.uniform3fv(uniforms.eye, eye);
    if (reflectionReady && (frame % 6 === 0 || dirty)) {
      // A texture attached to the active FBO must not remain bound to any sampler.
      gl!.activeTexture(gl!.TEXTURE1);
      gl!.bindTexture(gl!.TEXTURE_2D, screen);
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, fb);
      gl!.viewport(0, 0, reflectionSize, reflectionSize);
      gl!.clearColor(0, 0, 0, 0);
      gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
      const ground = -1.12,
        refEye: Vec3 = [eye[0], 2 * ground - eye[1], eye[2]],
        refTarget: Vec3 = [0, 2 * ground - target[1], 0];
      gl!.uniformMatrix4fv(
        uniforms.vp,
        false,
        multiply(
          perspective(0.71, width / height),
          lookAt(refEye, refTarget, [0, -1, 0]),
        ),
      );
      laptop(root);
    }
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    gl!.uniformMatrix4fv(uniforms.vp, false, camera);
    gl!.depthMask(false);
    draw(
      quad,
      multiply(
        multiply(translation(0, -1.14, 0), rotateX(-Math.PI / 2)),
        scale(8, 8, 1),
      ),
      blue,
      2,
      undefined,
      0.25,
    );
    if (reflectionReady) {
      gl!.activeTexture(gl!.TEXTURE1);
      gl!.bindTexture(gl!.TEXTURE_2D, reflection);
      draw(
        quad,
        multiply(
          multiply(translation(0, -1.12, 0), rotateX(-Math.PI / 2)),
          scale(8, 8, 1),
        ),
        [0.03, 0.1, 0.2],
        3,
      );
    }
    gl!.depthMask(true);
    rings.forEach((ring, i) =>
      draw(
        ring,
        multiply(
          translation(0, -1.1 + i * 0.017, 0),
          rotateY(time * (i % 2 ? -0.27 : 0.18)),
        ),
        i % 2 ? blue : orange,
        4,
      ),
    );
    laptop(root);
    cards.forEach((card, i) => {
      const p = orbitPosition(i, time, compact),
        screenPos = projected(p, camera),
        hover =
          Math.hypot(screenPos[0] - targetX, screenPos[1] - targetY) < 0.18,
        sz = hover ? 1.08 : 1;
      draw(
        quad,
        billboard(
          p,
          eye,
          (compact ? 0.95 : 1.1) * sz,
          0.69 * sz,
          Math.sin(time * 0.6 + i) * 0.045,
        ),
        [1, 1, 1],
        1,
        card,
        Math.min(1, rise * 1.6),
      );
    });
    gl!.depthMask(false);
    trails.forEach((trail, i) =>
      draw(trail, identity(), i ? orange : blue, 4, undefined, 0.72),
    );
    const particles = compact ? 16 : 32;
    for (let i = 0; i < particles; i++) {
      const a = i * 2.399 + time * (i % 2 ? 0.035 : -0.045),
        r = 2.5 + (i % 7) * 0.19,
        p: Vec3 = [
          Math.cos(a) * r,
          -0.7 + (i % 11) * 0.31 + Math.sin(time * 0.4 + i) * 0.08,
          Math.sin(a) * 2.4,
        ];
      draw(
        quad,
        billboard(p, eye, 0.045 + (i % 3) * 0.018, 0.045 + (i % 3) * 0.018),
        i % 3 ? blue : orange,
        2,
        undefined,
        0.85,
      );
    }
    for (let i = 0; i < 4; i++) {
      const a = time * (i % 2 ? -0.4 : 0.5) + (i * Math.PI) / 2,
        p: Vec3 = [Math.cos(a) * 3.15, -1.04, Math.sin(a) * 3.15];
      draw(quad, billboard(p, eye, 0.17, 0.17), i % 2 ? blue : orange, 2);
    }
    gl!.depthMask(true);
    frame++;
    if (frame % 15 === 0 || frame === 1) {
      canvas.dataset.frame = String(frame);
      canvas.dataset.phase = time.toFixed(3);
    }
    canvas.dataset.renderer = 'webgl2';
    canvas.dataset.motion = reduced ? 'static' : motion ? 'running' : 'paused';
    dirty = false;
    if (performance.now() - began > 42) slow++;
    else slow = Math.max(0, slow - 1);
    if (slow > 100 && ratio > 0.8) {
      ratio = Math.max(0.8, ratio - 0.2);
      resize(width, height);
      slow = 0;
    }
    if (slow > 350 && ratio <= 0.8) {
      onFailure();
      return;
    }
    if (motion && !reduced) raf = requestAnimationFrame(scene);
  }
  function request() {
    if (!raf && !disposed && visible) {
      dirty = true;
      raf = requestAnimationFrame(scene);
    }
  }
  function resize(w: number, h: number) {
    width = Math.max(1, w);
    height = Math.max(1, h);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    request();
  }
  const lost = (event: Event) => {
    event.preventDefault();
    onFailure();
  };
  canvas.addEventListener('webglcontextlost', lost);
  return {
    resize,
    setSnapshot(s: HeroSnapshot) {
      if (s.locale !== latestSnapshot.locale)
        cards.forEach((texture, index) =>
          upload(drawTechnologyCard(index, s.locale), texture),
        );
      latestSnapshot = s;
      pending = s;
      request();
    },
    setPointer(x: number, y: number) {
      if (reduced) return;
      targetX = x;
      targetY = y;
      request();
    },
    setMotion(enabled: boolean, isReduced = false) {
      motion = enabled;
      reduced = isReduced;
      last = 0;
      request();
    },
    setVisible(value: boolean) {
      visible = value;
      last = 0;
      if (!value) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else request();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', lost);
      meshes.forEach((m) => {
        gl.deleteBuffer(m.vbo);
        gl.deleteBuffer(m.ebo);
        gl.deleteVertexArray(m.vao);
      });
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteFramebuffer(fb);
      gl.deleteRenderbuffer(depth);
      gl.deleteProgram(program);
    },
  };
}
