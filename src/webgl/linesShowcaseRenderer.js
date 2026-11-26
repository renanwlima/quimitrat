/**
 * Quimitrat — 3D WebGL Interactive Showcase for Linhas (Granulado, Pó, Pellet)
 * - Continuous studio cyclorama background (NO horizon line)
 * - Soft ambient floor shadow + projected ground contact shadows
 * - True 3D perspective camera with slow gentle turntable rotation + subtle cursor response
 * - Object-local micropore normal-mapping, directional lateral light & rim edge highlights
 * - 700 ms animated transitions between formats (bounce, powder stream, spinning pellets)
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
  // Continuous soft studio cyclorama (no sharp floor horizon line)
  vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);
  vec2 keyPos = vec2(-0.35 + uCursor.x * 0.06, -0.30 + uCursor.y * 0.04);
  float dKey = length(p - keyPos);
  float vig = length(p * vec2(0.75, 1.0));

  vec3 studioHi  = vec3(0.968, 0.980, 0.988);
  vec3 studioMid = vec3(0.922, 0.942, 0.953);
  vec3 studioLow = vec3(0.862, 0.890, 0.908);

  vec3 col = mix(studioHi, studioMid, smoothstep(0.15, 0.95, dKey));
  col = mix(col, studioLow, smoothstep(0.45, 1.15, vig) * 0.65);

  // Soft broad ambient puddle shadow beneath the center heap on the studio surface
  vec2 floorP = vec2((vUv.x - 0.5) * uAspect, (vUv.y - 0.61) * 2.7);
  float amb = exp(-dot(floorP, floorP) * 3.8);
  col *= 1.0 - amb * 0.14;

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
  float camDist = 2.65;
  float fov = 2.15;
  float pz = max(0.35, camDist - z2);
  float sx = (x1 * fov) / (pz * asp);
  float sy = (y2 * fov) / pz - 0.08;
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
    center.x += (fract(seed * 19.3) - 0.5) * 0.25 * outP;
    center.z += (fract(seed * 31.7) - 0.5) * 0.25 * outP;
  }

  float scaleMul = uKind > 0.5 && uKind < 1.5 ? (0.4 + 0.6 * clamp(uAnimT, 0.0, 1.0)) : 1.0;
  vec3 floorPos = vec3(center.x + aLocal.x * scaleMul + 0.015, 0.001, center.z + aLocal.z * scaleMul + 0.015);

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
  float d = length(vUv) / max(0.001, 0.055);
  float a = smoothstep(1.0, 0.15, d) * 0.24 * vAlpha;
  if (a <= 0.004) discard;
  gl_FragColor = vec4(0.06, 0.075, 0.09, a);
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

void main() {
  float delay = aAnim.x;
  float fallH = aAnim.y;
  float seed = aAnim.z;

  vec3 local = aLocalPos;
  vec3 norm = aNormal;
  vec3 center = aRestCenter;
  float alpha = 1.0;

  if (uMode > 0.5) {
    float t = clamp((uAnimT - delay * 0.55) / max(0.25, 1.0 - delay * 0.55), 0.0, 1.0);
    float ease = 1.0 - pow(1.0 - t, 3.0);
    alpha = clamp(t * 3.0, 0.0, 1.0);

    if (uKind < 0.5) {
      // Granulado: fall + damped subtle bounce
      float bounce = t > 0.44
        ? abs(sin((t - 0.44) * 6.5)) * exp(-(t - 0.44) * 5.2) * 0.11 * (0.7 + fract(seed * 11.7) * 0.6)
        : 0.0;
      center.y += fallH * (1.0 - ease) + bounce;
      float rot = (fract(seed * 17.3) - 0.5) * 1.4 * (1.0 - ease);
      float cR = cos(rot);
      float sR = sin(rot);
      local.xy = vec2(local.x * cR - local.y * sR, local.x * sR + local.y * cR);
      norm.xy  = vec2(norm.x * cR - norm.y * sR, norm.x * sR + norm.y * cR);
    } else if (uKind < 1.5) {
      // Pó: vertical flow + cone growth from base
      if (fallH > 0.5) {
        // Pouring stream particles falling onto apex
        float streamT = fract(uAnimT * 1.65 + seed);
        center.y = mix(0.85, 0.24, streamT);
        center.x *= (0.3 + streamT * 0.7);
        center.z *= (0.3 + streamT * 0.7);
        alpha = (1.0 - smoothstep(0.55, 0.92, uAnimT)) * 0.75;
      } else {
        float grow = ease;
        center.y *= grow;
        local.y *= grow;
      }
    } else {
      // Pellet: falling cylinders with tumble rotation settling on heap
      center.y += fallH * (1.0 - ease);
      float spin = (fract(seed * 29.1) - 0.5) * 3.6 * (1.0 - ease);
      float cS = cos(spin);
      float sS = sin(spin);
      local.xy = vec2(local.x * cS - local.y * sS, local.x * sS + local.y * cS);
      norm.xy  = vec2(norm.x * cS - norm.y * sS, norm.x * sS + norm.y * cS);
    }
  } else if (uMode < -0.5) {
    float outP = clamp(uAnimT * 1.35, 0.0, 1.0);
    alpha = 1.0 - outP;
    center.x += (fract(seed * 19.3) - 0.5) * 0.36 * outP;
    center.z += (fract(seed * 31.7) - 0.5) * 0.36 * outP;
    center.y -= pow(outP, 1.6) * 0.42;
    if (uKind > 0.5 && uKind < 1.5 && fallH > 0.5) alpha = 0.0;
  } else {
    if (uKind > 0.5 && uKind < 1.5 && fallH > 0.5) alpha = 0.0;
  }

  vec3 wPos = center + local;
  float cY = cos(uYaw);
  float sY = sin(uYaw);
  float cP = cos(uPitch);
  float sP = sin(uPitch);

  // Rotate position and normal to camera view space
  float x1 = wPos.x * cY - wPos.z * sY;
  float z1 = wPos.x * sY + wPos.z * cY;
  float y2 = wPos.y * cP - z1 * sP;
  float z2 = wPos.y * sP + z1 * cP;

  float nx1 = norm.x * cY - norm.z * sY;
  float nz1 = norm.x * sY + norm.z * cY;
  float ny2 = norm.y * cP - nz1 * sP;
  float nz2 = norm.y * sP + nz1 * cP;

  float camDist = 2.65;
  float fov = 2.15;
  float pz = max(0.35, camDist - z2);
  float sx = (x1 * fov) / (pz * uAspect);
  float sy = (y2 * fov) / pz - 0.08;
  float ndcZ = clamp(0.5 - z2 * 0.35, -0.95, 0.90);

  vObjPos = aLocalPos * 18.0 + vec3(seed * 13.7, seed * 29.1, seed * 7.3);
  vWorldNormal = normalize(vec3(nx1, ny2, nz2));
  vSeed = seed;
  vEdge = aEdge;
  vAlpha = alpha;
  vHeight = wPos.y;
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
  if (h < 0.42) return 0.0;
  vec3 c = vec3(0.25 + fract(h * 7.1) * 0.5, 0.25 + fract(h * 13.7) * 0.5, 0.25 + fract(h * 21.3) * 0.5);
  float d = length(f - c);
  float rad = 0.16 + fract(h * 31.1) * 0.22;
  return smoothstep(rad, rad * 0.15, d);
}

void main() {
  if (vAlpha <= 0.02) discard;

  vec3 N = normalize(vWorldNormal);
  vec3 p = vObjPos;

  // Object-local micropores and surface grit (same charcoal material as top hero)
  float p1 = pore3D(p, uKind > 0.5 && uKind < 1.5 ? 6.5 : 3.2);
  float p2 = pore3D(p + vec3(4.3, 1.9, 7.1), uKind > 0.5 && uKind < 1.5 ? 14.0 : 7.4);
  float poreMask = clamp(p1 * 0.8 + p2 * 0.55, 0.0, 1.0);

  float grit = fbm3(p * (uKind > 0.5 && uKind < 1.5 ? 5.8 : 2.6));
  float micro = vnoise3(p * 12.0);

  // Perturb normal via local grit & pores for tactile matte relief
  float eps = 0.06;
  float gx = fbm3((p + vec3(eps, 0.0, 0.0)) * 3.0) - pore3D(p + vec3(eps, 0.0, 0.0), 4.0) * 0.6;
  float gy = fbm3((p + vec3(0.0, eps, 0.0)) * 3.0) - pore3D(p + vec3(0.0, eps, 0.0), 4.0) * 0.6;
  float gc = fbm3(p * 3.0) - pore3D(p, 4.0) * 0.6;
  N = normalize(N + vec3((gc - gx) * 1.4, (gc - gy) * 1.4, (micro - 0.5) * 0.25));

  // Soft lateral studio key light + fill light
  vec3 keyDir = normalize(vec3(-0.72, 0.52, 0.46));
  vec3 fillDir = normalize(vec3(0.58, 0.28, 0.76));
  float diffKey = max(dot(N, keyDir), 0.0);
  float diffFill = max(dot(N, fillDir), 0.0);

  float toneVar = 0.82 + fract(vSeed * 17.3) * 0.34;
  vec3 baseDark = vec3(0.052, 0.060, 0.068);
  vec3 midChar  = vec3(0.125, 0.140, 0.155) * toneVar;
  vec3 highChar = vec3(0.245, 0.265, 0.286) * toneVar;

  vec3 col = baseDark + midChar * (0.24 + diffKey * 0.85) + highChar * pow(diffKey, 1.55) * 0.44;
  col += vec3(0.045, 0.052, 0.060) * diffFill * 0.36;

  // Rim highlight on edges facing lateral studio light
  float fresnel = pow(1.0 - max(N.z, 0.0), 2.1);
  col += vec3(0.075, 0.085, 0.095) * fresnel * diffKey * (0.45 + 0.55 * vEdge);

  col *= mix(0.76, 1.15, grit * 0.65 + micro * 0.35);
  col *= (1.0 - poreMask * (uKind > 0.5 && uKind < 1.5 ? 0.42 : 0.74));

  // Ground contact occlusion inside base of heap
  float groundAO = smoothstep(0.0, 0.12, vHeight);
  col *= mix(0.68, 1.0, groundAO);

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
  const r = Math.min(0.055, radius * 1.35);
  const c = center;
  const tris = [
    [-r, -r], [r, -r], [r, r],
    [-r, -r], [r, r], [-r, r],
  ];
  for (let i = 0; i < 6; i++) {
    arr.push(c[0], c[1], c[2], tris[i][0], 0, tris[i][1], anim[0], anim[1], anim[2]);
  }
}

function buildGranulado3D() {
  const rng = mulberry32(62001);
  const verts = [];
  const shadows = [];

  // Build volumetric 3D rock dome (~340 stacked smaller chunks + ~46 loose chunks around perimeter)
  const items = [];
  const totalHeap = 340;
  for (let i = 0; i < totalHeap; i++) {
    const u = Math.pow(rng(), 0.56);
    const theta = rng() * Math.PI * 2;
    const radXZ = u * 0.64;
    const x = Math.cos(theta) * radXZ;
    const z = Math.sin(theta) * radXZ;
    const domeH = 0.48 * Math.pow(Math.max(0, 1 - Math.pow(radXZ / 0.66, 1.7)), 0.85);
    const y = (0.12 + rng() * 0.88) * domeH + 0.018;
    const size = 0.021 + rng() * 0.022;
    items.push({ x, y, z, size, loose: false });
  }
  for (let i = 0; i < 46; i++) {
    const theta = rng() * Math.PI * 2;
    const radXZ = 0.62 + rng() * 0.24;
    const x = Math.cos(theta) * radXZ;
    const z = Math.sin(theta) * radXZ;
    const size = 0.018 + rng() * 0.018;
    items.push({ x, y: size * 0.55, z, size, loose: true });
  }

  // Faceted irregular 3D rock polyhedron (octahedron + equator ring with random fractured displacement)
  const baseDirs = [
    [0, 1, 0],
    [1, 0.35, 0], [0.5, 0.35, 0.866], [-0.5, 0.35, 0.866], [-1, 0.35, 0], [-0.5, 0.35, -0.866], [0.5, 0.35, -0.866],
    [0.866, -0.35, 0.5], [0, -0.35, 1], [-0.866, -0.35, 0.5], [-0.866, -0.35, -0.5], [0, -0.35, -1], [0.866, -0.35, -0.5],
    [0, -1, 0],
  ];
  const faces = [
    [0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 6], [0, 6, 1],
    [1, 7, 2], [2, 7, 8], [2, 8, 3], [3, 8, 9], [3, 9, 4], [4, 9, 10], [4, 10, 5], [5, 10, 11], [5, 11, 6], [6, 11, 12], [6, 12, 1], [1, 12, 7],
    [13, 8, 7], [13, 9, 8], [13, 10, 9], [13, 11, 10], [13, 12, 11], [13, 7, 12],
  ];

  for (const it of items) {
    const seed = rng();
    const delay = Math.min(0.55, (it.y / 0.52) * 0.42 + rng() * 0.12);
    const fallH = 0.55 + rng() * 0.48;
    const anim = [delay, fallH, seed];
    const center = [it.x, it.y, it.z];

    const rx = it.size * (0.8 + rng() * 0.45);
    const ry = it.size * (0.7 + rng() * 0.4);
    const rz = it.size * (0.8 + rng() * 0.45);
    const ay = rng() * Math.PI * 2;
    const ax = (rng() - 0.5) * 1.4;
    const cy = Math.cos(ay), sy = Math.sin(ay);
    const cx = Math.cos(ax), sx = Math.sin(ax);

    const pts = baseDirs.map(([dx, dy, dz]) => {
      const m = 0.72 + rng() * 0.46;
      const vx = dx * m * rx;
      const vy = dy * m * ry;
      const vz = dz * m * rz;
      // Rotate X then Y
      const y1 = vy * cx - vz * sx;
      const z1 = vy * sx + vz * cx;
      const x2 = vx * cy - z1 * sy;
      const z2 = vx * sy + z1 * cy;
      return [x2, y1, z2];
    });

    for (let f = 0; f < faces.length; f++) {
      const [i0, i1, i2] = faces[f];
      const p0 = pts[i0], p1 = pts[i1], p2 = pts[i2];
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
      const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const n = [nx, ny, nz];
      pushTri(verts, center, p0, p1, p2, n, n, n, anim, 0.85, 0.85, 0.85);
    }

    if (it.loose || it.y < 0.08) {
      pushShadowDisc(shadows, center, it.size, anim);
    }
  }

  return { vertices: new Float32Array(verts), shadows: new Float32Array(shadows) };
}

function buildPo3D() {
  const rng = mulberry32(62002);
  const verts = [];
  const shadows = [];

  // 1) High-subdivision 3D Conical Powder Pile (~34 deg natural angle of repose, irregular base)
  const rings = 18;
  const segs = 44;
  const maxR = 0.66;
  const coneH = 0.47;
  const seedCone = 0.413;
  const animCone = [0.02, 0.0, seedCone];

  const baseJitter = Array.from({ length: segs }, (_, s) => {
    const a = (s / segs) * Math.PI * 2;
    return 1.0 + 0.08 * Math.sin(a * 3 + 0.5) + 0.05 * Math.cos(a * 5 - 1.1) + (rng() - 0.5) * 0.04;
  });

  const grid = [];
  for (let r = 0; r <= rings; r++) {
    const u = r / rings; // 0 = apex, 1 = floor perimeter
    const row = [];
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const rad = u * maxR * baseJitter[s];
      const slopeNoise = u > 0.06 && u < 0.96 ? (rng() - 0.5) * 0.012 : 0;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      // Natural conical slope curving smoothly at apex & flaring slightly onto table floor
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
        const nx = (p[0] / horiz) * 0.58;
        const nz = (p[2] / horiz) * 0.58;
        const ny = 0.81;
        return [nx, ny, nz];
      };
      const n00 = calcN(p00), n01 = calcN(p01), n10 = calcN(p10), n11 = calcN(p11);

      pushTri(verts, [0, 0, 0], p00, p10, p11, n00, n10, n11, animCone, 0.3, 0.6, 0.6);
      pushTri(verts, [0, 0, 0], p00, p11, p01, n00, n11, n01, animCone, 0.3, 0.6, 0.3);
    }
  }

  // 2) Loose fine powder clumps & dust scattered around the base on the studio surface
  const tinyBoxDirs = [
    [0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1, 0],
  ];
  const tinyFaces = [
    [0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1],
    [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4],
  ];

  for (let i = 0; i < 320; i++) {
    const a = rng() * Math.PI * 2;
    const u = 0.78 + Math.pow(rng(), 0.75) * 0.55;
    const rad = maxR * u;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad;
    const onCone = u < 1.0;
    const y = onCone ? coneH * Math.pow(1 - u, 1.06) + 0.004 : 0.004;
    const sz = 0.0045 + rng() * (onCone ? 0.006 : 0.009);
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

  // 3) Pouring stream particles (visible ONLY during entrance animation via fallH > 0.5)
  for (let i = 0; i < 120; i++) {
    const a = rng() * Math.PI * 2;
    const rad = rng() * 0.05;
    const sz = 0.005 + rng() * 0.006;
    const seed = rng();
    const anim = [0.0, 1.0, seed]; // fallH = 1.0 flags stream particles
    const center = [Math.cos(a) * rad, 0.5, Math.sin(a) * rad];
    for (let f = 0; f < tinyFaces.length; f++) {
      const [i0, i1, i2] = tinyFaces[f];
      const p0 = tinyBoxDirs[i0].map((v) => v * sz);
      const p1 = tinyBoxDirs[i1].map((v) => v * sz);
      const p2 = tinyBoxDirs[i2].map((v) => v * sz);
      const n = [0, 0.7, 0.7];
      pushTri(verts, center, p0, p1, p2, n, n, n, anim, 0.5, 0.5, 0.5);
    }
  }

  pushShadowDisc(shadows, [0, 0, 0], maxR * 0.85, animCone);
  return { vertices: new Float32Array(verts), shadows: new Float32Array(shadows) };
}

function buildPellet3D() {
  const rng = mulberry32(62003);
  const verts = [];
  const shadows = [];

  const items = [];
  const totalHeap = 210;
  for (let i = 0; i < totalHeap; i++) {
    const u = Math.pow(rng(), 0.58);
    const theta = rng() * Math.PI * 2;
    const radXZ = u * 0.62;
    const x = Math.cos(theta) * radXZ;
    const z = Math.sin(theta) * radXZ;
    const domeH = 0.44 * Math.pow(Math.max(0, 1 - Math.pow(radXZ / 0.65, 1.7)), 0.85);
    const y = (0.1 + rng() * 0.9) * domeH + 0.016;
    items.push({ x, y, z, loose: false });
  }
  for (let i = 0; i < 36; i++) {
    const theta = rng() * Math.PI * 2;
    const radXZ = 0.60 + rng() * 0.24;
    items.push({ x: Math.cos(theta) * radXZ, y: 0.014, z: Math.sin(theta) * radXZ, loose: true });
  }

  const sides = 9;
  for (const it of items) {
    const seed = rng();
    const delay = Math.min(0.55, (it.y / 0.48) * 0.42 + rng() * 0.12);
    const fallH = 0.55 + rng() * 0.48;
    const anim = [delay, fallH, seed];
    const center = [it.x, it.y, it.z];

    const halfLen = 0.028 + rng() * 0.022;
    const cylRad = 0.011 + rng() * 0.004;
    const yaw = rng() * Math.PI * 2;
    const pitch = (rng() - 0.5) * 0.85;
    const cY = Math.cos(yaw), sY = Math.sin(yaw);
    const cP = Math.cos(pitch), sP = Math.sin(pitch);

    const rotVec = (vx, vy, vz) => {
      const y1 = vy * cP - vz * sP;
      const z1 = vy * sP + vz * cP;
      return [vx * cY - z1 * sY, y1, vx * sY + z1 * cY];
    };

    const ringL = [];
    const ringR = [];
    const ringNorms = [];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const ly = Math.cos(a) * cylRad;
      const lz = Math.sin(a) * cylRad;
      ringL.push(rotVec(-halfLen, ly, lz));
      ringR.push(rotVec(halfLen, ly, lz));
      ringNorms.push(rotVec(0, Math.cos(a), Math.sin(a)));
    }

    const capLCenter = rotVec(-halfLen, 0, 0);
    const capRCenter = rotVec(halfLen, 0, 0);
    const capLNorm = rotVec(-1, 0, 0);
    const capRNorm = rotVec(1, 0, 0);

    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      const n0 = ringNorms[s];
      const n1 = ringNorms[sn];
      // Cylinder barrel quads
      pushTri(verts, center, ringL[s], ringR[s], ringR[sn], n0, n0, n1, anim, 0.35, 0.35, 0.35);
      pushTri(verts, center, ringL[s], ringR[sn], ringL[sn], n0, n1, n1, anim, 0.35, 0.35, 0.35);
      // Visible flat cut end-caps with highlighted rim edges
      pushTri(verts, center, capLCenter, ringL[sn], ringL[s], capLNorm, capLNorm, capLNorm, anim, 0.2, 1.0, 1.0);
      pushTri(verts, center, capRCenter, ringR[s], ringR[sn], capRNorm, capRNorm, capRNorm, anim, 0.2, 1.0, 1.0);
    }

    if (it.loose || it.y < 0.08) {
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

    // Pass 0: Continuous studio floor/cyclorama (no sharp horizon line)
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.studioProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.studioQuad);
    gl.enableVertexAttribArray(this.studioLocs.aPos);
    gl.vertexAttribPointer(this.studioLocs.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(this.studioLocs.uAspect, this.aspect);
    gl.uniform2f(this.studioLocs.uCursor, cursorX, cursorY);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(this.studioLocs.aPos);

    const yaw = reducedMotion ? 0.35 : timeSec * 0.16 + cursorX * 0.32;
    const pitch = reducedMotion ? 0.44 : 0.43 + cursorY * 0.1;

    if (reducedMotion || transElapsedMs >= 700 || !prevLine || prevLine === activeLine) {
      this.drawFormat(activeLine, 1.0, 0.0, yaw, pitch);
      return;
    }

    // 700ms format transition: outgoing drops (0..240ms), incoming arrives & settles (120..700ms)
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
