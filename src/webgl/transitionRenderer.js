/**
 * Quimitrat — High-Detail WebGL Charcoal Transition Renderer
 * - Uses the exact matte charcoal material, micropore relief, directional key/fill lighting,
 *   and inter-layer contact occlusion shadows as the hero bed
 * - 3 overlapping layers of 14..18 vertex subdivided fractured chunks (no smooth hill silhouette)
 * - Gradually darkens the interlocked bed into #14181B so it meets #sobre seamlessly
 */

const BACK_VERT = `
precision highp float;
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const BACK_FRAG = `
precision highp float;
uniform float uProgress;
void main() {
  float a = smoothstep(0.76, 0.99, uProgress);
  if (a <= 0.002) discard;
  gl_FragColor = vec4(0.078, 0.094, 0.106, a);
}
`;

const TRANS_SHADOW_VERT = `
precision highp float;
attribute vec2 aPos;
attribute float aEdge;
attribute float aDelay;
attribute float aFall;
uniform float uProgress;
varying float vEdge;
varying float vLocalP;
void main() {
  float gp = clamp((uProgress - aDelay) / max(0.25, 1.0 - aDelay * 0.85), 0.0, 1.0);
  float ease = 1.0 - pow(1.0 - gp, 2.7);
  vec2 pos = aPos + vec2(0.0, -aFall * (1.0 - ease));
  vEdge = aEdge;
  vLocalP = gp;
  vec2 clip = vec2(pos.x * 2.0 - 1.0, 1.0 - pos.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const TRANS_SHADOW_FRAG = `
precision highp float;
varying float vEdge;
varying float vLocalP;
uniform float uProgress;
void main() {
  float fadeOut = 1.0 - smoothstep(0.84, 0.99, uProgress);
  float alpha = smoothstep(1.0, 0.42, vEdge) * 0.56 * smoothstep(0.06, 0.42, vLocalP) * fadeOut;
  gl_FragColor = vec4(0.045, 0.052, 0.060, alpha);
}
`;

const TRANS_GRAIN_VERT = `
precision highp float;
attribute vec2 aPos;
attribute vec2 aLocal;
attribute float aEdge;
attribute float aSeed;
attribute float aDepth;
attribute float aDelay;
attribute float aFall;
uniform float uProgress;
varying vec2 vUv;
varying vec2 vLocal;
varying float vEdge;
varying float vSeed;
varying float vDepth;
varying float vLocalP;
void main() {
  float gp = clamp((uProgress - aDelay) / max(0.25, 1.0 - aDelay * 0.85), 0.0, 1.0);
  float ease = 1.0 - pow(1.0 - gp, 2.7);
  float driftX = (fract(aSeed * 19.7) - 0.5) * 0.06 * (1.0 - ease);
  vec2 pos = aPos + vec2(driftX, -aFall * (1.0 - ease));

  vUv = pos;
  vLocal = aLocal;
  vEdge = aEdge;
  vSeed = aSeed;
  vDepth = aDepth;
  vLocalP = gp;

  vec2 clip = vec2(pos.x * 2.0 - 1.0, 1.0 - pos.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const TRANS_GRAIN_FRAG = `
precision highp float;
varying vec2 vUv;
varying vec2 vLocal;
varying float vEdge;
varying float vSeed;
varying float vDepth;
varying float vLocalP;
uniform float uAspect;
uniform float uProgress;

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = rot * p * 2.15 + vec2(4.1, 7.3);
    a *= 0.5;
  }
  return v;
}

float finePore(vec2 p, float scale) {
  vec2 q = p * scale;
  vec2 cell = floor(q);
  vec2 f = fract(q);
  float h1 = hash21(cell + 19.3);
  float h2 = hash21(cell + 83.7);
  if (h1 < 0.38) return 0.0;
  vec2 center = vec2(0.22 + h2 * 0.56, 0.22 + fract(h1 * 9.7) * 0.56);
  vec2 dVec = f - center;
  float ang = h1 * 6.28318;
  float c = cos(ang);
  float s = sin(ang);
  vec2 rotD = vec2(dVec.x * c - dVec.y * s, dVec.x * s + dVec.y * c);
  float d = length(rotD / vec2(0.76 + h2 * 0.44, 1.14 - h2 * 0.34));
  float rad = 0.14 + fract(h1 * 23.1) * 0.21;
  return smoothstep(rad, rad * 0.12, d);
}

