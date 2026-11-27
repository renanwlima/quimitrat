/**
 * Quimitrat — Same-Scale Charcoal Accumulation Transition Renderer
 * - Uses the exact same angular grain archetypes, radius cap (0.0138..0.0205 desktop, 0.0175..0.0255 mobile),
 *   and matte graphite micropore material as the first-screen hero bed (never enlarged!)
 * - New grains enter from top and sides, accumulating organically bottom-to-top on scroll
 * - Backdrop and grains darken uniformly toward #14181B with zero horizontal seam or blank black gap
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

  float sidePush = clamp((aCenter.x - 0.5) * 2.0, -1.0, 1.0);
  float lateralIn = (sidePush * (0.28 + fract(aSeed * 13.7) * 0.24) + (fract(aSeed * 19.7) - 0.5) * 0.14) * (1.0 - ease);
  vec2 shShift = vec2((0.0028 / uAspect) * (0.65 + aDepth * 0.35), 0.0042 * (0.65 + aDepth * 0.35));
  vec2 pos = aCenter + vec2(rotOff.x / uAspect, rotOff.y) + vec2(lateralIn, -aFall * (1.0 - ease)) + shShift;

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
void main() {
  float alpha = smoothstep(1.0, 0.44, vEdge) * 0.52 * smoothstep(0.06, 0.42, vLocalP) * (0.5 + 0.5 * vDepth);
  float settleFade = 1.0 - smoothstep(0.65, 0.98, uProgress) * 0.55;
  gl_FragColor = vec4(0.055, 0.065, 0.075, alpha * settleFade);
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

  // Enter simultaneously from top (-Y) and both outer sides (+/-X)
  float sidePush = clamp((aCenter.x - 0.5) * 2.0, -1.0, 1.0);
  float lateralIn = (sidePush * (0.28 + fract(aSeed * 13.7) * 0.24) + (fract(aSeed * 19.7) - 0.5) * 0.14) * (1.0 - ease);
  vec2 pos = aCenter + vec2(rotOff.x / uAspect, rotOff.y) + vec2(lateralIn, -aFall * (1.0 - ease));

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
  if (h1 < 0.40) return 0.0;
  vec2 center = vec2(0.22 + h2 * 0.56, 0.22 + fract(h1 * 9.7) * 0.56);
  vec2 dVec = f - center;
  float ang = h1 * 6.28318;
  float c = cos(ang);
  float s = sin(ang);
  vec2 rotD = vec2(dVec.x * c - dVec.y * s, dVec.x * s + dVec.y * c);
  float d = length(rotD / vec2(0.78 + h2 * 0.44, 1.15 - h2 * 0.34));
  float rad = 0.14 + fract(h1 * 23.1) * 0.20;
  return smoothstep(rad, rad * 0.12, d);
}

float poreField(vec2 p) {
  float p1 = finePore(p, 85.0);
  float p2 = finePore(p + vec2(17.1, 9.4), 185.0);
  float p3 = finePore(p + vec2(5.3, 31.8), 340.0);
  return clamp(p1 * 0.82 + p2 * 0.66 + p3 * 0.50, 0.0, 1.0);
}

float surfaceHeight(vec2 p, float poreVal) {
  float macroFrac = fbm(p * 42.0);
  float ridge = 1.0 - abs(vnoise(p * 68.0) * 2.0 - 1.0);
  float roughGrit = fbm(p * 125.0);
  float microGrit = vnoise(p * 290.0);
  float rockH = macroFrac * 0.42 + ridge * 0.22 + roughGrit * 0.24 + microGrit * 0.12;
  return rockH - poreVal * 0.48;
}

void main() {
  if (vLocalP <= 0.004) discard;

  // Match the first-screen metric grain scale in strict object-local space (zero giant pores)
  vec2 objP = vLocal * 0.017 + vec2(vSeed * 4.3, vSeed * 6.7);
  float r = clamp(vEdge, 0.0, 1.0);

  vec2 baseDir = length(vLocal) > 0.001 ? normalize(vLocal) : vec2(0.0, 0.0);
  float dirWarp = (vnoise(objP * 38.0) - 0.5) * 0.45;
  vec2 warpedDir = vec2(
    baseDir.x * cos(dirWarp) - baseDir.y * sin(dirWarp),
    baseDir.x * sin(dirWarp) + baseDir.y * cos(dirWarp)
  );
  vec3 domeN = normalize(vec3(warpedDir.x * r * 0.62, warpedDir.y * r * 0.62, sqrt(max(0.12, 1.0 - r * r * 0.48))));

  float eps = 0.0014;
  float poreC = poreField(objP);
  float poreX = poreField(objP + vec2(eps, 0.0));
  float poreY = poreField(objP + vec2(0.0, eps));

  float hC = surfaceHeight(objP, poreC);
  float hX = surfaceHeight(objP + vec2(eps, 0.0), poreX);
  float hY = surfaceHeight(objP + vec2(0.0, eps), poreY);

  float microGrit = vnoise(objP * 290.0);
  float roughC = fbm(objP * 125.0);

  vec3 N = normalize(domeN + vec3((hC - hX) * 3.8, (hC - hY) * 3.8, 0.0));
  N = normalize(N + vec3((microGrit - 0.5) * 0.44, (roughC - 0.5) * 0.36, 0.0));

  float cS = cos(vSpin);
  float sS = sin(vSpin);
  N.xy = vec2(N.x * cS - N.y * sS, N.x * sS + N.y * cS);

  vec3 keyDir = normalize(vec3(-0.48, -0.58, 0.66));
  vec3 fillDir = normalize(vec3(0.55, 0.32, 0.77));
  float diffKey = max(dot(N, keyDir), 0.0);
  float diffFill = max(dot(N, fillDir), 0.0);

  // Exact first-screen charcoal material palette (#14181B core)
  float toneVar = 0.84 + fract(vSeed * 17.3) * 0.32;
  vec3 baseDark = vec3(0.052, 0.062, 0.072);
  vec3 midChar  = vec3(0.112, 0.125, 0.138) * toneVar;
  vec3 highChar = vec3(0.205, 0.222, 0.240) * toneVar;

  vec3 col = baseDark + midChar * (0.28 + diffKey * 0.82) + highChar * pow(diffKey, 1.7) * 0.38;
  col += vec3(0.036, 0.042, 0.048) * diffFill * 0.35;

  float edgeRim = smoothstep(0.68, 0.92, r) * (1.0 - smoothstep(0.92, 1.0, r)) * diffKey;
  col += vec3(0.085, 0.095, 0.105) * edgeRim;

  col *= mix(0.76, 1.15, roughC * 0.6 + microGrit * 0.4);
  col *= (1.0 - poreC * 0.68);

  float depthShade = mix(0.68, 1.0, vDepth);
  float edgeAO = smoothstep(0.72, 1.0, r);
  col *= depthShade * (1.0 - edgeAO * 0.42);

  // Darken accumulated grains smoothly into discreet texture behind "Nossa história" (#14181B)
  vec3 targetGraphite = vec3(0.078, 0.094, 0.106);
  float darken = smoothstep(0.45, 0.96, uProgress);
  col = mix(col, targetGraphite * 0.62 + col * 0.42, darken);
  col += vec3(0.032, 0.038, 0.044) * edgeRim * darken;

  float bottomMeet = smoothstep(0.86, 1.0, vUv.y) * smoothstep(0.84, 1.0, uProgress);
  col = mix(col, targetGraphite, bottomMeet);

  float farSoft = 1.0 - smoothstep(0.22, 0.48, vDepth);
  float edgeAlpha = mix(1.0, smoothstep(1.0, 0.72, r) * 0.88, farSoft);
  float alpha = edgeAlpha * smoothstep(0.0, 0.26, vLocalP);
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
 * Exact compact angular granule matching grainBed.js first-screen archetypes and sizes.
 */
