/**
 * Quimitrat — Camera-Driven WebGL Filtration Renderer (Photographic Grain Atlas Sprites)
 * - Preserves water contour shaders, impurities, camera framing, and pure atlas colors
 * - Intro: grains drop staggered strictly from above top border into "<" bed over ~1.5s
 * - Collapse transition: same bed grains detach bottom-to-top, fall downward spreading full-width,
 *   joined by top continuation grains; irregular graphite mound backing rises underneath, then
 *   screen and grains darken uniformly to #14181B behind "Nossa história"
 * - Enforces <= 90 physical pixel cap on longest grain side and 100% scroll reversibility
 */

import {
  ATLAS_AVG_VISIBLE_PX,
  ATLAS_CELL_PX,
  ATLAS_COLS,
  ATLAS_CROP_PX,
  ATLAS_MAX_VISIBLE_PX,
  ATLAS_ROWS,
  getInstancingApi,
  loadGrainAtlas,
} from './grainAtlas';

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
uniform float uBedSettle;
uniform float uCollapse;
uniform float uReducedMotion;
uniform float uIsPortrait;

float bandSettlement(float y, float bedSettle, float isPortrait) {
  if (bedSettle >= 0.999) return 1.0;
  if (bedSettle <= 0.001) return 0.0;
  float cy = clamp(y, 0.0, 1.0);
  float baseDelay = (isPortrait > 0.5) ? (1.0 - cy) * 0.14 : (1.0 - cy) * 0.30;
  float acc = 0.0;
  for (int i = 0; i < 4; i++) {
    float seedOff = (isPortrait > 0.5) ? (0.04 + float(i) * 0.09) : (0.03 + float(i) * 0.06);
    float d = baseDelay + seedOff;
    float gp = clamp((bedSettle - d) / max(0.28, 1.0 - d), 0.0, 1.0);
    float ease = 1.0 - pow(max(0.0001, 1.0 - gp), 2.4);
    acc += (isPortrait > 0.5)
      ? smoothstep(0.72, 0.98, ease)
      : smoothstep(0.76, 0.99, ease);
  }
  return acc * 0.25;
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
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

void main() {
  vec2 worldUv = (vUv - 0.5) / uCamZoom + uCamCenter;
  vec4 flow = texture2D(uFlowMap, clamp(worldUv, vec2(0.0), vec2(1.0)));
  float clarity = flow.a;
  float settledY = bandSettlement(worldUv.y, uBedSettle, uIsPortrait);

  vec3 richAmberEdge = vec3(0.851, 0.604, 0.243);
  vec3 warmAmberMid  = vec3(0.910, 0.737, 0.447);
  vec3 clearNearBed  = vec3(0.741, 0.910, 0.949);
  vec3 vividBlueEdge = vec3(0.310, 0.690, 0.816);

  float effClarity;
  vec3 turbidCol;
  vec3 clearCol;
  vec2 cUv = vec2(worldUv.x * uAspect, worldUv.y);

  if (uIsPortrait > 0.5) {
    float settledBand = bandSettlement(0.70, uBedSettle, 1.0);
    float distDown = max(0.0, worldUv.y - 0.70);
    float blueFront = smoothstep(distDown * 0.65, distDown * 0.65 + 0.35, settledBand);
    effClarity = clarity * settledBand * blueFront * smoothstep(0.02, 0.96, uWaterReveal);

    float topRamp = smoothstep(0.0, 0.55, worldUv.y);
    turbidCol = mix(richAmberEdge, warmAmberMid, topRamp);

    float botRamp = smoothstep(0.74, 1.0, worldUv.y);
    clearCol = mix(clearNearBed, vividBlueEdge, botRamp);

    float causticA = noise(cUv * 7.5 + vec2(uTime * 0.14, -uTime * 0.28));
    float causticB = noise(cUv * 12.0 + vec2(-uTime * 0.16, -uTime * 0.42));
    float softCaustic = smoothstep(0.42, 0.82, causticA * 0.55 + causticB * 0.45);
    clearCol += vec3(0.028, 0.042, 0.052) * softCaustic * smoothstep(0.55, 0.98, effClarity);
  } else {
    float distRight = max(0.0, worldUv.x - 0.38);
    float blueFront = smoothstep(distRight * 0.55, distRight * 0.55 + 0.45, settledY);
    effClarity = clarity * settledY * blueFront * smoothstep(0.02, 0.96, uWaterReveal);

    float leftRamp = smoothstep(0.0, 0.34, worldUv.x);
    turbidCol = mix(richAmberEdge, warmAmberMid, leftRamp);

    float rightRamp = smoothstep(0.56, 1.0, worldUv.x);
    clearCol = mix(clearNearBed, vividBlueEdge, rightRamp);

    float causticA = noise(cUv * 7.5 + vec2(-uTime * 0.28, uTime * 0.14));
    float causticB = noise(cUv * 12.0 + vec2(-uTime * 0.42, -uTime * 0.16));
    float softCaustic = smoothstep(0.42, 0.82, causticA * 0.55 + causticB * 0.45);
    clearCol += vec3(0.028, 0.042, 0.052) * softCaustic * smoothstep(0.55, 0.98, effClarity);
  }

  // Direct transition from warm amber to vivid blue behind the opaque carbon bed
  float tClear = smoothstep(0.28, 0.72, effClarity);
  vec3 waterCol = mix(turbidCol, clearCol, tClear);

  vec3 graphite14 = vec3(0.0784, 0.0941, 0.1059); // #14181B
  if (uReducedMotion > 0.5) {
    waterCol = mix(waterCol, graphite14, smoothstep(0.0, 0.92, uCollapse));
  } else if (uCollapse > 0.001) {
    // Dark backing strictly behind & below the irregular rising mound surface (water never leaks in mound)
    float pileP = smoothstep(0.08, 0.78, uCollapse);
    float baseSurfY = mix(1.08, -0.09, pileP);
    float wave = (noise(vec2(vUv.x * 7.2, 1.3)) - 0.5) * 0.09 + (noise(vec2(vUv.x * 16.5, 4.7)) - 0.5) * 0.04;
    float surfY = baseSurfY + wave;
    float moundActive = smoothstep(0.06, 0.18, uCollapse);
    float belowMound = smoothstep(surfY - 0.025, surfY + 0.025, vUv.y) * moundActive;
    vec3 pileBacking = vec3(0.062, 0.074, 0.084);
    waterCol = mix(waterCol, pileBacking, belowMound);

    // Uniform darkening after piled grains cover screen
    float darkT = smoothstep(0.76, 0.98, uCollapse);
    waterCol = mix(waterCol, graphite14, darkT);
  }

  gl_FragColor = vec4(waterCol, 1.0);
}
`;

const CROP_SCALE_OVER_GRAIN = ATLAS_CROP_PX / ATLAS_AVG_VISIBLE_PX;
const MAX_VISIBLE_RATIO_IN_CROP = ATLAS_MAX_VISIBLE_PX / ATLAS_CROP_PX;
const CROP_FRAC = ATLAS_CROP_PX / ATLAS_CELL_PX;
const INV_COLS = 1.0 / ATLAS_COLS;
const INV_ROWS = 1.0 / ATLAS_ROWS;

const QUAD_GRAIN_VERT = `
precision highp float;
attribute vec2 aCorner;   // (-1..1, -1..1)
attribute vec4 aInstA;    // x=cx, y=cy, z=ry, w=rot
attribute vec4 aInstB;    // x=cellIdx, y=flipX, z=bright, w=seed
attribute vec4 aInstFall; // x=landX, y=landY, z=fallDelay, w=isExtraTop

uniform float uAspect;
uniform vec2 uCamCenter;
uniform float uCamZoom;
uniform float uBedSettle;
uniform float uCollapse;
uniform float uReducedMotion;
uniform float uIsPortrait;
uniform vec2 uViewport;
uniform float uIsShadow;

varying vec2 vUv;
varying float vBright;
varying vec2 vClampMin;
varying vec2 vClampMax;

void main() {
  float safeAsp = (uIsPortrait > 0.5) ? max(uAspect, 0.35) : max(uAspect, 0.5);
  float seed = aInstB.w;
  float isExtraTop = aInstFall.w;

  float maxQuadHalfScreenY = (90.0 / ${MAX_VISIBLE_RATIO_IN_CROP.toFixed(6)}) / max(1.0, 2.0 * uViewport.y);
  vec2 screenPos;

  if (uCollapse <= 0.001 || uReducedMotion > 0.5) {
    if (isExtraTop > 0.5) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    vec2 center = aInstA.xy;
    if (uBedSettle < 0.999 && uReducedMotion < 0.5) {
      // Drop staggered strictly from above top screen edge directly into final bed positions
      float delay = (uIsPortrait > 0.5)
        ? (1.0 - clamp(aInstA.y, 0.0, 1.0)) * 0.14 + fract(seed * 7.3) * 0.34
        : (1.0 - clamp(aInstA.y, 0.0, 1.0)) * 0.30 + fract(seed * 7.3) * 0.24;
      float gp = clamp((uBedSettle - delay) / max(0.28, 1.0 - delay), 0.0, 1.0);
      float ease = 1.0 - pow(max(0.0001, 1.0 - gp), 2.4);
      vec2 startPos = vec2(aInstA.x + (fract(seed * 13.7) - 0.5) * 0.08, -0.14 - fract(seed * 9.7) * 0.26);
      center = mix(startPos, aInstA.xy, ease);
    }

    if (uIsShadow > 0.5) {
      center += vec2(3.0 / max(1.0, uViewport.x * uCamZoom), 3.0 / max(1.0, uViewport.y * uCamZoom));
    }

    float quadHalfWorld = min(
      aInstA.z * ${CROP_SCALE_OVER_GRAIN.toFixed(6)},
      maxQuadHalfScreenY / max(uCamZoom, 0.01)
    );

    float cR = cos(aInstA.w);
    float sR = sin(aInstA.w);
    vec2 localOff = aCorner * quadHalfWorld;
    vec2 rotOff = vec2(localOff.x * cR - localOff.y * sR, localOff.x * sR + localOff.y * cR);
    vec2 pos = center + vec2(rotOff.x / safeAsp, rotOff.y);
    screenPos = (pos - uCamCenter) * uCamZoom + 0.5;
  } else {
    // Unified deterministic scroll fall: hero grains detach where they sit; extra grains enter from y < -0.14
    vec2 startScreen = (isExtraTop > 0.5)
      ? vec2(aInstFall.x + (fract(seed * 13.1) - 0.5) * 0.08, -0.14 - fract(seed * 7.1) * 0.28)
      : (aInstA.xy - uCamCenter) * uCamZoom + 0.5;

    float fDelay = min(aInstFall.z, 0.52);
    float ft = clamp((uCollapse - fDelay) / 0.24, 0.0, 1.0);
    float fallY = ft * ft * (1.18 - 0.18 * ft);
    float driftX = sin(ft * 1.570796);
    float curveX = sin(ft * 3.141592) * (fract(seed * 23.1) - 0.5) * 0.04;

    float endY = min(1.06, max(aInstFall.y, startScreen.y));
    vec2 screenCenter = vec2(
      mix(startScreen.x, aInstFall.x, driftX) + curveX,
      mix(startScreen.y, endY, fallY)
    );

    if (uIsShadow > 0.5) {
      screenCenter += vec2(3.0 / max(1.0, uViewport.x), 3.0 / max(1.0, uViewport.y));
    }

    // Keep exact same size as hero grain at start of fall (never grow larger during fall)
    float quadHalfScreenY = min(aInstA.z * ${CROP_SCALE_OVER_GRAIN.toFixed(6)} * uCamZoom, maxQuadHalfScreenY);
    float ang = aInstA.w + (fract(seed * 29.7) - 0.5) * 0.85 * ft;
    float cR = cos(ang);
    float sR = sin(ang);
    vec2 localOff = aCorner * quadHalfScreenY;
    vec2 rotOff = vec2(localOff.x * cR - localOff.y * sR, localOff.x * sR + localOff.y * cR);
    screenPos = screenCenter + vec2(rotOff.x / safeAsp, rotOff.y);
  }

  float idx = floor(aInstB.x + 0.5);
  float col = mod(idx, ${ATLAS_COLS.toFixed(1)});
  float row = floor(idx * ${INV_COLS.toFixed(6)});
  float cropU = ${CROP_FRAC.toFixed(6)} * ${INV_COLS.toFixed(6)};
  float cropV = ${CROP_FRAC.toFixed(6)} * ${INV_ROWS.toFixed(6)};
  vec2 centerUv = vec2((col + 0.5) * ${INV_COLS.toFixed(6)}, (row + 0.5) * ${INV_ROWS.toFixed(6)});
  vec2 halfCrop = vec2(cropU * 0.5, cropV * 0.5);

  vUv = centerUv + vec2(aCorner.x * aInstB.y * halfCrop.x, aCorner.y * halfCrop.y);
  vClampMin = centerUv - halfCrop + vec2(0.0005, 0.0012);
  vClampMax = centerUv + halfCrop - vec2(0.0005, 0.0012);
  vBright = aInstB.z;

  vec2 clip = vec2(screenPos.x * 2.0 - 1.0, 1.0 - screenPos.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const QUAD_GRAIN_FRAG = `
precision highp float;
uniform sampler2D uAtlas;
uniform float uIsShadow;
uniform float uCollapse;
uniform float uReducedMotion;

varying vec2 vUv;
varying float vBright;
varying vec2 vClampMin;
varying vec2 vClampMax;

void main() {
  vec4 tex = texture2D(uAtlas, clamp(vUv, vClampMin, vClampMax));
  if (tex.a <= 0.015) discard;

  float darkT = (uReducedMotion > 0.5)
    ? smoothstep(0.0, 0.92, uCollapse)
    : smoothstep(0.76, 0.98, uCollapse);

  if (uIsShadow > 0.5) {
    float sa = tex.a * 0.42 * (1.0 - darkT * 0.90);
    gl_FragColor = vec4(0.03 * sa, 0.04 * sa, 0.05 * sa, sa);
    return;
  }

  vec3 col = min(tex.rgb * vBright, vec3(tex.a));
  vec3 graphiteTarget = vec3(0.0784, 0.0941, 0.1059) * tex.a;
  vec3 subtleCharcoal = mix(col * 0.15, graphiteTarget, 0.65);
  col = mix(col, subtleCharcoal, darkT);

  gl_FragColor = vec4(col, tex.a);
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
  constructor(canvas, bed, impurities, onAtlasReady = null) {
    this.canvas = canvas;
    this.bed = bed;
    this.impurities = impurities;
    this.onAtlasReady = onAtlasReady;
    this.mode = 'webgl';
    this.gl = null;
    this.instApi = null;
    this.ctx2d = null;
    this.destroyed = false;
    this.lastRenderArgs = null;
    this.lastViewportW = 0;
    this.lastViewportH = 0;
    this.layerBuffers = [];

    const opts = {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    };

    const gl = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts);
    if (gl) {
      const instApi = getInstancingApi(gl);
      if (instApi) {
        try {
          this.gl = gl;
          this.instApi = instApi;
          this.initWebGL();
          this.uploadBedData(bed);
          return;
        } catch (err) {
          console.warn('WebGL init failed, switching to Canvas 2D fallback:', err);
          this.gl = null;
        }
      }
    }

    this.mode = '2d';
    this.ctx2d = canvas.getContext('2d');
    if (this.onAtlasReady) {
      this.onAtlasReady();
    }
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
      uBedSettle: gl.getUniformLocation(this.waterProg, 'uBedSettle'),
      uCollapse: gl.getUniformLocation(this.waterProg, 'uCollapse'),
      uReducedMotion: gl.getUniformLocation(this.waterProg, 'uReducedMotion'),
      uIsPortrait: gl.getUniformLocation(this.waterProg, 'uIsPortrait'),
    };

    this.flowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.flowTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.quadCornerBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadCornerBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]),
      gl.STATIC_DRAW
    );

    this.grainProg = createProgram(gl, QUAD_GRAIN_VERT, QUAD_GRAIN_FRAG);
    this.grainLocs = {
      aCorner: gl.getAttribLocation(this.grainProg, 'aCorner'),
      aInstA: gl.getAttribLocation(this.grainProg, 'aInstA'),
      aInstB: gl.getAttribLocation(this.grainProg, 'aInstB'),
      aInstFall: gl.getAttribLocation(this.grainProg, 'aInstFall'),
      uAspect: gl.getUniformLocation(this.grainProg, 'uAspect'),
      uCamCenter: gl.getUniformLocation(this.grainProg, 'uCamCenter'),
      uCamZoom: gl.getUniformLocation(this.grainProg, 'uCamZoom'),
      uBedSettle: gl.getUniformLocation(this.grainProg, 'uBedSettle'),
      uCollapse: gl.getUniformLocation(this.grainProg, 'uCollapse'),
      uReducedMotion: gl.getUniformLocation(this.grainProg, 'uReducedMotion'),
      uIsPortrait: gl.getUniformLocation(this.grainProg, 'uIsPortrait'),
      uViewport: gl.getUniformLocation(this.grainProg, 'uViewport'),
      uIsShadow: gl.getUniformLocation(this.grainProg, 'uIsShadow'),
      uAtlas: gl.getUniformLocation(this.grainProg, 'uAtlas'),
    };

    this.atlas = loadGrainAtlas(gl, () => {
      if (this.destroyed) return;
      if (this.onAtlasReady) {
        this.onAtlasReady();
      }
      if (this.lastRenderArgs) {
        this.render(...this.lastRenderArgs);
      }
    });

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
      if (lb.instBuf) gl.deleteBuffer(lb.instBuf);
    }

    this.layerBuffers = bed.layers.map((layer) => {
      const count = layer.instances.length / 12;
      const instBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.bufferData(gl.ARRAY_BUFFER, layer.instances, gl.STATIC_DRAW);
      return { depth: layer.depth, instBuf, count };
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

  render(
    timeSec,
    cam = { x: 0.5, y: 0.5, zoom: 1.0 },
    intro = { bedSettle: 1, waterReveal: 1 },
    collapse = 0,
    reducedMotion = false
  ) {
    this.lastRenderArgs = [timeSec, cam, intro, collapse, reducedMotion];
    if (this.mode === 'webgl') {
      this.renderWebGL(timeSec, cam, intro, collapse, reducedMotion);
    } else {
      this.renderCanvas2D(cam, intro, collapse, reducedMotion);
    }
  }

  renderWebGL(
    timeSec,
    cam,
    intro = { bedSettle: 1, waterReveal: 1 },
    collapse = 0,
    reducedMotion = false
  ) {
    if (!this.syncViewport()) return;
    const gl = this.gl;
    const inst = this.instApi;
    const camX = cam.x ?? 0.5;
    const camY = cam.y ?? 0.5;
    const camZ = cam.zoom ?? 1.0;
    const bedSettle = intro?.bedSettle ?? 1.0;
    const waterReveal = intro?.waterReveal ?? 1.0;
    const collapseClamped = Math.max(0, Math.min(1, collapse));
    const rmFlag = reducedMotion ? 1.0 : 0.0;

    // #F4F7F8 ice white clear background
    gl.clearColor(0.957, 0.969, 0.973, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Pass 1: Contour-Following Water (+ rising graphite mound backing & #14181B darken)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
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
    gl.uniform1f(this.waterLocs.uBedSettle, bedSettle);
    gl.uniform1f(this.waterLocs.uCollapse, collapseClamped);
    gl.uniform1f(this.waterLocs.uReducedMotion, rmFlag);
    const portraitFlag = this.bed?.isPortrait ? 1.0 : 0.0;
    gl.uniform1f(this.waterLocs.uIsPortrait, portraitFlag);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(this.waterLocs.aPos);

    // Pass 2: Premultiplied-Alpha Instanced Atlas Quads
    const FSIZE = 4;
    if (this.atlas && this.atlas.isReady()) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.grainProg);
      this.atlas.bind(1);
      gl.uniform1i(this.grainLocs.uAtlas, 1);
      gl.uniform1f(this.grainLocs.uAspect, this.bed.aspect);
      gl.uniform2f(this.grainLocs.uCamCenter, camX, camY);
      gl.uniform1f(this.grainLocs.uCamZoom, camZ);
      gl.uniform1f(this.grainLocs.uBedSettle, bedSettle);
      gl.uniform1f(this.grainLocs.uCollapse, collapseClamped);
      gl.uniform1f(this.grainLocs.uReducedMotion, rmFlag);
      gl.uniform1f(this.grainLocs.uIsPortrait, portraitFlag);
      gl.uniform2f(this.grainLocs.uViewport, this.canvas.width, this.canvas.height);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadCornerBuf);
      gl.enableVertexAttribArray(this.grainLocs.aCorner);
      gl.vertexAttribPointer(this.grainLocs.aCorner, 2, gl.FLOAT, false, 2 * FSIZE, 0);

      gl.enableVertexAttribArray(this.grainLocs.aInstA);
      gl.enableVertexAttribArray(this.grainLocs.aInstB);
      gl.enableVertexAttribArray(this.grainLocs.aInstFall);
      inst.vertexAttribDivisor(this.grainLocs.aCorner, 0);
      inst.vertexAttribDivisor(this.grainLocs.aInstA, 1);
      inst.vertexAttribDivisor(this.grainLocs.aInstB, 1);
      inst.vertexAttribDivisor(this.grainLocs.aInstFall, 1);

      for (let li = 0; li < this.layerBuffers.length; li++) {
        const lb = this.layerBuffers[li];
        if (lb.count === 0) continue;

        gl.bindBuffer(gl.ARRAY_BUFFER, lb.instBuf);
        gl.vertexAttribPointer(this.grainLocs.aInstA, 4, gl.FLOAT, false, 12 * FSIZE, 0);
        gl.vertexAttribPointer(this.grainLocs.aInstB, 4, gl.FLOAT, false, 12 * FSIZE, 4 * FSIZE);
        gl.vertexAttribPointer(this.grainLocs.aInstFall, 4, gl.FLOAT, false, 12 * FSIZE, 8 * FSIZE);

        const shadowMinDepth = this.bed?.isPortrait ? 0.80 : 0.40;
        if (lb.depth > shadowMinDepth) {
          gl.uniform1f(this.grainLocs.uIsShadow, 1.0);
          inst.drawArraysInstanced(gl.TRIANGLES, 0, 6, lb.count);
        }

        gl.uniform1f(this.grainLocs.uIsShadow, 0.0);
        inst.drawArraysInstanced(gl.TRIANGLES, 0, 6, lb.count);
      }

      inst.vertexAttribDivisor(this.grainLocs.aInstA, 0);
      inst.vertexAttribDivisor(this.grainLocs.aInstB, 0);
      inst.vertexAttribDivisor(this.grainLocs.aInstFall, 0);
      gl.disableVertexAttribArray(this.grainLocs.aCorner);
      gl.disableVertexAttribArray(this.grainLocs.aInstA);
      gl.disableVertexAttribArray(this.grainLocs.aInstB);
      gl.disableVertexAttribArray(this.grainLocs.aInstFall);
    }

    // Pass 3: Stateful Brown Impurity Particles (visible from frame 1; fade cleanly as collapse starts)
    const collapseFade = Math.max(0, 1 - collapseClamped * 12);
    if (collapseFade > 0.01) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const impGate = collapseFade;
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
  }

  renderCanvas2D(cam, intro = { bedSettle: 1, waterReveal: 1 }, collapse = 0, reducedMotion = false) {
    const ctx = this.ctx2d;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!ctx || w === 0 || h === 0) return;

    const camX = cam.x ?? 0.5;
    const camY = cam.y ?? 0.5;
    const camZ = cam.zoom ?? 1.0;
    const bedSettle = intro?.bedSettle ?? 1.0;

    ctx.save();
    const isPortrait = Boolean(this.bed?.isPortrait);
    const amberGrad = isPortrait
      ? ctx.createLinearGradient(0, 0, 0, h)
      : ctx.createLinearGradient(0, 0, w, 0);
    amberGrad.addColorStop(0.0, '#D99A3E');
    amberGrad.addColorStop(1.0, '#E8BC72');
    ctx.fillStyle = amberGrad;
    ctx.fillRect(0, 0, w, h);

    const blueAmt = Math.max(0, Math.min(1, (bedSettle - 0.15) / 0.85));
    if (blueAmt > 0.01) {
      ctx.globalAlpha = blueAmt;
      const grad = isPortrait
        ? ctx.createLinearGradient(0, 0, 0, h)
        : ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0.0, '#D99A3E');
      grad.addColorStop(isPortrait ? 0.55 : 0.30, '#E8BC72');
      grad.addColorStop(isPortrait ? 0.70 : 0.50, '#D2DBDF');
      grad.addColorStop(isPortrait ? 0.80 : 0.66, '#BDE8F2');
      grad.addColorStop(1.0, '#4FB0D0');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    if (collapse > 0.01 && reducedMotion) {
      ctx.fillStyle = `rgba(20, 24, 27, ${Math.min(1, collapse * 1.1).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(camZ, camZ);
    ctx.translate(-camX * w, -camY * h);

    for (let li = 0; li < this.bed.layers.length; li++) {
      const layer = this.bed.layers[li];
      ctx.fillStyle = li === 0 ? '#14181B' : li === 1 ? '#1D2226' : '#262C31';
      for (const g of layer.grains) {
        if (g.isExtraTop > 0.5) continue;
        const gy = g.cy - (1 - bedSettle) * 0.4;
        ctx.beginPath();
        ctx.arc(g.cx * w, gy * h, Math.max(1.2, g.ry * h), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (collapse > 0.01 && !reducedMotion) {
      ctx.restore();
      ctx.save();
      ctx.fillStyle = `rgba(20, 24, 27, ${Math.min(1, collapse * 1.15).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  destroy() {
    this.destroyed = true;
    if (this.mode === 'webgl' && this.gl) {
      const gl = this.gl;
      if (this.waterProg) gl.deleteProgram(this.waterProg);
      if (this.grainProg) gl.deleteProgram(this.grainProg);
      if (this.impProg) gl.deleteProgram(this.impProg);
      if (this.waterQuadBuf) gl.deleteBuffer(this.waterQuadBuf);
      if (this.quadCornerBuf) gl.deleteBuffer(this.quadCornerBuf);
      if (this.impBuf) gl.deleteBuffer(this.impBuf);
      if (this.flowTex) gl.deleteTexture(this.flowTex);
      if (this.atlas) this.atlas.destroy();
      for (const lb of this.layerBuffers) {
        if (lb.instBuf) gl.deleteBuffer(lb.instBuf);
      }
    }
  }
}
