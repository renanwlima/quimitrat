/**
 * Quimitrat — Expanding Compact Charcoal Mass Transition Renderer
 * - Expands directly from the compact hero bed as a dense interlocking mass covering the screen
 * - No isolated scattered grains over the blue water, no enlarged grains (<= 90 physical px cap)
 * - 100% opaque pure-photo grains across 3 layers (0.5 / 0.75 / 1.0 ±15%) + 3px contact shadow
 * - Once screen coverage completes, darkens uniformly into #14181B behind "Nossa história"
 */

import {
  ATLAS_AVG_VISIBLE_PX,
  ATLAS_CELL_PX,
  ATLAS_COLS,
  ATLAS_CROP_PX,
  ATLAS_GRAIN_COUNT,
  ATLAS_MAX_VISIBLE_PX,
  ATLAS_ROWS,
  getInstancingApi,
  loadGrainAtlas,
} from './grainAtlas';

const CROP_SCALE_OVER_GRAIN = ATLAS_CROP_PX / ATLAS_AVG_VISIBLE_PX;
const MAX_VISIBLE_RATIO_IN_CROP = ATLAS_MAX_VISIBLE_PX / ATLAS_CROP_PX;
const CROP_FRAC = ATLAS_CROP_PX / ATLAS_CELL_PX;
const INV_COLS = 1.0 / ATLAS_COLS;
const INV_ROWS = 1.0 / ATLAS_ROWS;

const TRANS_QUAD_VERT = `
precision highp float;
attribute vec2 aCorner; // (-1..1, -1..1)
attribute vec4 aInstA;  // x=cx, y=cy, z=ry, w=rot
attribute vec4 aInstB;  // x=cellIdx, y=flipX, z=bright, w=seed
attribute vec4 aInstC;  // x=revealAt, y=pushDirX, z=pushDirY, w=depth

uniform float uAspect;
uniform float uProgress;
uniform vec2 uViewport;
uniform float uIsShadow;

varying vec2 vUv;
varying float vBright;
varying vec2 vClampMin;
varying vec2 vClampMax;

void main() {
  float revealAt = aInstC.x;
  // Hide grains ahead of the advancing organic mass front (zero strays over blue water)
  if (uProgress < revealAt) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  float localT = clamp((uProgress - revealAt) / 0.14, 0.0, 1.0);
  float ease = 1.0 - pow(1.0 - localT, 2.6);

  // Tight surge forward from inside the compact mass behind the front (100% opaque, zero fade)
  vec2 pushOff = vec2(aInstC.y, aInstC.z) * (1.0 - ease);
  vec2 center = aInstA.xy + pushOff;
  if (uIsShadow > 0.5) {
    center += vec2(3.0 / max(1.0, uViewport.x), 3.0 / max(1.0, uViewport.y));
  }

  float quadHalfH = aInstA.z * ${CROP_SCALE_OVER_GRAIN.toFixed(6)};
  float maxQuadHalfWorld = (90.0 / ${MAX_VISIBLE_RATIO_IN_CROP.toFixed(6)}) / max(1.0, 2.0 * uViewport.y);
  quadHalfH = min(quadHalfH, maxQuadHalfWorld);

  float cR = cos(aInstA.w);
  float sR = sin(aInstA.w);
  vec2 localOff = aCorner * quadHalfH;
  vec2 rotOff = vec2(localOff.x * cR - localOff.y * sR, localOff.x * sR + localOff.y * cR);
  vec2 pos = center + vec2(rotOff.x / max(uAspect, 0.5), rotOff.y);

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

  vec2 screenPos = pos;
  vec2 clip = vec2(screenPos.x * 2.0 - 1.0, 1.0 - screenPos.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const TRANS_QUAD_FRAG = `
precision highp float;
uniform sampler2D uAtlas;
uniform float uProgress;
uniform float uIsShadow;

varying vec2 vUv;
varying float vBright;
varying vec2 vClampMin;
varying vec2 vClampMax;

