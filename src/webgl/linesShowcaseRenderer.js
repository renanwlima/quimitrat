/**
 * Quimitrat — Macro Product 3D WebGL Showcase for Linhas (Granulado, Pó, Pellet)
 * - Studio Scenario: Soft blurred petrol-blue wall (#1F4450 -> #35606C) behind a perspective
 *   medium-gray stone workbench, warm lateral product key light, and unified base shadow
 * - Circular soft shadows strictly zero at perimeter (zero gray squares)
 * - Grounded contacts for all pieces (zero floating pieces)
 * - Crushed-stone fractured mineral shader on Granulado (zero round sponge pores)
 * - Realistic fine Powder: 34x72 organic conical pile + shader-discarded irregular dust particles
 *   resting strictly outside the base perimeter on the stone bench (zero squares/diamonds/rings)
 */

import { loadCarbonPbrTextures } from './pbrTextures';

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
uniform float uYaw;
uniform float uPitch;
uniform vec2 uCursor;

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float vnoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 3; i++) {
    v += a * vnoise2(p);
    p = m * p * 2.07 + vec2(5.1, 2.3);
    a *= 0.5;
  }
  return v;
}

void main() {
  float sx = vUv.x * 2.0 - 1.0;
  float sy = 1.0 - vUv.y * 2.0;

  // Petrol-blue studio backdrop wall (#1F4450 -> #35606C) with gentle out-of-focus lateral studio glow
  vec3 wallDark  = vec3(0.122, 0.267, 0.314); // #1F4450
  vec3 wallLight = vec3(0.208, 0.376, 0.424); // #35606C
  float wallGrad = clamp((1.0 - vUv.y) * 0.68 + (1.0 - vUv.x) * 0.32, 0.0, 1.0);
  vec3 wallCol = mix(wallDark, wallLight, smoothstep(0.05, 0.92, wallGrad));
  // Subtle warm studio key light spill on left side of backdrop wall
  float wallGlow = exp(-length(vec2((vUv.x - 0.18) * uAspect, vUv.y - 0.24)) * 1.45);
  wallCol += vec3(0.055, 0.068, 0.068) * wallGlow;

  // Solve intersection with horizontal stone workbench plane (y = 0) matching MESH_3D_VERT camera
  float camDist = 1.98;
  float fov = 2.45;
  float vy = (sy + 0.17) / fov;
  float cP = cos(uPitch);
  float sP = sin(uPitch);
  float denom = sP - vy * cP;

  vec3 col = wallCol;

  if (denom > 0.02) {
    float z1 = (-vy * camDist) / denom;
    if (z1 > -1.35 && z1 < 2.4) {
      float pz = max(0.35, camDist - z1 * cP);
      float x1 = (sx * uAspect * pz) / fov;

      // Subtle matte medium-gray stone workbench texture, softly out-of-focus toward back edge
      float backBlur = smoothstep(-0.35, -1.32, z1);
      vec2 benchUv = vec2(x1, z1) * 3.6;
      float stoneMacro = fbm2(benchUv);
      float stoneFine = mix(vnoise2(benchUv * 7.5), 0.5, backBlur * 0.85);
      float stoneSpeck = mix(vnoise2(benchUv * 18.0), 0.5, backBlur);

      vec3 stoneMid  = vec3(0.515, 0.538, 0.556);
      vec3 stoneWarm = vec3(0.585, 0.592, 0.596);
      vec3 stoneCool = vec3(0.415, 0.448, 0.472);

      // Warm lateral light falloff from the left (-x1)
      float lateralLight = smoothstep(1.25, -1.15, x1 + z1 * 0.18);
      vec3 benchCol = mix(stoneCool, stoneMid, smoothstep(0.15, 0.85, lateralLight));
      benchCol = mix(benchCol, stoneWarm, lateralLight * 0.42);
      benchCol *= mix(0.90, 1.08, stoneMacro * 0.55 + stoneFine * 0.30 + stoneSpeck * 0.15);

      // Rotate into pile-local XZ so the base ground shadow hugs the product and casts away from left key light
      float cY = cos(uYaw);
      float sY = sin(uYaw);
      float wx = x1 * cY + z1 * sY;
      float wz = -x1 * sY + z1 * cY;
      vec2 shShift = vec2(x1 - 0.11, z1 + 0.04);
      float dShadow = length(shShift / vec2(0.76, 0.68));
      float dCore = length(vec2(wx, wz) / vec2(0.66, 0.66));
      float groundShadow = exp(-dShadow * dShadow * 1.95) * 0.48 + exp(-dCore * dCore * 2.55) * 0.36;
      benchCol *= 1.0 - clamp(groundShadow, 0.0, 0.68);

      // Soft depth-of-field edge along the back of the stone bench into the petrol-blue wall
      float benchMask = smoothstep(-1.32, -0.96, z1);
      // Slight horizon darkening right where wall meets bench
      float cornerCrease = exp(-abs(z1 + 1.08) * 6.5) * 0.14;
      col = mix(wallCol * (1.0 - cornerCrease), benchCol, benchMask);
    }
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

const SHADOW_3D_VERT = `
precision highp float;
attribute vec3 aRestCenter;
attribute vec3 aLocal;
attribute vec2 aQuadUv;
attribute vec3 aAnim; // x=delay, y=fallHeight, z=seed
uniform float uAspect;
uniform float uYaw;
uniform float uPitch;
uniform float uAnimT;
uniform float uMode; // 0=rest, 1=in, -1=out
uniform float uKind; // 0=granulado, 1=po, 2=pellet
varying vec2 vQuadUv;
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
  // Offset shadow slightly toward the right (+X) away from the warm left lateral studio light
  vec3 floorPos = vec3(center.x + aLocal.x * scaleMul + 0.022, 0.001, center.z + aLocal.z * scaleMul + 0.012);

  float cY = cos(uYaw);
  float sY = sin(uYaw);
  float cP = cos(uPitch);
  float sP = sin(uPitch);
  vec2 clip = projectPoint(floorPos, cY, sY, cP, sP, uAspect);

  vQuadUv = aQuadUv;
  vAlpha = alpha;
  gl_Position = vec4(clip, 0.92, 1.0);
}
`;

const SHADOW_3D_FRAG = `
precision highp float;
varying vec2 vQuadUv;
varying float vAlpha;
void main() {
  // Normalized circular falloff strictly reaching 0 inside the quad (zero square corners)
  float d = length(vQuadUv);
  if (d >= 1.0) discard;
  float falloff = 1.0 - smoothstep(0.0, 1.0, d);
  float a = pow(falloff, 1.85) * 0.34 * vAlpha;
  if (a <= 0.004) discard;
  gl_FragColor = vec4(0.04, 0.05, 0.06, a);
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
varying vec3 vLocalNormal;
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
      center.y *= ease;
      local.y *= ease;
    } else {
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
    center.y -= pow(outP, 1.6) * 0.26;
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

  // Per-piece unique object-local offset & scale so adjacent chunks never repeat texture
  float angObj = seed * 6.28318 * 3.1;
  float cO = cos(angObj);
  float sO = sin(angObj);
  vec3 rotLocal = vec3(aLocalPos.x * cO - aLocalPos.z * sO, aLocalPos.y, aLocalPos.x * sO + aLocalPos.z * cO);
  vec3 rotNorm = vec3(aNormal.x * cO - aNormal.z * sO, aNormal.y, aNormal.x * sO + aNormal.z * cO);
  vLocalNormal = normalize(rotNorm);
  float granScale = 28.0 + fract(seed * 7.3) * 18.0;
  vObjPos = rotLocal * (uKind < 0.5 ? granScale : (uKind < 1.5 ? 8.5 : 14.0))
    + vec3(fract(seed * 13.7) * 7.3, fract(seed * 29.1) * 11.7, fract(seed * 7.3) * 5.9);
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
varying vec3 vLocalNormal;
varying float vSeed;
varying float vEdge;
varying float vAlpha;
varying float vHeight;
varying float vRadial;
uniform float uKind;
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

float stoneField3D(vec3 p, float kindVal, float seedVal, out float cavityOut, out float gritOut) {
  if (kindVal > 0.5 && kindVal < 1.5) {
    // Pó: ultra-fine sand/dust grain texture with subtle ripples, zero holes
    float fineDust = vnoise3(p * 13.5) * 0.55 + vnoise3(p * 28.0) * 0.45;
    float slopeGrain = fbm3(p * 4.5);
    cavityOut = 0.0;
    gritOut = fineDust;
    return slopeGrain * 0.55 + fineDust * 0.45;
  }

  vec3 warp = vec3(vnoise3(p * 1.4), vnoise3(p * 1.4 + 13.1), vnoise3(p * 1.4 + 29.7)) * 0.35;
  float mineral = fbm3(p * 2.1 + warp);
  float fineGrit = vnoise3(p * 9.5) * 0.58 + vnoise3(p * 20.0) * 0.42;
  float stria = pow(1.0 - abs(vnoise3(p * vec3(1.2, 5.2, 2.0) + warp * 0.5) * 2.0 - 1.0), 4.0);
  float fissure = smoothstep(0.84, 0.96, 1.0 - abs(vnoise3(p * 1.9 + warp * 1.4) * 2.0 - 1.0));

  float bigCav = smoothstep(0.77, 0.91, fbm3(p * 1.15 + vec3(seedVal * 5.0, 2.1, 8.3)));
  float smCav  = smoothstep(0.81, 0.93, fbm3(p * 3.1 + vec3(4.1, 9.2, 1.7)));
  cavityOut = clamp(bigCav * 0.78 + smCav * 0.45 + fissure * 0.58, 0.0, 1.0);
  gritOut = fineGrit;

  return mineral * 0.48 + fineGrit * 0.24 - stria * 0.16 - fissure * 0.40 - bigCav * 0.56 - smCav * 0.28;
}

void main() {
  if (vAlpha <= 0.02) discard;

  vec3 N = normalize(vWorldNormal);
  vec3 p = vObjPos;

  // Granulado: dual-scale photographic CC0 PBR triplanar matching crushed activated carbon reference
  if (uKind < 0.5) {
    vec3 blendW = pow(abs(normalize(vLocalNormal)), vec3(4.0));
    blendW /= max(dot(blendW, vec3(1.0)), 0.0001);

    vec3 pFine = p * 2.5 + vec3(2.3, 4.1, 1.7);
    vec3 texCol = mix(
      triplanarSample(uTexColor, p, blendW).rgb,
      triplanarSample(uTexColor, pFine, blendW).rgb,
      0.42
    );
    vec3 mapNBase = triplanarSample(uTexNormal, p, blendW).xyz * 2.0 - 1.0;
    vec3 mapNFine = triplanarSample(uTexNormal, pFine, blendW).xyz * 2.0 - 1.0;
    vec3 mapN = normalize(mapNBase * 0.65 + mapNFine * 0.55);
    float rough = mix(
      triplanarSample(uTexRough, p, blendW).r,
      triplanarSample(uTexRough, pFine, blendW).r,
      0.40
    );
    float ao = triplanarSample(uTexAO, p, blendW).r;

    vec3 t1 = normalize(abs(N.y) < 0.99 ? cross(vec3(0.0, 1.0, 0.0), N) : cross(vec3(1.0, 0.0, 0.0), N));
    vec3 t2 = cross(N, t1);
    N = normalize(N + t1 * (mapN.x * 0.95) + t2 * (mapN.y * 0.95));

    vec3 keyDir = normalize(vec3(-0.82, 0.44, 0.36));
    vec3 fillDir = normalize(vec3(0.64, 0.28, -0.58));
    float diffKey = max(dot(N, keyDir), 0.0);
    float diffFill = max(dot(N, fillDir), 0.0);

    float luma = dot(texCol, vec3(0.299, 0.587, 0.114));
    float rockShade = mix(0.24, 1.18, smoothstep(0.18, 0.72, luma));
    float toneVar = 0.76 + fract(vSeed * 17.3) * 0.44;

    vec3 baseDark = vec3(0.016, 0.018, 0.021);
    vec3 midChar  = vec3(0.092, 0.098, 0.106) * toneVar * rockShade;
    vec3 highChar = vec3(0.260, 0.275, 0.290) * toneVar * rockShade;

    vec3 warmTint = vec3(1.05, 1.01, 0.95);
    vec3 coolFill = vec3(0.55, 0.78, 0.86);

    vec3 col = baseDark + midChar * (0.16 + diffKey * 0.94) * warmTint + highChar * pow(diffKey, 1.70) * 0.48 * warmTint;
    col += vec3(0.042, 0.052, 0.062) * coolFill * diffFill * 0.36;

    // ~22% of broken charcoal pieces show glassy/vitreous conchoidal carbon glint
    vec3 halfDir = normalize(keyDir + vec3(0.0, 0.0, 1.0));
    float vitreous = smoothstep(0.72, 0.92, fract(vSeed * 41.7));
    float specGate = clamp(1.08 - rough * 0.70, 0.18, 1.0);
    float microGlint = pow(max(dot(N, halfDir), 0.0), 40.0) * (0.14 + 0.56 * vitreous) * specGate;
    col += vec3(0.32, 0.33, 0.34) * warmTint * microGlint;

    float fresnel = pow(1.0 - max(N.z, 0.0), 2.1);
    col += vec3(0.140, 0.152, 0.165) * fresnel * (0.25 + 0.75 * diffKey) * (0.45 + 0.55 * vEdge);

    col *= mix(0.28, 1.08, ao);

    float groundAO = smoothstep(0.0, 0.09, vHeight);
    float innerAO = smoothstep(0.06, 0.46, vRadial + vHeight * 0.9);
    col *= mix(0.48, 1.0, groundAO) * mix(0.58, 1.0, innerAO);

    gl_FragColor = vec4(col, vAlpha);
    return;
  }

  float eps = 0.048;
  float cavC, cavX, cavY, gritC, unusedG;
  float hC = stoneField3D(p, uKind, vSeed, cavC, gritC);
  float hX = stoneField3D(p + vec3(eps, 0.0, 0.0), uKind, vSeed, cavX, unusedG);
  float hY = stoneField3D(p + vec3(0.0, eps, 0.0), uKind, vSeed, cavY, unusedG);

  float extrusionStreak = uKind > 1.5 ? vnoise3(vec3(p.x * 0.45, p.y * 24.0, p.z * 24.0)) : 0.5;
  float bumpGain = uKind > 0.5 && uKind < 1.5 ? 0.85 : 1.55;
  N = normalize(N + vec3((hC - hX) * bumpGain, (hC - hY) * bumpGain, (gritC - 0.5) * 0.24));

  // Warm lateral product key light from left + subtle petrol-blue backdrop fill from right/back
  vec3 keyDir = normalize(vec3(-0.82, 0.44, 0.36));
  vec3 fillDir = normalize(vec3(0.64, 0.28, -0.58));
  float diffKey = max(dot(N, keyDir), 0.0);
  float diffFill = max(dot(N, fillDir), 0.0);

  float toneVar = uKind < 0.5
    ? 0.74 + fract(vSeed * 17.3) * 0.50
    : 0.84 + fract(vSeed * 17.3) * 0.32;
  vec3 baseDark = uKind < 0.5 ? vec3(0.112, 0.126, 0.140) : vec3(0.072, 0.082, 0.092);
  vec3 midChar  = (uKind < 0.5 ? vec3(0.228, 0.252, 0.276) : vec3(0.148, 0.165, 0.182)) * toneVar;
  vec3 highChar = (uKind < 0.5 ? vec3(0.382, 0.408, 0.436) : vec3(0.285, 0.308, 0.332)) * toneVar;

  // Warm lateral key tint & cool petrol-blue fill tint
  vec3 warmTint = vec3(1.06, 1.01, 0.94);
  vec3 coolFill = vec3(0.55, 0.78, 0.86);

  vec3 col = baseDark + midChar * (0.28 + diffKey * 0.85) * warmTint + highChar * pow(diffKey, 1.55) * 0.44 * warmTint;
  col += vec3(0.068, 0.082, 0.094) * coolFill * diffFill * 0.46;

  // Matte micro-glints on lit stone faces (Granulado & Pellet)
  if (uKind < 0.5 || uKind > 1.5) {
    vec3 halfDir = normalize(keyDir + vec3(0.0, 0.0, 1.0));
    float microGlint = pow(max(dot(N, halfDir), 0.0), 26.0) * (0.14 + 0.12 * gritC);
    col += vec3(0.22, 0.225, 0.22) * warmTint * microGlint;
  }

  float fresnel = pow(1.0 - max(N.z, 0.0), 2.0);
  float rimGain = uKind < 0.5 ? 0.145 : (uKind > 1.5 ? 0.10 : 0.055);
  col += vec3(rimGain, rimGain * 1.12, rimGain * 1.24) * fresnel * (0.25 + 0.75 * diffKey) * (0.45 + 0.55 * vEdge);

  col *= mix(0.78, 1.15, gritC * 0.65 + (uKind > 0.5 && uKind < 1.5 ? 0.22 : 0.0));
  if (uKind > 1.5) {
    col *= mix(0.84, 1.14, extrusionStreak);
  }
  col *= (1.0 - cavC * (uKind < 0.5 ? 0.66 : 0.48));

  // Contact occlusion where pile touches stone bench
  float groundAO = smoothstep(0.0, 0.09, vHeight);
  float innerAO = smoothstep(0.06, 0.46, vRadial + vHeight * 0.9);
  col *= mix(uKind > 0.5 && uKind < 1.5 ? 0.78 : 0.72, 1.0, groundAO) * mix(0.80, 1.0, innerAO);

  gl_FragColor = vec4(col, vAlpha);
}
`;

// Dedicated irregular-shape dust shader for Pó (strictly non-square, grounded on y = 0 bench)
const DUST_3D_VERT = `
precision highp float;
attribute vec3 aCenter;
attribute vec2 aQuadUv;
attribute vec3 aProps; // x=size, y=seed, z=streamFlag (0=bench dust, 1=pour stream)
uniform float uAspect;
uniform float uYaw;
uniform float uPitch;
uniform float uAnimT;
uniform float uMode; // 0=rest, 1=in, -1=out
varying vec2 vQuadUv;
varying float vSeed;
varying float vAlpha;

void main() {
  float sz = aProps.x;
  float seed = aProps.y;
  float isStream = aProps.z;

  vec3 c = aCenter;
  float alpha = 1.0;

  if (uMode > 0.5) {
    if (isStream > 0.5) {
      float streamT = fract(uAnimT * 1.65 + seed);
      c.y = mix(0.62, 0.22, streamT);
      c.x *= (0.3 + streamT * 0.7);
      c.z *= (0.3 + streamT * 0.7);
      alpha = (1.0 - smoothstep(0.55, 0.92, uAnimT)) * 0.72;
    } else {
      float delay = 0.18 + fract(seed * 13.7) * 0.45;
      float t = clamp((uAnimT - delay) / 0.45, 0.0, 1.0);
      alpha = t * (0.45 + fract(seed * 7.1) * 0.45);
    }
  } else if (uMode < -0.5) {
    if (isStream > 0.5) {
      alpha = 0.0;
    } else {
      float outP = clamp(uAnimT * 1.35, 0.0, 1.0);
      alpha = (1.0 - outP) * (0.45 + fract(seed * 7.1) * 0.45);
      c.x += (fract(seed * 19.3) - 0.5) * 0.18 * outP;
      c.z += (fract(seed * 31.7) - 0.5) * 0.18 * outP;
    }
  } else {
    if (isStream > 0.5) alpha = 0.0;
    else alpha = 0.48 + fract(seed * 7.1) * 0.44;
  }

  // Bench dust lies flat on the stone tabletop (y = 0.002); stream dust faces camera
  vec3 wPos = isStream > 0.5
    ? c
    : vec3(c.x + aQuadUv.x * sz, 0.002, c.z + aQuadUv.y * sz);

  float cY = cos(uYaw);
  float sY = sin(uYaw);
  float cP = cos(uPitch);
  float sP = sin(uPitch);

  float x1 = wPos.x * cY - wPos.z * sY;
  float z1 = wPos.x * sY + wPos.z * cY;
  float y2 = wPos.y * cP - z1 * sP;
  float z2 = wPos.y * sP + z1 * cP;

  float camDist = 1.98;
  float fov = 2.45;
  float pz = max(0.35, camDist - z2);
  float sx = (x1 * fov) / (pz * uAspect);
  float sy = (y2 * fov) / pz - 0.17;
  if (isStream > 0.5) {
    sx += (aQuadUv.x * sz * fov) / (pz * uAspect);
    sy += (aQuadUv.y * sz * fov) / pz;
  }
  float ndcZ = clamp(0.5 - z2 * 0.35, -0.95, 0.90);

  vQuadUv = aQuadUv;
  vSeed = seed;
  vAlpha = alpha;
  gl_Position = vec4(sx, sy, ndcZ, 1.0);
}
`;

const DUST_3D_FRAG = `
precision highp float;
varying vec2 vQuadUv;
varying float vSeed;
varying float vAlpha;
void main() {
  if (vAlpha <= 0.02) discard;
  float ang = atan(vQuadUv.y, vQuadUv.x);
  float lobe = 0.68
    + 0.16 * cos(ang * 2.0 + vSeed * 6.28318)
    + 0.11 * sin(ang * 3.0 - vSeed * 9.42)
    + 0.06 * cos(ang * 4.0 + vSeed * 15.7);
  float d = length(vQuadUv) / lobe;
  if (d >= 1.0) discard;

  float edgeSoft = smoothstep(1.0, 0.45, d);
  float shade = 0.10 + fract(vSeed * 19.7) * 0.07;
  gl_FragColor = vec4(shade, shade * 1.08, shade * 1.15, vAlpha * edgeSoft);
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
  const r = Math.min(0.11, radius * 1.48);
  const c = center;
  const corners = [
    [-1, -1], [1, -1], [1, 1],
    [-1, -1], [1, 1], [-1, 1],
  ];
  for (let i = 0; i < 6; i++) {
    const u = corners[i][0];
    const v = corners[i][1];
    arr.push(c[0], c[1], c[2], u * r, 0, v * r, u, v, anim[0], anim[1], anim[2]);
  }
}

function createBaseIcosphere() {
  const t = (1 + Math.sqrt(5)) / 2;
  const verts = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map(([x, y, z]) => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  });

  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  return { verts, faces };
}

function buildGranulado3D() {
  const rng = mulberry32(62001);
  const verts = [];
  const shadows = [];
  const { verts: icoDirs, faces } = createBaseIcosphere();

  const items = [];
  // Dense packed base core filling mound interior so no light leaks through gaps
  const coreRings = [
    { rad: 0.0, count: 2, yBase: 0.09, sz: 0.068 },
    { rad: 0.11, count: 8, yBase: 0.065, sz: 0.062 },
    { rad: 0.23, count: 14, yBase: 0.038, sz: 0.056 },
    { rad: 0.36, count: 18, yBase: 0.018, sz: 0.048 },
  ];
  for (const ring of coreRings) {
    for (let k = 0; k < ring.count; k++) {
      const a = (k / ring.count) * Math.PI * 2 + rng() * 0.4;
      items.push({
        x: Math.cos(a) * ring.rad,
        y: ring.yBase + rng() * 0.025,
        z: Math.sin(a) * ring.rad,
        size: ring.sz * (0.9 + rng() * 0.18),
        domeLimit: 0.45,
        grounded: false,
      });
    }
  }

  // ~640 smaller sieved activated-carbon grains forming a compact tall central mound matching Po's volume
  for (let i = 0; i < 640; i++) {
    const u = Math.pow(rng(), 0.56);
    const theta = rng() * Math.PI * 2;
    const radXZ = u * 0.63;
    const x = Math.cos(theta) * radXZ;
    const z = Math.sin(theta) * radXZ;
    const domeH = 0.46 * Math.pow(Math.max(0, 1 - Math.pow(radXZ / 0.65, 1.48)), 0.90);
    const size = 0.019 + rng() * 0.016;
    const shellBias = rng() < 0.55 ? 0.72 + rng() * 0.28 : 0.14 + rng() * 0.58;
    const rawY = shellBias * Math.max(0, domeH - size * 0.35);
    items.push({
      x,
      y: rawY,
      z,
      size,
      domeLimit: domeH,
      grounded: rawY < size * 1.15 || radXZ > 0.55,
    });
  }

  // Grounded loose sieved grains along the outer base perimeter on y = 0
  for (let i = 0; i < 42; i++) {
    const theta = rng() * Math.PI * 2;
    const radXZ = 0.63 + rng() * 0.14;
    const size = 0.017 + rng() * 0.014;
    items.push({
      x: Math.cos(theta) * radXZ,
      y: 0,
      z: Math.sin(theta) * radXZ,
      size,
      domeLimit: 0.04,
      grounded: true,
    });
  }

  for (let idx = 0; idx < items.length; idx++) {
    const it = items[idx];
    const seed = rng();
    const rx = it.size * (0.72 + rng() * 0.62);
    const ry = it.size * (0.58 + rng() * 0.46);
    const rz = it.size * (0.72 + rng() * 0.62);
    const ay = rng() * Math.PI * 2;
    const ax = (rng() - 0.5) * 1.4;
    const cy = Math.cos(ay), sy = Math.sin(ay);
    const cx = Math.cos(ax), sx = Math.sin(ax);

    const c1 = [rng() - 0.5, rng() - 0.5, rng() - 0.5];
    const c1l = Math.hypot(c1[0], c1[1], c1[2]) || 1;
    c1[0] /= c1l; c1[1] /= c1l; c1[2] /= c1l;
    const c2 = [rng() - 0.5, rng() - 0.5, rng() - 0.5];
    const c2l = Math.hypot(c2[0], c2[1], c2[2]) || 1;
    c2[0] /= c2l; c2[1] /= c2l; c2[2] /= c2l;
    const ph1 = rng() * Math.PI * 2;
    const ph2 = rng() * Math.PI * 2;

    let minY = Infinity;
    const pts = icoDirs.map(([dx, dy, dz]) => {
      let m =
        0.92 +
        0.14 * Math.sin(dx * 3.1 + dy * 2.7 + ph1) +
        0.10 * Math.cos(dz * 3.7 - dy * 2.9 + ph2) +
        (rng() - 0.5) * 0.12;
      const dot1 = dx * c1[0] + dy * c1[1] + dz * c1[2];
      const dot2 = dx * c2[0] + dy * c2[1] + dz * c2[2];
      if (dot1 > 0.34) m *= 1.0 - (dot1 - 0.34) * 0.58;
      if (dot2 > 0.44) m *= 1.0 - (dot2 - 0.44) * 0.50;

      const vx = dx * m * rx;
      const vy = dy * m * ry;
      const vz = dz * m * rz;
      const y1 = vy * cx - vz * sx;
      const z1 = vy * sx + vz * cx;
      const x2 = vx * cy - z1 * sy;
      const z2 = vx * sy + z1 * cy;
      if (y1 < minY) minY = y1;
      return [x2, y1, z2];
    });

    // Strictly ground base pieces on y = 0 and clamp interior pieces inside the mound contour (zero floaters)
    const minGroundedY = -minY + 0.001;
    const centerY = it.grounded
      ? minGroundedY
      : Math.min(Math.max(minGroundedY, it.domeLimit), Math.max(minGroundedY, it.y));
    const delay = Math.min(0.48, (centerY / 0.46) * 0.36 + rng() * 0.12);
    const fallH = 0.28 + rng() * 0.18;
    const anim = [delay, fallH, seed];
    const center = [it.x, centerY, it.z];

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
      const mx = (p0[0] + p1[0] + p2[0]) / 3;
      const my = (p0[1] + p1[1] + p2[1]) / 3;
      const mz = (p0[2] + p1[2] + p2[2]) / 3;
      if (nx * mx + ny * my + nz * mz < 0) {
        nx = -nx; ny = -ny; nz = -nz;
      }
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;

      const blendN = (rn) => {
        const bx = nx * 0.94 + rn[0] * 0.06;
        const by = ny * 0.94 + rn[1] * 0.06;
        const bz = nz * 0.94 + rn[2] * 0.06;
        const bl = Math.hypot(bx, by, bz) || 1;
        return [bx / bl, by / bl, bz / bl];
      };

      pushTri(verts, center, p0, p1, p2, blendN(radialNorms[i0]), blendN(radialNorms[i1]), blendN(radialNorms[i2]), anim, 0.92, 0.92, 0.92);
    }

    if (it.grounded || (centerY < 0.05 && idx % 2 === 0)) {
      pushShadowDisc(shadows, center, it.size * 1.15, anim);
    }
  }

  return { vertices: new Float32Array(verts), shadows: new Float32Array(shadows), dust: null };
}

function buildPo3D() {
  const rng = mulberry32(62002);
  const verts = [];
  const shadows = [];
  const dustVerts = [];

  // High-subdivision conical powder pile (34 rings x 72 radial segments) with gentle undulations & furrows
  const rings = 34;
  const segs = 72;
  const maxR = 0.66;
  const coneH = 0.48;
  const seedCone = 0.413;
  const animCone = [0.02, 0.0, seedCone];

  const baseRadiusFactor = (a) =>
    1.0 +
    0.095 * Math.sin(a * 2 + 0.7) +
    0.068 * Math.cos(a * 3 - 0.9) +
    0.045 * Math.sin(a * 5 + 1.8) +
    0.026 * Math.cos(a * 7 - 0.4);

  const grid = [];
  for (let r = 0; r <= rings; r++) {
    const u = r / rings; // 0 = apex, 1 = irregular perimeter meeting stone bench
    const row = [];
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const rad = u * maxR * baseRadiusFactor(a);
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;

      // Subtle vertical gravity furrows & organic surface undulations on the slope
      const env = Math.sin(u * Math.PI);
      const furrow =
        (Math.sin(a * 11 + Math.sin(u * 4.2) * 1.4) * 0.0055 +
          Math.cos(a * 17 - u * 5.0) * 0.0032) *
        env;
      // Gently flare and flatten slope into bench at the base (no hard polygonal edge)
      const baseEase = 1 - u;
      const rawY = coneH * Math.pow(baseEase, 1.18) * (1 - 0.12 * Math.exp(-baseEase * 12));
      const y = Math.max(0.0, rawY + furrow);
      row.push([x, y, z]);
    }
    grid.push(row);
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      const sp = (s + segs - 1) % segs;
      const rPrev = Math.max(0, r - 1);
      const rNext = Math.min(rings, r + 1);

      const calcVertexNormal = (ri, si) => {
        const s0 = (si + segs - 1) % segs;
        const s1 = (si + 1) % segs;
        const r0 = Math.max(0, ri - 1);
        const r1 = Math.min(rings, ri + 1);
        const pa = grid[ri][s0];
        const pb = grid[ri][s1];
        const pc = grid[r0][si];
        const pd = grid[r1][si];
        const tx = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
        const tr = [pd[0] - pc[0], pd[1] - pc[1], pd[2] - pc[2]];
        let nx = tr[1] * tx[2] - tr[2] * tx[1];
        let ny = tr[2] * tx[0] - tr[0] * tx[2];
        let nz = tr[0] * tx[1] - tr[1] * tx[0];
        if (ny < 0) {
          nx = -nx; ny = -ny; nz = -nz;
        }
        const l = Math.hypot(nx, ny, nz) || 1;
        return [nx / l, ny / l, nz / l];
      };

      const p00 = grid[r][s];
      const p01 = grid[r][sn];
      const p10 = grid[r + 1][s];
      const p11 = grid[r + 1][sn];

      const n00 = calcVertexNormal(r, s);
      const n01 = calcVertexNormal(r, sn);
      const n10 = calcVertexNormal(r + 1, s);
      const n11 = calcVertexNormal(r + 1, sn);

      pushTri(verts, [0, 0, 0], p00, p10, p11, n00, n10, n11, animCone, 0.3, 0.6, 0.6);
      pushTri(verts, [0, 0, 0], p00, p11, p01, n00, n11, n01, animCone, 0.3, 0.6, 0.3);
    }
  }

  // Dedicated irregular fine dust particles strictly OUTSIDE the cone base on the stone bench (no ring, no squares)
  const dustCorners = [
    [-1, -1], [1, -1], [1, 1],
    [-1, -1], [1, 1], [-1, 1],
  ];
  const pushDustQuad = (cx, cy, cz, sz, seed, streamFlag) => {
    for (let k = 0; k < 6; k++) {
      dustVerts.push(cx, cy, cz, dustCorners[k][0], dustCorners[k][1], sz, seed, streamFlag);
    }
  };

  for (let i = 0; i < 900; i++) {
    const a = rng() * Math.PI * 2;
    const edgeR = maxR * baseRadiusFactor(a);
    // Concentrate heavily right outside base perimeter, thinning randomly in asymmetric gusts (never a ring)
    const gustReach = 0.22 + 0.16 * Math.sin(a * 2.1 + 0.9) + 0.08 * Math.cos(a * 3.4 - 0.5);
    const distOut = Math.pow(rng(), 2.2) * gustReach;
    const rad = edgeR * (1.005 + distOut * 0.65);
    if (rad < edgeR * 1.002) continue;

    const x = Math.cos(a) * rad + (rng() - 0.5) * 0.025;
    const z = Math.sin(a) * rad + (rng() - 0.5) * 0.025;
    const actualR = Math.hypot(x, z);
    const actualA = Math.atan2(z, x);
    if (actualR <= maxR * baseRadiusFactor(actualA) * 0.995) continue;

    const sz = 0.0022 + Math.pow(rng(), 2.4) * 0.0068;
    pushDustQuad(x, 0.002, z, sz, rng(), 0.0);
  }

  // Pouring stream particles visible ONLY during 700ms entrance transition
  for (let i = 0; i < 110; i++) {
    const a = rng() * Math.PI * 2;
    const rad = rng() * 0.04;
    const sz = 0.003 + rng() * 0.0045;
    pushDustQuad(Math.cos(a) * rad, 0.45, Math.sin(a) * rad, sz, rng(), 1.0);
  }

  return {
    vertices: new Float32Array(verts),
    shadows: new Float32Array(shadows),
    dust: new Float32Array(dustVerts),
  };
}

function buildPellet3D() {
  const rng = mulberry32(62003);
  const verts = [];
  const shadows = [];

  const items = [];
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + rng() * 0.3;
    const radXZ = Math.pow(rng(), 0.7) * 0.36;
    items.push({
      x: Math.cos(a) * radXZ,
      y: 0.065 + rng() * 0.13,
      z: Math.sin(a) * radXZ,
      grounded: false,
    });
  }

  for (let i = 0; i < 130; i++) {
    const u = Math.pow(rng(), 0.58);
    const theta = rng() * Math.PI * 2;
    const radXZ = u * 0.58;
    const x = Math.cos(theta) * radXZ;
    const z = Math.sin(theta) * radXZ;
    const domeH = 0.41 * Math.pow(Math.max(0, 1 - Math.pow(radXZ / 0.62, 1.7)), 0.85);
    const rawY = (0.18 + rng() * 0.82) * domeH;
    items.push({ x, y: rawY, z, grounded: rawY < 0.055 || radXZ > 0.50 });
  }

  for (let i = 0; i < 12; i++) {
    const theta = rng() * Math.PI * 2;
    const radXZ = 0.60 + rng() * 0.13;
    items.push({
      x: Math.cos(theta) * radXZ,
      y: 0,
      z: Math.sin(theta) * radXZ,
      grounded: true,
    });
  }

  const sides = 10;
  for (const it of items) {
    const seed = rng();
    const cylRad = 0.024 + rng() * 0.011;
    const halfLen = cylRad * (2.1 + rng() * 0.75);
    const bev = cylRad * 0.18;
    const yaw = rng() * Math.PI * 2;
    const pitch = it.grounded ? (rng() - 0.5) * 0.14 : (rng() - 0.5) * 0.76;
    const cY = Math.cos(yaw), sY = Math.sin(yaw);
    const cP = Math.cos(pitch), sP = Math.sin(pitch);

    const rotVec = (vx, vy, vz) => {
      const y1 = vy * cP - vz * sP;
      const z1 = vy * sP + vz * cP;
      return [vx * cY - z1 * sY, y1, vx * sY + z1 * cY];
    };

    const ringEndL = [];
    const ringBevL = [];
    const ringBevR = [];
    const ringEndR = [];
    const nBody = [];
    const nBevL = [];
    const nBevR = [];
    let minY = Infinity;

    const track = (v) => {
      if (v[1] < minY) minY = v[1];
      return v;
    };

    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const chipL = (rng() - 0.5) * cylRad * 0.22;
      const chipR = (rng() - 0.5) * cylRad * 0.22;

      ringEndL.push(track(rotVec(-halfLen + chipL, ca * cylRad * 0.80, sa * cylRad * 0.80)));
      ringBevL.push(track(rotVec(-halfLen + bev, ca * cylRad, sa * cylRad)));
      ringBevR.push(track(rotVec(halfLen - bev, ca * cylRad, sa * cylRad)));
      ringEndR.push(track(rotVec(halfLen + chipR, ca * cylRad * 0.80, sa * cylRad * 0.80)));

      nBody.push(rotVec(0, ca, sa));
      nBevL.push(rotVec(-0.55, ca * 0.84, sa * 0.84));
      nBevR.push(rotVec(0.55, ca * 0.84, sa * 0.84));
    }

    const capLCenter = track(rotVec(-halfLen, 0, 0));
    const capRCenter = track(rotVec(halfLen, 0, 0));
    const capLNorm = rotVec(-1, 0, 0);
    const capRNorm = rotVec(1, 0, 0);

    // Snap base & loose pellets cleanly to the stone workbench (y = 0)
    const centerY = it.grounded ? -minY + 0.001 : Math.max(-minY + 0.001, it.y);
    const delay = Math.min(0.48, (centerY / 0.44) * 0.36 + rng() * 0.12);
    const fallH = 0.28 + rng() * 0.18;
    const anim = [delay, fallH, seed];
    const center = [it.x, centerY, it.z];

    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      pushTri(verts, center, ringBevL[s], ringBevR[s], ringBevR[sn], nBody[s], nBody[s], nBody[sn], anim, 0.35, 0.35, 0.35);
      pushTri(verts, center, ringBevL[s], ringBevR[sn], ringBevL[sn], nBody[s], nBody[sn], nBody[sn], anim, 0.35, 0.35, 0.35);
      pushTri(verts, center, ringEndL[s], ringBevL[s], ringBevL[sn], nBevL[s], nBody[s], nBody[sn], anim, 0.9, 0.65, 0.65);
      pushTri(verts, center, ringEndL[s], ringBevL[sn], ringEndL[sn], nBevL[s], nBody[sn], nBevL[sn], anim, 0.9, 0.65, 0.9);
      pushTri(verts, center, ringBevR[s], ringEndR[s], ringEndR[sn], nBody[s], nBevR[s], nBevR[sn], anim, 0.65, 0.9, 0.9);
      pushTri(verts, center, ringBevR[s], ringEndR[sn], ringBevR[sn], nBody[s], nBevR[sn], nBody[sn], anim, 0.65, 0.9, 0.65);
      pushTri(verts, center, capLCenter, ringEndL[sn], ringEndL[s], capLNorm, capLNorm, capLNorm, anim, 0.2, 1.0, 1.0);
      pushTri(verts, center, capRCenter, ringEndR[s], ringEndR[sn], capRNorm, capRNorm, capRNorm, anim, 0.2, 1.0, 1.0);
    }

    if (it.grounded || centerY < 0.10) {
      pushShadowDisc(shadows, center, halfLen * 1.15, anim);
    }
  }

  return { vertices: new Float32Array(verts), shadows: new Float32Array(shadows), dust: null };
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
      this.warmUp();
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
      uYaw: gl.getUniformLocation(this.studioProg, 'uYaw'),
      uPitch: gl.getUniformLocation(this.studioProg, 'uPitch'),
      uCursor: gl.getUniformLocation(this.studioProg, 'uCursor'),
    };

    this.shadowProg = createProg(gl, SHADOW_3D_VERT, SHADOW_3D_FRAG);
    this.shadowLocs = {
      aRestCenter: gl.getAttribLocation(this.shadowProg, 'aRestCenter'),
      aLocal: gl.getAttribLocation(this.shadowProg, 'aLocal'),
      aQuadUv: gl.getAttribLocation(this.shadowProg, 'aQuadUv'),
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
      uTexColor: gl.getUniformLocation(this.meshProg, 'uTexColor'),
      uTexNormal: gl.getUniformLocation(this.meshProg, 'uTexNormal'),
      uTexRough: gl.getUniformLocation(this.meshProg, 'uTexRough'),
      uTexAO: gl.getUniformLocation(this.meshProg, 'uTexAO'),
    };
    this.pbrTex = loadCarbonPbrTextures(gl);

    this.dustProg = createProg(gl, DUST_3D_VERT, DUST_3D_FRAG);
    this.dustLocs = {
      aCenter: gl.getAttribLocation(this.dustProg, 'aCenter'),
      aQuadUv: gl.getAttribLocation(this.dustProg, 'aQuadUv'),
      aProps: gl.getAttribLocation(this.dustProg, 'aProps'),
      uAspect: gl.getUniformLocation(this.dustProg, 'uAspect'),
      uYaw: gl.getUniformLocation(this.dustProg, 'uYaw'),
      uPitch: gl.getUniformLocation(this.dustProg, 'uPitch'),
      uAnimT: gl.getUniformLocation(this.dustProg, 'uAnimT'),
      uMode: gl.getUniformLocation(this.dustProg, 'uMode'),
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

      let dBuf = null;
      let dCount = 0;
      if (entry.data.dust && entry.data.dust.length > 0) {
        dBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, dBuf);
        gl.bufferData(gl.ARRAY_BUFFER, entry.data.dust, gl.STATIC_DRAW);
        dCount = entry.data.dust.length / 8;
      }

      this.formatBuffers[key] = {
        kind: entry.kind,
        vBuf,
        vCount: entry.data.vertices.length / 13,
        sBuf,
        sCount: entry.data.shadows.length / 11,
        dBuf,
        dCount,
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
      gl.vertexAttribPointer(this.shadowLocs.aRestCenter, 3, gl.FLOAT, false, 11 * FSIZE, 0);
      gl.enableVertexAttribArray(this.shadowLocs.aLocal);
      gl.vertexAttribPointer(this.shadowLocs.aLocal, 3, gl.FLOAT, false, 11 * FSIZE, 3 * FSIZE);
      gl.enableVertexAttribArray(this.shadowLocs.aQuadUv);
      gl.vertexAttribPointer(this.shadowLocs.aQuadUv, 2, gl.FLOAT, false, 11 * FSIZE, 6 * FSIZE);
      gl.enableVertexAttribArray(this.shadowLocs.aAnim);
      gl.vertexAttribPointer(this.shadowLocs.aAnim, 3, gl.FLOAT, false, 11 * FSIZE, 8 * FSIZE);
      gl.uniform1f(this.shadowLocs.uAspect, this.aspect);
      gl.uniform1f(this.shadowLocs.uYaw, yaw);
      gl.uniform1f(this.shadowLocs.uPitch, pitch);
      gl.uniform1f(this.shadowLocs.uAnimT, animT);
      gl.uniform1f(this.shadowLocs.uMode, mode);
      gl.uniform1f(this.shadowLocs.uKind, fb.kind);
      gl.drawArrays(gl.TRIANGLES, 0, fb.sCount);
      gl.disableVertexAttribArray(this.shadowLocs.aRestCenter);
      gl.disableVertexAttribArray(this.shadowLocs.aLocal);
      gl.disableVertexAttribArray(this.shadowLocs.aQuadUv);
      gl.disableVertexAttribArray(this.shadowLocs.aAnim);
    }

    if (fb.vCount > 0) {
      if (this.pbrTex) this.pbrTex.bind(0);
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
      gl.uniform1i(this.meshLocs.uTexColor, 0);
      gl.uniform1i(this.meshLocs.uTexNormal, 1);
      gl.uniform1i(this.meshLocs.uTexRough, 2);
      gl.uniform1i(this.meshLocs.uTexAO, 3);
      gl.drawArrays(gl.TRIANGLES, 0, fb.vCount);
      gl.disableVertexAttribArray(this.meshLocs.aRestCenter);
      gl.disableVertexAttribArray(this.meshLocs.aLocalPos);
      gl.disableVertexAttribArray(this.meshLocs.aNormal);
      gl.disableVertexAttribArray(this.meshLocs.aAnim);
      gl.disableVertexAttribArray(this.meshLocs.aEdge);
      gl.depthMask(true);
    }

    if (fb.dCount > 0 && fb.dBuf) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.useProgram(this.dustProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, fb.dBuf);
      gl.enableVertexAttribArray(this.dustLocs.aCenter);
      gl.vertexAttribPointer(this.dustLocs.aCenter, 3, gl.FLOAT, false, 8 * FSIZE, 0);
      gl.enableVertexAttribArray(this.dustLocs.aQuadUv);
      gl.vertexAttribPointer(this.dustLocs.aQuadUv, 2, gl.FLOAT, false, 8 * FSIZE, 3 * FSIZE);
      gl.enableVertexAttribArray(this.dustLocs.aProps);
      gl.vertexAttribPointer(this.dustLocs.aProps, 3, gl.FLOAT, false, 8 * FSIZE, 5 * FSIZE);
      gl.uniform1f(this.dustLocs.uAspect, this.aspect);
      gl.uniform1f(this.dustLocs.uYaw, yaw);
      gl.uniform1f(this.dustLocs.uPitch, pitch);
      gl.uniform1f(this.dustLocs.uAnimT, animT);
      gl.uniform1f(this.dustLocs.uMode, mode);
      gl.drawArrays(gl.TRIANGLES, 0, fb.dCount);
      gl.disableVertexAttribArray(this.dustLocs.aCenter);
      gl.disableVertexAttribArray(this.dustLocs.aQuadUv);
      gl.disableVertexAttribArray(this.dustLocs.aProps);
      gl.depthMask(true);
    }
  }

  warmUp() {
    const gl = this.gl;
    if (!gl) return;
    gl.viewport(0, 0, 2, 2);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.studioProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.studioQuad);
    gl.enableVertexAttribArray(this.studioLocs.aPos);
    gl.vertexAttribPointer(this.studioLocs.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(this.studioLocs.uAspect, 1.0);
    gl.uniform1f(this.studioLocs.uYaw, 0.35);
    gl.uniform1f(this.studioLocs.uPitch, 0.43);
    gl.uniform2f(this.studioLocs.uCursor, 0.0, 0.0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(this.studioLocs.aPos);

    for (const fmtKey of ['granulado', 'po', 'pellet']) {
      this.drawFormat(fmtKey, 0.5, 1.0, 0.35, 0.43);
    }

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.lastW = 0;
    this.lastH = 0;
  }

  render({ timeSec, cursorX, cursorY, activeLine, prevLine, transElapsedMs, reducedMotion }) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w === 0 || h === 0) return;
    this.aspect = w / h;

    if (!this.gl) {
      if (this.ctx2d) {
        const g = this.ctx2d.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#35606C');
        g.addColorStop(0.45, '#1F4450');
        g.addColorStop(0.55, '#868C90');
        g.addColorStop(1, '#656B70');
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

    const yaw = reducedMotion ? 0.35 : timeSec * 0.14 + cursorX * 0.30;
    const pitch = reducedMotion ? 0.44 : 0.43 + cursorY * 0.09;

    gl.clearColor(0.122, 0.267, 0.314, 1.0);
    gl.clearDepth(1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.studioProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.studioQuad);
    gl.enableVertexAttribArray(this.studioLocs.aPos);
    gl.vertexAttribPointer(this.studioLocs.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(this.studioLocs.uAspect, this.aspect);
    gl.uniform1f(this.studioLocs.uYaw, yaw);
    gl.uniform1f(this.studioLocs.uPitch, pitch);
    gl.uniform2f(this.studioLocs.uCursor, cursorX, cursorY);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(this.studioLocs.aPos);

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
    if (this.dustProg) gl.deleteProgram(this.dustProg);
    if (this.studioQuad) gl.deleteBuffer(this.studioQuad);
    if (this.pbrTex) this.pbrTex.destroy();
    if (this.formatBuffers) {
      for (const fb of Object.values(this.formatBuffers)) {
        gl.deleteBuffer(fb.vBuf);
        gl.deleteBuffer(fb.sBuf);
        if (fb.dBuf) gl.deleteBuffer(fb.dBuf);
      }
    }
  }
}
