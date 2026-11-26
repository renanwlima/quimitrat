/**
 * Quimitrat — Object-Local High-Detail WebGL Charcoal Transition Renderer
 * - Texture coordinates, fracture ridges, and normal-mapped micropores are computed in
 *   strict OBJECT-LOCAL coordinates (vLocal) so pores move, rotate, and scale locked to each grain
 * - Multi-harmonic 22..26 vertex rock silhouettes (no spiky stars, no straight flat polygons)
 * - Defined directional light + rim edge highlight + contact shadows between overlapping grains
 * - Supports both dynamic scroll transition (frameMode = false) and darkened #sobre border frame
 */

const TRANS_SHADOW_VERT = `
precision highp float;
attribute vec2 aCenter;
attribute vec2 aOffset;
attribute float aEdge;
attribute float aSeed;
attribute float aDepth;
attribute float aDelay;
attribute float aFall;
uniform float uAspect;
uniform float uProgress;
varying float vEdge;
varying float vLocalP;
varying float vDepth;
void main() {
  float gp = clamp((uProgress - aDelay) / max(0.25, 1.0 - aDelay * 0.85), 0.0, 1.0);
  float ease = 1.0 - pow(1.0 - gp, 2.7);
  float spin = (fract(aSeed * 23.1) - 0.5) * 1.15 * (1.0 - ease);
  float cS = cos(spin);
  float sS = sin(spin);
  vec2 rotOff = vec2(aOffset.x * cS - aOffset.y * sS, aOffset.x * sS + aOffset.y * cS);
  float driftX = (fract(aSeed * 19.7) - 0.5) * 0.06 * (1.0 - ease);
  vec2 shShift = vec2(0.011 * aDepth / uAspect, 0.018 * aDepth);
  vec2 pos = aCenter + vec2(rotOff.x / uAspect, rotOff.y) + vec2(driftX, -aFall * (1.0 - ease)) + shShift;

  vEdge = aEdge;
  vLocalP = gp;
  vDepth = aDepth;
  vec2 clip = vec2(pos.x * 2.0 - 1.0, 1.0 - pos.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const TRANS_SHADOW_FRAG = `
precision highp float;
varying float vEdge;
varying float vLocalP;
varying float vDepth;
uniform float uProgress;
uniform float uFrameMode;
void main() {
  if (uFrameMode >= 0.5) discard;
  float alpha = smoothstep(1.0, 0.36, vEdge) * 0.64 * smoothstep(0.05, 0.38, vLocalP) * (0.5 + 0.5 * vDepth);
  float settleFade = 1.0 - smoothstep(0.86, 0.99, uProgress) * 0.45;
  gl_FragColor = vec4(0.032, 0.038, 0.044, alpha * settleFade);
}
`;

const TRANS_GRAIN_VERT = `
precision highp float;
attribute vec2 aCenter;
attribute vec2 aOffset;
attribute vec2 aLocal;
attribute float aEdge;
attribute float aSeed;
attribute float aDepth;
attribute float aDelay;
attribute float aFall;
uniform float uAspect;
uniform float uProgress;
varying vec2 vUv;
varying vec2 vLocal;
varying float vEdge;
varying float vSeed;
varying float vDepth;
varying float vLocalP;
varying float vSpin;
void main() {
  float gp = clamp((uProgress - aDelay) / max(0.25, 1.0 - aDelay * 0.85), 0.0, 1.0);
  float ease = 1.0 - pow(1.0 - gp, 2.7);
  float spin = (fract(aSeed * 23.1) - 0.5) * 1.15 * (1.0 - ease);
  float cS = cos(spin);
  float sS = sin(spin);
  vec2 rotOff = vec2(aOffset.x * cS - aOffset.y * sS, aOffset.x * sS + aOffset.y * cS);
  float driftX = (fract(aSeed * 19.7) - 0.5) * 0.06 * (1.0 - ease);
  vec2 pos = aCenter + vec2(rotOff.x / uAspect, rotOff.y) + vec2(driftX, -aFall * (1.0 - ease));

  vUv = pos;
  vLocal = aLocal;
  vEdge = aEdge;
  vSeed = aSeed;
  vDepth = aDepth;
  vLocalP = gp;
  vSpin = spin;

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
varying float vSpin;
uniform float uProgress;
uniform float uFrameMode;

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
  if (h1 < 0.36) return 0.0;
  vec2 center = vec2(0.22 + h2 * 0.56, 0.22 + fract(h1 * 9.7) * 0.56);
  vec2 dVec = f - center;
  float ang = h1 * 6.28318;
  float c = cos(ang);
  float s = sin(ang);
  vec2 rotD = vec2(dVec.x * c - dVec.y * s, dVec.x * s + dVec.y * c);
  float d = length(rotD / vec2(0.75 + h2 * 0.46, 1.15 - h2 * 0.35));
  float rad = 0.14 + fract(h1 * 23.1) * 0.22;
  return smoothstep(rad, rad * 0.10, d);
}

