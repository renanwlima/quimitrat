/**
 * Quimitrat — Camera-Driven WebGL Filtration Renderer (Photographic Grain Atlas Sprites)
 * - Preserves water contour shaders, impurities, camera framing, and intro sequence untouched
 * - Renders each carbon grain as a camera-facing instanced quad sampling /provisorio/atlas-graos-v3.png
 * - Pure photo color (zero calculated lighting, procedural texture, normal map, or tinting)
 * - Premultiplied alpha, mipmaps without cross-cell bleed, depth-ordered layers, soft offset drop shadow
 * - Enforces <= 90 physical pixel cap on the longest grain side (accounting for DPR and zoom)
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
  float sdf = (flow.b - 0.35) / 8.0;

  float effClarity = clarity * smoothstep(0.02, 0.96, uWaterReveal);

  // Richer warm amber entrance (#D99A3E edge -> #E8BC72 near bed)
  vec3 richAmberEdge = vec3(0.851, 0.604, 0.243);
  vec3 warmAmberMid  = vec3(0.910, 0.737, 0.447);
  float leftRamp = smoothstep(0.0, 0.34, worldUv.x);
  vec3 turbidCol = mix(richAmberEdge, warmAmberMid, leftRamp);

  // Vivid treated blue (#BDE8F2 near bed -> #4FB0D0 right edge)
  vec3 clearNearBed = vec3(0.741, 0.910, 0.949);
  vec3 vividBlueEdge = vec3(0.310, 0.690, 0.816);
  float rightRamp = smoothstep(0.56, 1.0, worldUv.x);
  vec3 clearCol = mix(clearNearBed, vividBlueEdge, rightRamp);

  // Clean subtle caustics only in clear treated zone
  vec2 cUv = vec2(worldUv.x * uAspect, worldUv.y);
  float causticA = noise(cUv * 7.5 + vec2(-uTime * 0.28, uTime * 0.14));
  float causticB = noise(cUv * 12.0 + vec2(-uTime * 0.42, -uTime * 0.16));
  float softCaustic = smoothstep(0.42, 0.82, causticA * 0.55 + causticB * 0.45);
  clearCol += vec3(0.028, 0.042, 0.052) * softCaustic * smoothstep(0.55, 0.98, effClarity);

  // Tighter neutral bridge inside the bed: reduces white haze while keeping amber->blue transition non-green
  vec3 neutralBridge = vec3(0.815, 0.848, 0.865);
  float tIn  = smoothstep(0.14, 0.52, effClarity);
  float tOut = smoothstep(0.48, 0.86, effClarity);
  vec3 waterCol = mix(turbidCol, neutralBridge, tIn);
  waterCol = mix(waterCol, clearCol, tOut);

  // Clean subtle crevice darkening only deep inside tight channels
  float insideMound = smoothstep(0.08, 0.22, effClarity) * (1.0 - smoothstep(0.82, 0.96, effClarity));
  float gapAO = smoothstep(0.012, -0.002, sdf) * insideMound;
  waterCol *= 1.0 - gapAO * 0.26;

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
attribute vec2 aCorner; // (-1..1, -1..1)
attribute vec4 aInstA;  // x=cx, y=cy, z=ry, w=rot
attribute vec4 aInstB;  // x=cellIdx, y=flipX, z=bright, w=seed

uniform float uAspect;
uniform vec2 uCamCenter;
uniform float uCamZoom;
uniform float uBedSettle;
uniform float uViewportH;
uniform float uIsShadow;
uniform float uLayerDepth;

varying vec2 vUv;
varying float vBright;
varying float vAlphaGate;
varying vec2 vClampMin;
varying vec2 vClampMax;
varying vec2 vCropSpan;

void main() {
  float seed = aInstB.w;
  float delay = fract(seed * 7.3) * 0.34;
  float gp = clamp((uBedSettle - delay) / (1.0 - delay), 0.0, 1.0);
  float ease = 1.0 - pow(1.0 - gp, 3.0);

  vec2 center = aInstA.xy + vec2((fract(seed * 13.7) - 0.5) * 0.07 * (1.0 - ease), -0.22 * (1.0 - ease));
  if (uIsShadow > 0.5) {
    center += vec2(0.0032 / max(uAspect, 0.5), 0.0046);
  }

  // Size quad strictly by visible grain (~68px in 104px crop), capped <= 90 physical px on longest side
  float quadHalfH = aInstA.z * ${CROP_SCALE_OVER_GRAIN.toFixed(6)};
  float maxQuadHalfWorld = (90.0 / ${MAX_VISIBLE_RATIO_IN_CROP.toFixed(6)}) / max(1.0, 2.0 * uViewportH * uCamZoom);
  quadHalfH = min(quadHalfH, maxQuadHalfWorld);

  float cR = cos(aInstA.w);
  float sR = sin(aInstA.w);
  vec2 localOff = aCorner * (uIsShadow > 0.5 ? quadHalfH * 1.08 : quadHalfH);
  vec2 rotOff = vec2(localOff.x * cR - localOff.y * sR, localOff.x * sR + localOff.y * cR);
  vec2 pos = center + vec2(rotOff.x / max(uAspect, 0.5), rotOff.y);

  // Atlas cell UV strictly inside [0..18] centered 104x104 crop box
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
  vCropSpan = halfCrop * 2.0;
  vBright = aInstB.z;

  float depthFade = mix(0.68, 1.0, smoothstep(0.08, 0.28, uLayerDepth));
  vAlphaGate = smoothstep(0.0, 0.45, ease) * (uIsShadow > 0.5 ? smoothstep(0.25, 1.0, uBedSettle) : depthFade);

  vec2 screenPos = (pos - uCamCenter) * uCamZoom + 0.5;
  vec2 clip = vec2(screenPos.x * 2.0 - 1.0, 1.0 - screenPos.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const QUAD_GRAIN_FRAG = `
precision highp float;
uniform sampler2D uAtlas;
uniform float uIsShadow;

varying vec2 vUv;
varying float vBright;
varying float vAlphaGate;
varying vec2 vClampMin;
varying vec2 vClampMax;
varying vec2 vCropSpan;

void main() {
  if (vAlphaGate <= 0.01) discard;

  if (uIsShadow > 0.5) {
    vec2 stepUv = vCropSpan * 0.045;
    float a = 0.25 * (
      texture2D(uAtlas, clamp(vUv + vec2(-stepUv.x, -stepUv.y), vClampMin, vClampMax)).a +
      texture2D(uAtlas, clamp(vUv + vec2( stepUv.x, -stepUv.y), vClampMin, vClampMax)).a +
      texture2D(uAtlas, clamp(vUv + vec2(-stepUv.x,  stepUv.y), vClampMin, vClampMax)).a +
      texture2D(uAtlas, clamp(vUv + vec2( stepUv.x,  stepUv.y), vClampMin, vClampMax)).a
    );
    float sa = a * 0.34 * vAlphaGate;
    if (sa <= 0.004) discard;
    gl_FragColor = vec4(0.03 * sa, 0.04 * sa, 0.05 * sa, sa);
    return;
  }

  vec4 tex = texture2D(uAtlas, clamp(vUv, vClampMin, vClampMax));
  if (tex.a <= 0.015) discard;

  // Pure photo color with fixed per-grain brightness variation (0.85..1.10), valid premultiplied alpha
  vec3 col = min(tex.rgb * vBright, vec3(tex.a)) * vAlphaGate;
  float alpha = tex.a * vAlphaGate;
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
      uAspect: gl.getUniformLocation(this.grainProg, 'uAspect'),
      uCamCenter: gl.getUniformLocation(this.grainProg, 'uCamCenter'),
      uCamZoom: gl.getUniformLocation(this.grainProg, 'uCamZoom'),
      uBedSettle: gl.getUniformLocation(this.grainProg, 'uBedSettle'),
      uViewportH: gl.getUniformLocation(this.grainProg, 'uViewportH'),
      uIsShadow: gl.getUniformLocation(this.grainProg, 'uIsShadow'),
      uLayerDepth: gl.getUniformLocation(this.grainProg, 'uLayerDepth'),
      uAtlas: gl.getUniformLocation(this.grainProg, 'uAtlas'),
    };

    this.atlas = loadGrainAtlas(gl, () => {
      if (!this.destroyed && this.lastRenderArgs) {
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
      const count = layer.instances.length / 8;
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

  render(timeSec, cam = { x: 0.5, y: 0.5, zoom: 1.0 }, intro = { bedSettle: 1, waterReveal: 1 }) {
    this.lastRenderArgs = [timeSec, cam, intro];
    if (this.mode === 'webgl') {
      this.renderWebGL(timeSec, cam, intro);
    } else {
      this.renderCanvas2D(cam, intro);
    }
  }

  renderWebGL(timeSec, cam, intro = { bedSettle: 1, waterReveal: 1 }) {
    if (!this.syncViewport()) return;
    const gl = this.gl;
    const inst = this.instApi;
    const camX = cam.x ?? 0.5;
    const camY = cam.y ?? 0.5;
    const camZ = cam.zoom ?? 1.0;
    const bedSettle = intro?.bedSettle ?? 1.0;
    const waterReveal = intro?.waterReveal ?? 1.0;

    // #F4F7F8 ice white clear background
    gl.clearColor(0.957, 0.969, 0.973, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Pass 1: Contour-Following Water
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
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(this.waterLocs.aPos);

    // Pass 2: Premultiplied-Alpha Instanced Atlas Quads (Soft Shadow + Pure Photo Grain per depth layer)
    const FSIZE = 4;
    if (bedSettle > 0.01 && this.atlas && this.atlas.isReady()) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.grainProg);
      this.atlas.bind(1);
      gl.uniform1i(this.grainLocs.uAtlas, 1);
      gl.uniform1f(this.grainLocs.uAspect, this.bed.aspect);
      gl.uniform2f(this.grainLocs.uCamCenter, camX, camY);
      gl.uniform1f(this.grainLocs.uCamZoom, camZ);
      gl.uniform1f(this.grainLocs.uBedSettle, bedSettle);
      gl.uniform1f(this.grainLocs.uViewportH, this.canvas.height);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadCornerBuf);
      gl.enableVertexAttribArray(this.grainLocs.aCorner);
      gl.vertexAttribPointer(this.grainLocs.aCorner, 2, gl.FLOAT, false, 2 * FSIZE, 0);

      gl.enableVertexAttribArray(this.grainLocs.aInstA);
      gl.enableVertexAttribArray(this.grainLocs.aInstB);
      inst.vertexAttribDivisor(this.grainLocs.aCorner, 0);
      inst.vertexAttribDivisor(this.grainLocs.aInstA, 1);
      inst.vertexAttribDivisor(this.grainLocs.aInstB, 1);

      for (let li = 0; li < this.layerBuffers.length; li++) {
        const lb = this.layerBuffers[li];
        if (lb.count === 0) continue;

        gl.bindBuffer(gl.ARRAY_BUFFER, lb.instBuf);
        gl.vertexAttribPointer(this.grainLocs.aInstA, 4, gl.FLOAT, false, 8 * FSIZE, 0);
        gl.vertexAttribPointer(this.grainLocs.aInstB, 4, gl.FLOAT, false, 8 * FSIZE, 4 * FSIZE);
        gl.uniform1f(this.grainLocs.uLayerDepth, lb.depth);

        if (lb.depth > 0.18) {
          gl.uniform1f(this.grainLocs.uIsShadow, 1.0);
          inst.drawArraysInstanced(gl.TRIANGLES, 0, 6, lb.count);
        }

        gl.uniform1f(this.grainLocs.uIsShadow, 0.0);
        inst.drawArraysInstanced(gl.TRIANGLES, 0, 6, lb.count);
      }

      inst.vertexAttribDivisor(this.grainLocs.aInstA, 0);
      inst.vertexAttribDivisor(this.grainLocs.aInstB, 0);
      gl.disableVertexAttribArray(this.grainLocs.aCorner);
      gl.disableVertexAttribArray(this.grainLocs.aInstA);
      gl.disableVertexAttribArray(this.grainLocs.aInstB);
    }

    // Pass 3: Stateful Brown Impurity Particles (standard SRC_ALPHA blend)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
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
        ctx.fillStyle = li === 0 ? 'rgba(60, 70, 74, 0.55)' : li === 1 ? '#14181B' : li === 2 ? '#1D2226' : '#262C31';
        for (const g of layer.grains) {
          ctx.beginPath();
          ctx.arc(g.cx * w, g.cy * h, Math.max(1.2, g.ry * h), 0, Math.PI * 2);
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
