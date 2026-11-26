/**
 * Quimitrat — Camera-Driven WebGL Filtration Renderer
 * - Supports GPU camera tracking (uCamCenter, uCamZoom) for the Seasats-style scroll story
 * - Water clarity follows the exact organic bed contour (amber #C8964A inlet -> clear #BFE3E8/#F4F7F8 outlet)
 * - Far background edge grains fade slightly into depth/softness
 * - Tight dark contact shadows (minimal gray blur)
 * - Zoom-adaptive micropores remain crisp when inspecting a single grain up close
 */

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
uniform vec4 uTextClear;
uniform float uTextClearStrength;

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
  vec2 uv = clamp(uCamCenter + (vUv - 0.5) / uCamZoom, vec2(0.0), vec2(1.0));
  vec4 field = texture2D(uFlowMap, uv);
  vec2 flow = vec2((field.r - 0.25) / 0.38, (field.g - 0.5) / 0.38);
  float sdf = (field.b - 0.35) / 8.0;
  float contourClarity = field.a; // Follows the organic advancing/retreating contour of the mound
  float effClarity = contourClarity * uWaterReveal;

  vec2 tcDiff = (vUv - uTextClear.xy) / max(vec2(0.001), uTextClear.zw * 1.75);
  float waterClear = uTextClearStrength > 0.005
    ? (1.0 - smoothstep(0.30, 1.30, length(tcDiff))) * uTextClearStrength
    : 0.0;

  vec2 p = vec2(uv.x * uAspect, uv.y);
  vec2 adv = p - flow * uTime * 0.18;
  float waveA = fbm(adv * vec2(2.3, 6.2) + vec2(0.0, uTime * 0.04));
  float waveB = fbm(adv * vec2(4.4, 11.0) - flow * uTime * 0.14);
  float ripples = mix(waveA * 0.6 + waveB * 0.4, 0.5, waterClear);

  // Richer warm amber inlet: #D99A3E at left border -> #E8BC72 near the bed
  vec3 amberEdge = vec3(0.851, 0.604, 0.243); // #D99A3E
  vec3 amberNear = vec3(0.910, 0.737, 0.447); // #E8BC72
  float inletSpan = smoothstep(0.0, 0.38, uv.x);
  vec3 amberBase = mix(amberEdge, amberNear, inletSpan);
  vec3 turbidCol = mix(amberBase * 0.96, amberBase * 1.04, ripples * 0.75 + 0.12);
  turbidCol = mix(turbidCol, amberEdge * 0.90, smoothstep(0.56, 0.92, waveB) * 0.22 * (1.0 - effClarity) * (1.0 - waterClear));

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
  clearCol += vec3(0.028, 0.042, 0.052) * softCaustic * smoothstep(0.55, 0.98, effClarity) * (1.0 - waterClear);

  // Tighter neutral bridge inside the bed: reduces white haze while keeping amber->blue transition non-green
  vec3 neutralBridge = vec3(0.815, 0.848, 0.865);
  float tIn  = smoothstep(0.14, 0.52, effClarity);
  float tOut = smoothstep(0.48, 0.86, effClarity);
  vec3 waterCol = mix(turbidCol, neutralBridge, tIn);
  waterCol = mix(waterCol, clearCol, tOut);

  // Smoothly lighten water within its own hue behind active scroll captions (>= 7:1 WCAG vs #14181B)
  vec3 amberCalm = vec3(0.955, 0.855, 0.675);
  vec3 blueCalm  = vec3(0.840, 0.945, 0.975);
  vec3 calmBridge = mix(amberCalm, blueCalm, smoothstep(0.18, 0.82, effClarity));
  waterCol = mix(waterCol, calmBridge, waterClear * 0.96);

  // Clean subtle crevice darkening only deep inside tight channels (reduced gray blur)
  float insideMound = smoothstep(0.08, 0.22, effClarity) * (1.0 - smoothstep(0.82, 0.96, effClarity));
  float gapAO = smoothstep(0.012, -0.002, sdf) * insideMound * (1.0 - waterClear);
  waterCol *= 1.0 - gapAO * 0.26;

  gl_FragColor = vec4(waterCol, 1.0);
}
`;

const SHADOW_VERT = `
precision highp float;
attribute vec2 aPos;
attribute float aEdge;
uniform vec2 uCamCenter;
uniform float uCamZoom;
uniform float uBedSettle;
uniform vec4 uTextClear;
uniform float uTextClearStrength;
varying float vEdge;
varying float vClearFade;
void main() {
  vEdge = aEdge;
  float invSettle = 1.0 - clamp(uBedSettle, 0.0, 1.0);
  vec2 pos = aPos - vec2(0.0, 0.14 * pow(invSettle, 3.0));
  vec2 screenPos = (pos - uCamCenter) * uCamZoom + 0.5;
  float clearFade = 1.0;
  if (uTextClearStrength > 0.005) {
    vec2 rel = (screenPos - uTextClear.xy) / max(vec2(0.001), uTextClear.zw);
    float dist = length(rel);
    if (dist < 1.24) {
      vec2 dir = length(rel) > 0.001 ? normalize(rel) : vec2(-1.0, 0.0);
      screenPos += dir * smoothstep(1.24, 0.20, dist) * 0.42 * uTextClearStrength * uTextClear.zw;
      rel = (screenPos - uTextClear.xy) / max(vec2(0.001), uTextClear.zw);
      dist = length(rel);
    }
    clearFade = mix(1.0, smoothstep(0.94, 1.18, dist), uTextClearStrength);
  }
  vClearFade = clearFade;
  vec2 clip = vec2(screenPos.x * 2.0 - 1.0, 1.0 - screenPos.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const SHADOW_FRAG = `
precision highp float;
varying float vEdge;
varying float vClearFade;
uniform float uBedSettle;
void main() {
  float alpha = smoothstep(1.0, 0.44, vEdge) * 0.52 * smoothstep(0.25, 1.0, uBedSettle) * vClearFade;
  gl_FragColor = vec4(0.055, 0.065, 0.075, alpha);
}
`;

const GRAIN_VERT = `
precision highp float;
attribute vec2 aPos;
attribute vec2 aLocal;
attribute float aEdge;
attribute float aSeed;
attribute float aDepth;
uniform vec2 uCamCenter;
uniform float uCamZoom;
uniform float uBedSettle;
uniform vec4 uTextClear;
uniform float uTextClearStrength;
varying vec2 vUv;
varying vec2 vLocal;
varying float vEdge;
varying float vSeed;
varying float vDepth;
varying float vSettle;
varying float vClearFade;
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
  float clearFade = 1.0;
  if (uTextClearStrength > 0.005) {
    vec2 rel = (screenPos - uTextClear.xy) / max(vec2(0.001), uTextClear.zw);
    float ang = atan(rel.y, rel.x);
    float orgScale = 1.0 + 0.14 * sin(ang * 3.0 + aSeed * 6.28318);
    float dist = length(rel) / orgScale;
    if (dist < 1.28) {
      vec2 dir = length(rel) > 0.001 ? normalize(rel) : vec2(-1.0, 0.0);
      screenPos += dir * smoothstep(1.28, 0.20, dist) * 0.42 * uTextClearStrength * uTextClear.zw;
      rel = (screenPos - uTextClear.xy) / max(vec2(0.001), uTextClear.zw);
      dist = length(rel) / orgScale;
    }
    clearFade = mix(1.0, smoothstep(0.94, 1.18, dist), uTextClearStrength);
  }
  vClearFade = clearFade;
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
varying float vClearFade;
uniform float uAspect;
uniform float uCamZoom;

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

float poreField(vec2 p, float zoomDetail) {
  float p1 = finePore(p, 85.0);
  float p2 = finePore(p + vec2(17.1, 9.4), 185.0);
  float p3 = finePore(p + vec2(5.3, 31.8), 340.0);
  float p4 = zoomDetail > 0.01 ? finePore(p + vec2(29.7, 11.1), 560.0) * zoomDetail : 0.0;
  return clamp(p1 * 0.82 + p2 * 0.66 + p3 * 0.50 + p4 * 0.58, 0.0, 1.0);
}

float surfaceHeight(vec2 p, float zoomDetail, float poreVal) {
  float macroFrac = fbm(p * 42.0);
  float ridge = 1.0 - abs(vnoise(p * 68.0) * 2.0 - 1.0);
  float roughGrit = fbm(p * 125.0);
  float microGrit = vnoise(p * 290.0);
  float rockH = macroFrac * 0.42 + ridge * 0.22 + roughGrit * 0.24 + microGrit * 0.12;
  return rockH - poreVal * (0.42 + 0.34 * zoomDetail);
}

void main() {
  vec2 worldP = vec2(vUv.x * uAspect, vUv.y) + vec2(vSeed * 4.3, vSeed * 6.7);
  float zoomDetail = smoothstep(1.15, 2.6, uCamZoom);

  float r = clamp(vEdge, 0.0, 1.0);
  vec2 baseDir = length(vLocal) > 0.001 ? normalize(vLocal) : vec2(0.0, 0.0);
  float dirWarp = (vnoise(worldP * 38.0) - 0.5) * 0.45;
  vec2 warpedDir = vec2(
    baseDir.x * cos(dirWarp) - baseDir.y * sin(dirWarp),
    baseDir.x * sin(dirWarp) + baseDir.y * cos(dirWarp)
  );
  vec3 domeN = normalize(vec3(warpedDir.x * r * 0.62, warpedDir.y * r * 0.62, sqrt(max(0.12, 1.0 - r * r * 0.48))));

  float eps = 0.0014 / max(1.0, uCamZoom * 0.65);
  float poreC = poreField(worldP, zoomDetail);
  float poreX = poreField(worldP + vec2(eps, 0.0), zoomDetail);
  float poreY = poreField(worldP + vec2(0.0, eps), zoomDetail);

  float hC = surfaceHeight(worldP, zoomDetail, poreC);
  float hX = surfaceHeight(worldP + vec2(eps, 0.0), zoomDetail, poreX);
  float hY = surfaceHeight(worldP + vec2(0.0, eps), zoomDetail, poreY);

  float microGrit = vnoise(worldP * 290.0);
  float roughC = fbm(worldP * 125.0);
  float reliefGain = mix(3.6, 5.2, zoomDetail);

  vec3 N = normalize(domeN + vec3((hC - hX) * reliefGain, (hC - hY) * reliefGain, 0.0));
  N = normalize(N + vec3((microGrit - 0.5) * (0.42 + 0.24 * zoomDetail), (roughC - 0.5) * (0.36 + 0.20 * zoomDetail), 0.0));

  vec3 keyDir = normalize(vec3(-0.48, -0.58, 0.66));
  vec3 fillDir = normalize(vec3(0.55, 0.32, 0.77));
  float diffKey = max(dot(N, keyDir), 0.0);
  float diffFill = max(dot(N, fillDir), 0.0);

  // Uniform deep matte graphite (#14181B core) from top to bottom + subtle edge rim highlight
  float toneVar = 0.86 + fract(vSeed * 17.3) * 0.28;
  vec3 baseDark = vec3(0.052, 0.062, 0.072);
  vec3 midChar  = vec3(0.112, 0.125, 0.138) * toneVar;
  vec3 highChar = vec3(0.205, 0.222, 0.240) * toneVar;

  vec3 col = baseDark + midChar * (0.28 + diffKey * 0.82) + highChar * pow(diffKey, 1.7) * 0.38;
  col += vec3(0.036, 0.042, 0.048) * diffFill * 0.35;

  float edgeRim = smoothstep(0.68, 0.92, r) * (1.0 - smoothstep(0.92, 1.0, r)) * diffKey;
  col += vec3(0.085, 0.095, 0.105) * edgeRim;

  col *= mix(0.76, 1.15, roughC * 0.6 + microGrit * 0.4);
  col *= (1.0 - poreC * (0.68 + 0.14 * zoomDetail));

  // Gentle depth darkening + clean rim AO
  float edgeAO = smoothstep(0.72, 1.0, r);
  col *= (1.0 - edgeAO * 0.42);

  // Far background fringe grains (depth < 0.15): subtle soft edge without washing upper/side grains gray
  float farMask = 1.0 - smoothstep(0.08, 0.22, vDepth);
  vec3 waterFog = mix(vec3(0.56, 0.46, 0.32), vec3(0.42, 0.68, 0.78), smoothstep(0.28, 0.72, vUv.x));
  col = mix(col, mix(col * 1.08, waterFog, 0.22), farMask);
  float alpha = mix(1.0, smoothstep(1.0, 0.74, r) * 0.84, farMask) * smoothstep(0.0, 0.45, vSettle) * vClearFade;
  if (alpha <= 0.005) discard;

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
uniform vec4 uTextClear;
uniform float uTextClearStrength;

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
  vec2 screenPos = (pos - uCamCenter) * uCamZoom + 0.5;
  float impFade = 1.0;
  if (uTextClearStrength > 0.005) {
    vec2 rel = (screenPos - uTextClear.xy) / max(vec2(0.001), uTextClear.zw);
    impFade = mix(1.0, smoothstep(0.88, 1.24, length(rel)), uTextClearStrength);
  }
  vAlpha = aAlpha * impFade;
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
      uTextClear: gl.getUniformLocation(this.waterProg, 'uTextClear'),
      uTextClearStrength: gl.getUniformLocation(this.waterProg, 'uTextClearStrength'),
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
      uTextClear: gl.getUniformLocation(this.shadowProg, 'uTextClear'),
      uTextClearStrength: gl.getUniformLocation(this.shadowProg, 'uTextClearStrength'),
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
      uTextClear: gl.getUniformLocation(this.grainProg, 'uTextClear'),
      uTextClearStrength: gl.getUniformLocation(this.grainProg, 'uTextClearStrength'),
    };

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
      uTextClear: gl.getUniformLocation(this.impProg, 'uTextClear'),
      uTextClearStrength: gl.getUniformLocation(this.impProg, 'uTextClearStrength'),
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

  render(
    timeSec,
    cam = { x: 0.5, y: 0.5, zoom: 1.0 },
    intro = { bedSettle: 1, waterReveal: 1 },
    textClear = { cx: 0.5, cy: 0.5, rx: 0.01, ry: 0.01, strength: 0 }
  ) {
    if (this.mode === 'webgl') {
      this.renderWebGL(timeSec, cam, intro, textClear);
    } else {
      this.renderCanvas2D(cam, intro);
    }
  }

  renderWebGL(
    timeSec,
    cam,
    intro = { bedSettle: 1, waterReveal: 1 },
    textClear = { cx: 0.5, cy: 0.5, rx: 0.01, ry: 0.01, strength: 0 }
  ) {
    if (!this.syncViewport()) return;
    const gl = this.gl;
    const camX = cam.x ?? 0.5;
    const camY = cam.y ?? 0.5;
    const camZ = cam.zoom ?? 1.0;
    const bedSettle = intro?.bedSettle ?? 1.0;
    const waterReveal = intro?.waterReveal ?? 1.0;
    const tcX = textClear?.cx ?? 0.5;
    const tcY = textClear?.cy ?? 0.5;
    const tcRx = textClear?.rx ?? 0.01;
    const tcRy = textClear?.ry ?? 0.01;
    const tcS = textClear?.strength ?? 0.0;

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
    gl.uniform4f(this.waterLocs.uTextClear, tcX, tcY, tcRx, tcRy);
    gl.uniform1f(this.waterLocs.uTextClearStrength, tcS);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(this.waterLocs.aPos);

    // Pass 2: 4 Layers of Contact Shadows + Compact Charcoal Grains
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
        gl.uniform4f(this.shadowLocs.uTextClear, tcX, tcY, tcRx, tcRy);
        gl.uniform1f(this.shadowLocs.uTextClearStrength, tcS);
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
        gl.uniform4f(this.grainLocs.uTextClear, tcX, tcY, tcRx, tcRy);
        gl.uniform1f(this.grainLocs.uTextClearStrength, tcS);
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
      gl.uniform4f(this.impLocs.uTextClear, tcX, tcY, tcRx, tcRy);
      gl.uniform1f(this.impLocs.uTextClearStrength, tcS);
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
      for (const lb of this.layerBuffers) {
        gl.deleteBuffer(lb.grainBuf);
        gl.deleteBuffer(lb.shadowBuf);
      }
    }
  }
}