float poreField(vec2 p) {
  float p1 = finePore(p, 38.0);
  float p2 = finePore(p + vec2(17.1, 9.4), 86.0);
  float p3 = finePore(p + vec2(5.3, 31.8), 165.0);
  float p4 = finePore(p + vec2(29.7, 11.1), 290.0);
  return clamp(p1 * 0.84 + p2 * 0.68 + p3 * 0.52 + p4 * 0.45, 0.0, 1.0);
}

float surfaceHeight(vec2 p, float poreVal) {
  float macroFrac = fbm(p * 24.0);
  float ridge = 1.0 - abs(vnoise(p * 42.0) * 2.0 - 1.0);
  float roughGrit = fbm(p * 78.0);
  float microGrit = vnoise(p * 175.0);
  float rockH = macroFrac * 0.44 + ridge * 0.24 + roughGrit * 0.22 + microGrit * 0.10;
  return rockH - poreVal * 0.68;
}

void main() {
  if (vLocalP <= 0.004) discard;

  vec2 worldP = vec2(vUv.x * uAspect, vUv.y) + vec2(vSeed * 4.3, vSeed * 6.7);
  float r = clamp(vEdge, 0.0, 1.0);

  vec2 baseDir = length(vLocal) > 0.001 ? normalize(vLocal) : vec2(0.0, 0.0);
  float dirWarp = (vnoise(worldP * 22.0) - 0.5) * 0.52;
  vec2 warpedDir = vec2(
    baseDir.x * cos(dirWarp) - baseDir.y * sin(dirWarp),
    baseDir.x * sin(dirWarp) + baseDir.y * cos(dirWarp)
  );
  vec3 domeN = normalize(vec3(warpedDir.x * r * 0.66, warpedDir.y * r * 0.66, sqrt(max(0.10, 1.0 - r * r * 0.50))));

  float eps = 0.0015;
  float poreC = poreField(worldP);
  float poreX = poreField(worldP + vec2(eps, 0.0));
  float poreY = poreField(worldP + vec2(0.0, eps));

  float hC = surfaceHeight(worldP, poreC);
  float hX = surfaceHeight(worldP + vec2(eps, 0.0), poreX);
  float hY = surfaceHeight(worldP + vec2(0.0, eps), poreY);

  float microGrit = vnoise(worldP * 185.0);
  float roughC = fbm(worldP * 78.0);

  vec3 N = normalize(domeN + vec3((hC - hX) * 4.8, (hC - hY) * 4.8, 0.0));
  N = normalize(N + vec3((microGrit - 0.5) * 0.54, (roughC - 0.5) * 0.44, 0.0));

  vec3 keyDir = normalize(vec3(-0.48, -0.58, 0.66));
  vec3 fillDir = normalize(vec3(0.55, 0.32, 0.77));
  float diffKey = max(dot(N, keyDir), 0.0);
  float diffFill = max(dot(N, fillDir), 0.0);

  // Exact matte charcoal palette (#14181B core)
  float toneVar = 0.84 + fract(vSeed * 17.3) * 0.32;
  vec3 baseDark = vec3(0.055, 0.065, 0.075);
  vec3 midChar  = vec3(0.115, 0.128, 0.142) * toneVar;
  vec3 highChar = vec3(0.210, 0.228, 0.246) * toneVar;

  vec3 col = baseDark + midChar * (0.28 + diffKey * 0.84) + highChar * pow(diffKey, 1.65) * 0.42;
  col += vec3(0.036, 0.042, 0.048) * diffFill * 0.36;

  // Fractured edge highlight along illuminated top/left facets
  float edgeRim = smoothstep(0.66, 0.92, r) * (1.0 - smoothstep(0.92, 1.0, r)) * diffKey;
  col += vec3(0.07, 0.08, 0.09) * edgeRim;

  col *= mix(0.74, 1.16, roughC * 0.6 + microGrit * 0.4);
  col *= (1.0 - poreC * 0.76);

  // Depth layering & inter-grain crevice occlusion
  float depthShade = mix(0.70, 1.0, vDepth);
  float edgeAO = smoothstep(0.74, 1.0, r);
  col *= depthShade * (1.0 - edgeAO * 0.46);

  // Gradually darken settled bed into seamless #14181B matching #sobre
  vec3 targetGraphite = vec3(0.078, 0.094, 0.106); // #14181B
  float settleDarken = smoothstep(0.68, 0.98, uProgress);
  col = mix(col, targetGraphite, settleDarken);

  float alpha = smoothstep(0.0, 0.28, vLocalP);
  gl_FragColor = vec4(col, alpha);
}
`;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSubdividedGrain(cx, cy, radiusY, aspect, rot, rng, seed, delay, fall) {
  const numVerts = 14 + Math.floor(rng() * 5); // 14..18 subdivided irregular corners
  const outer = [];
  const local = [];
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  const safeAsp = Math.max(aspect, 0.5);

  const axisX = radiusY * (0.82 + rng() * 0.44);
  const axisY = radiusY * (0.80 + rng() * 0.42);
  const shear = (rng() - 0.5) * 0.34;
  const notchA = Math.floor(rng() * numVerts);
  const notchB = (notchA + Math.floor(numVerts * 0.46)) % numVerts;
  const cleaveA = (notchA + 2) % numVerts;

  for (let i = 0; i < numVerts; i++) {
    const baseAngle = (i / numVerts) * Math.PI * 2;
    const jitter = (rng() - 0.5) * ((Math.PI * 0.62) / numVerts);
    const a = baseAngle + jitter;

    let rad = 0.78 + rng() * 0.38;
    if (i === notchA || i === notchB) {
      rad *= 0.64 + rng() * 0.1;
    } else if (i === cleaveA || i === (cleaveA + 1) % numVerts) {
      rad *= 0.78 + rng() * 0.1;
    } else if (i === (notchA + 1) % numVerts || i === (notchB + numVerts - 1) % numVerts) {
      rad *= 1.12 + rng() * 0.14;
    }

    const rawLx = Math.cos(a) * rad * axisX;
    const rawLy = Math.sin(a) * rad * axisY;
    const lx = rawLx + rawLy * shear;
    const ly = rawLy;
    const rx = lx * cosR - ly * sinR;
    const ry = lx * sinR + ly * cosR;

    outer.push([cx + rx / safeAsp, cy + ry]);

    const rawUx = Math.cos(a) * rad;
    const rawUy = Math.sin(a) * rad;
    const ux = rawUx + rawUy * shear;
    const uy = rawUy;
    local.push([ux * cosR - uy * sinR, ux * sinR + uy * cosR]);
  }

  return { cx, cy, rx: radiusY / safeAsp, ry: radiusY, outer, local, seed, delay, fall };
}

function buildTransitionLayers(aspect) {
  const rng = mulberry32(20261129);
  const safeAsp = Math.max(aspect, 0.5);
  const isMobile = safeAsp < 0.9;

  const packLayer = (cols, rows, rMin, rMax, depthVal, jitterAmt) => {
    const grains = [];
    for (let iy = 0; iy < rows; iy++) {
      for (let ix = 0; ix < cols; ix++) {
        const stagger = (iy % 2) * (0.48 / cols);
        const cx = -0.05 + ((ix + 0.15 + rng() * 0.7) / cols + stagger) * 1.1;
        const cy = -0.06 + ((iy + 0.15 + rng() * 0.7) / rows) * 1.18;
        const ry = rMin + rng() * (rMax - rMin);

        // Organic upward growth from bottom (no flat horizontal line across viewport)
        const baseDelay = Math.max(0, Math.min(0.46, (1.06 - cy) * 0.36 + (rng() - 0.5) * jitterAmt));
        const fall = 0.24 + rng() * 0.36 + (1.0 - Math.min(1, Math.max(0, cy))) * 0.18;
        grains.push(
          createSubdividedGrain(cx, cy, ry, safeAsp, rng() * Math.PI * 2, rng, rng(), baseDelay, fall)
        );
      }
    }

    const verts = [];
    const shadows = [];
    for (const g of grains) {
      const n = g.outer.length;
      const apexX = g.cx + Math.sin(g.seed * 11.3) * 0.1 * g.rx;
      const apexY = g.cy + Math.cos(g.seed * 7.9) * 0.1 * g.ry;

      for (let i = 0; i < n; i++) {
        const o0 = g.outer[i];
        const o1 = g.outer[(i + 1) % n];
        const l0 = g.local[i];
        const l1 = g.local[(i + 1) % n];

        verts.push(
          apexX, apexY, 0.0, 0.0, 0.0, g.seed, depthVal, g.delay, g.fall,
          o0[0], o0[1], l0[0], l0[1], 1.0, g.seed, depthVal, g.delay, g.fall,
          o1[0], o1[1], l1[0], l1[1], 1.0, g.seed, depthVal, g.delay, g.fall
        );
      }

      if (depthVal > 0.35) {
        const shX = (0.008 / safeAsp) * depthVal;
        const shY = 0.014 * depthVal;
        const sc = 1.09;
        const scx = g.cx + shX;
        const scy = g.cy + shY;
        const shOuter = g.outer.map(([vx, vy]) => [
          scx + (vx - g.cx) * sc,
          scy + (vy - g.cy) * sc,
        ]);
        for (let i = 0; i < n; i++) {
          const a = shOuter[i];
          const b = shOuter[(i + 1) % n];
          shadows.push(
            scx, scy, 0.0, g.delay, g.fall,
            a[0], a[1], 1.0, g.delay, g.fall,
            b[0], b[1], 1.0, g.delay, g.fall
          );
        }
      }
    }

    return {
      depth: depthVal,
      grains,
      vertices: new Float32Array(verts),
      shadowVertices: new Float32Array(shadows),
    };
  };

  const colsBase = isMobile ? 7 : 12;
  const rowsBase = isMobile ? 10 : 8;
  return [
    packLayer(colsBase, rowsBase, 0.068, 0.102, 0.32, 0.2),
    packLayer(colsBase - 1, rowsBase, 0.062, 0.095, 0.68, 0.22),
    packLayer(colsBase - 2, rowsBase - 1, 0.056, 0.088, 1.0, 0.24),
  ];
}

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const err = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`Transition shader compile error: ${err}`);
  }
  return s;
}

function createProg(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const err = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Transition program link error: ${err}`);
  }
  return prog;
}

