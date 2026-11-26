/**
 * Quimitrat — Macro Product 3D WebGL Showcase for Linhas (Granulado, Pó, Pellet)
 * - Continuous studio cyclorama background (NO horizon line)
 * - Macro framing (~80% viewport width across all 3 formats, zero edge clipping even during drop)
 * - Solid multi-layer dense heaps with ground contact shadow anchored directly to base
 * - Dark graphite material (not pure black) with lateral key light, fill, rim contour & pores
 * - Pellet includes 4-ring beveled shoulders, slightly irregular broken ends, and extrusion streaks
 */

const STUDIO_VERT = `
precision highp float;
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  vUv.y = 1.0 - vUv.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const STUDIO_FRAG = `
precision highp float;
varying vec2 vUv;
uniform float uAspect;
uniform vec2 uCursor;
void main() {
  // Continuous soft studio cyclorama (no horizon line)
  vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);
  vec2 keyPos = vec2(-0.38 + uCursor.x * 0.06, -0.32 + uCursor.y * 0.04);
  float dKey = length(p - keyPos);
  float vig = length(p * vec2(0.76, 1.0));

  vec3 studioHi  = vec3(0.968, 0.980, 0.988);
  vec3 studioMid = vec3(0.920, 0.941, 0.953);
  vec3 studioLow = vec3(0.858, 0.888, 0.906);

  vec3 col = mix(studioHi, studioMid, smoothstep(0.16, 0.96, dKey));
  col = mix(col, studioLow, smoothstep(0.46, 1.18, vig) * 0.65);

  // Soft studio ground shadow united directly with the base of the 3D pile
  vec2 floorP = vec2((vUv.x - 0.52) * uAspect, (vUv.y - 0.69) * 3.15);
  float amb = exp(-dot(floorP, floorP) * 2.15);
  col *= 1.0 - amb * 0.22;

  gl_FragColor = vec4(col, 1.0);
}
`;

const SHADOW_3D_VERT = `
precision highp float;
attribute vec3 aRestCenter;
attribute vec3 aLocal;
attribute vec3 aAnim; // x=delay, y=fallHeight, z=seed
uniform float uAspect;
uniform float uYaw;
uniform float uPitch;
uniform float uAnimT;
uniform float uMode; // 0=rest, 1=in, -1=out
uniform float uKind; // 0=granulado, 1=po, 2=pellet
varying vec2 vUv;
varying float vAlpha;

vec2 projectPoint(vec3 wPos, float cY, float sY, float cP, float sP, float asp) {
  float x1 = wPos.x * cY - wPos.z * sY;
  float z1 = wPos.x * sY + wPos.z * cY;
  float y2 = wPos.y * cP - z1 * sP;
  float z2 = wPos.y * sP + z1 * cP;
  float camDist = 1.98;
  float fov = 2.45;
  float pz = max(0.35, camDist - z2);
  float sx = (x1 * fov) / (pz * asp);
  float sy = (y2 * fov) / pz - 0.17;
  return vec2(sx, sy);
}

void main() {
  float delay = aAnim.x;
  float seed = aAnim.z;
  float t = clamp((uAnimT - delay * 0.55) / max(0.25, 1.0 - delay * 0.55), 0.0, 1.0);
  float alpha = 1.0;
  vec3 center = aRestCenter;

  if (uMode > 0.5) {
    float ease = 1.0 - pow(1.0 - t, 3.0);
    alpha = clamp(t * 2.8, 0.0, 1.0) * (0.45 + 0.55 * ease);
  } else if (uMode < -0.5) {
    float outP = clamp(uAnimT * 1.25, 0.0, 1.0);
    alpha = 1.0 - outP;
    center.x += (fract(seed * 19.3) - 0.5) * 0.18 * outP;
    center.z += (fract(seed * 31.7) - 0.5) * 0.18 * outP;
  }

  float scaleMul = uKind > 0.5 && uKind < 1.5 ? (0.45 + 0.55 * clamp(uAnimT, 0.0, 1.0)) : 1.0;
  vec3 floorPos = vec3(center.x + aLocal.x * scaleMul + 0.018, 0.001, center.z + aLocal.z * scaleMul + 0.018);

  float cY = cos(uYaw);
  float sY = sin(uYaw);
  float cP = cos(uPitch);
  float sP = sin(uPitch);
  vec2 clip = projectPoint(floorPos, cY, sY, cP, sP, uAspect);

  vUv = aLocal.xz;
  vAlpha = alpha;
  gl_Position = vec4(clip, 0.92, 1.0);
}
`;

const SHADOW_3D_FRAG = `
precision highp float;
varying vec2 vUv;
varying float vAlpha;
void main() {
  float d = length(vUv) / max(0.001, 0.095);
  float a = smoothstep(1.0, 0.12, d) * 0.28 * vAlpha;
  if (a <= 0.004) discard;
  gl_FragColor = vec4(0.055, 0.070, 0.085, a);
}
`;

const MESH_3D_VERT = `
precision highp float;
attribute vec3 aRestCenter;
attribute vec3 aLocalPos;
attribute vec3 aNormal;
attribute vec3 aAnim; // x=delay, y=fallHeight, z=seed
attribute float aEdge;
uniform float uAspect;
uniform float uYaw;
uniform float uPitch;
uniform float uAnimT;
uniform float uMode; // 0=rest, 1=in, -1=out
uniform float uKind; // 0=granulado, 1=po, 2=pellet
varying vec3 vObjPos;
varying vec3 vWorldNormal;
varying float vSeed;
varying float vEdge;
varying float vAlpha;
varying float vHeight;
varying float vRadial;