void main() {
  vec4 tex = texture2D(uAtlas, clamp(vUv, vClampMin, vClampMax));
  if (tex.a <= 0.015) discard;

  if (uIsShadow > 0.5) {
    float settleFade = 1.0 - smoothstep(0.74, 0.96, uProgress) * 0.65;
    float sa = tex.a * 0.40 * settleFade;
    if (sa <= 0.004) discard;
    gl_FragColor = vec4(0.03 * sa, 0.04 * sa, 0.05 * sa, sa);
    return;
  }

  // 100% opaque pure photo color (only edge antialiasing from tex.a)
  vec3 rawCol = min(tex.rgb * vBright, vec3(tex.a));

  // Once the mass covers the screen, darken everything uniformly to #14181B
  vec3 targetGraphite = vec3(0.078, 0.094, 0.106) * tex.a;
  float darken = smoothstep(0.72, 0.98, uProgress);
  vec3 col = mix(rawCol, targetGraphite * 0.72 + rawCol * 0.30, darken);

  gl_FragColor = vec4(col, tex.a);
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

function buildTransitionLayers(aspect) {
  const rng = mulberry32(20261130);
  const safeAsp = Math.max(aspect, 0.5);
  const isMobile = safeAsp < 0.9;

  // Same 1 : 2.5 skewed size distribution as hero bed
  const ryMin = isMobile ? 0.0105 : 0.0085;
  const ryMax = isMobile ? 0.0260 : 0.0212;
  const sampleSkewedRy = () => ryMin + Math.pow(rng(), 2.2) * (ryMax - ryMin);

  const packLayer = (cols, rows, depthVal, baseBright) => {
    const grains = [];
    for (let iy = 0; iy < rows; iy++) {
      for (let ix = 0; ix < cols; ix++) {
        const stagger = (iy % 2) * (0.45 / cols);
        const cx = -0.04 + ((ix + 0.12 + rng() * 0.76) / cols + stagger) * 1.08;
        const cy = -0.04 + ((iy + 0.12 + rng() * 0.76) / rows) * 1.08;

        // Organic advancing front: rightward from left compact bed on desktop; downward from upper bed on mobile
        const wave = isMobile
          ? Math.sin(cx * 9.0 + 0.4) * 0.055 + Math.cos(cx * 16.0 - 0.8) * 0.032 + (rng() - 0.5) * 0.035
          : Math.sin(cy * 8.5 + 0.4) * 0.055 + Math.cos(cy * 15.5 - 0.9) * 0.030 + (rng() - 0.5) * 0.032;

        const frontCoord = isMobile ? (cy - 0.24 + wave) / 0.86 : (cx - 0.20 + wave) / 0.90;
        const revealAt = Math.max(0.002, Math.min(0.62, frontCoord * 0.62));
        const pushDirX = isMobile ? (rng() - 0.5) * 0.018 : -0.055 - rng() * 0.025;
        const pushDirY = isMobile ? -0.055 - rng() * 0.025 : (rng() - 0.5) * 0.018;

        grains.push({
          cx,
          cy,
          ry: sampleSkewedRy(),
          rot: rng() * Math.PI * 2,
          cellIdx: Math.floor(rng() * ATLAS_GRAIN_COUNT),
          flipX: rng() < 0.5 ? -1.0 : 1.0,
          bright: baseBright * (0.85 + rng() * 0.30),
          seed: rng(),
          revealAt,
          pushDirX,
          pushDirY,
          depth: depthVal,
        });
      }
    }

    const instances = new Float32Array(grains.length * 12);
    let p = 0;
    for (let i = 0; i < grains.length; i++) {
      const g = grains[i];
      instances[p++] = g.cx;
      instances[p++] = g.cy;
      instances[p++] = g.ry;
      instances[p++] = g.rot;
      instances[p++] = g.cellIdx;
      instances[p++] = g.flipX;
      instances[p++] = g.bright;
      instances[p++] = g.seed;
      instances[p++] = g.revealAt;
      instances[p++] = g.pushDirX;
      instances[p++] = g.pushDirY;
      instances[p++] = g.depth;
    }

    return { depth: depthVal, grains, instances, count: grains.length };
  };

  // 3 dense overlapping layers covering the viewport completely as the mass expands
  return [
    packLayer(isMobile ? 28 : 58, isMobile ? 32 : 34, 0.30, 0.50),
    packLayer(isMobile ? 25 : 52, isMobile ? 29 : 31, 0.65, 0.75),
    packLayer(isMobile ? 22 : 46, isMobile ? 26 : 27, 1.00, 1.00),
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
    this.instApi = null;
    this.ctx2d = null;
    this.destroyed = false;
    this.lastProgress = null;
    this.lastW = 0;
    this.lastH = 0;
    this.layerBuffers = [];

    const gl =
      canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }) ||
      canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });

    if (gl) {
      const instApi = getInstancingApi(gl);
      if (instApi) {
        try {
          this.gl = gl;
          this.instApi = instApi;
          this.initGL();
          this.rebuildMesh(aspect);
          return;
        } catch (err) {
          console.warn('Transition WebGL init failed, switching to 2D fallback:', err);
          this.gl = null;
        }
      }
    }

    this.mode = '2d';
    this.ctx2d = canvas.getContext('2d');
    this.layers = buildTransitionLayers(aspect);
  }

  initGL() {
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    this.quadCornerBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadCornerBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]),
      gl.STATIC_DRAW
    );

    this.grainProg = createProg(gl, TRANS_QUAD_VERT, TRANS_QUAD_FRAG);
    this.grainLocs = {
      aCorner: gl.getAttribLocation(this.grainProg, 'aCorner'),
      aInstA: gl.getAttribLocation(this.grainProg, 'aInstA'),
      aInstB: gl.getAttribLocation(this.grainProg, 'aInstB'),
      aInstC: gl.getAttribLocation(this.grainProg, 'aInstC'),
      uAspect: gl.getUniformLocation(this.grainProg, 'uAspect'),
      uProgress: gl.getUniformLocation(this.grainProg, 'uProgress'),
      uViewport: gl.getUniformLocation(this.grainProg, 'uViewport'),
      uIsShadow: gl.getUniformLocation(this.grainProg, 'uIsShadow'),
      uAtlas: gl.getUniformLocation(this.grainProg, 'uAtlas'),
    };

    this.atlas = loadGrainAtlas(gl, () => {
      if (!this.destroyed && this.lastProgress !== null) {
        this.render(this.lastProgress);
      }
    });
  }

  rebuildMesh(aspect) {
    this.aspect = Math.max(0.5, aspect);
    this.layers = buildTransitionLayers(this.aspect);
    if (this.mode !== 'webgl' || !this.gl) return;

    const gl = this.gl;
    for (const lb of this.layerBuffers) {
      if (lb.instBuf) gl.deleteBuffer(lb.instBuf);
    }

    this.layerBuffers = this.layers.map((layer) => {
      const instBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.bufferData(gl.ARRAY_BUFFER, layer.instances, gl.STATIC_DRAW);
      return { depth: layer.depth, instBuf, count: layer.count };
    });
  }

  render(progress) {
    const p = Math.max(0, Math.min(1, progress));
    this.lastProgress = p;

    if (this.mode === 'webgl' && this.gl) {
      const gl = this.gl;
      const inst = this.instApi;
      const w = this.canvas.width;
      const h = this.canvas.height;
      if (w === 0 || h === 0) return;
      if (w !== this.lastW || h !== this.lastH) {
        gl.viewport(0, 0, w, h);
        this.lastW = w;
        this.lastH = h;
      }

      // Smoothly solidify backing toward #14181B right as the mass covers the screen (zero premature dark veil)
      const tBack = Math.max(0, Math.min(1, (p - 0.64) / 0.16));
      const backAlpha = tBack * tBack * (3 - 2 * tBack);
      gl.clearColor(0.078 * backAlpha, 0.094 * backAlpha, 0.106 * backAlpha, backAlpha);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (p <= 0.002) return;
      if (!this.atlas || !this.atlas.isReady()) return;

      const FSIZE = 4;
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.grainProg);
      this.atlas.bind(0);
      gl.uniform1i(this.grainLocs.uAtlas, 0);
      gl.uniform1f(this.grainLocs.uAspect, this.aspect);
      gl.uniform1f(this.grainLocs.uProgress, p);
      gl.uniform2f(this.grainLocs.uViewport, w, h);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadCornerBuf);
      gl.enableVertexAttribArray(this.grainLocs.aCorner);
      gl.vertexAttribPointer(this.grainLocs.aCorner, 2, gl.FLOAT, false, 2 * FSIZE, 0);

      gl.enableVertexAttribArray(this.grainLocs.aInstA);
      gl.enableVertexAttribArray(this.grainLocs.aInstB);
      gl.enableVertexAttribArray(this.grainLocs.aInstC);
      inst.vertexAttribDivisor(this.grainLocs.aCorner, 0);
      inst.vertexAttribDivisor(this.grainLocs.aInstA, 1);
      inst.vertexAttribDivisor(this.grainLocs.aInstB, 1);
      inst.vertexAttribDivisor(this.grainLocs.aInstC, 1);

      for (let i = 0; i < this.layerBuffers.length; i++) {
        const lb = this.layerBuffers[i];
        if (lb.count === 0) continue;

        gl.bindBuffer(gl.ARRAY_BUFFER, lb.instBuf);
        gl.vertexAttribPointer(this.grainLocs.aInstA, 4, gl.FLOAT, false, 12 * FSIZE, 0);
        gl.vertexAttribPointer(this.grainLocs.aInstB, 4, gl.FLOAT, false, 12 * FSIZE, 4 * FSIZE);
        gl.vertexAttribPointer(this.grainLocs.aInstC, 4, gl.FLOAT, false, 12 * FSIZE, 8 * FSIZE);

        if (lb.depth > 0.40) {
          gl.uniform1f(this.grainLocs.uIsShadow, 1.0);
          inst.drawArraysInstanced(gl.TRIANGLES, 0, 6, lb.count);
        }

        gl.uniform1f(this.grainLocs.uIsShadow, 0.0);
        inst.drawArraysInstanced(gl.TRIANGLES, 0, 6, lb.count);
      }

      inst.vertexAttribDivisor(this.grainLocs.aInstA, 0);
      inst.vertexAttribDivisor(this.grainLocs.aInstB, 0);
      inst.vertexAttribDivisor(this.grainLocs.aInstC, 0);
      gl.disableVertexAttribArray(this.grainLocs.aCorner);
      gl.disableVertexAttribArray(this.grainLocs.aInstA);
      gl.disableVertexAttribArray(this.grainLocs.aInstB);
      gl.disableVertexAttribArray(this.grainLocs.aInstC);
      return;
    }

    // Canvas 2D fallback only if WebGL is unavailable
    const ctx = this.ctx2d;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (!ctx || w === 0 || h === 0) return;
    ctx.clearRect(0, 0, w, h);
    if (p <= 0.002) return;

    const tBack = Math.max(0, Math.min(1, (p - 0.64) / 0.16));
    const backAlpha = tBack * tBack * (3 - 2 * tBack);
    if (backAlpha > 0.01) {
      ctx.fillStyle = `rgba(20, 24, 27, ${backAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    for (const layer of this.layers) {
      for (const g of layer.grains) {
        if (p < g.revealAt) continue;
        ctx.beginPath();
        ctx.arc(g.cx * w, g.cy * h, Math.max(1.5, g.ry * h), 0, Math.PI * 2);
        ctx.fillStyle = '#1A1F23';
        ctx.fill();
      }
    }
  }

  destroy() {
    this.destroyed = true;
    if (this.mode === 'webgl' && this.gl) {
      const gl = this.gl;
      if (this.grainProg) gl.deleteProgram(this.grainProg);
      if (this.quadCornerBuf) gl.deleteBuffer(this.quadCornerBuf);
      if (this.atlas) this.atlas.destroy();
      for (const lb of this.layerBuffers) {
        if (lb.instBuf) gl.deleteBuffer(lb.instBuf);
      }
    }
  }
}
