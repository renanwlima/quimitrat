/**
 * Quimitrat — WebGL Activated Carbon Filtration Renderer (with Canvas 2D fallback)
 *
 * - Light #EEF1F2 initial clear color (no black flash on load)
 * - Water: warm light-amber turbid inlet -> smooth transition in bed -> nearly colorless pale light-blue outlet with subtle low-contrast caustics (no bright lightning veins)
 * - Grains: smooth domed rough matte charcoal surface + fine dark micropores + contact shadows between granules (no flat low-poly facets)
 * - Impurities: crisp irregular solid brown flecks (no cross shapes, no checker pattern), adhering visibly on inlet grain surfaces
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
uniform vec2 uBedRange;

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
  vec2 uv = vUv;
  vec4 field = texture2D(uFlowMap, uv);
  vec2 flow = vec2((field.r - 0.25) / 0.38, (field.g - 0.5) / 0.38);
  float sdf = (field.b - 0.35) / 8.0;

  // Gradual clarification inside the carbon column
  float softFront = (noise(vec2(uv.y * 9.0, 2.3)) - 0.5) * 0.025;
  float clarity = smoothstep(uBedRange.x + 0.01 + softFront, uBedRange.y - 0.02 + softFront, uv.x);
  clarity = smoothstep(0.0, 1.0, clarity);

  // Flow-advected organic current & gentle turbidity wisps
  vec2 p = vec2(uv.x * uAspect, uv.y);
  vec2 adv = p - flow * uTime * 0.19;
  float waveA = fbm(adv * vec2(2.3, 6.2) + vec2(0.0, uTime * 0.04));
  float waveB = fbm(adv * vec2(4.4, 11.0) - flow * uTime * 0.14);
  float ripples = waveA * 0.6 + waveB * 0.4;

  // Light warm amber turbid water (inlet) — not dark muddy olive
  vec3 amberBase  = vec3(0.83, 0.72, 0.49);
  vec3 amberLight = vec3(0.90, 0.81, 0.60);
  vec3 amberSilt  = vec3(0.75, 0.62, 0.38);
  vec3 turbidCol  = mix(amberBase, amberLight, ripples);
  turbidCol = mix(turbidCol, amberSilt, smoothstep(0.55, 0.92, waveB) * 0.32 * (1.0 - clarity));

  // Nearly colorless, very pale clear light-blue treated water (outlet)
  vec3 clearBase  = vec3(0.89, 0.94, 0.96);
  vec3 clearPale  = vec3(0.94, 0.97, 0.99);
  // Subtle low-contrast soft caustic shimmer (NO sharp bright veins / lightning streaks)
  float softCaustic = fbm(p * vec2(3.1, 4.8) + vec2(-uTime * 0.13, uTime * 0.07));
  vec3 clearCol = mix(clearBase, clearPale, ripples * 0.65 + 0.25);
  clearCol += vec3(0.032, 0.038, 0.042) * smoothstep(0.45, 0.85, softCaustic);

  vec3 waterCol = mix(turbidCol, clearCol, clarity);

  // Gentle depth darkening inside tight interstitial gaps between carbon granules
  float bedZone = smoothstep(uBedRange.x - 0.02, uBedRange.x + 0.015, uv.x) *
                  (1.0 - smoothstep(uBedRange.y - 0.015, uBedRange.y + 0.02, uv.x));
  float gapAO = smoothstep(0.024, -0.005, sdf) * bedZone;
  waterCol *= 1.0 - gapAO * 0.42;

  // Very subtle bottom shading across the cross section
  waterCol *= mix(1.01, 0.93, smoothstep(0.1, 0.95, uv.y));

  gl_FragColor = vec4(waterCol, 1.0);
}
`;

const SHADOW_VERT = `
attribute vec2 aPos;
attribute float aEdge;
varying float vEdge;
void main() {
  vEdge = aEdge;
  vec2 clip = vec2(aPos.x * 2.0 - 1.0, 1.0 - aPos.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const SHADOW_FRAG = `
precision mediump float;
varying float vEdge;
void main() {
  float alpha = smoothstep(1.0, 0.15, vEdge) * 0.58;
  gl_FragColor = vec4(0.03, 0.035, 0.04, alpha);
}
`;

const GRAIN_VERT = `
attribute vec2 aPos;
attribute vec2 aLocal;
attribute float aEdge;
attribute float aSeed;
attribute float aDepth;
varying vec2 vUv;
varying vec2 vLocal;
varying float vEdge;
varying float vSeed;
varying float vDepth;
void main() {
  vUv = aPos;
  vLocal = aLocal;
  vEdge = aEdge;
  vSeed = aSeed;
  vDepth = aDepth;
  vec2 clip = vec2(aPos.x * 2.0 - 1.0, 1.0 - aPos.y * 2.0);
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
uniform float uAspect;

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

// Stochastic fine dark micropores (activated carbon surface pitting)
float finePore(vec2 p, float scale) {
  vec2 q = p * scale;
  vec2 cell = floor(q);
  vec2 f = fract(q);
  float h1 = hash21(cell + 19.3);
  float h2 = hash21(cell + 83.7);
  if (h1 < 0.42) return 0.0;
  vec2 center = vec2(0.24 + h2 * 0.52, 0.24 + fract(h1 * 9.7) * 0.52);
  float d = length((f - center) / vec2(0.82 + h2 * 0.36, 1.12 - h2 * 0.3));
  float rad = 0.13 + fract(h1 * 23.1) * 0.19;
  return smoothstep(rad, rad * 0.15, d);
}

void main() {
  vec2 worldP = vec2(vUv.x * uAspect, vUv.y) + vec2(vSeed * 4.3, vSeed * 6.7);

  // Continuous domed macro normal perturbed strongly by matte charcoal bump roughness (NO flat low-poly facets)
  float r = clamp(vEdge, 0.0, 1.0);
  vec2 radialDir = length(vLocal) > 0.001 ? normalize(vLocal) : vec2(0.0, 0.0);
  vec3 domeN = normalize(vec3(radialDir.x * r * 0.88, radialDir.y * r * 0.88, sqrt(max(0.08, 1.0 - r * r * 0.72))));

  float eps = 0.0016;
  float bumpC = fbm(worldP * 115.0);
  float bumpX = fbm((worldP + vec2(eps, 0.0)) * 115.0);
  float bumpY = fbm((worldP + vec2(0.0, eps)) * 115.0);
  float microGrit = vnoise(worldP * 290.0);

  vec3 N = normalize(domeN + vec3((bumpC - bumpX) * 4.2, (bumpC - bumpY) * 4.2, 0.0));
  N = normalize(N + vec3((microGrit - 0.5) * 0.42, (bumpC - 0.5) * 0.36, 0.0));

  // Fine multi-scale dark activated carbon micropores
  float p1 = finePore(worldP, 95.0);
  float p2 = finePore(worldP + vec2(17.1, 9.4), 195.0);
  float p3 = finePore(worldP + vec2(5.3, 31.8), 320.0);
  float poreMask = clamp(p1 * 0.85 + p2 * 0.65 + p3 * 0.45, 0.0, 1.0);

  // Soft diffused top-left overhead light + mild bounce
  vec3 keyDir = normalize(vec3(-0.48, -0.58, 0.66));
  vec3 fillDir = normalize(vec3(0.55, 0.32, 0.77));
  float diffKey = max(dot(N, keyDir), 0.0);
  float diffFill = max(dot(N, fillDir), 0.0);

  // Matte porous charcoal graphite (#090A0C to #292E34)
  float toneVar = 0.86 + fract(vSeed * 17.3) * 0.28;
  vec3 baseDark = vec3(0.036, 0.040, 0.046);
  vec3 midChar  = vec3(0.11, 0.12, 0.132) * toneVar;
  vec3 highChar = vec3(0.19, 0.205, 0.222) * toneVar;

  vec3 col = baseDark + midChar * (0.25 + diffKey * 0.78) + highChar * pow(diffKey, 1.8) * 0.34;
  col += vec3(0.035, 0.04, 0.046) * diffFill * 0.35;

  // Rough matte texture contrast + carved dark micropores
  col *= mix(0.76, 1.14, bumpC * 0.6 + microGrit * 0.4);
  col *= (1.0 - poreMask * 0.74);

  // Soft depth darkening on recessed layers + perimeter contact AO
  float depthShade = mix(0.48, 1.04, vDepth);
  float edgeAO = smoothstep(0.68, 1.0, r);
  col *= depthShade * (1.0 - edgeAO * 0.5);

  gl_FragColor = vec4(col, 1.0);
}
`;

const IMPURITY_VERT = `
attribute vec2 aLocal;
attribute vec2 aCenter;
attribute vec2 aSizeRot;   // x: radius, y: angle
attribute vec4 aProps;     // x: aspect, y: shapeSeed, z: tone, w: stateNorm
attribute float aAlpha;

varying vec2 vLocal;
varying vec4 vProps;
varying float vAlpha;
uniform float uAspect;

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

  vec2 clip = vec2(pos.x * 2.0 - 1.0, 1.0 - pos.y * 2.0);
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

  // Crisp irregular organic fleck strictly contained within the quad (NO crosses, NO checker pattern)
  float ang = atan(vLocal.y, vLocal.x);
  float lobe = 1.0
    + 0.16 * cos(ang * 2.0 + seed * 1.9)
    + 0.12 * sin(ang * 3.0 - seed * 3.1)
    + 0.08 * cos(ang * 4.0 + seed * 5.7);

  // Max lobe ~1.36 * 0.60 = 0.816 < 1.0 so corners never clip into crosses
  float dist = length(vLocal) / (0.60 * lobe);
  if (dist > 1.0) discard;

  float edgeSharp = smoothstep(1.0, 0.72, dist);

  // Solid natural brown sediment tones (dark umber -> warm roasted brown -> light silt brown)
  vec3 umber = vec3(0.24, 0.14, 0.07);
  vec3 brown = vec3(0.42, 0.25, 0.12);
  vec3 warmBrown = vec3(0.56, 0.36, 0.18);
  vec3 col = tone < 0.5
    ? mix(umber, brown, tone * 2.0)
    : mix(brown, warmBrown, (tone - 0.5) * 2.0);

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
      uBedRange: gl.getUniformLocation(this.waterProg, 'uBedRange'),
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
    };

    this.grainProg = createProgram(gl, GRAIN_VERT, GRAIN_FRAG);
    this.grainLocs = {
      aPos: gl.getAttribLocation(this.grainProg, 'aPos'),
      aLocal: gl.getAttribLocation(this.grainProg, 'aLocal'),
      aEdge: gl.getAttribLocation(this.grainProg, 'aEdge'),
      aSeed: gl.getAttribLocation(this.grainProg, 'aSeed'),
      aDepth: gl.getAttribLocation(this.grainProg, 'aDepth'),
      uAspect: gl.getUniformLocation(this.grainProg, 'uAspect'),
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

  render(timeSec) {
    if (this.mode === 'webgl') {
      this.renderWebGL(timeSec);
    } else {
      this.renderCanvas2D(timeSec);
    }
  }

  renderWebGL(timeSec) {
    if (!this.syncViewport()) return;
    const gl = this.gl;

    gl.clearColor(0.933, 0.945, 0.949, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Pass 1: Flowing Water Background
    gl.useProgram(this.waterProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.waterQuadBuf);
    gl.enableVertexAttribArray(this.waterLocs.aPos);
    gl.vertexAttribPointer(this.waterLocs.aPos, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.flowTex);
    gl.uniform1i(this.waterLocs.uFlowMap, 0);
    gl.uniform1f(this.waterLocs.uTime, timeSec);
    gl.uniform1f(this.waterLocs.uAspect, this.bed.aspect);
    gl.uniform2f(this.waterLocs.uBedRange, this.bed.bedStart, this.bed.bedEnd);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(this.waterLocs.aPos);

    // Pass 2: 3 Depth Layers of Contact Shadows + Compact Matte Carbon Granules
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
        gl.drawArrays(gl.TRIANGLES, 0, lb.grainCount);

        gl.disableVertexAttribArray(this.grainLocs.aPos);
        gl.disableVertexAttribArray(this.grainLocs.aLocal);
        gl.disableVertexAttribArray(this.grainLocs.aEdge);
        gl.disableVertexAttribArray(this.grainLocs.aSeed);
        gl.disableVertexAttribArray(this.grainLocs.aDepth);
      }
    }

    // Pass 3: Stateful Impurity Particles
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
      const alpha = imp.opacity[i];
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
      gl.drawArrays(gl.TRIANGLES, 0, vertCount);

      gl.disableVertexAttribArray(this.impLocs.aLocal);
      gl.disableVertexAttribArray(this.impLocs.aCenter);
      gl.disableVertexAttribArray(this.impLocs.aSizeRot);
      gl.disableVertexAttribArray(this.impLocs.aProps);
      gl.disableVertexAttribArray(this.impLocs.aAlpha);
    }
  }

  renderCanvas2D(timeSec) {
    const ctx = this.ctx2d;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!ctx || w === 0 || h === 0) return;

    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0.0, '#E3C992');
    grad.addColorStop(this.bed.bedStart, '#DFC388');
    grad.addColorStop(0.5, '#C8D8DA');
    grad.addColorStop(this.bed.bedEnd, '#E4F0F5');
    grad.addColorStop(1.0, '#EDF5F9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let li = 0; li < this.bed.layers.length; li++) {
      const layer = this.bed.layers[li];
      const baseTone = li === 0 ? '#111417' : li === 1 ? '#1B1F24' : '#252A30';
      for (const g of layer.grains) {
        ctx.beginPath();
        g.outer.forEach(([px, py], idx) => {
          const x = px * w + 3;
          const y = py * h + 4;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.fill();

        ctx.beginPath();
        g.outer.forEach(([px, py], idx) => {
          if (idx === 0) ctx.moveTo(px * w, py * h);
          else ctx.lineTo(px * w, py * h);
        });
        ctx.closePath();
        ctx.fillStyle = baseTone;
        ctx.fill();
      }
    }

    const imp = this.impurities;
    for (let i = 0; i < imp.count; i++) {
      const a = imp.opacity[i];
      if (a <= 0.01) continue;
      const cx = imp.x[i] * w;
      const cy = imp.y[i] * h;
      const r = imp.size[i] * h;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(imp.angle[i]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(92, 54, 26, ${a.toFixed(2)})`;
      ctx.fill();
      ctx.restore();
    }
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