void main() {
  float delay = aAnim.x;
  float fallH = aAnim.y;
  float seed = aAnim.z;

  vec3 local = aLocalPos;
  vec3 norm = aNormal;
  vec3 center = aRestCenter;
  float alpha = 1.0;

  if (uMode > 0.5) {
    float t = clamp((uAnimT - delay * 0.52) / max(0.26, 1.0 - delay * 0.52), 0.0, 1.0);
    float ease = 1.0 - pow(1.0 - t, 3.0);
    alpha = clamp(t * 3.0, 0.0, 1.0);

    if (uKind < 0.5) {
      // Granulado: fall inside frame + damped subtle bounce
      float bounce = t > 0.44
        ? abs(sin((t - 0.44) * 6.5)) * exp(-(t - 0.44) * 5.2) * 0.075 * (0.7 + fract(seed * 11.7) * 0.6)
        : 0.0;
      center.y += fallH * (1.0 - ease) + bounce;
      float rot = (fract(seed * 17.3) - 0.5) * 1.15 * (1.0 - ease);
      float cR = cos(rot);
      float sR = sin(rot);
      local.xy = vec2(local.x * cR - local.y * sR, local.x * sR + local.y * cR);
      norm.xy  = vec2(norm.x * cR - norm.y * sR, norm.x * sR + norm.y * cR);
    } else if (uKind < 1.5) {
      // Pó: vertical pour + cone growth from base
      if (fallH > 0.5) {
        float streamT = fract(uAnimT * 1.65 + seed);
        center.y = mix(0.62, 0.24, streamT);
        center.x *= (0.3 + streamT * 0.7);
        center.z *= (0.3 + streamT * 0.7);
        alpha = (1.0 - smoothstep(0.55, 0.92, uAnimT)) * 0.75;
      } else {
        center.y *= ease;
        local.y *= ease;
      }
    } else {
      // Pellet: cylinders falling inside frame with tumble rotation settling into heap
      center.y += fallH * (1.0 - ease);
      float spin = (fract(seed * 29.1) - 0.5) * 2.8 * (1.0 - ease);
      float cS = cos(spin);
      float sS = sin(spin);
      local.xy = vec2(local.x * cS - local.y * sS, local.x * sS + local.y * cS);
      norm.xy  = vec2(norm.x * cS - norm.y * sS, norm.x * sS + norm.y * cS);
    }
  } else if (uMode < -0.5) {
    float outP = clamp(uAnimT * 1.35, 0.0, 1.0);
    alpha = 1.0 - outP;
    center.x += (fract(seed * 19.3) - 0.5) * 0.24 * outP;
    center.z += (fract(seed * 31.7) - 0.5) * 0.24 * outP;
    center.y -= pow(outP, 1.6) * 0.28;
    if (uKind > 0.5 && uKind < 1.5 && fallH > 0.5) alpha = 0.0;
  } else {
    if (uKind > 0.5 && uKind < 1.5 && fallH > 0.5) alpha = 0.0;
  }

  vec3 wPos = center + local;
  float cY = cos(uYaw);
  float sY = sin(uYaw);
  float cP = cos(uPitch);
  float sP = sin(uPitch);

  float x1 = wPos.x * cY - wPos.z * sY;
  float z1 = wPos.x * sY + wPos.z * cY;
  float y2 = wPos.y * cP - z1 * sP;
  float z2 = wPos.y * sP + z1 * cP;

  float nx1 = norm.x * cY - norm.z * sY;
  float nz1 = norm.x * sY + norm.z * cY;
  float ny2 = norm.y * cP - nz1 * sP;
  float nz2 = norm.y * sP + nz1 * cP;

  float camDist = 1.98;
  float fov = 2.45;
  float pz = max(0.35, camDist - z2);
  float sx = (x1 * fov) / (pz * uAspect);
  float sy = (y2 * fov) / pz - 0.17;
  float ndcZ = clamp(0.5 - z2 * 0.35, -0.95, 0.90);

  vObjPos = aLocalPos * 14.0 + vec3(seed * 13.7, seed * 29.1, seed * 7.3);
  vWorldNormal = normalize(vec3(nx1, ny2, nz2));
  vSeed = seed;
  vEdge = aEdge;
  vAlpha = alpha;
  vHeight = wPos.y;
  vRadial = length(wPos.xz);
  gl_Position = vec4(sx, sy, ndcZ, 1.0);
}
`;

const MESH_3D_FRAG = `
precision highp float;
varying vec3 vObjPos;
varying vec3 vWorldNormal;
varying float vSeed;
varying float vEdge;
varying float vAlpha;
varying float vHeight;
varying float vRadial;
uniform float uKind;

float hash31(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), u.x),
      mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), u.x),
      u.y
    ),
    mix(
      mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), u.x),
      mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), u.x),
      u.y
    ),
    u.z
  );
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise3(p);
    p = p * 2.13 + vec3(3.1, 5.7, 1.9);
    a *= 0.5;
  }
  return v;
}

float pore3D(vec3 p, float scale) {
  vec3 q = p * scale;
  vec3 cell = floor(q);
  vec3 f = fract(q);
  float h = hash31(cell);
  if (h < 0.40) return 0.0;
  vec3 c = vec3(0.25 + fract(h * 7.1) * 0.5, 0.25 + fract(h * 13.7) * 0.5, 0.25 + fract(h * 21.3) * 0.5);
  float d = length(f - c);
  float rad = 0.16 + fract(h * 31.1) * 0.22;
  return smoothstep(rad, rad * 0.14, d);
}

