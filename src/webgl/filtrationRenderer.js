/**
 * Quimitrat — Camera-Driven WebGL Filtration Renderer
 * - Supports GPU camera tracking (uCamCenter, uCamZoom) for the Seasats-style scroll story
 * - Water clarity follows the exact organic bed contour (amber #C8964A inlet -> clear #BFE3E8/#F4F7F8 outlet)
 * - Far background edge grains fade slightly into depth/softness
 * - Tight dark contact shadows (minimal gray blur)
 * - Zoom-adaptive micropores remain crisp when inspecting a single grain up close
 */

import { loadCarbonPbrTextures } from './pbrTextures';

const WATER_VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  vUv.y = 1.0 - vUv.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const WATER_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uFlowMap;
uniform float uTime;
uniform float uAspect;
uniform vec2 uCamCenter;
uniform float uCamZoom;
uniform float uWaterReveal;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = m * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 worldUv = uCamCenter + (vUv - 0.5) / uCamZoom;
  vec2 uv = clamp(worldUv, vec2(0.0), vec2(1.0));
  vec4 field = texture2D(uFlowMap, uv);
  vec2 flow = vec2((field.r - 0.25) / 0.38, (field.g - 0.5) / 0.38);
  float sdf = (field.b - 0.35) / 8.0;
  float contourClarity = field.a; // Follows the organic advancing/retreating contour of the mound
  float effClarity = contourClarity * uWaterReveal;

  vec2 p = vec2(worldUv.x * uAspect, worldUv.y);
  vec2 adv = p - flow * uTime * 0.18;
  float waveA = fbm(adv * vec2(2.3, 6.2) + vec2(0.0, uTime * 0.04));
  float waveB = fbm(adv * vec2(4.4, 11.0) - flow * uTime * 0.14);
  float ripples = waveA * 0.6 + waveB * 0.4;

  // Richer warm amber inlet: #D99A3E at left border -> #E8BC72 near the bed
  vec3 amberEdge = vec3(0.851, 0.604, 0.243); // #D99A3E
  vec3 amberNear = vec3(0.910, 0.737, 0.447); // #E8BC72
  float inletSpan = smoothstep(0.0, 0.38, uv.x);
  vec3 amberBase = mix(amberEdge, amberNear, inletSpan);
  vec3 turbidCol = mix(amberBase * 0.96, amberBase * 1.04, ripples * 0.75 + 0.12);
  turbidCol = mix(turbidCol, amberEdge * 0.90, smoothstep(0.56, 0.92, waveB) * 0.22 * (1.0 - effClarity));

  // Vivid treated water outlet: #BDE8F2 near the bed -> #4FB0D0 at right border
  vec3 outletNear = vec3(0.741, 0.910, 0.949); // #BDE8F2
  vec3 outletFar  = vec3(0.310, 0.690, 0.816); // #4FB0D0
  float outletSpan = smoothstep(0.58, 1.0, uv.x);
  vec3 clearBase = mix(outletNear, outletFar, outletSpan);
  vec3 clearCol = mix(clearBase * 0.96, clearBase * 1.04, ripples * 0.55);

  // Soft, slow caustics without bright streaks/veins or white wash
  float causticA = fbm(p * vec2(2.2, 3.4) + vec2(-uTime * 0.042, uTime * 0.024));
  float causticB = fbm(p * vec2(3.6, 4.9) + vec2(uTime * 0.028, -uTime * 0.032));
  float softCaustic = smoothstep(0.42, 0.82, causticA * 0.55 + causticB * 0.45);
  clearCol += vec3(0.028, 0.042, 0.052) * softCaustic * smoothstep(0.55, 0.98, effClarity);

  // Tighter neutral bridge inside the bed: reduces white haze while keeping amber->blue transition non-green
  vec3 neutralBridge = vec3(0.815, 0.848, 0.865);
  float tIn  = smoothstep(0.14, 0.52, effClarity);
  float tOut = smoothstep(0.48, 0.86, effClarity);
  vec3 waterCol = mix(turbidCol, neutralBridge, tIn);
  waterCol = mix(waterCol, clearCol, tOut);

  // Clean subtle crevice darkening only deep inside tight channels (reduced gray blur)
  float insideMound = smoothstep(0.08, 0.22, effClarity) * (1.0 - smoothstep(0.82, 0.96, effClarity));
  float gapAO = smoothstep(0.012, -0.002, sdf) * insideMound;
  waterCol *= 1.0 - gapAO * 0.26;

  gl_FragColor = vec4(waterCol, 1.0);
}
`;

const SHADOW_VERT = `
attribute vec2 aPos;
attribute float aEdge;
uniform vec2 uCamCenter;
uniform float uCamZoom;
uniform float uBedSettle;
varying float vEdge;
void main() {
  vEdge = aEdge;
  float invSettle = 1.0 - clamp(uBedSettle, 0.0, 1.0);
  vec2 pos = aPos - vec2(0.0, 0.14 * pow(invSettle, 3.0));
  vec2 screenPos = (pos - uCamCenter) * uCamZoom + 0.5;
  vec2 clip = vec2(screenPos.x * 2.0 - 1.0, 1.0 - screenPos.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const SHADOW_FRAG = `
precision highp float;
varying float vEdge;
uniform float uBedSettle;
void main() {
  float alpha = smoothstep(1.0, 0.44, vEdge) * 0.52 * smoothstep(0.25, 1.0, uBedSettle);
  gl_FragColor = vec4(0.055, 0.065, 0.075, alpha);
}
`;

const GRAIN_VERT = `
attribute vec2 aPos;
attribute vec2 aLocal;
attribute float aEdge;
attribute float aSeed;
attribute float aDepth;
uniform vec2 uCamCenter;
uniform float uCamZoom;
uniform float uBedSettle;
varying vec2 vUv;
varying vec2 vLocal;
varying float vEdge;
varying float vSeed;
varying float vDepth;
varying float vSettle;
void main() {
  float delay = fract(aSeed * 7.3) * 0.34;
  float gp = clamp((uBedSettle - delay) / (1.0 - delay), 0.0, 1.0);
  float ease = 1.0 - pow(1.0 - gp, 3.0);
  vec2 pos = aPos + vec2((fract(aSeed * 13.7) - 0.5) * 0.07 * (1.0 - ease), -0.22 * (1.0 - ease));

  vUv = pos;
  vLocal = aLocal;
  vEdge = aEdge;
  vSeed = aSeed;
  vDepth = aDepth;
  vSettle = ease;
  vec2 screenPos = (pos - uCamCenter) * uCamZoom + 0.5;
  vec2 clip = vec2(screenPos.x * 2.0 - 1.0, 1.0 - screenPos.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const GRAIN_FRAG = `
precision highp float;
varying vec2 vUv;
varying vec2 vLocal;
varying float vEdge;
varying float vSeed;
varying float vDepth;
varying float vSettle;
uniform float uAspect;
uniform float uCamZoom;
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
  float zoomDetail = smoothstep(1.15, 2.6, uCamZoom);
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
  float grainScale = 1.15 + fract(vSeed * 7.3) * 0.75;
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

  // Rotate facet & tangent normal back into grain screen orientation
  vec2 fXY = vec2(facetLocal.x * cg + facetLocal.y * sg, -facetLocal.x * sg + facetLocal.y * cg);
  vec2 mXY = vec2(mapN.x * cg + mapN.y * sg, -mapN.x * sg + mapN.y * cg);
  float normGain = mix(0.88, 1.15, zoomDetail);
  vec3 N = normalize(vec3(fXY, facetLocal.z) + vec3(mXY * normGain, mapN.z * 0.16));

  vec3 keyDir = normalize(vec3(-0.52, -0.56, 0.64));
  vec3 fillDir = normalize(vec3(0.55, 0.32, 0.77));
  float diffKey = max(dot(N, keyDir), 0.0);
  float diffFill = max(dot(N, fillDir), 0.0);

  // High-contrast activated charcoal shading (velvety black crevices + crisp lit ridges)
  float luma = dot(texCol, vec3(0.299, 0.587, 0.114));
  float rockShade = mix(0.26, 1.18, smoothstep(0.18, 0.72, luma));
  float toneVar = 0.78 + fract(vSeed * 17.3) * 0.44;

  vec3 baseDark = vec3(0.018, 0.020, 0.023);
  vec3 midChar  = vec3(0.095, 0.102, 0.110) * toneVar * rockShade;
  vec3 highChar = vec3(0.275, 0.290, 0.305) * toneVar * rockShade;

  vec3 col = baseDark + midChar * (0.16 + diffKey * 0.92) + highChar * pow(diffKey, 1.75) * 0.48;
  col += vec3(0.026, 0.032, 0.038) * diffFill * 0.28;
  col += vec3(0.115, 0.125, 0.135) * ridgeMask * pow(diffKey, 1.1) * (0.45 + 0.55 * rockShade);

  // ~22% of chunks show crisp glassy/vitreous conchoidal carbon glint
  vec3 halfDir = normalize(keyDir + vec3(0.0, 0.0, 1.0));
  float vitreous = smoothstep(0.72, 0.92, fract(vSeed * 41.7));
  float specGate = clamp(1.08 - rough * 0.70, 0.18, 1.0);
  float microGlint = pow(max(dot(N, halfDir), 0.0), 42.0) * (0.14 + 0.56 * vitreous) * specGate;
  col += vec3(0.32, 0.34, 0.36) * microGlint;

  float edgeRim = smoothstep(0.68, 0.92, r) * (1.0 - smoothstep(0.92, 1.0, r)) * diffKey;
  col += vec3(0.095, 0.105, 0.115) * edgeRim;

  col *= mix(0.28, 1.08, ao);
  float edgeAO = smoothstep(0.70, 1.0, r);
  col *= (1.0 - edgeAO * 0.54);

  // Far background fringe grains (depth < 0.15): subtle soft edge without washing upper/side grains gray
  float farMask = 1.0 - smoothstep(0.08, 0.22, vDepth);
  vec3 waterFog = mix(vec3(0.56, 0.46, 0.32), vec3(0.42, 0.68, 0.78), smoothstep(0.28, 0.72, vUv.x));
  col = mix(col, mix(col * 1.08, waterFog, 0.22), farMask);
  float alpha = mix(1.0, smoothstep(1.0, 0.74, r) * 0.84, farMask) * smoothstep(0.0, 0.45, vSettle);

  gl_FragColor = vec4(col, alpha);
}
`;

const IMPURITY_VERT = `
attribute vec2 aLocal;
attribute vec2 aCenter;
attribute vec2 aSizeRot;
attribute vec4 aProps;
attribute float aAlpha;

varying vec2 vLocal;
varying vec4 vProps;
varying float vAlpha;
uniform float uAspect;
uniform vec2 uCamCenter;
uniform float uCamZoom;

void main() {
  float r = aSizeRot.x;
  float ang = aSizeRot.y;
  float c = cos(ang);
  float s = sin(ang);
  vec2 scaled = vec2(aLocal.x * r * aProps.x, aLocal.y * r);
  vec2 rotPos = vec2(scaled.x * c - scaled.y * s, scaled.x * s + scaled.y * c);
  vec2 pos = aCenter + vec2(rotPos.x / uAspect, rotPos.y);

  vLocal = aLocal;
  vProps = aProps;
  vAlpha = aAlpha;

  vec2 screenPos = (pos - uCamCenter) * uCamZoom + 0.5;
  vec2 clip = vec2(screenPos.x * 2.0 - 1.0, 1.0 - screenPos.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const IMPURITY_FRAG = `
precision mediump float;
varying vec2 vLocal;
varying vec4 vProps;
varying float vAlpha;

void main() {
  if (vAlpha <= 0.01) discard;
  float seed = vProps.y;
  float tone = vProps.z;

  float ang = atan(vLocal.y, vLocal.x);
  float lobe = 1.0
    + 0.16 * cos(ang * 2.0 + seed * 1.9)
    + 0.12 * sin(ang * 3.0 - seed * 3.1)
    + 0.08 * cos(ang * 4.0 + seed * 5.7);

  float dist = length(vLocal) / (0.60 * lobe);
  if (dist > 1.0) discard;

  float edgeSharp = smoothstep(1.0, 0.72, dist);

  vec3 umber = vec3(0.28, 0.16, 0.08);
  vec3 brown = vec3(0.48, 0.30, 0.14);
  vec3 amberBrown = vec3(0.70, 0.48, 0.22);
  vec3 col = tone < 0.5
    ? mix(umber, brown, tone * 2.0)
    : mix(brown, amberBrown, (tone - 0.5) * 2.0);

  gl_FragColor = vec4(col, vAlpha * edgeSharp);
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error: ${info}`);
  }
  return shader;
}