function createTransitionGrain(cx, cy, radiusY, rot, rng, seed, delay, fall) {
  const archetype = Math.floor(rng() * 4);
  const offsets = [];
  const locals = [];
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  let numVerts = 9;
  let angleJitterScale = 0.65;
  let axisX = radiusY * (0.84 + rng() * 0.34);
  let axisY = radiusY * (0.84 + rng() * 0.34);
  let shear = 0.0;

  if (archetype === 0) {
    numVerts = 9 + Math.floor(rng() * 3);
    angleJitterScale = 0.68;
  } else if (archetype === 1) {
    numVerts = 7 + Math.floor(rng() * 4);
    angleJitterScale = 0.72;
    axisX = radiusY * (0.78 + rng() * 0.46);
    axisY = radiusY * (0.78 + rng() * 0.46);
    shear = (rng() - 0.5) * 0.44;
  } else if (archetype === 2) {
    numVerts = 9 + Math.floor(rng() * 4);
    angleJitterScale = 0.64;
  } else {
    numVerts = 6 + Math.floor(rng() * 4);
    angleJitterScale = 0.76;
  }

  const cleaveA = Math.floor(rng() * numVerts);
  const cleaveB = (cleaveA + Math.max(2, Math.floor(numVerts * 0.45))) % numVerts;
  const peakIdx = (cleaveA + 1) % numVerts;
  const peakIdx2 = (cleaveB + 1) % numVerts;
  const notchA = Math.floor(rng() * numVerts);
  const notchB = (notchA + Math.max(3, Math.floor(numVerts * 0.5))) % numVerts;
  const hasSecondNotch = rng() < 0.55;

  for (let i = 0; i < numVerts; i++) {
    const baseAngle = (i / numVerts) * Math.PI * 2;
    const angleJitter = (rng() - 0.5) * ((Math.PI * angleJitterScale) / numVerts);
    const a = baseAngle + angleJitter;

    let rad = 0.8 + rng() * 0.34;
    if (archetype === 0) {
      rad = 0.82 + rng() * 0.28;
      if (i === cleaveA || i === cleaveB) rad *= 0.68 + rng() * 0.1;
      else if (i === peakIdx || (i === peakIdx2 && rng() < 0.65)) rad *= 1.14 + rng() * 0.11;
    } else if (archetype === 1) {
      rad = 0.72 + rng() * 0.52;
    } else if (archetype === 2) {
      rad = 0.88 + rng() * 0.26;
      if (i === notchA || (hasSecondNotch && i === notchB)) {
        rad = 0.6 + rng() * 0.12;
      } else if (
        i === (notchA + 1) % numVerts ||
        i === (notchA + numVerts - 1) % numVerts ||
        (hasSecondNotch && (i === (notchB + 1) % numVerts || i === (notchB + numVerts - 1) % numVerts))
      ) {
        rad = 1.08 + rng() * 0.14;
      }
    } else {
      rad = 0.68 + rng() * 0.58;
      if (i === cleaveA || i === (cleaveA + 1) % numVerts) rad *= 0.78;
    }

    const rawLx = Math.cos(a) * rad * axisX;
    const rawLy = Math.sin(a) * rad * axisY;
    const lx = rawLx + rawLy * shear;
    const ly = rawLy;
    offsets.push([lx * cosR - ly * sinR, lx * sinR + ly * cosR]);

    const rawUx = Math.cos(a) * rad;
    const rawUy = Math.sin(a) * rad;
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

  // Strictly match grainBed.js radius limits so no transition grain ever exceeds first-screen size
  const rMin = isMobile ? 0.0175 : 0.0138;
  const rMax = isMobile ? 0.0255 : 0.0205;

  const packLayer = (cols, rows, depthVal, jitterAmt, sizeMul) => {
    const grains = [];
    for (let iy = 0; iy < rows; iy++) {
      for (let ix = 0; ix < cols; ix++) {
        const stagger = (iy % 2) * (0.48 / cols);
        const cx = -0.04 + ((ix + 0.10 + rng() * 0.80) / cols + stagger) * 1.08;
        const cy = -0.04 + ((iy + 0.10 + rng() * 0.80) / rows) * 1.12;
        const ry = (rMin + rng() * (rMax - rMin)) * sizeMul;

        // Organic bottom-to-top accumulation with jitter so no horizontal border appears
        const baseDelay = Math.max(
          0,
          Math.min(0.46, (1.04 - cy) * 0.38 + (rng() - 0.5) * jitterAmt)
        );
        const fall = 0.22 + rng() * 0.34 + (1.0 - Math.min(1, Math.max(0, cy))) * 0.18;
        grains.push(
          createTransitionGrain(cx, cy, ry, rng() * Math.PI * 2, rng, rng(), baseDelay, fall)
        );
      }
    }

    const verts = [];
    const shadows = [];
    for (const g of grains) {
      const n = g.offsets.length;
      const apexOffX = Math.sin(g.seed * 11.3) * 0.10 * g.ry;
      const apexOffY = Math.cos(g.seed * 7.9) * 0.10 * g.ry;
      const apexLocX = Math.sin(g.seed * 11.3) * 0.10;
      const apexLocY = Math.cos(g.seed * 7.9) * 0.10;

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
        const sc = 1.06;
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

  // Dense multi-layer pack using first-screen grain scale (no giant grains anywhere)
  const colsBase = isMobile ? 22 : 46;
  const rowsBase = isMobile ? 28 : 26;
  return [
    packLayer(colsBase + 4, rowsBase + 2, 0.28, 0.22, 0.92),
    packLayer(colsBase, rowsBase, 0.64, 0.24, 0.98),
    packLayer(colsBase - 4, rowsBase - 2, 0.98, 0.24, 1.0),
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

      // Uniform gradual backdrop darkening toward #14181B right alongside grain accumulation
      const tBack = Math.max(0, Math.min(1, (p - 0.08) / 0.80));
      const backAlpha = tBack * tBack * (3 - 2 * tBack);
      gl.clearColor(0.078 * backAlpha, 0.094 * backAlpha, 0.106 * backAlpha, backAlpha);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (p <= 0.002) return;

      const FSIZE = 4;
      for (let i = 0; i < this.layerBuffers.length; i++) {
        const lb = this.layerBuffers[i];

        if (lb.shadowCount > 0) {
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
    if (p <= 0.002) return;

    const tBack = Math.max(0, Math.min(1, (p - 0.08) / 0.80));
    const backAlpha = tBack * tBack * (3 - 2 * tBack);
    if (backAlpha > 0.01) {
      ctx.fillStyle = `rgba(20, 24, 27, ${backAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    for (const layer of this.layers) {
      for (const g of layer.grains) {
        const gp = Math.max(0, Math.min(1, (p - g.delay) / Math.max(0.25, 1 - g.delay * 0.85)));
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
        ctx.fillStyle = '#1A1F23';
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