void main() {
  if (vAlpha <= 0.02) discard;

  vec3 N = normalize(vWorldNormal);
  vec3 p = vObjPos;

  // Object-local micropores & matte surface grit (plus extrusion streaks on pellets)
  float poreScaleA = uKind > 0.5 && uKind < 1.5 ? 6.5 : 2.6;
  float poreScaleB = uKind > 0.5 && uKind < 1.5 ? 14.0 : 6.0;
  float p1 = pore3D(p, poreScaleA);
  float p2 = pore3D(p + vec3(4.3, 1.9, 7.1), poreScaleB);
  float poreMask = clamp(p1 * 0.82 + p2 * 0.56, 0.0, 1.0);

  float grit = fbm3(p * (uKind > 0.5 && uKind < 1.5 ? 5.8 : 2.2));
  float micro = vnoise3(p * 11.5);
  float extrusionStreak = uKind > 1.5 ? vnoise3(vec3(p.x * 0.45, p.y * 24.0, p.z * 24.0)) : 0.5;

  float eps = 0.055;
  float gx = fbm3((p + vec3(eps, 0.0, 0.0)) * 2.6) - pore3D(p + vec3(eps, 0.0, 0.0), 3.4) * 0.65;
  float gy = fbm3((p + vec3(0.0, eps, 0.0)) * 2.6) - pore3D(p + vec3(0.0, eps, 0.0), 3.4) * 0.65;
  float gc = fbm3(p * 2.6) - pore3D(p, 3.4) * 0.65;
  N = normalize(N + vec3((gc - gx) * 1.45, (gc - gy) * 1.45, (micro - 0.5) * 0.26));

  // Lateral studio key light, soft fill & crisp contour rim highlight
  vec3 keyDir = normalize(vec3(-0.78, 0.46, 0.42));
  vec3 fillDir = normalize(vec3(0.62, 0.30, 0.72));
  float diffKey = max(dot(N, keyDir), 0.0);
  float diffFill = max(dot(N, fillDir), 0.0);

  // Granulado (uKind < 0.5): lighter medium-dark graphite (#3A4046) with wider per-grain variation;
  // Po and Pellet (uKind >= 0.5): unchanged palette
  float toneVar = uKind < 0.5
    ? 0.74 + fract(vSeed * 17.3) * 0.50
    : 0.84 + fract(vSeed * 17.3) * 0.32;
  vec3 baseDark = uKind < 0.5 ? vec3(0.110, 0.125, 0.140) : vec3(0.068, 0.078, 0.088);
  vec3 midChar  = (uKind < 0.5 ? vec3(0.227, 0.251, 0.275) : vec3(0.145, 0.162, 0.178)) * toneVar;
  vec3 highChar = (uKind < 0.5 ? vec3(0.380, 0.410, 0.440) : vec3(0.285, 0.308, 0.332)) * toneVar;

  vec3 col = baseDark + midChar * (0.28 + diffKey * 0.85) + highChar * pow(diffKey, 1.55) * 0.44;
  col += vec3(0.052, 0.060, 0.070) * diffFill * (uKind < 0.5 ? 0.52 : 0.40);

  float fresnel = pow(1.0 - max(N.z, 0.0), 2.0);
  float rimGain = uKind < 0.5 ? 0.145 : 0.095;
  col += vec3(rimGain, rimGain * 1.12, rimGain * 1.24) * fresnel * (0.25 + 0.75 * diffKey) * (0.45 + 0.55 * vEdge);

  col *= mix(0.76, 1.16, grit * 0.62 + micro * 0.38);
  if (uKind > 1.5) {
    col *= mix(0.84, 1.14, extrusionStreak);
  }
  col *= (1.0 - poreMask * (uKind > 0.5 && uKind < 1.5 ? 0.42 : 0.72));

  // Inter-piece contact occlusion & floor base shadow
  float groundAO = smoothstep(0.0, 0.11, vHeight);
  float innerAO = smoothstep(0.06, 0.46, vRadial + vHeight * 0.9);
  float aoFloor = uKind < 0.5 ? 0.72 : 0.66;
  float aoInner = uKind < 0.5 ? 0.78 : 0.74;
  col *= mix(aoFloor, 1.0, groundAO) * mix(aoInner, 1.0, innerAO);

  gl_FragColor = vec4(col, vAlpha);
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

function pushTri(arr, c, p0, p1, p2, n0, n1, n2, anim, e0, e1, e2) {
  arr.push(
    c[0], c[1], c[2], p0[0], p0[1], p0[2], n0[0], n0[1], n0[2], anim[0], anim[1], anim[2], e0,
    c[0], c[1], c[2], p1[0], p1[1], p1[2], n1[0], n1[1], n1[2], anim[0], anim[1], anim[2], e1,
    c[0], c[1], c[2], p2[0], p2[1], p2[2], n2[0], n2[1], n2[2], anim[0], anim[1], anim[2], e2
  );
}

function pushShadowDisc(arr, center, radius, anim) {
  const r = Math.min(0.095, radius * 1.35);
  const c = center;
  const tris = [
    [-r, -r], [r, -r], [r, r],
    [-r, -r], [r, r], [-r, r],
  ];
  for (let i = 0; i < 6; i++) {
    arr.push(c[0], c[1], c[2], tris[i][0], 0, tris[i][1], anim[0], anim[1], anim[2]);
  }
}

function createSubdividedIcosphere() {
  const t = (1 + Math.sqrt(5)) / 2;
  const rawVerts = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map(([x, y, z]) => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  });

  const baseTris = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];

  const verts = rawVerts.slice();
  const midCache = new Map();
  const midpoint = (a, b) => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    if (midCache.has(key)) return midCache.get(key);
    const va = verts[a];
    const vb = verts[b];
    const mx = (va[0] + vb[0]) * 0.5;
    const my = (va[1] + vb[1]) * 0.5;
    const mz = (va[2] + vb[2]) * 0.5;
    const l = Math.hypot(mx, my, mz) || 1;
    const idx = verts.length;
    verts.push([mx / l, my / l, mz / l]);
    midCache.set(key, idx);
    return idx;
  };

  // 1 subdivision -> 42 vertices, 80 triangles per grain (no large flat faces)
  const faces = [];
  for (const [i0, i1, i2] of baseTris) {
    const a = midpoint(i0, i1);
    const b = midpoint(i1, i2);
    const c = midpoint(i2, i0);
    faces.push([i0, a, c], [i1, b, a], [i2, c, b], [a, b, c]);
  }
  return { verts, faces };
}