function createProgram(gl, vertSrc, fragSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`Program link error: ${info}`);
  }
  return prog;
}

export class FiltrationRenderer {
  constructor(canvas, bed, impurities) {
    this.canvas = canvas;
    this.bed = bed;
    this.impurities = impurities;
    this.mode = 'webgl';
    this.gl = null;
    this.ctx2d = null;
    this.lastViewportW = 0;
    this.lastViewportH = 0;

    const opts = {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    };

    const gl = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts);
    if (gl) {
      try {
        this.gl = gl;
        this.initWebGL();
        this.uploadBedData(bed);
        return;
      } catch (err) {
        console.warn('WebGL init failed, switching to Canvas 2D fallback:', err);
        this.gl = null;
      }
    }

    this.mode = '2d';
    this.ctx2d = canvas.getContext('2d');
  }

  initWebGL() {
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    this.waterProg = createProgram(gl, WATER_VERT, WATER_FRAG);
    this.waterQuadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.waterQuadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.waterLocs = {
      aPos: gl.getAttribLocation(this.waterProg, 'aPos'),
      uFlowMap: gl.getUniformLocation(this.waterProg, 'uFlowMap'),
      uTime: gl.getUniformLocation(this.waterProg, 'uTime'),
      uAspect: gl.getUniformLocation(this.waterProg, 'uAspect'),
      uCamCenter: gl.getUniformLocation(this.waterProg, 'uCamCenter'),
      uCamZoom: gl.getUniformLocation(this.waterProg, 'uCamZoom'),
      uWaterReveal: gl.getUniformLocation(this.waterProg, 'uWaterReveal'),
    };

    this.flowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.flowTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.shadowProg = createProgram(gl, SHADOW_VERT, SHADOW_FRAG);
    this.shadowLocs = {
      aPos: gl.getAttribLocation(this.shadowProg, 'aPos'),
      aEdge: gl.getAttribLocation(this.shadowProg, 'aEdge'),
      uCamCenter: gl.getUniformLocation(this.shadowProg, 'uCamCenter'),
      uCamZoom: gl.getUniformLocation(this.shadowProg, 'uCamZoom'),
      uBedSettle: gl.getUniformLocation(this.shadowProg, 'uBedSettle'),
    };

    this.grainProg = createProgram(gl, GRAIN_VERT, GRAIN_FRAG);
    this.grainLocs = {
      aPos: gl.getAttribLocation(this.grainProg, 'aPos'),
      aLocal: gl.getAttribLocation(this.grainProg, 'aLocal'),
      aEdge: gl.getAttribLocation(this.grainProg, 'aEdge'),
      aSeed: gl.getAttribLocation(this.grainProg, 'aSeed'),
      aDepth: gl.getAttribLocation(this.grainProg, 'aDepth'),
      uAspect: gl.getUniformLocation(this.grainProg, 'uAspect'),
      uCamCenter: gl.getUniformLocation(this.grainProg, 'uCamCenter'),
      uCamZoom: gl.getUniformLocation(this.grainProg, 'uCamZoom'),
      uBedSettle: gl.getUniformLocation(this.grainProg, 'uBedSettle'),
      uTexColor: gl.getUniformLocation(this.grainProg, 'uTexColor'),
      uTexNormal: gl.getUniformLocation(this.grainProg, 'uTexNormal'),
      uTexRough: gl.getUniformLocation(this.grainProg, 'uTexRough'),
      uTexAO: gl.getUniformLocation(this.grainProg, 'uTexAO'),
    };
    this.pbrTex = loadCarbonPbrTextures(gl);

    this.layerBuffers = [];

    this.impProg = createProgram(gl, IMPURITY_VERT, IMPURITY_FRAG);
    this.impLocs = {
      aLocal: gl.getAttribLocation(this.impProg, 'aLocal'),
      aCenter: gl.getAttribLocation(this.impProg, 'aCenter'),
      aSizeRot: gl.getAttribLocation(this.impProg, 'aSizeRot'),
      aProps: gl.getAttribLocation(this.impProg, 'aProps'),
      aAlpha: gl.getAttribLocation(this.impProg, 'aAlpha'),
      uAspect: gl.getUniformLocation(this.impProg, 'uAspect'),
      uCamCenter: gl.getUniformLocation(this.impProg, 'uCamCenter'),
      uCamZoom: gl.getUniformLocation(this.impProg, 'uCamZoom'),
    };
    this.impBuf = gl.createBuffer();
    this.impVertexData = new Float32Array(this.impurities.count * 6 * 11);
  }

  uploadBedData(bed) {
    this.bed = bed;
    if (this.mode !== 'webgl') return;
    const gl = this.gl;

    gl.bindTexture(gl.TEXTURE_2D, this.flowTex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      bed.gridW,
      bed.gridH,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      bed.flowTextureData
    );

    for (const lb of this.layerBuffers) {
      gl.deleteBuffer(lb.grainBuf);
      gl.deleteBuffer(lb.shadowBuf);
    }
    this.layerBuffers = bed.layers.map((layer) => {
      const grainBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, grainBuf);
      gl.bufferData(gl.ARRAY_BUFFER, layer.mesh.vertices, gl.STATIC_DRAW);

      const shadowBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, shadowBuf);
      gl.bufferData(gl.ARRAY_BUFFER, layer.mesh.shadowVertices, gl.STATIC_DRAW);

      return {
        grainBuf,
        grainCount: layer.mesh.vertices.length / 7,
        shadowBuf,
        shadowCount: layer.mesh.shadowVertices.length / 3,
      };
    });
  }

  updateImpuritiesRef(impurities) {
    this.impurities = impurities;
    if (this.mode === 'webgl') {
      const needed = impurities.count * 6 * 11;
      if (!this.impVertexData || this.impVertexData.length !== needed) {
        this.impVertexData = new Float32Array(needed);
      }
    }
  }

  syncViewport() {
    if (this.mode !== 'webgl' || !this.gl) return false;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w === 0 || h === 0) return false;
    if (w !== this.lastViewportW || h !== this.lastViewportH) {
      this.gl.viewport(0, 0, w, h);
      this.lastViewportW = w;
      this.lastViewportH = h;
    }
    return true;
  }

  render(timeSec, cam = { x: 0.5, y: 0.5, zoom: 1.0 }, intro = { bedSettle: 1, waterReveal: 1 }) {
    if (this.mode === 'webgl') {
      this.renderWebGL(timeSec, cam, intro);
    } else {
      this.renderCanvas2D(cam, intro);
    }
  }

  renderWebGL(timeSec, cam, intro = { bedSettle: 1, waterReveal: 1 }) {
    if (!this.syncViewport()) return;
    const gl = this.gl;
    const camX = cam.x ?? 0.5;
    const camY = cam.y ?? 0.5;
    const camZ = cam.zoom ?? 1.0;
    const bedSettle = intro?.bedSettle ?? 1.0;
    const waterReveal = intro?.waterReveal ?? 1.0;

    // #F4F7F8 ice white clear background
    gl.clearColor(0.957, 0.969, 0.973, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Pass 1: Contour-Following Water
    gl.useProgram(this.waterProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.waterQuadBuf);
    gl.enableVertexAttribArray(this.waterLocs.aPos);
    gl.vertexAttribPointer(this.waterLocs.aPos, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.flowTex);
    gl.uniform1i(this.waterLocs.uFlowMap, 0);
    gl.uniform1f(this.waterLocs.uTime, timeSec);
    gl.uniform1f(this.waterLocs.uAspect, this.bed.aspect);
    gl.uniform2f(this.waterLocs.uCamCenter, camX, camY);
    gl.uniform1f(this.waterLocs.uCamZoom, camZ);
    gl.uniform1f(this.waterLocs.uWaterReveal, waterReveal);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(this.waterLocs.aPos);

    // Pass 2: 4 Layers of Contact Shadows + Compact Charcoal Grains
    if (this.pbrTex) this.pbrTex.bind(1);
    const FSIZE = 4;
    for (let li = 0; li < this.layerBuffers.length; li++) {
      const lb = this.layerBuffers[li];

      if (lb.shadowCount > 0) {
        gl.useProgram(this.shadowProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, lb.shadowBuf);
        gl.enableVertexAttribArray(this.shadowLocs.aPos);
        gl.vertexAttribPointer(this.shadowLocs.aPos, 2, gl.FLOAT, false, 3 * FSIZE, 0);
        gl.enableVertexAttribArray(this.shadowLocs.aEdge);
        gl.vertexAttribPointer(this.shadowLocs.aEdge, 1, gl.FLOAT, false, 3 * FSIZE, 2 * FSIZE);
        gl.uniform2f(this.shadowLocs.uCamCenter, camX, camY);
        gl.uniform1f(this.shadowLocs.uCamZoom, camZ);
        gl.uniform1f(this.shadowLocs.uBedSettle, bedSettle);
        gl.drawArrays(gl.TRIANGLES, 0, lb.shadowCount);
        gl.disableVertexAttribArray(this.shadowLocs.aPos);
        gl.disableVertexAttribArray(this.shadowLocs.aEdge);
      }

      if (lb.grainCount > 0) {
        gl.useProgram(this.grainProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, lb.grainBuf);
        gl.enableVertexAttribArray(this.grainLocs.aPos);
        gl.vertexAttribPointer(this.grainLocs.aPos, 2, gl.FLOAT, false, 7 * FSIZE, 0);
        gl.enableVertexAttribArray(this.grainLocs.aLocal);
        gl.vertexAttribPointer(this.grainLocs.aLocal, 2, gl.FLOAT, false, 7 * FSIZE, 2 * FSIZE);
        gl.enableVertexAttribArray(this.grainLocs.aEdge);
        gl.vertexAttribPointer(this.grainLocs.aEdge, 1, gl.FLOAT, false, 7 * FSIZE, 4 * FSIZE);
        gl.enableVertexAttribArray(this.grainLocs.aSeed);
        gl.vertexAttribPointer(this.grainLocs.aSeed, 1, gl.FLOAT, false, 7 * FSIZE, 5 * FSIZE);
        gl.enableVertexAttribArray(this.grainLocs.aDepth);
        gl.vertexAttribPointer(this.grainLocs.aDepth, 1, gl.FLOAT, false, 7 * FSIZE, 6 * FSIZE);

        gl.uniform1f(this.grainLocs.uAspect, this.bed.aspect);
        gl.uniform2f(this.grainLocs.uCamCenter, camX, camY);
        gl.uniform1f(this.grainLocs.uCamZoom, camZ);
        gl.uniform1f(this.grainLocs.uBedSettle, bedSettle);
        gl.uniform1i(this.grainLocs.uTexColor, 1);
        gl.uniform1i(this.grainLocs.uTexNormal, 2);
        gl.uniform1i(this.grainLocs.uTexRough, 3);
        gl.uniform1i(this.grainLocs.uTexAO, 4);
        gl.drawArrays(gl.TRIANGLES, 0, lb.grainCount);

        gl.disableVertexAttribArray(this.grainLocs.aPos);
        gl.disableVertexAttribArray(this.grainLocs.aLocal);
        gl.disableVertexAttribArray(this.grainLocs.aEdge);
        gl.disableVertexAttribArray(this.grainLocs.aSeed);
        gl.disableVertexAttribArray(this.grainLocs.aDepth);
      }
    }

    // Pass 3: Stateful Brown Impurity Particles
    const tImp = Math.max(0, Math.min(1, (bedSettle - 0.15) / 0.6));
    const impGate = tImp * tImp * (3 - 2 * tImp);
    const imp = this.impurities;
    const data = this.impVertexData;
    const corners = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];

    let ptr = 0;
    for (let i = 0; i < imp.count; i++) {
      const alpha = imp.opacity[i] * impGate;
      if (alpha <= 0.01) continue;

      const cx = imp.x[i];
      const cy = imp.y[i];
      const sz = imp.size[i];
      const ang = imp.angle[i];
      const asp = imp.aspect[i];
      const seed = imp.shapeSeed[i];
      const tone = imp.tone[i];
      const stNorm = imp.state[i] / 3.0;

      for (let c = 0; c < 6; c++) {
        data[ptr++] = corners[c][0];
        data[ptr++] = corners[c][1];
        data[ptr++] = cx;
        data[ptr++] = cy;
        data[ptr++] = sz;
        data[ptr++] = ang;
        data[ptr++] = asp;
        data[ptr++] = seed;
        data[ptr++] = tone;
        data[ptr++] = stNorm;
        data[ptr++] = alpha;
      }
    }

    const vertCount = ptr / 11;
    if (vertCount > 0) {
      gl.useProgram(this.impProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.impBuf);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, ptr), gl.DYNAMIC_DRAW);

      gl.enableVertexAttribArray(this.impLocs.aLocal);
      gl.vertexAttribPointer(this.impLocs.aLocal, 2, gl.FLOAT, false, 11 * FSIZE, 0);
      gl.enableVertexAttribArray(this.impLocs.aCenter);
      gl.vertexAttribPointer(this.impLocs.aCenter, 2, gl.FLOAT, false, 11 * FSIZE, 2 * FSIZE);
      gl.enableVertexAttribArray(this.impLocs.aSizeRot);
      gl.vertexAttribPointer(this.impLocs.aSizeRot, 2, gl.FLOAT, false, 11 * FSIZE, 4 * FSIZE);
      gl.enableVertexAttribArray(this.impLocs.aProps);
      gl.vertexAttribPointer(this.impLocs.aProps, 4, gl.FLOAT, false, 11 * FSIZE, 6 * FSIZE);
      gl.enableVertexAttribArray(this.impLocs.aAlpha);
      gl.vertexAttribPointer(this.impLocs.aAlpha, 1, gl.FLOAT, false, 11 * FSIZE, 10 * FSIZE);

      gl.uniform1f(this.impLocs.uAspect, this.bed.aspect);
      gl.uniform2f(this.impLocs.uCamCenter, camX, camY);
      gl.uniform1f(this.impLocs.uCamZoom, camZ);
      gl.drawArrays(gl.TRIANGLES, 0, vertCount);

      gl.disableVertexAttribArray(this.impLocs.aLocal);
      gl.disableVertexAttribArray(this.impLocs.aCenter);
      gl.disableVertexAttribArray(this.impLocs.aSizeRot);
      gl.disableVertexAttribArray(this.impLocs.aProps);
      gl.disableVertexAttribArray(this.impLocs.aAlpha);
    }
  }

  renderCanvas2D(cam, intro = { bedSettle: 1, waterReveal: 1 }) {
    const ctx = this.ctx2d;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!ctx || w === 0 || h === 0) return;

    const camX = cam.x ?? 0.5;
    const camY = cam.y ?? 0.5;
    const camZ = cam.zoom ?? 1.0;
    const bedSettle = intro?.bedSettle ?? 1.0;
    const waterReveal = intro?.waterReveal ?? 1.0;

    ctx.save();
    ctx.fillStyle = '#D0A256';
    ctx.fillRect(0, 0, w, h);
    if (waterReveal > 0.01) {
      ctx.globalAlpha = waterReveal;
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0.0, '#D99A3E');
      grad.addColorStop(0.30, '#E8BC72');
      grad.addColorStop(0.50, '#D2DBDF');
      grad.addColorStop(0.66, '#BDE8F2');
      grad.addColorStop(1.0, '#4FB0D0');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(camZ, camZ);
    ctx.translate(-camX * w, -camY * h);

    if (bedSettle > 0.02) {
      const yOffset = -0.18 * (1 - bedSettle) * h;
      ctx.save();
      ctx.globalAlpha = Math.min(1, bedSettle * 1.4);
      ctx.translate(0, yOffset);
      for (let li = 0; li < this.bed.layers.length; li++) {
        const layer = this.bed.layers[li];
        const tone = li === 0 ? 'rgba(60, 70, 74, 0.55)' : li === 1 ? '#14181B' : li === 2 ? '#1D2226' : '#262C31';
        for (const g of layer.grains) {
          ctx.beginPath();
          g.outer.forEach(([px, py], idx) => {
            if (idx === 0) ctx.moveTo(px * w, py * h);
            else ctx.lineTo(px * w, py * h);
          });
          ctx.closePath();
          ctx.fillStyle = tone;
          ctx.fill();
        }
      }
      ctx.restore();
    }

    const imp = this.impurities;
    for (let i = 0; i < imp.count; i++) {
      const a = imp.opacity[i] * Math.min(1, bedSettle * 1.2);
      if (a <= 0.01) continue;
      ctx.beginPath();
      ctx.arc(imp.x[i] * w, imp.y[i] * h, imp.size[i] * h * 0.7, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(92, 54, 26, ${a.toFixed(2)})`;
      ctx.fill();
    }
    ctx.restore();
  }

  destroy() {
    if (this.mode === 'webgl' && this.gl) {
      const gl = this.gl;
      if (this.waterProg) gl.deleteProgram(this.waterProg);
      if (this.shadowProg) gl.deleteProgram(this.shadowProg);
      if (this.grainProg) gl.deleteProgram(this.grainProg);
      if (this.impProg) gl.deleteProgram(this.impProg);
      if (this.waterQuadBuf) gl.deleteBuffer(this.waterQuadBuf);
      if (this.impBuf) gl.deleteBuffer(this.impBuf);
      if (this.flowTex) gl.deleteTexture(this.flowTex);
      if (this.pbrTex) this.pbrTex.destroy();
      for (const lb of this.layerBuffers) {
        gl.deleteBuffer(lb.grainBuf);
        gl.deleteBuffer(lb.shadowBuf);
      }
    }
  }
}