export class TransitionRenderer {
  constructor(canvas, aspect = 1.8) {
    this.canvas = canvas;
    this.aspect = aspect;
    this.mode = 'webgl';
    this.gl = null;
    this.ctx2d = null;
    this.lastW = 0;
    this.lastH = 0;
    this.layerBuffers = [];

    const gl =
      canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false }) ||
      canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });

    if (gl) {
      try {
        this.gl = gl;
        this.initGL();
        this.rebuildMesh(aspect);
        return;
      } catch (err) {
        console.warn('Transition WebGL init failed, switching to 2D fallback:', err);
        this.gl = null;
      }
    }

    this.mode = '2d';
    this.ctx2d = canvas.getContext('2d');
    this.layers = buildTransitionLayers(aspect);
  }

  initGL() {
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    this.backProg = createProg(gl, BACK_VERT, BACK_FRAG);
    this.backQuad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.backQuad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.backLocs = {
      aPos: gl.getAttribLocation(this.backProg, 'aPos'),
      uProgress: gl.getUniformLocation(this.backProg, 'uProgress'),
    };

    this.shadowProg = createProg(gl, TRANS_SHADOW_VERT, TRANS_SHADOW_FRAG);
    this.shadowLocs = {
      aPos: gl.getAttribLocation(this.shadowProg, 'aPos'),
      aEdge: gl.getAttribLocation(this.shadowProg, 'aEdge'),
      aDelay: gl.getAttribLocation(this.shadowProg, 'aDelay'),
      aFall: gl.getAttribLocation(this.shadowProg, 'aFall'),
      uProgress: gl.getUniformLocation(this.shadowProg, 'uProgress'),
    };

    this.grainProg = createProg(gl, TRANS_GRAIN_VERT, TRANS_GRAIN_FRAG);
    this.grainLocs = {
      aPos: gl.getAttribLocation(this.grainProg, 'aPos'),
      aLocal: gl.getAttribLocation(this.grainProg, 'aLocal'),
      aEdge: gl.getAttribLocation(this.grainProg, 'aEdge'),
      aSeed: gl.getAttribLocation(this.grainProg, 'aSeed'),
      aDepth: gl.getAttribLocation(this.grainProg, 'aDepth'),
      aDelay: gl.getAttribLocation(this.grainProg, 'aDelay'),
      aFall: gl.getAttribLocation(this.grainProg, 'aFall'),
      uAspect: gl.getUniformLocation(this.grainProg, 'uAspect'),
      uProgress: gl.getUniformLocation(this.grainProg, 'uProgress'),
    };
  }

  rebuildMesh(aspect) {
    this.aspect = Math.max(0.5, aspect);
    this.layers = buildTransitionLayers(this.aspect);
    if (this.mode !== 'webgl' || !this.gl) return;

    const gl = this.gl;
    for (const lb of this.layerBuffers) {
      gl.deleteBuffer(lb.grainBuf);
      gl.deleteBuffer(lb.shadowBuf);
    }

    this.layerBuffers = this.layers.map((layer) => {
      const grainBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, grainBuf);
      gl.bufferData(gl.ARRAY_BUFFER, layer.vertices, gl.STATIC_DRAW);

      const shadowBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, shadowBuf);
      gl.bufferData(gl.ARRAY_BUFFER, layer.shadowVertices, gl.STATIC_DRAW);

      return {
        grainBuf,
        grainCount: layer.vertices.length / 9,
        shadowBuf,
        shadowCount: layer.shadowVertices.length / 5,
      };
    });
  }

  render(progress) {
    const p = Math.max(0, Math.min(1, progress));
    if (this.mode === 'webgl' && this.gl) {
      const gl = this.gl;
      const w = this.canvas.width;
      const h = this.canvas.height;
      if (w === 0 || h === 0) return;
      if (w !== this.lastW || h !== this.lastH) {
        gl.viewport(0, 0, w, h);
        this.lastW = w;
        this.lastH = h;
      }

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (p <= 0.002) return;

      const FSIZE = 4;
      for (let i = 0; i < this.layerBuffers.length; i++) {
        const lb = this.layerBuffers[i];

        if (lb.shadowCount > 0) {
          gl.useProgram(this.shadowProg);
          gl.bindBuffer(gl.ARRAY_BUFFER, lb.shadowBuf);
          gl.enableVertexAttribArray(this.shadowLocs.aPos);
          gl.vertexAttribPointer(this.shadowLocs.aPos, 2, gl.FLOAT, false, 5 * FSIZE, 0);
          gl.enableVertexAttribArray(this.shadowLocs.aEdge);
          gl.vertexAttribPointer(this.shadowLocs.aEdge, 1, gl.FLOAT, false, 5 * FSIZE, 2 * FSIZE);
          gl.enableVertexAttribArray(this.shadowLocs.aDelay);
          gl.vertexAttribPointer(this.shadowLocs.aDelay, 1, gl.FLOAT, false, 5 * FSIZE, 3 * FSIZE);
          gl.enableVertexAttribArray(this.shadowLocs.aFall);
          gl.vertexAttribPointer(this.shadowLocs.aFall, 1, gl.FLOAT, false, 5 * FSIZE, 4 * FSIZE);
          gl.uniform1f(this.shadowLocs.uProgress, p);
          gl.drawArrays(gl.TRIANGLES, 0, lb.shadowCount);
          gl.disableVertexAttribArray(this.shadowLocs.aPos);
          gl.disableVertexAttribArray(this.shadowLocs.aEdge);
          gl.disableVertexAttribArray(this.shadowLocs.aDelay);
          gl.disableVertexAttribArray(this.shadowLocs.aFall);
        }

        if (lb.grainCount > 0) {
          gl.useProgram(this.grainProg);
          gl.bindBuffer(gl.ARRAY_BUFFER, lb.grainBuf);
          gl.enableVertexAttribArray(this.grainLocs.aPos);
          gl.vertexAttribPointer(this.grainLocs.aPos, 2, gl.FLOAT, false, 9 * FSIZE, 0);
          gl.enableVertexAttribArray(this.grainLocs.aLocal);
          gl.vertexAttribPointer(this.grainLocs.aLocal, 2, gl.FLOAT, false, 9 * FSIZE, 2 * FSIZE);
          gl.enableVertexAttribArray(this.grainLocs.aEdge);
          gl.vertexAttribPointer(this.grainLocs.aEdge, 1, gl.FLOAT, false, 9 * FSIZE, 4 * FSIZE);
          gl.enableVertexAttribArray(this.grainLocs.aSeed);
          gl.vertexAttribPointer(this.grainLocs.aSeed, 1, gl.FLOAT, false, 9 * FSIZE, 5 * FSIZE);
          gl.enableVertexAttribArray(this.grainLocs.aDepth);
          gl.vertexAttribPointer(this.grainLocs.aDepth, 1, gl.FLOAT, false, 9 * FSIZE, 6 * FSIZE);
          gl.enableVertexAttribArray(this.grainLocs.aDelay);
          gl.vertexAttribPointer(this.grainLocs.aDelay, 1, gl.FLOAT, false, 9 * FSIZE, 7 * FSIZE);
          gl.enableVertexAttribArray(this.grainLocs.aFall);
          gl.vertexAttribPointer(this.grainLocs.aFall, 1, gl.FLOAT, false, 9 * FSIZE, 8 * FSIZE);
          gl.uniform1f(this.grainLocs.uAspect, this.aspect);
          gl.uniform1f(this.grainLocs.uProgress, p);
          gl.drawArrays(gl.TRIANGLES, 0, lb.grainCount);
          gl.disableVertexAttribArray(this.grainLocs.aPos);
          gl.disableVertexAttribArray(this.grainLocs.aLocal);
          gl.disableVertexAttribArray(this.grainLocs.aEdge);
          gl.disableVertexAttribArray(this.grainLocs.aSeed);
          gl.disableVertexAttribArray(this.grainLocs.aDepth);
          gl.disableVertexAttribArray(this.grainLocs.aDelay);
          gl.disableVertexAttribArray(this.grainLocs.aFall);
        }
      }

      if (p > 0.76) {
        gl.useProgram(this.backProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.backQuad);
        gl.enableVertexAttribArray(this.backLocs.aPos);
        gl.vertexAttribPointer(this.backLocs.aPos, 2, gl.FLOAT, false, 0, 0);
        gl.uniform1f(this.backLocs.uProgress, p);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disableVertexAttribArray(this.backLocs.aPos);
      }
      return;
    }

    // 2D fallback only if WebGL is unavailable
    const ctx = this.ctx2d;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!ctx || w === 0 || h === 0) return;
    ctx.clearRect(0, 0, w, h);
    if (p <= 0.002) return;

    for (const layer of this.layers) {
      for (const g of layer.grains) {
        const gp = Math.max(0, Math.min(1, (p - g.delay) / Math.max(0.25, 1 - g.delay * 0.85)));
        if (gp <= 0.01) continue;
        const ease = 1 - Math.pow(1 - gp, 2.7);
        const dy = -g.fall * (1 - ease) * h;
        ctx.beginPath();
        g.outer.forEach(([px, py], idx) => {
          if (idx === 0) ctx.moveTo(px * w, py * h + dy);
          else ctx.lineTo(px * w, py * h + dy);
        });
        ctx.closePath();
        ctx.fillStyle = '#14181B';
        ctx.fill();
      }
    }
    if (p > 0.85) {
      ctx.fillStyle = `rgba(20, 24, 27, ${((p - 0.85) / 0.15).toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  destroy() {
    if (this.mode === 'webgl' && this.gl) {
      const gl = this.gl;
      if (this.backProg) gl.deleteProgram(this.backProg);
      if (this.shadowProg) gl.deleteProgram(this.shadowProg);
      if (this.grainProg) gl.deleteProgram(this.grainProg);
      if (this.backQuad) gl.deleteBuffer(this.backQuad);
      for (const lb of this.layerBuffers) {
        gl.deleteBuffer(lb.grainBuf);
        gl.deleteBuffer(lb.shadowBuf);
      }
    }
  }
}