function buildGranulado3D() {
  const rng = mulberry32(62001);
  const verts = [];
  const shadows = [];
  const { verts: icoDirs, faces } = createSubdividedIcosphere();

  // 1) Compact inner core (prevents studio background leaking through central crevices)
  const items = [];
  const coreRings = [
    { rad: 0.0, count: 1, yBase: 0.14, sz: 0.092 },
    { rad: 0.14, count: 6, yBase: 0.10, sz: 0.085 },
    { rad: 0.28, count: 10, yBase: 0.06, sz: 0.078 },
  ];
  for (const ring of coreRings) {
    for (let k = 0; k < ring.count; k++) {
      const a = (k / ring.count) * Math.PI * 2 + rng() * 0.4;
      items.push({
        x: Math.cos(a) * ring.rad,
        y: ring.yBase + rng() * 0.03,
        z: Math.sin(a) * ring.rad,
        size: ring.sz * (0.9 + rng() * 0.18),
        loose: false,
      });
    }
  }

  // 2) ~275 slightly smaller, more numerous grains in a lower, wider, more open mound
  //    so individual grain silhouettes & contours stand out clearly across the center
  for (let i = 0; i < 275; i++) {
    const u = Math.pow(rng(), 0.56);
    const theta = rng() * Math.PI * 2;
    const radXZ = u * 0.65;
    const x = Math.cos(theta) * radXZ;
    const z = Math.sin(theta) * radXZ;
    const domeH = 0.34 * Math.pow(Math.max(0, 1 - Math.pow(radXZ / 0.68, 1.55)), 0.88);
    const size = 0.036 + rng() * 0.026;
    const y = Math.max(size * 0.44, (0.34 + rng() * 0.66) * domeH);
    items.push({ x, y, z, size, loose: false });
  }

  // 3) ~18 loose granules resting around the base perimeter
  for (let i = 0; i < 18; i++) {
    const theta = rng() * Math.PI * 2;
    const radXZ = 0.66 + rng() * 0.14;
    const size = 0.028 + rng() * 0.022;
    items.push({
      x: Math.cos(theta) * radXZ,
      y: size * 0.42,
      z: Math.sin(theta) * radXZ,
      size,
      loose: true,
    });
  }

  for (const it of items) {
    const seed = rng();
    const delay = Math.min(0.48, (it.y / 0.36) * 0.36 + rng() * 0.12);
    const fallH = 0.28 + rng() * 0.18;
    const anim = [delay, fallH, seed];
    const center = [it.x, it.y, it.z];

    const rx = it.size * (0.80 + rng() * 0.42);
    const ry = it.size * (0.72 + rng() * 0.38);
    const rz = it.size * (0.80 + rng() * 0.42);
    const ay = rng() * Math.PI * 2;
    const ax = (rng() - 0.5) * 1.4;
    const cy = Math.cos(ay), sy = Math.sin(ay);
    const cx = Math.cos(ax), sx = Math.sin(ax);

    // Per-grain multi-harmonic broken rock deformation + two cleaved planes
    const c1 = [rng() - 0.5, rng() - 0.5, rng() - 0.5];
    const c1l = Math.hypot(c1[0], c1[1], c1[2]) || 1;
    c1[0] /= c1l; c1[1] /= c1l; c1[2] /= c1l;
    const c2 = [rng() - 0.5, rng() - 0.5, rng() - 0.5];
    const c2l = Math.hypot(c2[0], c2[1], c2[2]) || 1;
    c2[0] /= c2l; c2[1] /= c2l; c2[2] /= c2l;
    const ph1 = rng() * Math.PI * 2;
    const ph2 = rng() * Math.PI * 2;

    const pts = icoDirs.map(([dx, dy, dz]) => {
      let m =
        0.92 +
        0.14 * Math.sin(dx * 3.1 + dy * 2.7 + ph1) +
        0.10 * Math.cos(dz * 3.7 - dy * 2.9 + ph2) +
        (rng() - 0.5) * 0.11;
      const dot1 = dx * c1[0] + dy * c1[1] + dz * c1[2];
      const dot2 = dx * c2[0] + dy * c2[1] + dz * c2[2];
      if (dot1 > 0.42) m *= 1.0 - (dot1 - 0.42) * 0.44;
      if (dot2 > 0.52) m *= 1.0 - (dot2 - 0.52) * 0.38;

      const vx = dx * m * rx;
      const vy = dy * m * ry;
      const vz = dz * m * rz;
      const y1 = vy * cx - vz * sx;
      const z1 = vy * sx + vz * cx;
      const x2 = vx * cy - z1 * sy;
      const z2 = vx * sy + z1 * cy;
      return [x2, y1, z2];
    });

    const radialNorms = pts.map(([px, py, pz]) => {
      const l = Math.hypot(px, py, pz) || 1;
      return [px / l, py / l, pz / l];
    });

    for (let f = 0; f < faces.length; f++) {
      const [i0, i1, i2] = faces[f];
      const p0 = pts[i0], p1 = pts[i1], p2 = pts[i2];
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
      const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;

      // Guarantee outward-pointing face normal relative to grain center
      const mx = (p0[0] + p1[0] + p2[0]) / 3;
      const my = (p0[1] + p1[1] + p2[1]) / 3;
      const mz = (p0[2] + p1[2] + p2[2]) / 3;
      if (nx * mx + ny * my + nz * mz < 0) {
        nx = -nx; ny = -ny; nz = -nz;
      }
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;

      const blendN = (rn) => {
        const bx = nx * 0.72 + rn[0] * 0.28;
        const by = ny * 0.72 + rn[1] * 0.28;
        const bz = nz * 0.72 + rn[2] * 0.28;
        const bl = Math.hypot(bx, by, bz) || 1;
        return [bx / bl, by / bl, bz / bl];
      };

      pushTri(
        verts,
        center,
        p0,
        p1,
        p2,
        blendN(radialNorms[i0]),
        blendN(radialNorms[i1]),
        blendN(radialNorms[i2]),
        anim,
        0.92,
        0.92,
        0.92
      );
    }

    if (it.loose || it.y < 0.12) {
      pushShadowDisc(shadows, center, it.size, anim);
    }
  }

  return { vertices: new Float32Array(verts), shadows: new Float32Array(shadows) };
}

