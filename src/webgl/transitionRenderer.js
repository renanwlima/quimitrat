/**
 * Quimitrat — Atlas-Sprite WebGL Charcoal Transition Renderer
 * - Renders overlapping camera-facing instanced quads sampling /provisorio/atlas-graos-v3.png
 * - Pure photo color, fixed per-grain cell (0..18), rotation, mirror flip, scale & brightness (0.85..1.10)
 * - Soft offset drop shadow under each grain, premultiplied alpha, depth-ordered layers
 * - Enforces hard <= 90 physical pixel cap on the longest side; covers screen via dense overlapping accumulation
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
attribute vec4 aInstC;  // x=delay, y=fall, z=depth, w=unused

uniform float uAspect;
uniform float uProgress;
uniform float uViewportH;
uniform float uIsShadow;

varying vec2 vUv;
varying vec2 vPos;
varying float vBright;
varying float vAlphaGate;
varying vec2 vClampMin;
varying vec2 vClampMax;
varying vec2 vCropSpan;

void main() {
  float delay = aInstC.x;
  float fall = aInstC.y;
  float depth = aInstC.z;
  float seed = aInstB.w;

  float gp = clamp((uProgress - delay) / max(0.25, 1.0 - delay * 0.85), 0.0, 1.0);
  float ease = 1.0 - pow(1.0 - gp, 2.7);
  float spin = (fract(seed * 23.1) - 0.5) * 1.15 * (1.0 - ease);
  float rot = aInstA.w + spin;

  // Enter simultaneously from top (-Y) and both outer sides (+/-X)
  float sidePush = clamp((aInstA.x - 0.5) * 2.0, -1.0, 1.0);
  float lateralIn = (sidePush * (0.28 + fract(seed * 13.7) * 0.24) + (fract(seed * 19.7) - 0.5) * 0.14) * (1.0 - ease);
  vec2 center = aInstA.xy + vec2(lateralIn, -fall * (1.0 - ease));
  if (uIsShadow > 0.5) {
    center += vec2(0.0032 / max(uAspect, 0.5), 0.0046);
  }

  // Quad sized to visible grain (~68px in 104px crop), hard-capped <= 90 physical px
  float quadHalfH = aInstA.z * ${CROP_SCALE_OVER_GRAIN.toFixed(6)};
  float maxQuadHalfWorld = (90.0 / ${MAX_VISIBLE_RATIO_IN_CROP.toFixed(6)}) / max(1.0, 2.0 * uViewportH);
  quadHalfH = min(quadHalfH, maxQuadHalfWorld);

  float cR = cos(rot);
  float sR = sin(rot);
  vec2 localOff = aCorner * (uIsShadow > 0.5 ? quadHalfH * 1.08 : quadHalfH);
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
  vPos = pos;
  vClampMin = centerUv - halfCrop + vec2(0.0005, 0.0012);
  vClampMax = centerUv + halfCrop - vec2(0.0005, 0.0012);
  vCropSpan = halfCrop * 2.0;
  vBright = aInstB.z;

  float depthShade = mix(0.70, 1.0, depth);
  vAlphaGate = smoothstep(0.0, 0.26, gp) * (uIsShadow > 0.5 ? smoothstep(0.08, 0.40, gp) : depthShade);

  vec2 clip = vec2(pos.x * 2.0 - 1.0, 1.0 - pos.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
}
`;

const TRANS_QUAD_FRAG = `
precision highp float;
uniform sampler2D uAtlas;
uniform float uProgress;
uniform float uIsShadow;

varying vec2 vUv;
varying vec2 vPos;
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
    float settleFade = 1.0 - smoothstep(0.65, 0.98, uProgress) * 0.55;
    float sa = a * 0.34 * vAlphaGate * settleFade;
    if (sa <= 0.004) discard;
    gl_FragColor = vec4(0.03 * sa, 0.04 * sa, 0.05 * sa, sa);
    return;
  }

  vec4 tex = texture2D(uAtlas, clamp(vUv, vClampMin, vClampMax));
  if (tex.a <= 0.015) discard;

  float alpha = tex.a * vAlphaGate;
  // Pure photo color with fixed per-grain brightness (0.85..1.10)
  vec3 rawCol = min(tex.rgb * vBright, vec3(tex.a));

  // Gradually settle into discreet dark graphite texture behind "Nossa história" (#14181B)
  vec3 targetGraphite = vec3(0.078, 0.094, 0.106) * tex.a;
  float darken = smoothstep(0.45, 0.96, uProgress);
  vec3 col = mix(rawCol, targetGraphite * 0.68 + rawCol * 0.36, darken);

  float bottomMeet = smoothstep(0.86, 1.0, vPos.y) * smoothstep(0.84, 1.0, uProgress);
  col = mix(col, targetGraphite, bottomMeet);

  gl_FragColor = vec4(col * vAlphaGate, alpha);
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

        const delay = Math.max(
          0,
          Math.min(0.46, (1.04 - cy) * 0.38 + (rng() - 0.5) * jitterAmt)
        );
        const fall = 0.22 + rng() * 0.34 + (1.0 - Math.min(1, Math.max(0, cy))) * 0.18;

        grains.push({
          cx,
          cy,
          ry,
          rot: rng() * Math.PI * 2,
          cellIdx: Math.floor(rng() * ATLAS_GRAIN_COUNT),
          flipX: rng() < 0.5 ? -1.0 : 1.0,
          bright: 0.85 + rng() * 0.25,
          seed: rng(),
          delay,
          fall,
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
      instances[p++] = g.delay;
      instances[p++] = g.fall;
      instances[p++] = g.depth;
      instances[p++] = 0.0;
    }

    return { depth: depthVal, grains, instances, count: grains.length };
  };

  // Dense overlapping accumulation using same-size grains (4 staggered layers)
  const colsBase = isMobile ? 24 : 50;
  const rowsBase = isMobile ? 30 : 28;
  return [
    packLayer(colsBase + 6, rowsBase + 4, 0.22, 0.22, 0.90),
    packLayer(colsBase + 2, rowsBase + 2, 0.48, 0.22, 0.96),
    packLayer(colsBase, rowsBase, 0.74, 0.24, 1.0),
    packLayer(colsBase - 4, rowsBase - 2, 1.0, 0.24, 1.02),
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
      uViewportH: gl.getUniformLocation(this.grainProg, 'uViewportH'),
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

      // Uniform gradual backdrop darkening toward #14181B right alongside grain accumulation
      const tBack = Math.max(0, Math.min(1, (p - 0.08) / 0.80));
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
      gl.uniform1f(this.grainLocs.uViewportH, h);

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

        if (lb.depth > 0.30) {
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
        ctx.arc(g.cx * w, (g.cy + dy) * h, Math.max(1.5, g.ry * h), 0, Math.PI * 2);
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