float poreField(vec2 p) {
  float p1 = finePore(p, 2.2);
  float p2 = finePore(p + vec2(7.1, 3.4), 4.8);
  float p3 = finePore(p + vec2(2.3, 11.8), 9.4);
  float p4 = finePore(p + vec2(13.7, 5.1), 16.5);
  return clamp(p1 * 0.85 + p2 * 0.70 + p3 * 0.54 + p4 * 0.44, 0.0, 1.0);
}

float surfaceHeight(vec2 p, float poreVal) {
  float macroFrac = fbm(p * 1.45);
  float ridge = 1.0 - abs(vnoise(p * 2.4) * 2.0 - 1.0);
  float roughGrit = fbm(p * 4.6);
  float microGrit = vnoise(p * 11.0);
  float rockH = macroFrac * 0.45 + ridge * 0.25 + roughGrit * 0.20 + microGrit * 0.10;
  return rockH - poreVal * 0.78;
}

void main() {
  if (uFrameMode < 0.5 && vLocalP <= 0.004) discard;

  // Strict OBJECT-LOCAL coordinates: moves, rotates, and scales locked to this grain
  vec2 objP = vLocal * (2.1 + fract(vSeed * 7.3) * 0.7) + vec2(vSeed * 13.7, vSeed * 29.3);
  float r = clamp(vEdge, 0.0, 1.0);

  vec2 baseDir = length(vLocal) > 0.001 ? normalize(vLocal) : vec2(0.0, 0.0);
  float dirWarp = (vnoise(objP * 1.8) - 0.5) * 0.52;
  vec2 warpedDir = vec2(
    baseDir.x * cos(dirWarp) - baseDir.y * sin(dirWarp),
    baseDir.x * sin(dirWarp) + baseDir.y * cos(dirWarp)
  );
  vec3 domeN = normalize(vec3(warpedDir.x * r * 0.70, warpedDir.y * r * 0.70, sqrt(max(0.08, 1.0 - r * r * 0.54))));

  float eps = 0.022;
  float poreC = poreField(objP);
  float poreX = poreField(objP + vec2(eps, 0.0));
  float poreY = poreField(objP + vec2(0.0, eps));

  float hC = surfaceHeight(objP, poreC);
  float hX = surfaceHeight(objP + vec2(eps, 0.0), poreX);
  float hY = surfaceHeight(objP + vec2(0.0, eps), poreY);

  float microGrit = vnoise(objP * 11.5);
  float roughC = fbm(objP * 4.6);

  vec3 N = normalize(domeN + vec3((hC - hX) * 5.2, (hC - hY) * 5.2, 0.0));
  N = normalize(N + vec3((microGrit - 0.5) * 0.54, (roughC - 0.5) * 0.44, 0.0));

  // Rotate normal into screen light space as the grain tumbles so light remains fixed
  float cS = cos(vSpin);
  float sS = sin(vSpin);
  N.xy = vec2(N.x * cS - N.y * sS, N.x * sS + N.y * cS);

  vec3 keyDir = normalize(vec3(-0.56, -0.60, 0.56));
  vec3 fillDir = normalize(vec3(0.55, 0.32, 0.77));
  float diffKey = max(dot(N, keyDir), 0.0);
  float diffFill = max(dot(N, fillDir), 0.0);

  // Per-grain tone variation & clear directional contrast (lit face vs shadow face)
  float toneVar = 0.72 + fract(vSeed * 17.3) * 0.52;
  vec3 baseDark = vec3(0.044, 0.052, 0.060);
  vec3 midChar  = vec3(0.118, 0.132, 0.146) * toneVar;
  vec3 highChar = vec3(0.245, 0.265, 0.285) * toneVar;

  vec3 col = baseDark + midChar * (0.20 + diffKey * 0.88) + highChar * pow(diffKey, 1.55) * 0.46;
  col += vec3(0.032, 0.038, 0.044) * diffFill * 0.30;

  // Fractured edge highlight along illuminated top-left ridge
  float edgeRim = smoothstep(0.64, 0.90, r) * (1.0 - smoothstep(0.90, 1.0, r)) * pow(diffKey, 1.15);
  col += vec3(0.09, 0.10, 0.115) * edgeRim;

  col *= mix(0.72, 1.18, roughC * 0.6 + microGrit * 0.4);
  col *= (1.0 - poreC * 0.78);

  // Distant grains are smaller, darker, and softly feathered (subtle depth defocus)
  float depthShade = mix(0.54, 1.0, vDepth);
  float edgeAO = smoothstep(0.70, 1.0, r);
  col *= depthShade * (1.0 - edgeAO * 0.52);

  float farSoft = 1.0 - smoothstep(0.28, 0.58, vDepth);
  float edgeAlpha = mix(1.0, smoothstep(1.0, 0.70, r), farSoft);

  // Edge-frame mask: keeps grains visible on top and sides while reading center blends smoothly into #14181B
  float sideDist = min(vUv.x, 1.0 - vUv.x);
  float edgeFrameMask = max(1.0 - smoothstep(0.0, 0.24, sideDist), 1.0 - smoothstep(0.0, 0.28, vUv.y));
  vec3 targetGraphite = vec3(0.078, 0.094, 0.106); // #14181B

  if (uFrameMode >= 0.5) {
    col = mix(col * 0.62, targetGraphite, 0.72);
    float topSoft = smoothstep(0.0, 0.06, vUv.y);
    float frameAlpha = edgeAlpha * edgeFrameMask * topSoft * (0.55 + 0.45 * vDepth);
    if (frameAlpha <= 0.005) discard;
    gl_FragColor = vec4(col, frameAlpha);
    return;
  }

  float centerDarken = (1.0 - edgeFrameMask * 0.55) * smoothstep(0.70, 0.98, uProgress);
  col = mix(col, targetGraphite, centerDarken);

  float alpha = edgeAlpha * smoothstep(0.0, 0.28, vLocalP);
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

/**
 * Multi-harmonic rock grain with 22..26 subdivided vertices (no star spikes, no flat straight edges).
 */
function createSubdividedRockGrain(cx, cy, radiusY, rot, rng, seed, delay, fall) {
  const numVerts = 22 + Math.floor(rng() * 5); // 22..26 subdivisions
  const offsets = [];
  const locals = [];
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  const axisX = radiusY * (0.82 + rng() * 0.40);
  const axisY = radiusY * (0.80 + rng() * 0.38);
  const shear = (rng() - 0.5) * 0.26;

  // Smooth multi-harmonic silhouette parameters + two gentle cleaved rock planes
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;
  const p4 = rng() * Math.PI * 2;
  const p5 = rng() * Math.PI * 2;
  const a2 = 0.09 + rng() * 0.08;
  const a3 = 0.06 + rng() * 0.07;
  const a4 = 0.04 + rng() * 0.05;
  const a5 = 0.02 + rng() * 0.035;
  const cleaveAngle1 = rng() * Math.PI * 2;
  const cleaveAngle2 = cleaveAngle1 + 1.8 + rng() * 2.0;

  for (let i = 0; i < numVerts; i++) {
    const theta = (i / numVerts) * Math.PI * 2 + (rng() - 0.5) * (0.14 / numVerts) * Math.PI;
    let rad =
      1.0 +
      a2 * Math.cos(theta * 2 + p2) +
      a3 * Math.cos(theta * 3 + p3) +
      a4 * Math.cos(theta * 4 + p4) +
      a5 * Math.cos(theta * 5 + p5);

    // Subtle smoothed rock cleaves (broad flat/chipped facets without sharp star points)
    const d1 = Math.cos(theta - cleaveAngle1);
    const d2 = Math.cos(theta - cleaveAngle2);
    if (d1 > 0.58) rad *= 1.0 - (d1 - 0.58) * 0.38;
    if (d2 > 0.65) rad *= 1.0 - (d2 - 0.65) * 0.34;
    rad += (rng() - 0.5) * 0.035;

    const rawLx = Math.cos(theta) * rad * axisX;
    const rawLy = Math.sin(theta) * rad * axisY;
    const lx = rawLx + rawLy * shear;
    const ly = rawLy;
    const rx = lx * cosR - ly * sinR;
    const ry = lx * sinR + ly * cosR;
    offsets.push([rx, ry]);

    const rawUx = Math.cos(theta) * rad;
    const rawUy = Math.sin(theta) * rad;
    const ux = rawUx + rawUy * shear;
    const uy = rawUy;
    locals.push([ux * cosR - uy * sinR, ux * sinR + uy * cosR]);
  }

  return { cx, cy, ry: radiusY, offsets, locals, seed, delay, fall };
}

function buildTransitionLayers(aspect) {
  const rng = mulberry32(20261130);
  const safeAsp = Math.max(aspect, 0.5);
  const isMobile = safeAsp < 0.9;

  const packLayer = (cols, rows, rMin, rMax, depthVal, jitterAmt) => {
    const grains = [];
    for (let iy = 0; iy < rows; iy++) {
      for (let ix = 0; ix < cols; ix++) {
        const stagger = (iy % 2) * (0.48 / cols);
        const cx = -0.04 + ((ix + 0.14 + rng() * 0.72) / cols + stagger) * 1.08;
        const cy = -0.05 + ((iy + 0.14 + rng() * 0.72) / rows) * 1.14;
        const ry = rMin + rng() * (rMax - rMin);

        // Organic bottom-to-top accumulation without horizontal stripes
        const baseDelay = Math.max(
          0,
          Math.min(0.45, (1.04 - cy) * 0.34 + (rng() - 0.5) * jitterAmt)
        );
        const fall = 0.24 + rng() * 0.34 + (1.0 - Math.min(1, Math.max(0, cy))) * 0.18;
        grains.push(
          createSubdividedRockGrain(cx, cy, ry, rng() * Math.PI * 2, rng, rng(), baseDelay, fall)
        );
      }
    }

    const verts = [];
    const shadows = [];
    for (const g of grains) {
      const n = g.offsets.length;
      const apexOffX = Math.sin(g.seed * 11.3) * 0.08 * g.ry;
      const apexOffY = Math.cos(g.seed * 7.9) * 0.08 * g.ry;
      const apexLocX = Math.sin(g.seed * 11.3) * 0.08;
      const apexLocY = Math.cos(g.seed * 7.9) * 0.08;

      for (let i = 0; i < n; i++) {
        const o0 = g.offsets[i];
        const o1 = g.offsets[(i + 1) % n];
        const l0 = g.locals[i];
        const l1 = g.locals[(i + 1) % n];

        verts.push(
          g.cx, g.cy, apexOffX, apexOffY, apexLocX, apexLocY, 0.0, g.seed, depthVal, g.delay, g.fall,
          g.cx, g.cy, o0[0], o0[1], l0[0], l0[1], 1.0, g.seed, depthVal, g.delay, g.fall,
          g.cx, g.cy, o1[0], o1[1], l1[0], l1[1], 1.0, g.seed, depthVal, g.delay, g.fall
        );
      }

      if (depthVal > 0.32) {
        const sc = 1.12;
        for (let i = 0; i < n; i++) {
          const o0 = g.offsets[i];
          const o1 = g.offsets[(i + 1) % n];
          shadows.push(
            g.cx, g.cy, apexOffX * sc, apexOffY * sc, 0.0, g.seed, depthVal, g.delay, g.fall,
            g.cx, g.cy, o0[0] * sc, o0[1] * sc, 1.0, g.seed, depthVal, g.delay, g.fall,
            g.cx, g.cy, o1[0] * sc, o1[1] * sc, 1.0, g.seed, depthVal, g.delay, g.fall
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
    // Distant smaller darker layers first
    packLayer(colsBase + 2, rowsBase + 2, 0.036, 0.056, 0.28, 0.20),
    // Mid-depth chunky fractured bed
    packLayer(colsBase, rowsBase, 0.062, 0.094, 0.66, 0.22),
    // Foreground bold rocks
    packLayer(colsBase - 2, rowsBase - 1, 0.060, 0.092, 1.0, 0.24),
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

    this.shadowProg = createProg(gl, TRANS_SHADOW_VERT, TRANS_SHADOW_FRAG);
    this.shadowLocs = {
      aCenter: gl.getAttribLocation(this.shadowProg, 'aCenter'),
      aOffset: gl.getAttribLocation(this.shadowProg, 'aOffset'),
      aEdge: gl.getAttribLocation(this.shadowProg, 'aEdge'),
      aSeed: gl.getAttribLocation(this.shadowProg, 'aSeed'),
      aDepth: gl.getAttribLocation(this.shadowProg, 'aDepth'),
      aDelay: gl.getAttribLocation(this.shadowProg, 'aDelay'),
      aFall: gl.getAttribLocation(this.shadowProg, 'aFall'),
      uAspect: gl.getUniformLocation(this.shadowProg, 'uAspect'),
      uProgress: gl.getUniformLocation(this.shadowProg, 'uProgress'),
      uFrameMode: gl.getUniformLocation(this.shadowProg, 'uFrameMode'),
    };

    this.grainProg = createProg(gl, TRANS_GRAIN_VERT, TRANS_GRAIN_FRAG);
    this.grainLocs = {
      aCenter: gl.getAttribLocation(this.grainProg, 'aCenter'),
      aOffset: gl.getAttribLocation(this.grainProg, 'aOffset'),
      aLocal: gl.getAttribLocation(this.grainProg, 'aLocal'),
      aEdge: gl.getAttribLocation(this.grainProg, 'aEdge'),
      aSeed: gl.getAttribLocation(this.grainProg, 'aSeed'),
      aDepth: gl.getAttribLocation(this.grainProg, 'aDepth'),
      aDelay: gl.getAttribLocation(this.grainProg, 'aDelay'),
      aFall: gl.getAttribLocation(this.grainProg, 'aFall'),
      uAspect: gl.getUniformLocation(this.grainProg, 'uAspect'),
      uProgress: gl.getUniformLocation(this.grainProg, 'uProgress'),
      uFrameMode: gl.getUniformLocation(this.grainProg, 'uFrameMode'),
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
        grainCount: layer.vertices.length / 11,
        shadowBuf,
        shadowCount: layer.shadowVertices.length / 9,
      };
    });
  }

  render(progress, frameMode = false) {
    const p = frameMode ? 1.0 : Math.max(0, Math.min(1, progress));
    const fm = frameMode ? 1.0 : 0.0;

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
      if (!frameMode && p <= 0.002) return;

      const FSIZE = 4;
      for (let i = 0; i < this.layerBuffers.length; i++) {
        const lb = this.layerBuffers[i];

        if (!frameMode && lb.shadowCount > 0) {
          gl.useProgram(this.shadowProg);
          gl.bindBuffer(gl.ARRAY_BUFFER, lb.shadowBuf);
          gl.enableVertexAttribArray(this.shadowLocs.aCenter);
          gl.vertexAttribPointer(this.shadowLocs.aCenter, 2, gl.FLOAT, false, 9 * FSIZE, 0);
          gl.enableVertexAttribArray(this.shadowLocs.aOffset);
          gl.vertexAttribPointer(this.shadowLocs.aOffset, 2, gl.FLOAT, false, 9 * FSIZE, 2 * FSIZE);
          gl.enableVertexAttribArray(this.shadowLocs.aEdge);
          gl.vertexAttribPointer(this.shadowLocs.aEdge, 1, gl.FLOAT, false, 9 * FSIZE, 4 * FSIZE);
          gl.enableVertexAttribArray(this.shadowLocs.aSeed);
          gl.vertexAttribPointer(this.shadowLocs.aSeed, 1, gl.FLOAT, false, 9 * FSIZE, 5 * FSIZE);
          gl.enableVertexAttribArray(this.shadowLocs.aDepth);
          gl.vertexAttribPointer(this.shadowLocs.aDepth, 1, gl.FLOAT, false, 9 * FSIZE, 6 * FSIZE);
          gl.enableVertexAttribArray(this.shadowLocs.aDelay);
          gl.vertexAttribPointer(this.shadowLocs.aDelay, 1, gl.FLOAT, false, 9 * FSIZE, 7 * FSIZE);
          gl.enableVertexAttribArray(this.shadowLocs.aFall);
          gl.vertexAttribPointer(this.shadowLocs.aFall, 1, gl.FLOAT, false, 9 * FSIZE, 8 * FSIZE);
          gl.uniform1f(this.shadowLocs.uAspect, this.aspect);
          gl.uniform1f(this.shadowLocs.uProgress, p);
          gl.uniform1f(this.shadowLocs.uFrameMode, fm);
          gl.drawArrays(gl.TRIANGLES, 0, lb.shadowCount);
          gl.disableVertexAttribArray(this.shadowLocs.aCenter);
          gl.disableVertexAttribArray(this.shadowLocs.aOffset);
          gl.disableVertexAttribArray(this.shadowLocs.aEdge);
          gl.disableVertexAttribArray(this.shadowLocs.aSeed);
          gl.disableVertexAttribArray(this.shadowLocs.aDepth);
          gl.disableVertexAttribArray(this.shadowLocs.aDelay);
          gl.disableVertexAttribArray(this.shadowLocs.aFall);
        }

        if (lb.grainCount > 0) {
          gl.useProgram(this.grainProg);
          gl.bindBuffer(gl.ARRAY_BUFFER, lb.grainBuf);
          gl.enableVertexAttribArray(this.grainLocs.aCenter);
          gl.vertexAttribPointer(this.grainLocs.aCenter, 2, gl.FLOAT, false, 11 * FSIZE, 0);
          gl.enableVertexAttribArray(this.grainLocs.aOffset);
          gl.vertexAttribPointer(this.grainLocs.aOffset, 2, gl.FLOAT, false, 11 * FSIZE, 2 * FSIZE);
          gl.enableVertexAttribArray(this.grainLocs.aLocal);
          gl.vertexAttribPointer(this.grainLocs.aLocal, 2, gl.FLOAT, false, 11 * FSIZE, 4 * FSIZE);
          gl.enableVertexAttribArray(this.grainLocs.aEdge);
          gl.vertexAttribPointer(this.grainLocs.aEdge, 1, gl.FLOAT, false, 11 * FSIZE, 6 * FSIZE);
          gl.enableVertexAttribArray(this.grainLocs.aSeed);
          gl.vertexAttribPointer(this.grainLocs.aSeed, 1, gl.FLOAT, false, 11 * FSIZE, 7 * FSIZE);
          gl.enableVertexAttribArray(this.grainLocs.aDepth);
          gl.vertexAttribPointer(this.grainLocs.aDepth, 1, gl.FLOAT, false, 11 * FSIZE, 8 * FSIZE);
          gl.enableVertexAttribArray(this.grainLocs.aDelay);
          gl.vertexAttribPointer(this.grainLocs.aDelay, 1, gl.FLOAT, false, 11 * FSIZE, 9 * FSIZE);
          gl.enableVertexAttribArray(this.grainLocs.aFall);
          gl.vertexAttribPointer(this.grainLocs.aFall, 1, gl.FLOAT, false, 11 * FSIZE, 10 * FSIZE);
          gl.uniform1f(this.grainLocs.uAspect, this.aspect);
          gl.uniform1f(this.grainLocs.uProgress, p);
          gl.uniform1f(this.grainLocs.uFrameMode, fm);
          gl.drawArrays(gl.TRIANGLES, 0, lb.grainCount);
          gl.disableVertexAttribArray(this.grainLocs.aCenter);
          gl.disableVertexAttribArray(this.grainLocs.aOffset);
          gl.disableVertexAttribArray(this.grainLocs.aLocal);
          gl.disableVertexAttribArray(this.grainLocs.aEdge);
          gl.disableVertexAttribArray(this.grainLocs.aSeed);
          gl.disableVertexAttribArray(this.grainLocs.aDepth);
          gl.disableVertexAttribArray(this.grainLocs.aDelay);
          gl.disableVertexAttribArray(this.grainLocs.aFall);
        }
      }
      return;
    }

    // Canvas 2D fallback only if WebGL is unavailable
    const ctx = this.ctx2d;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!ctx || w === 0 || h === 0) return;
    ctx.clearRect(0, 0, w, h);
    if (!frameMode && p <= 0.002) return;

    for (const layer of this.layers) {
      for (const g of layer.grains) {
        const gp = frameMode
          ? 1
          : Math.max(0, Math.min(1, (p - g.delay) / Math.max(0.25, 1 - g.delay * 0.85)));
        if (gp <= 0.01) continue;
        const ease = 1 - Math.pow(1 - gp, 2.7);
        const dy = -g.fall * (1 - ease);
        ctx.beginPath();
        g.offsets.forEach(([ox, oy], idx) => {
          const px = (g.cx + ox / this.aspect) * w;
          const py = (g.cy + oy + dy) * h;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = frameMode ? 'rgba(22, 26, 30, 0.35)' : '#1A1F23';
        ctx.fill();
      }
    }
  }

  destroy() {
    if (this.mode === 'webgl' && this.gl) {
      const gl = this.gl;
      if (this.shadowProg) gl.deleteProgram(this.shadowProg);
      if (this.grainProg) gl.deleteProgram(this.grainProg);
      for (const lb of this.layerBuffers) {
        gl.deleteBuffer(lb.grainBuf);
        gl.deleteBuffer(lb.shadowBuf);
      }
    }
  }
}