function buildPo3D() {
  const rng = mulberry32(62002);
  const verts = [];
  const shadows = [];

  // Conical powder mound matched to the same macro scale (~80% frame width)
  const rings = 18;
  const segs = 44;
  const maxR = 0.66;
  const coneH = 0.48;
  const seedCone = 0.413;
  const animCone = [0.02, 0.0, seedCone];

  const baseJitter = Array.from({ length: segs }, (_, s) => {
    const a = (s / segs) * Math.PI * 2;
    return 1.0 + 0.08 * Math.sin(a * 3 + 0.5) + 0.05 * Math.cos(a * 5 - 1.1) + (rng() - 0.5) * 0.04;
  });

  const grid = [];
  for (let r = 0; r <= rings; r++) {
    const u = r / rings;
    const row = [];
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const rad = u * maxR * baseJitter[s];
      const slopeNoise = u > 0.06 && u < 0.96 ? (rng() - 0.5) * 0.012 : 0;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      const y = coneH * Math.pow(1 - u, 1.06) + slopeNoise;
      row.push([x, Math.max(0.0, y), z]);
    }
    grid.push(row);
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      const p00 = grid[r][s];
      const p01 = grid[r][sn];
      const p10 = grid[r + 1][s];
      const p11 = grid[r + 1][sn];

      const calcN = (p) => {
        const horiz = Math.hypot(p[0], p[2]) || 1;
        return [(p[0] / horiz) * 0.58, 0.81, (p[2] / horiz) * 0.58];
      };
      const n00 = calcN(p00), n01 = calcN(p01), n10 = calcN(p10), n11 = calcN(p11);

      pushTri(verts, [0, 0, 0], p00, p10, p11, n00, n10, n11, animCone, 0.3, 0.6, 0.6);
      pushTri(verts, [0, 0, 0], p00, p11, p01, n00, n11, n01, animCone, 0.3, 0.6, 0.3);
    }
  }

  const tinyBoxDirs = [
    [0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1, 0],
  ];
  const tinyFaces = [
    [0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1],
    [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4],
  ];

  for (let i = 0; i < 320; i++) {
    const a = rng() * Math.PI * 2;
    const u = 0.78 + Math.pow(rng(), 0.75) * 0.42;
    const rad = maxR * u;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad;
    const onCone = u < 1.0;
    const y = onCone ? coneH * Math.pow(1 - u, 1.06) + 0.004 : 0.004;
    const sz = 0.005 + rng() * (onCone ? 0.006 : 0.009);
    const seed = rng();
    const anim = [0.22 + rng() * 0.32, 0.25, seed];
    const center = [x, y, z];

    for (let f = 0; f < tinyFaces.length; f++) {
      const [i0, i1, i2] = tinyFaces[f];
      const p0 = tinyBoxDirs[i0].map((v) => v * sz);
      const p1 = tinyBoxDirs[i1].map((v) => v * sz);
      const p2 = tinyBoxDirs[i2].map((v) => v * sz);
      const n = [0, 0.9, 0.42];
      pushTri(verts, center, p0, p1, p2, n, n, n, anim, 0.5, 0.5, 0.5);
    }
  }

  for (let i = 0; i < 120; i++) {
    const a = rng() * Math.PI * 2;
    const rad = rng() * 0.05;
    const sz = 0.005 + rng() * 0.006;
    const seed = rng();
    const anim = [0.0, 1.0, seed];
    const center = [Math.cos(a) * rad, 0.48, Math.sin(a) * rad];
    for (let f = 0; f < tinyFaces.length; f++) {
      const [i0, i1, i2] = tinyFaces[f];
      const p0 = tinyBoxDirs[i0].map((v) => v * sz);
      const p1 = tinyBoxDirs[i1].map((v) => v * sz);
      const p2 = tinyBoxDirs[i2].map((v) => v * sz);
      const n = [0, 0.7, 0.7];
      pushTri(verts, center, p0, p1, p2, n, n, n, anim, 0.5, 0.5, 0.5);
    }
  }

  return { vertices: new Float32Array(verts), shadows: new Float32Array(shadows) };
}

