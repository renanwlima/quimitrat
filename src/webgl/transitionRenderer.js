/**
 * Quimitrat — Object-Local High-Detail WebGL Charcoal Transition Renderer
 * - Texture coordinates, fracture ridges, and normal-mapped micropores are computed in
 *   strict OBJECT-LOCAL coordinates (vLocal) so pores move, rotate, and scale locked to each grain
 * - Multi-harmonic 22..26 vertex rock silhouettes (no spiky stars, no straight flat polygons)
 * - Defined directional light + rim edge highlight + contact shadows between overlapping grains
 * - Supports both dynamic scroll transition (frameMode = false) and darkened #sobre border frame
 */

import { loadCarbonPbrTextures } from './pbrTextures';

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
void main() {
  float alpha = smoothstep(1.0, 0.36, vEdge) * 0.64 * smoothstep(0.05, 0.38, vLocalP) * (0.5 + 0.5 * vDepth);
  float settleFade = 1.0 - smoothstep(0.84, 0.99, uProgress) * 0.42;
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
uniform sampler2D uTexColor;
uniform sampler2D uTexNormal;
uniform sampler2D uTexRough;
uniform sampler2D uTexAO;

vec4 triplanarSample(sampler2D tex, vec3 p, vec3 w) {
  vec4 cx = texture2D(tex, p.yz);
  vec4 cy = texture2D(tex, p.xz);
  vec4 cz = texture2D(tex, p.xy);
  return cx * w.x + cy * w.y + cz * w.z;
}

void main() {
  if (vLocalP <= 0.004) discard;

  float r = clamp(vEdge, 0.0, 1.0);

  // Cleaved charcoal facets: 3 broken fracture planes per grain + crisp ridge line
  float grainAng = vSeed * 6.28318 * 3.7;
  float cg = cos(grainAng);
  float sg = sin(grainAng);
  vec2 rotLocal = vec2(vLocal.x * cg - vLocal.y * sg, vLocal.x * sg + vLocal.y * cg);

  float off1 = (fract(vSeed * 11.3) - 0.5) * 0.45;
  float off2 = (fract(vSeed * 23.7) - 0.5) * 0.45;
  float s1 = smoothstep(-0.14, 0.14, rotLocal.x - off1);
  float s2 = smoothstep(-0.16, 0.16, rotLocal.y - off2);

  vec3 nA = normalize(vec3(-0.62, -0.22, 0.75));
  vec3 nB = normalize(vec3(0.54, -0.34, 0.77));
  vec3 nC = normalize(vec3(0.18, 0.64, 0.74));
  vec3 facetLocal = normalize(mix(mix(nA, nB, s1), nC, s2));
  facetLocal = normalize(facetLocal + vec3(rotLocal.x * 0.28, rotLocal.y * 0.28, 0.0));
  float ridgeMask = clamp(
    (1.0 - abs(s1 - 0.5) * 2.0) * 0.65 + (1.0 - abs(s2 - 0.5) * 2.0) * 0.55,
    0.0,
    1.0
  );

  // Strict OBJECT-LOCAL dual-scale 3D triplanar mapping with fine granular carbon relief
  float grainScale = 1.12 + fract(vSeed * 7.3) * 0.78;
  vec3 objP = vec3(rotLocal, facetLocal.z * 0.35) * grainScale
    + vec3(fract(vSeed * 19.3) * 7.1, fract(vSeed * 37.1) * 11.3, fract(vSeed * 53.7) * 5.9);
  vec3 objFineP = objP * 2.7 + vec3(2.3, 4.1, 1.7);

  vec3 blendW = pow(abs(facetLocal), vec3(4.0));
  blendW /= max(dot(blendW, vec3(1.0)), 0.0001);

  vec3 texCol = mix(
    triplanarSample(uTexColor, objP, blendW).rgb,
    triplanarSample(uTexColor, objFineP, blendW).rgb,
    0.42
  );
  vec3 mapNBase = triplanarSample(uTexNormal, objP, blendW).xyz * 2.0 - 1.0;
  vec3 mapNFine = triplanarSample(uTexNormal, objFineP, blendW).xyz * 2.0 - 1.0;
  vec3 mapN = normalize(mapNBase * 0.65 + mapNFine * 0.55);
  float rough = mix(
    triplanarSample(uTexRough, objP, blendW).r,
    triplanarSample(uTexRough, objFineP, blendW).r,
    0.40
  );
  float ao = triplanarSample(uTexAO, objP, blendW).r;

  // Rotate facet & tangent normal back into grain space
  vec2 fXY = vec2(facetLocal.x * cg + facetLocal.y * sg, -facetLocal.x * sg + facetLocal.y * cg);
  vec2 mXY = vec2(mapN.x * cg + mapN.y * sg, -mapN.x * sg + mapN.y * cg);
  vec3 N = normalize(vec3(fXY, facetLocal.z) + vec3(mXY * 1.05, mapN.z * 0.16));

  // Rotate normal into screen light space as the grain tumbles so light remains fixed
  float cS = cos(vSpin);
  float sS = sin(vSpin);
  N.xy = vec2(N.x * cS - N.y * sS, N.x * sS + N.y * cS);

  vec3 keyDir = normalize(vec3(-0.56, -0.60, 0.56));
  vec3 fillDir = normalize(vec3(0.55, 0.32, 0.77));
  float diffKey = max(dot(N, keyDir), 0.0);
  float diffFill = max(dot(N, fillDir), 0.0);

  // High-contrast activated charcoal shading matching granulado-zoom.jpg
  float luma = dot(texCol, vec3(0.299, 0.587, 0.114));
  float rockShade = mix(0.24, 1.18, smoothstep(0.18, 0.72, luma));
  float toneVar = 0.74 + fract(vSeed * 17.3) * 0.52;

  vec3 baseDark = vec3(0.018, 0.020, 0.023);
  vec3 midChar  = vec3(0.098, 0.106, 0.115) * toneVar * rockShade;
  vec3 highChar = vec3(0.280, 0.296, 0.312) * toneVar * rockShade;

  vec3 col = baseDark + midChar * (0.15 + diffKey * 0.92) + highChar * pow(diffKey, 1.70) * 0.48;
  col += vec3(0.024, 0.030, 0.036) * diffFill * 0.26;
  col += vec3(0.120, 0.130, 0.142) * ridgeMask * pow(diffKey, 1.1) * (0.45 + 0.55 * rockShade);

  // ~22% of chunks show crisp glassy/vitreous conchoidal carbon sheen
  vec3 halfDir = normalize(keyDir + vec3(0.0, 0.0, 1.0));
  float vitreous = smoothstep(0.72, 0.92, fract(vSeed * 41.7));
  float specGate = clamp(1.08 - rough * 0.70, 0.18, 1.0);
  float microGlint = pow(max(dot(N, halfDir), 0.0), 42.0) * (0.14 + 0.58 * vitreous) * specGate;
  col += vec3(0.34, 0.36, 0.38) * microGlint;

  // Fractured edge highlight along illuminated top-left ridge
  float edgeRim = smoothstep(0.66, 0.91, r) * (1.0 - smoothstep(0.91, 1.0, r)) * pow(diffKey, 1.15);
  col += vec3(0.105, 0.115, 0.125) * edgeRim;

  col *= mix(0.28, 1.08, ao);

  // Distant grains are smaller, darker, and softly feathered (subtle depth defocus)
  float depthShade = mix(0.54, 1.0, vDepth);
  float edgeAO = smoothstep(0.70, 1.0, r);
  col *= depthShade * (1.0 - edgeAO * 0.54);

  float farSoft = 1.0 - smoothstep(0.28, 0.58, vDepth);
  float edgeAlpha = mix(1.0, smoothstep(1.0, 0.70, r), farSoft);

  // Uniform scene darkening linked to scroll progress while preserving edge highlights & mineral texture
  float darken = smoothstep(0.62, 0.98, uProgress);
  col = mix(col, col * 0.44 + vec3(0.032, 0.038, 0.044), darken);
  col += vec3(0.055, 0.065, 0.075) * (edgeRim + microGlint * 0.35) * darken;

  // Smooth bottom seam blend strictly where PurposeSection (#14181B) joins beneath
  vec3 targetGraphite = vec3(0.078, 0.094, 0.106);
  float bottomMeet = smoothstep(0.86, 1.0, vUv.y) * smoothstep(0.86, 1.0, uProgress);
  col = mix(col, targetGraphite, bottomMeet);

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
 * Angular crushed-stone fractured rock grain with 8..12 cleaved corners subdivided into 24..36 edges
 * and slightly worn beveled vertices (never rounded bubble contours).
 */
function createSubdividedRockGrain(cx, cy, radiusY, rot, rng, seed, delay, fall) {
  const cornerCount = 8 + Math.floor(rng() * 5); // 8..12 fractured angular corners
  const subPerEdge = 3;
  const offsets = [];
  const locals = [];
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  const axisX = radiusY * (0.76 + rng() * 0.56);
  const axisY = radiusY * (0.74 + rng() * 0.52);
  const shear = (rng() - 0.5) * 0.28;

  // Build primary angular rock corners with irregular cleaved intervals
  const rawWeights = Array.from({ length: cornerCount }, () => 0.55 + rng() * 0.9);
  const weightSum = rawWeights.reduce((a, b) => a + b, 0);
  const corners = [];
  let accAngle = 0;
  const concaveIdx = Math.floor(rng() * cornerCount);
  const cleaveStart = Math.floor(rng() * cornerCount);

  for (let c = 0; c < cornerCount; c++) {
    accAngle += (rawWeights[c] / weightSum) * Math.PI * 2;
    let rad = 0.72 + rng() * 0.52;
    if (c === concaveIdx) rad *= 0.68;
    if (c === cleaveStart || c === (cleaveStart + 1) % cornerCount) rad *= 0.84;
    corners.push([Math.cos(accAngle) * rad, Math.sin(accAngle) * rad]);
  }

  for (let c = 0; c < cornerCount; c++) {
    const a = corners[c];
    const b = corners[(c + 1) % cornerCount];
    const prev = corners[(c + cornerCount - 1) % cornerCount];

    // Slightly worn corner vertex (beveled slightly inward toward neighbor chord)
    const chordX = (prev[0] + b[0]) * 0.5;
    const chordY = (prev[1] + b[1]) * 0.5;
    const wornA = [a[0] * 0.94 + chordX * 0.06, a[1] * 0.94 + chordY * 0.06];

    const edgeLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / edgeLen;
    const ny = (b[0] - a[0]) / edgeLen;

    for (let s = 0; s < subPerEdge; s++) {
      let ux, uy;
      if (s === 0) {
        ux = wornA[0];
        uy = wornA[1];
      } else {
        const t = s / subPerEdge;
        const chip = (rng() - 0.5) * 0.075;
        ux = a[0] + (b[0] - a[0]) * t + nx * chip;
        uy = a[1] + (b[1] - a[1]) * t + ny * chip;
      }

      const rawLx = ux * axisX;
      const rawLy = uy * axisY;
      const lx = rawLx + rawLy * shear;
      const ly = rawLy;
      offsets.push([lx * cosR - ly * sinR, lx * sinR + ly * cosR]);

      const sx = ux + uy * shear;
      const sy = uy;
      locals.push([sx * cosR - sy * sinR, sx * sinR + sy * cosR]);
    }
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
      uTexColor: gl.getUniformLocation(this.grainProg, 'uTexColor'),
      uTexNormal: gl.getUniformLocation(this.grainProg, 'uTexNormal'),
      uTexRough: gl.getUniformLocation(this.grainProg, 'uTexRough'),
      uTexAO: gl.getUniformLocation(this.grainProg, 'uTexAO'),
    };
    this.pbrTex = loadCarbonPbrTextures(gl);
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

      // Gradual uniform crevice backing behind interlocked grains so no bright gaps show late in transition
      const tBack = Math.max(0, Math.min(1, (p - 0.68) / 0.28));
      const backAlpha = tBack * tBack * (3 - 2 * tBack);
      gl.clearColor(0.078 * backAlpha, 0.094 * backAlpha, 0.106 * backAlpha, backAlpha);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (p <= 0.002) return;

      if (this.pbrTex) this.pbrTex.bind(0);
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
          gl.uniform1i(this.grainLocs.uTexColor, 0);
          gl.uniform1i(this.grainLocs.uTexNormal, 1);
          gl.uniform1i(this.grainLocs.uTexRough, 2);
          gl.uniform1i(this.grainLocs.uTexAO, 3);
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
      if (this.pbrTex) this.pbrTex.destroy();
      for (const lb of this.layerBuffers) {
        gl.deleteBuffer(lb.grainBuf);
        gl.deleteBuffer(lb.shadowBuf);
      }
    }
  }
}