function buildPellet3D() {
  const rng = mulberry32(62003);
  const verts = [];
  const shadows = [];

  // Dense criss-crossed extruded cylinders (~3x bigger & thicker: length 2.1..2.8x diameter)
  const items = [];
  // Inner solid core so zero empty gaps inside heap
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + rng() * 0.3;
    const radXZ = Math.pow(rng(), 0.7) * 0.36;
    items.push({
      x: Math.cos(a) * radXZ,
      y: 0.07 + rng() * 0.14,
      z: Math.sin(a) * radXZ,
      loose: false,
    });
  }

  for (let i = 0; i < 128; i++) {
    const u = Math.pow(rng(), 0.58);
    const theta = rng() * Math.PI * 2;
    const radXZ = u * 0.58;
    const x = Math.cos(theta) * radXZ;
    const z = Math.sin(theta) * radXZ;
    const domeH = 0.42 * Math.pow(Math.max(0, 1 - Math.pow(radXZ / 0.62, 1.7)), 0.85);
    const y = Math.max(0.032, (0.2 + rng() * 0.8) * domeH);
    items.push({ x, y, z, loose: false });
  }

  // Few loose resting pellets along base (none floating)
  for (let i = 0; i < 12; i++) {
    const theta = rng() * Math.PI * 2;
    const radXZ = 0.60 + rng() * 0.14;
    items.push({
      x: Math.cos(theta) * radXZ,
      y: 0.028,
      z: Math.sin(theta) * radXZ,
      loose: true,
    });
  }

  const sides = 10;
  for (const it of items) {
    const seed = rng();
    const delay = Math.min(0.48, (it.y / 0.44) * 0.36 + rng() * 0.12);
    const fallH = 0.30 + rng() * 0.18;
    const anim = [delay, fallH, seed];
    const center = [it.x, it.y, it.z];

    const cylRad = 0.024 + rng() * 0.011; // diameter 0.048..0.070
    const halfLen = cylRad * (2.1 + rng() * 0.75); // length = 2.1..2.85 x diameter
    const bev = cylRad * 0.18;
    const yaw = rng() * Math.PI * 2;
    const pitch = it.loose ? (rng() - 0.5) * 0.14 : (rng() - 0.5) * 0.78;
    const cY = Math.cos(yaw), sY = Math.sin(yaw);
    const cP = Math.cos(pitch), sP = Math.sin(pitch);

    const rotVec = (vx, vy, vz) => {
      const y1 = vy * cP - vz * sP;
      const z1 = vy * sP + vz * cP;
      return [vx * cY - z1 * sY, y1, vx * sY + z1 * cY];
    };

    // 4-ring cylinder with rounded chamfer shoulders & slight irregular broken tip offsets
    const ringEndL = [];
    const ringBevL = [];
    const ringBevR = [];
    const ringEndR = [];
    const nBody = [];
    const nBevL = [];
    const nBevR = [];

    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const chipL = (rng() - 0.5) * cylRad * 0.22;
      const chipR = (rng() - 0.5) * cylRad * 0.22;

      ringEndL.push(rotVec(-halfLen + chipL, ca * cylRad * 0.80, sa * cylRad * 0.80));
      ringBevL.push(rotVec(-halfLen + bev, ca * cylRad, sa * cylRad));
      ringBevR.push(rotVec(halfLen - bev, ca * cylRad, sa * cylRad));
      ringEndR.push(rotVec(halfLen + chipR, ca * cylRad * 0.80, sa * cylRad * 0.80));

      nBody.push(rotVec(0, ca, sa));
      nBevL.push(rotVec(-0.55, ca * 0.84, sa * 0.84));
      nBevR.push(rotVec(0.55, ca * 0.84, sa * 0.84));
    }

    const capLCenter = rotVec(-halfLen, 0, 0);
    const capRCenter = rotVec(halfLen, 0, 0);
    const capLNorm = rotVec(-1, 0, 0);
    const capRNorm = rotVec(1, 0, 0);

    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      // Main cylindrical barrel
      pushTri(verts, center, ringBevL[s], ringBevR[s], ringBevR[sn], nBody[s], nBody[s], nBody[sn], anim, 0.35, 0.35, 0.35);
      pushTri(verts, center, ringBevL[s], ringBevR[sn], ringBevL[sn], nBody[s], nBody[sn], nBody[sn], anim, 0.35, 0.35, 0.35);
      // Rounded beveled shoulders
      pushTri(verts, center, ringEndL[s], ringBevL[s], ringBevL[sn], nBevL[s], nBody[s], nBody[sn], anim, 0.9, 0.65, 0.65);
      pushTri(verts, center, ringEndL[s], ringBevL[sn], ringEndL[sn], nBevL[s], nBody[sn], nBevL[sn], anim, 0.9, 0.65, 0.9);
      pushTri(verts, center, ringBevR[s], ringEndR[s], ringEndR[sn], nBody[s], nBevR[s], nBevR[sn], anim, 0.65, 0.9, 0.9);
      pushTri(verts, center, ringBevR[s], ringEndR[sn], ringBevR[sn], nBody[s], nBevR[sn], nBody[sn], anim, 0.65, 0.9, 0.65);
      // Slightly broken irregular flat cut end-faces
      pushTri(verts, center, capLCenter, ringEndL[sn], ringEndL[s], capLNorm, capLNorm, capLNorm, anim, 0.2, 1.0, 1.0);
      pushTri(verts, center, capRCenter, ringEndR[s], ringEndR[sn], capRNorm, capRNorm, capRNorm, anim, 0.2, 1.0, 1.0);
    }

    if (it.loose || it.y < 0.12) {
      pushShadowDisc(shadows, center, halfLen * 1.15, anim);
    }
  }

  return { vertices: new Float32Array(verts), shadows: new Float32Array(shadows) };
}

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const err = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`Lines showcase shader error: ${err}`);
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
    throw new Error(`Lines showcase program error: ${err}`);
  }
  return prog;
}

export class LinesShowcaseRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = null;
    this.lastW = 0;
    this.lastH = 0;
    this.aspect = 1.4;

    const gl =
      canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }) ||
      canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' });

    if (!gl) {
      this.ctx2d = canvas.getContext('2d');
      return;
    }

    try {
      this.gl = gl;
      this.initGL();
      this.uploadFormats();
    } catch (err) {
      console.warn('Lines showcase WebGL failed, falling back to simple studio floor:', err);
      this.gl = null;
      this.ctx2d = canvas.getContext('2d');
    }
  }

  initGL() {
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);

    this.studioProg = createProg(gl, STUDIO_VERT, STUDIO_FRAG);
    this.studioQuad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.studioQuad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.studioLocs = {
      aPos: gl.getAttribLocation(this.studioProg, 'aPos'),
      uAspect: gl.getUniformLocation(this.studioProg, 'uAspect'),
      uCursor: gl.getUniformLocation(this.studioProg, 'uCursor'),
    };

    this.shadowProg = createProg(gl, SHADOW_3D_VERT, SHADOW_3D_FRAG);
    this.shadowLocs = {
      aRestCenter: gl.getAttribLocation(this.shadowProg, 'aRestCenter'),
      aLocal: gl.getAttribLocation(this.shadowProg, 'aLocal'),
      aAnim: gl.getAttribLocation(this.shadowProg, 'aAnim'),
      uAspect: gl.getUniformLocation(this.shadowProg, 'uAspect'),
      uYaw: gl.getUniformLocation(this.shadowProg, 'uYaw'),
      uPitch: gl.getUniformLocation(this.shadowProg, 'uPitch'),
      uAnimT: gl.getUniformLocation(this.shadowProg, 'uAnimT'),
      uMode: gl.getUniformLocation(this.shadowProg, 'uMode'),
      uKind: gl.getUniformLocation(this.shadowProg, 'uKind'),
    };

    this.meshProg = createProg(gl, MESH_3D_VERT, MESH_3D_FRAG);
    this.meshLocs = {
      aRestCenter: gl.getAttribLocation(this.meshProg, 'aRestCenter'),
      aLocalPos: gl.getAttribLocation(this.meshProg, 'aLocalPos'),
      aNormal: gl.getAttribLocation(this.meshProg, 'aNormal'),
      aAnim: gl.getAttribLocation(this.meshProg, 'aAnim'),
      aEdge: gl.getAttribLocation(this.meshProg, 'aEdge'),
      uAspect: gl.getUniformLocation(this.meshProg, 'uAspect'),
      uYaw: gl.getUniformLocation(this.meshProg, 'uYaw'),
      uPitch: gl.getUniformLocation(this.meshProg, 'uPitch'),
      uAnimT: gl.getUniformLocation(this.meshProg, 'uAnimT'),
      uMode: gl.getUniformLocation(this.meshProg, 'uMode'),
      uKind: gl.getUniformLocation(this.meshProg, 'uKind'),
    };
  }

  uploadFormats() {
    const gl = this.gl;
    const raw = {
      granulado: { kind: 0, data: buildGranulado3D() },
      po: { kind: 1, data: buildPo3D() },
      pellet: { kind: 2, data: buildPellet3D() },
    };

    this.formatBuffers = {};
    for (const [key, entry] of Object.entries(raw)) {
      const vBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vBuf);
      gl.bufferData(gl.ARRAY_BUFFER, entry.data.vertices, gl.STATIC_DRAW);

      const sBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, sBuf);
      gl.bufferData(gl.ARRAY_BUFFER, entry.data.shadows, gl.STATIC_DRAW);

      this.formatBuffers[key] = {
        kind: entry.kind,
        vBuf,
        vCount: entry.data.vertices.length / 13,
        sBuf,
        sCount: entry.data.shadows.length / 9,
      };
    }
  }

  drawFormat(fmtKey, animT, mode, yaw, pitch) {
    const gl = this.gl;
    const fb = this.formatBuffers?.[fmtKey];
    if (!fb) return;
    const FSIZE = 4;

    if (fb.sCount > 0) {
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(this.shadowProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, fb.sBuf);
      gl.enableVertexAttribArray(this.shadowLocs.aRestCenter);
      gl.vertexAttribPointer(this.shadowLocs.aRestCenter, 3, gl.FLOAT, false, 9 * FSIZE, 0);
      gl.enableVertexAttribArray(this.shadowLocs.aLocal);
      gl.vertexAttribPointer(this.shadowLocs.aLocal, 3, gl.FLOAT, false, 9 * FSIZE, 3 * FSIZE);
      gl.enableVertexAttribArray(this.shadowLocs.aAnim);
      gl.vertexAttribPointer(this.shadowLocs.aAnim, 3, gl.FLOAT, false, 9 * FSIZE, 6 * FSIZE);
      gl.uniform1f(this.shadowLocs.uAspect, this.aspect);
      gl.uniform1f(this.shadowLocs.uYaw, yaw);
      gl.uniform1f(this.shadowLocs.uPitch, pitch);
      gl.uniform1f(this.shadowLocs.uAnimT, animT);
      gl.uniform1f(this.shadowLocs.uMode, mode);
      gl.uniform1f(this.shadowLocs.uKind, fb.kind);
      gl.drawArrays(gl.TRIANGLES, 0, fb.sCount);
      gl.disableVertexAttribArray(this.shadowLocs.aRestCenter);
      gl.disableVertexAttribArray(this.shadowLocs.aLocal);
      gl.disableVertexAttribArray(this.shadowLocs.aAnim);
    }

    if (fb.vCount > 0) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(mode >= -0.5);
      gl.useProgram(this.meshProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, fb.vBuf);
      gl.enableVertexAttribArray(this.meshLocs.aRestCenter);
      gl.vertexAttribPointer(this.meshLocs.aRestCenter, 3, gl.FLOAT, false, 13 * FSIZE, 0);
      gl.enableVertexAttribArray(this.meshLocs.aLocalPos);
      gl.vertexAttribPointer(this.meshLocs.aLocalPos, 3, gl.FLOAT, false, 13 * FSIZE, 3 * FSIZE);
      gl.enableVertexAttribArray(this.meshLocs.aNormal);
      gl.vertexAttribPointer(this.meshLocs.aNormal, 3, gl.FLOAT, false, 13 * FSIZE, 6 * FSIZE);
      gl.enableVertexAttribArray(this.meshLocs.aAnim);
      gl.vertexAttribPointer(this.meshLocs.aAnim, 3, gl.FLOAT, false, 13 * FSIZE, 9 * FSIZE);
      gl.enableVertexAttribArray(this.meshLocs.aEdge);
      gl.vertexAttribPointer(this.meshLocs.aEdge, 1, gl.FLOAT, false, 13 * FSIZE, 12 * FSIZE);
      gl.uniform1f(this.meshLocs.uAspect, this.aspect);
      gl.uniform1f(this.meshLocs.uYaw, yaw);
      gl.uniform1f(this.meshLocs.uPitch, pitch);
      gl.uniform1f(this.meshLocs.uAnimT, animT);
      gl.uniform1f(this.meshLocs.uMode, mode);
      gl.uniform1f(this.meshLocs.uKind, fb.kind);
      gl.drawArrays(gl.TRIANGLES, 0, fb.vCount);
      gl.disableVertexAttribArray(this.meshLocs.aRestCenter);
      gl.disableVertexAttribArray(this.meshLocs.aLocalPos);
      gl.disableVertexAttribArray(this.meshLocs.aNormal);
      gl.disableVertexAttribArray(this.meshLocs.aAnim);
      gl.disableVertexAttribArray(this.meshLocs.aEdge);
      gl.depthMask(true);
    }
  }

  render({ timeSec, cursorX, cursorY, activeLine, prevLine, transElapsedMs, reducedMotion }) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w === 0 || h === 0) return;
    this.aspect = w / h;

    if (!this.gl) {
      if (this.ctx2d) {
        const g = this.ctx2d.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#F6F9FB');
        g.addColorStop(1, '#DFE6EA');
        this.ctx2d.fillStyle = g;
        this.ctx2d.fillRect(0, 0, w, h);
      }
      return;
    }

    const gl = this.gl;
    if (w !== this.lastW || h !== this.lastH) {
      gl.viewport(0, 0, w, h);
      this.lastW = w;
      this.lastH = h;
    }

    gl.clearColor(0.92, 0.94, 0.95, 1.0);
    gl.clearDepth(1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.studioProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.studioQuad);
    gl.enableVertexAttribArray(this.studioLocs.aPos);
    gl.vertexAttribPointer(this.studioLocs.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(this.studioLocs.uAspect, this.aspect);
    gl.uniform2f(this.studioLocs.uCursor, cursorX, cursorY);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(this.studioLocs.aPos);

    const yaw = reducedMotion ? 0.35 : timeSec * 0.14 + cursorX * 0.30;
    const pitch = reducedMotion ? 0.44 : 0.43 + cursorY * 0.09;

    if (reducedMotion || transElapsedMs >= 700 || !prevLine || prevLine === activeLine) {
      this.drawFormat(activeLine, 1.0, 0.0, yaw, pitch);
      return;
    }

    if (transElapsedMs < 245) {
      this.drawFormat(prevLine, Math.min(1, transElapsedMs / 245), -1.0, yaw, pitch);
    }
    if (transElapsedMs >= 120) {
      this.drawFormat(
        activeLine,
        Math.min(1, (transElapsedMs - 120) / 580),
        1.0,
        yaw,
        pitch
      );
    }
  }

  destroy() {
    if (!this.gl) return;
    const gl = this.gl;
    if (this.studioProg) gl.deleteProgram(this.studioProg);
    if (this.shadowProg) gl.deleteProgram(this.shadowProg);
    if (this.meshProg) gl.deleteProgram(this.meshProg);
    if (this.studioQuad) gl.deleteBuffer(this.studioQuad);
    if (this.formatBuffers) {
      for (const fb of Object.values(this.formatBuffers)) {
        gl.deleteBuffer(fb.vBuf);
        gl.deleteBuffer(fb.sBuf);
      }
    }
  }
}
