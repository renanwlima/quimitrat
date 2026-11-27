/**
 * Quimitrat — Compact 3-Layer Activated Carbon Bed (Atlas Sprite Instances)
 * - Desktop & landscape (>= 1024px / non-portrait): exact diagonal sweeping profiles ('12' default, '8' via ?leito=8)
 * - Portrait mobile/tablet (orientation: portrait & max-width: 1100px): horizontal full-bleed slightly tilted bed
 *   at ~70% viewport height (~20% thick), extending past edges with 18..36 CSS px grains and reduced mobile counts
 * - Exports bandSettlement(coord, bedSettle, isPortrait) matching vertex intro drop timing
 */

import { ATLAS_GRAIN_COUNT } from './grainAtlas';

export const PORTRAIT_MEDIA_QUERY = '(orientation: portrait) and (max-width: 1100px)';

export function isPortraitViewport() {
  return typeof window !== 'undefined' && window.matchMedia(PORTRAIT_MEDIA_QUERY).matches;
}

export const BED_SHAPE_CONFIG = {
  yStops: [0.0, 0.25, 0.5, 0.75, 1.0],
  desktop: {
    centers: [0.68, 0.61, 0.55, 0.49, 0.42],
    widths: {
      '12': [0.25, 0.26, 0.28, 0.26, 0.27],
      '8': [0.17, 0.19, 0.25, 0.19, 0.17],
    },
  },
  mobile: {
    centers: [0.64, 0.58, 0.52, 0.46, 0.40],
    widths: {
      '12': [0.26, 0.27, 0.29, 0.27, 0.28],
      '8': [0.19, 0.21, 0.26, 0.21, 0.19],
    },
  },
  defaultVariant: '12',
};

export function resolveBedVariant(explicitVariant) {
  if (explicitVariant === '8' || explicitVariant === '12') {
    return explicitVariant;
  }
  const isDev = typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.DEV;
  if (isDev && typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('leito');
    if (param === '8' || param === '12') return param;
  }
  return BED_SHAPE_CONFIG.defaultVariant;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Smooth C1 cubic Hermite spline with linear tangent extrapolation outside [0, 1]
function sampleSmoothCurve(y, stops, values) {
  const n = stops.length;
  const h = stops[1] - stops[0];
  const slopes = new Array(n);
  slopes[0] = (values[1] - values[0]) / h;
  slopes[n - 1] = (values[n - 1] - values[n - 2]) / h;
  for (let i = 1; i < n - 1; i++) {
    slopes[i] = (values[i + 1] - values[i - 1]) / (2 * h);
  }

  if (y <= stops[0]) {
    return values[0] + slopes[0] * (y - stops[0]);
  }
  if (y >= stops[n - 1]) {
    return values[n - 1] + slopes[n - 1] * (y - stops[n - 1]);
  }

  const seg = Math.min(n - 2, Math.floor((y - stops[0]) / h));
  const t = (y - stops[seg]) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  return (
    h00 * values[seg] +
    h10 * h * slopes[seg] +
    h01 * values[seg + 1] +
    h11 * h * slopes[seg + 1]
  );
}

// Exact height-band settlement fraction matching QUAD_GRAIN_VERT intro drop
export function bandSettlement(y, bedSettle, isPortrait = false) {
  if (bedSettle >= 0.999) return 1.0;
  if (bedSettle <= 0.001) return 0.0;

  if (isPortrait) {
    const cy = clamp(y, 0.0, 1.0);
    const baseDelay = (1.0 - cy) * 0.14;
    const seeds = [0.04, 0.13, 0.22, 0.31];
    let acc = 0;
    for (let i = 0; i < 4; i++) {
      const d = baseDelay + seeds[i];
      const gp = clamp((bedSettle - d) / Math.max(0.28, 1.0 - d), 0.0, 1.0);
      const ease = 1.0 - Math.pow(1.0 - gp, 2.4);
      const t = clamp((ease - 0.72) / 0.26, 0.0, 1.0);
      acc += t * t * (3.0 - 2.0 * t);
    }
    return acc * 0.25;
  }

  const cy = clamp(y, 0.0, 1.0);
  const baseDelay = (1.0 - cy) * 0.30;
  const seeds = [0.03, 0.09, 0.15, 0.21];
  let acc = 0;
  for (let i = 0; i < 4; i++) {
    const d = baseDelay + seeds[i];
    const gp = clamp((bedSettle - d) / Math.max(0.28, 1.0 - d), 0.0, 1.0);
    const ease = 1.0 - Math.pow(1.0 - gp, 2.4);
    const t = clamp((ease - 0.76) / 0.23, 0.0, 1.0);
    acc += t * t * (3.0 - 2.0 * t);
  }
  return acc * 0.25;
}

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

function packLayerInstances(grains) {
  const data = new Float32Array(grains.length * 12);
  let p = 0;
  for (let i = 0; i < grains.length; i++) {
    const g = grains[i];
    data[p++] = g.cx;
    data[p++] = g.cy;
    data[p++] = g.ry;
    data[p++] = g.rot;
    data[p++] = g.cellIdx;
    data[p++] = g.flipX;
    data[p++] = g.bright;
    data[p++] = g.seed;
    data[p++] = g.landX;
    data[p++] = g.landY;
    data[p++] = g.fallDelay;
    data[p++] = g.isExtraTop;
  }
  return data;
}

function buildPortraitGrainBed(aspect, viewportH, viewportW, variant) {
  const rng = mulberry32(20261129);
  const safeAsp = Math.max(0.35, Math.min(aspect, 1.1));
  const safeH = Math.max(520, viewportH || 800);
  const safeW = Math.max(320, viewportW || 390);
  const isTabletPortrait = safeW >= 600;

  // Horizontal slightly tilted band spanning well past left & right edges (zero cut ends)
  const bedCenterY = (x) =>
    0.70 + (x - 0.5) * 0.055 + Math.sin(x * 4.8 + 0.4) * 0.014;
  const bedHeight = () => 0.20;
  const edgeWaveTop = (x) =>
    Math.sin(x * 11.4 + 0.6) * 0.011 + Math.cos(x * 21.8 - 1.1) * 0.006;
  const edgeWaveBot = (x) =>
    Math.cos(x * 10.6 + 1.9) * 0.012 + Math.sin(x * 19.7 + 0.5) * 0.006;

  const topContour = (x) => bedCenterY(x) - 0.10 + edgeWaveTop(x);
  const bottomContour = (x) => bedCenterY(x) + 0.10 + edgeWaveBot(x);

  // Strict 18..36 CSS px visible grain size (full visible height = 2 * ry * safeH)
  const ryMin = 9.0 / safeH;
  const ryMax = 18.0 / safeH;
  const sampleSkewedRy = () => {
    const t = Math.pow(rng(), 2.0);
    return ryMin + t * (ryMax - ryMin);
  };

  // Portrait Stage 5 puts bed at screenY ~ 0.30 (worldY 0.70 -> camY 0.90), so grains fall downward across full height
  const assignPortraitFall = () => {
    const landX = -0.04 + rng() * 1.08;
    const landY = 0.36 + rng() * 0.69; // 0.36..1.05
    const yNorm = clamp(landY, 0.0, 1.0);
    const fallDelay = clamp((1.0 - yNorm) * 0.36 + (rng() - 0.35) * 0.16, 0.01, 0.52);
    return { landX, landY, fallDelay, isExtraTop: 0.0 };
  };

  const packHorizontalLayer = (cols, rows, padY, baseBright, minRyFloor = 0) => {
    const grains = [];
    for (let ix = 0; ix < cols; ix++) {
      for (let iy = 0; iy < rows; iy++) {
        const stagger = (ix % 2) * (0.45 / rows);
        const cx = -0.22 + ((ix + 0.12 + rng() * 0.76) / cols) * 1.44;
        const tY = topContour(cx) - padY;
        const bY = bottomContour(cx) + padY;
        const v = clamp((iy + 0.12 + rng() * 0.76) / rows + stagger, 0.005, 0.995);
        const cy = tY + v * (bY - tY);
        const fall = assignPortraitFall();
        grains.push({
          cx,
          cy,
          ry: Math.max(minRyFloor, sampleSkewedRy()),
          rot: rng() * Math.PI * 2,
          cellIdx: Math.floor(rng() * ATLAS_GRAIN_COUNT),
          flipX: rng() < 0.5 ? -1.0 : 1.0,
          bright: baseBright * (0.85 + rng() * 0.30),
          seed: rng(),
          ...fall,
        });
      }
    }
    return grains;
  };

  // Reduced counts tailored for smooth 60fps portrait mobile & portrait tablet with closed core
  const layer0 = packHorizontalLayer(
    isTabletPortrait ? 70 : 50,
    isTabletPortrait ? 17 : 14,
    0.012,
    0.50,
    ryMin * 1.25
  );
  const layer1 = packHorizontalLayer(
    isTabletPortrait ? 54 : 38,
    isTabletPortrait ? 14 : 11,
    0.005,
    0.75
  );
  const layer2 = packHorizontalLayer(
    isTabletPortrait ? 46 : 32,
    isTabletPortrait ? 11 : 9,
    0.0,
    1.00
  );

  // Sparse stray grains ONLY along edges (never encroaching into upper text/button region)
  const coreTotal = layer0.length + layer1.length + layer2.length;
  const strayCount = Math.min(Math.floor(coreTotal * 0.026), isTabletPortrait ? 48 : 35);
  const strayGrains = [];
  for (let s = 0; s < strayCount; s++) {
    const cx = -0.06 + rng() * 1.12;
    const isTopEdge = rng() < 0.42;
    const edgeY = isTopEdge ? topContour(cx) : bottomContour(cx);
    const cy = edgeY + (isTopEdge ? -1 : 1) * (0.008 + Math.pow(rng(), 1.4) * 0.024);
    if (cy < topContour(cx) - 0.028) continue;
    const fall = assignPortraitFall();
    strayGrains.push({
      cx,
      cy,
      ry: ryMin * (0.78 + rng() * 0.38),
      rot: rng() * Math.PI * 2,
      cellIdx: Math.floor(rng() * ATLAS_GRAIN_COUNT),
      flipX: rng() < 0.5 ? -1.0 : 1.0,
      bright: 0.75 * (0.85 + rng() * 0.30),
      seed: rng(),
      ...fall,
    });
  }

  // Focal grain near upper entry contour
  const heroX = 0.5;
  const heroY = topContour(heroX) + 0.022;
  const heroRy = ryMax * 0.92;
  layer2.push({
    cx: heroX,
    cy: heroY,
    ry: heroRy,
    rot: 0.72,
    cellIdx: 1,
    flipX: 1.0,
    bright: 1.04,
    seed: 0.777,
    landX: 0.5,
    landY: 0.72,
    fallDelay: 0.16,
    isExtraTop: 0.0,
  });

  // Continuation grains from above top edge for full-screen collapse transition
  const buildExtraTopLayer = (cols, rows, baseBright) => {
    const extra = [];
    for (let iy = 0; iy < rows; iy++) {
      for (let ix = 0; ix < cols; ix++) {
        const landX = -0.04 + ((ix + 0.12 + rng() * 0.76) / cols) * 1.08;
        const landY = -0.04 + ((iy + 0.12 + rng() * 0.76) / rows) * 0.68;
        const yNorm = clamp(landY, 0.0, 1.0);
        const fallDelay = clamp(0.18 + (1.0 - yNorm) * 0.34 + (rng() - 0.5) * 0.12, 0.14, 0.52);
        extra.push({
          cx: landX,
          cy: -0.22 - rng() * 0.25,
          ry: sampleSkewedRy(),
          rot: rng() * Math.PI * 2,
          cellIdx: Math.floor(rng() * ATLAS_GRAIN_COUNT),
          flipX: rng() < 0.5 ? -1.0 : 1.0,
          bright: baseBright * (0.85 + rng() * 0.30),
          seed: rng(),
          landX,
          landY,
          fallDelay,
          isExtraTop: 1.0,
        });
      }
    }
    return extra;
  };

  const extra0 = buildExtraTopLayer(isTabletPortrait ? 32 : 24, isTabletPortrait ? 18 : 16, 0.50);
  const extra1 = buildExtraTopLayer(isTabletPortrait ? 26 : 20, isTabletPortrait ? 15 : 14, 0.75);
  const extra2 = buildExtraTopLayer(isTabletPortrait ? 22 : 16, isTabletPortrait ? 12 : 12, 1.00);

  // Representative obstacles for portrait vertical flow SDF
  const combinedFront = [...layer1, ...layer2];
  const stepSkip = Math.max(1, Math.floor(combinedFront.length / 260));
  const obstacleGrains = [];
  for (let i = 0; i < combinedFront.length; i += stepSkip) {
    obstacleGrains.push(combinedFront[i]);
  }

  const gridW = 96;
  const gridH = 192;
  const total = gridW * gridH;
  const sdf = new Float32Array(total);
  const normX = new Float32Array(total);
  const normY = new Float32Array(total);
  const solid = new Uint8Array(total);

  const bucketCols = 16;
  const bucketRows = 32;
  const buckets = Array.from({ length: bucketCols * bucketRows }, () => []);
  const pad = 0.04;
  for (const g of obstacleGrains) {
    const rx = g.ry / safeAsp;
    const bx0 = Math.max(0, Math.floor((g.cx - rx - pad) * bucketCols));
    const bx1 = Math.min(bucketCols - 1, Math.floor((g.cx + rx + pad) * bucketCols));
    const by0 = Math.max(0, Math.floor((g.cy - g.ry - pad) * bucketRows));
    const by1 = Math.min(bucketRows - 1, Math.floor((g.cy + g.ry + pad) * bucketRows));
    for (let by = by0; by <= by1; by++) {
      for (let bx = bx0; bx <= bx1; bx++) {
        buckets[by * bucketCols + bx].push(g);
      }
    }
  }

  for (let j = 0; j < gridH; j++) {
    const py = (j + 0.5) / gridH;
    const by = Math.min(bucketRows - 1, Math.floor(py * bucketRows));
    for (let i = 0; i < gridW; i++) {
      const px = (i + 0.5) / gridW;
      const idx = j * gridW + i;
      const bx = Math.min(bucketCols - 1, Math.floor(px * bucketCols));
      const candidates = buckets[by * bucketCols + bx];
      let minD = 0.09;
      for (let k = 0; k < candidates.length; k++) {
        const g = candidates[k];
        const d = Math.hypot((px - g.cx) * safeAsp, py - g.cy) - g.ry * 0.92;
        if (d < minD) minD = d;
      }
      sdf[idx] = minD;
      solid[idx] = minD <= 0.0008 ? 1 : 0;
    }
  }

  for (let j = 0; j < gridH; j++) {
    const jm = Math.max(0, j - 1);
    const jp = Math.min(gridH - 1, j + 1);
    for (let i = 0; i < gridW; i++) {
      const im = Math.max(0, i - 1);
      const ip = Math.min(gridW - 1, i + 1);
      const idx = j * gridW + i;
      const gx = sdf[j * gridW + ip] - sdf[j * gridW + im];
      const gy = sdf[jp * gridW + i] - sdf[jm * gridW + i];
      const len = Math.hypot(gx, gy) || 1;
      normX[idx] = gx / len;
      normY[idx] = gy / len;
    }
  }

  // Vertical top-to-bottom potential flow around horizontal bed obstacles
  const vx = new Float32Array(total);
  const vy = new Float32Array(total);
  const pressure = new Float32Array(total);
  const div = new Float32Array(total);

  for (let j = 0; j < gridH; j++) {
    const py = (j + 0.5) / gridH;
    for (let i = 0; i < gridW; i++) {
      const px = (i + 0.5) / gridW;
      const idx = j * gridW + i;
      if (solid[idx]) {
        vx[idx] = 0;
        vy[idx] = 0;
      } else {
        vx[idx] = Math.sin(px * 10.0 + py * 3.5) * 0.04;
        vy[idx] = 1.0;
        if (sdf[idx] < 0.015) {
          const nx = normX[idx];
          const ny = normY[idx];
          const vn = vx[idx] * nx + vy[idx] * ny;
          if (vn < 0) {
            vx[idx] -= vn * nx;
            vy[idx] -= vn * ny;
          }
        }
      }
    }
  }

  for (let iter = 0; iter < 10; iter++) {
    for (let j = 1; j < gridH - 1; j++) {
      for (let i = 1; i < gridW - 1; i++) {
        const idx = j * gridW + i;
        if (solid[idx]) {
          div[idx] = 0;
          continue;
        }
        const vR = solid[idx + 1] ? 0 : vx[idx + 1];
        const vL = solid[idx - 1] ? 0 : vx[idx - 1];
        const vU = solid[idx - gridW] ? 0 : vy[idx - gridW];
        const vD = solid[idx + gridW] ? 0 : vy[idx + gridW];
        div[idx] = -0.5 * (vR - vL + vD - vU);
      }
    }
    for (let pIter = 0; pIter < 10; pIter++) {
      for (let j = 1; j < gridH - 1; j++) {
        for (let i = 1; i < gridW - 1; i++) {
          const idx = j * gridW + i;
          if (solid[idx]) continue;
          const pL = solid[idx - 1] ? pressure[idx] : pressure[idx - 1];
          const pR = solid[idx + 1] ? pressure[idx] : pressure[idx + 1];
          const pU = solid[idx - gridW] ? pressure[idx] : pressure[idx - gridW];
          const pD = solid[idx + gridW] ? pressure[idx] : pressure[idx + gridW];
          pressure[idx] = (div[idx] + pL + pR + pU + pD) * 0.25;
        }
      }
    }
    for (let j = 1; j < gridH - 1; j++) {
      for (let i = 1; i < gridW - 1; i++) {
        const idx = j * gridW + i;
        if (solid[idx]) {
          vx[idx] = 0;
          vy[idx] = 0;
          continue;
        }
        const pL = solid[idx - 1] ? pressure[idx] : pressure[idx - 1];
        const pR = solid[idx + 1] ? pressure[idx] : pressure[idx + 1];
        const pU = solid[idx - gridW] ? pressure[idx] : pressure[idx - gridW];
        const pD = solid[idx + gridW] ? pressure[idx] : pressure[idx + gridW];
        vx[idx] -= 0.5 * (pR - pL);
        vy[idx] -= 0.5 * (pD - pU);
        if (vy[idx] < 0.1 && sdf[idx] > 0.005) {
          vy[idx] = 0.1 + vy[idx] * 0.5;
        }
      }
    }
  }

  const sampleGrid = (arr, u, v) => {
    const cu = Math.max(0, Math.min(0.999, u)) * (gridW - 1);
    const cv = Math.max(0, Math.min(0.999, v)) * (gridH - 1);
    const x0 = Math.floor(cu);
    const y0 = Math.floor(cv);
    const x1 = Math.min(gridW - 1, x0 + 1);
    const y1 = Math.min(gridH - 1, y0 + 1);
    const fx = cu - x0;
    const fy = cv - y0;
    const i00 = y0 * gridW + x0;
    const i10 = y0 * gridW + x1;
    const i01 = y1 * gridW + x0;
    const i11 = y1 * gridW + x1;
    return (
      (arr[i00] * (1 - fx) + arr[i10] * fx) * (1 - fy) +
      (arr[i01] * (1 - fx) + arr[i11] * fx) * fy
    );
  };

  // Horizontal clarity band (no vertical divider: top amber -> bed -> bottom blue)
  const flowTextureData = new Uint8Array(total * 4);
  for (let j = 0; j < gridH; j++) {
    const py = (j + 0.5) / gridH;
    for (let i = 0; i < gridW; i++) {
      const px = (i + 0.5) / gridW;
      const idx = j * gridW + i;
      const top = topContour(px);
      const bot = bottomContour(px);
      const hSpan = Math.max(0.08, bot - top);
      const encVx = Math.max(0, Math.min(255, Math.round((vx[idx] * 0.38 + 0.5) * 255)));
      const encVy = Math.max(0, Math.min(255, Math.round((vy[idx] * 0.38 + 0.25) * 255)));
      const encSdf = Math.max(0, Math.min(255, Math.round((sdf[idx] * 8.0 + 0.35) * 255)));

      let t = (py - (top - 0.02)) / (hSpan + 0.04);
      t = Math.max(0, Math.min(1, t));
      const smoothClarity = t * t * (3 - 2 * t);
      const off = idx * 4;
      flowTextureData[off] = encVx;
      flowTextureData[off + 1] = encVy;
      flowTextureData[off + 2] = encSdf;
      flowTextureData[off + 3] = Math.round(smoothClarity * 255);
    }
  }

  const backAll = [...layer0, ...strayGrains, ...extra0];
  const midAll = [...layer1, ...extra1];
  const frontAll = [...layer2, ...extra2];
  const heroGrainCount = layer0.length + strayGrains.length + layer1.length + layer2.length;

  return {
    aspect: safeAsp,
    isPortrait: true,
    variant,
    heroGrainCount,
    totalGrainCount: backAll.length + midAll.length + frontAll.length,
    strayCount: strayGrains.length,
    bedCenterY,
    bedHeight,
    topContour,
    bottomContour,
    heroGrain: { x: heroX, y: heroY, r: heroRy },
    gridW,
    gridH,
    flowTextureData,
    sampleSDF: (u, v) => ({
      d: sampleGrid(sdf, u, v),
      nx: sampleGrid(normX, u, v),
      ny: sampleGrid(normY, u, v),
    }),
    sampleFlow: (u, v) => ({
      vx: sampleGrid(vx, u, v),
      vy: sampleGrid(vy, u, v),
    }),
    layers: [
      { depth: 0.30, grains: backAll, instances: packLayerInstances(backAll) },
      { depth: 0.65, grains: midAll, instances: packLayerInstances(midAll) },
      { depth: 1.00, grains: frontAll, instances: packLayerInstances(frontAll) },
    ],
  };
}

export function buildGrainBed(aspect = 2.0, isMobile = false, explicitVariant, options = {}) {
  const variant = resolveBedVariant(explicitVariant);
  if (options && options.isPortrait) {
    return buildPortraitGrainBed(aspect, options.viewportH, options.viewportW, variant);
  }

  const rng = mulberry32(20261127);
  const safeAsp = Math.max(aspect, 0.5);
  const profile = isMobile ? BED_SHAPE_CONFIG.mobile : BED_SHAPE_CONFIG.desktop;
  const widthStops = profile.widths[variant] || profile.widths[BED_SHAPE_CONFIG.defaultVariant];

  const bedCenterX = (y) => sampleSmoothCurve(y, BED_SHAPE_CONFIG.yStops, profile.centers);
  const bedWidth = (y) => sampleSmoothCurve(y, BED_SHAPE_CONFIG.yStops, widthStops);

  // Distinct irregular organic protrusions on left and right edges
  const edgeWaveL = (y) =>
    Math.sin(y * 7.8 + 0.5) * 0.015 +
    Math.cos(y * 15.3 - 1.2) * 0.009 +
    Math.sin(y * 25.1 + 2.3) * 0.004;
  const edgeWaveR = (y) =>
    Math.cos(y * 6.4 + 2.1) * 0.017 +
    Math.sin(y * 13.9 + 0.4) * 0.010 +
    Math.cos(y * 23.7 - 1.7) * 0.004;

  const leftContour = (y) => bedCenterX(y) - bedWidth(y) * 0.5 + edgeWaveL(y);
  const rightContour = (y) => bedCenterX(y) + bedWidth(y) * 0.5 + edgeWaveR(y);

  // Skewed 1 : 2.5 size ratio (many small grains, few larger ones)
  const ryMin = isMobile ? 0.0105 : 0.0085;
  const ryMax = isMobile ? 0.0260 : 0.0212;
  const sampleSkewedRy = () => {
    const t = Math.pow(rng(), 2.2);
    return ryMin + t * (ryMax - ryMin);
  };

  // Assign deterministic downward fall targets + varied per-grain release delays (no solid-block fall)
  const assignHeroFall = (cy) => {
    const landX = -0.04 + rng() * 1.08;
    let landY;
    if (cy >= 0.70) {
      landY = clamp(Math.max(cy + 0.02, 0.78) + rng() * 0.24, 0.78, 1.05);
    } else if (cy >= 0.22) {
      landY = clamp(cy + 0.10 + rng() * 0.34, 0.36, 1.02);
    } else {
      landY = clamp(Math.max(0.24, cy + 0.18) + rng() * 0.40, 0.24, 0.84);
    }
    const yNorm = clamp(landY, 0.0, 1.0);
    const baseDelay = (1.0 - yNorm) * 0.38;
    const fallDelay = clamp(baseDelay + (rng() - 0.35) * 0.16, 0.01, 0.54);
    return { landX, landY, fallDelay, isExtraTop: 0.0 };
  };

  // Equal area-normalized density: row column count scales directly with rowWidth * colsPerUnitWidth
  const packDenseLayer = (colsPerUnitWidth, rows, padX, baseBright, minRyFloor = 0) => {
    const grains = [];
    for (let iy = 0; iy < rows; iy++) {
      const rowY = -0.14 + ((iy + 0.5) / rows) * 1.28;
      const rowL = leftContour(rowY) - padX;
      const rowR = rightContour(rowY) + padX;
      const rowWidth = Math.max(0.08, rowR - rowL);
      const rowCols = Math.max(4, Math.round(rowWidth * colsPerUnitWidth));

      for (let ix = 0; ix < rowCols; ix++) {
        const y = -0.14 + ((iy + 0.15 + rng() * 0.70) / rows) * 1.28;
        const l = leftContour(y) - padX;
        const r = rightContour(y) + padX;
        const stagger = (iy % 2) * (0.45 / rowCols);
        const u = Math.min(0.995, Math.max(0.005, (ix + 0.12 + rng() * 0.76) / rowCols + stagger));
        const cx = l + u * (r - l);
        const bright = baseBright * (0.85 + rng() * 0.30);
        const ry = Math.max(minRyFloor, sampleSkewedRy());
        const fall = assignHeroFall(y);

        grains.push({
          cx,
          cy: y,
          ry,
          rot: rng() * Math.PI * 2,
          cellIdx: Math.floor(rng() * ATLAS_GRAIN_COUNT),
          flipX: rng() < 0.5 ? -1.0 : 1.0,
          bright,
          seed: rng(),
          ...fall,
        });
      }
    }
    return grains;
  };

  // 3 compact overlapping layers scaled by actual diagonal contour area
  const layer0 = packDenseLayer(
    isMobile ? 78 : 134,
    isMobile ? 52 : 78,
    isMobile ? 0.020 : 0.018,
    0.50,
    ryMin * 1.12
  );
  const layer1 = packDenseLayer(isMobile ? 56 : 102, isMobile ? 39 : 59, isMobile ? 0.009 : 0.008, 0.75);
  const layer2 = packDenseLayer(isMobile ? 48 : 94, isMobile ? 35 : 53, 0.0, 1.00);

  // Few loose smaller grains along irregular outer edges (< 5% of hero core)
  const coreTotal = layer0.length + layer1.length + layer2.length;
  const strayCount = Math.min(Math.floor(coreTotal * 0.026), isMobile ? 55 : 130);
  const strayGrains = [];
  for (let s = 0; s < strayCount; s++) {
    const y = -0.06 + rng() * 1.12;
    const isLeft = rng() < 0.54;
    const edgeX = isLeft ? leftContour(y) : rightContour(y);
    const cx = edgeX + (isLeft ? -1 : 1) * (0.012 + Math.pow(rng(), 1.4) * 0.036);
    if (!isMobile && cx < 0.46 && y < 0.50) continue;
    const fall = assignHeroFall(y);
    strayGrains.push({
      cx,
      cy: y,
      ry: ryMin * (0.76 + rng() * 0.42),
      rot: rng() * Math.PI * 2,
      cellIdx: Math.floor(rng() * ATLAS_GRAIN_COUNT),
      flipX: rng() < 0.5 ? -1.0 : 1.0,
      bright: 0.75 * (0.85 + rng() * 0.30),
      seed: rng(),
      ...fall,
    });
  }

  // Focal grain near left entry edge for pore zoom & adsorbed impurity cluster
  const heroY = 0.5;
  const heroX = leftContour(heroY) + 0.026;
  const heroRy = isMobile ? 0.023 : 0.0195;
  layer2.push({
    cx: heroX,
    cy: heroY,
    ry: heroRy,
    rot: 0.72,
    cellIdx: 1,
    flipX: 1.0,
    bright: 1.04,
    seed: 0.777,
    landX: 0.44,
    landY: 0.72,
    fallDelay: 0.18,
    isExtraTop: 0.0,
  });

  // Continuation grains for upper-screen collapse coverage (enter strictly from y < -0.15)
  const buildExtraTopLayer = (cols, rows, baseBright) => {
    const extra = [];
    for (let iy = 0; iy < rows; iy++) {
      for (let ix = 0; ix < cols; ix++) {
        const landX = -0.04 + ((ix + 0.12 + rng() * 0.76) / cols) * 1.08;
        const landY = -0.04 + ((iy + 0.12 + rng() * 0.76) / rows) * 0.74;
        const yNorm = clamp(landY, 0.0, 1.0);
        const fallDelay = clamp(0.18 + (1.0 - yNorm) * 0.34 + (rng() - 0.5) * 0.12, 0.14, 0.55);
        extra.push({
          cx: landX,
          cy: -0.22 - rng() * 0.25,
          ry: sampleSkewedRy(),
          rot: rng() * Math.PI * 2,
          cellIdx: Math.floor(rng() * ATLAS_GRAIN_COUNT),
          flipX: rng() < 0.5 ? -1.0 : 1.0,
          bright: baseBright * (0.85 + rng() * 0.30),
          seed: rng(),
          landX,
          landY,
          fallDelay,
          isExtraTop: 1.0,
        });
      }
    }
    return extra;
  };

  const extra0 = buildExtraTopLayer(isMobile ? 28 : 48, isMobile ? 18 : 30, 0.50);
  const extra1 = buildExtraTopLayer(isMobile ? 24 : 40, isMobile ? 16 : 26, 0.75);
  const extra2 = buildExtraTopLayer(isMobile ? 20 : 34, isMobile ? 14 : 22, 1.00);

  // Representative subsample (~320 grains) for fast water deflection SDF
  const combinedFront = [...layer1, ...layer2];
  const stepSkip = Math.max(1, Math.floor(combinedFront.length / 320));
  const obstacleGrains = [];
  for (let i = 0; i < combinedFront.length; i += stepSkip) {
    obstacleGrains.push(combinedFront[i]);
  }

  const gridW = isMobile ? 160 : 256;
  const gridH = isMobile ? 80 : 128;
  const total = gridW * gridH;
  const sdf = new Float32Array(total);
  const normX = new Float32Array(total);
  const normY = new Float32Array(total);
  const solid = new Uint8Array(total);

  const bucketCols = 32;
  const bucketRows = 16;
  const buckets = Array.from({ length: bucketCols * bucketRows }, () => []);
  const pad = 0.036;
  for (const g of obstacleGrains) {
    const rx = g.ry / safeAsp;
    const bx0 = Math.max(0, Math.floor((g.cx - rx - pad) * bucketCols));
    const bx1 = Math.min(bucketCols - 1, Math.floor((g.cx + rx + pad) * bucketCols));
    const by0 = Math.max(0, Math.floor((g.cy - g.ry - pad) * bucketRows));
    const by1 = Math.min(bucketRows - 1, Math.floor((g.cy + g.ry + pad) * bucketRows));
    for (let by = by0; by <= by1; by++) {
      for (let bx = bx0; bx <= bx1; bx++) {
        buckets[by * bucketCols + bx].push(g);
      }
    }
  }

  for (let j = 0; j < gridH; j++) {
    const py = (j + 0.5) / gridH;
    const by = Math.min(bucketRows - 1, Math.floor(py * bucketRows));
    for (let i = 0; i < gridW; i++) {
      const px = (i + 0.5) / gridW;
      const idx = j * gridW + i;
      const bx = Math.min(bucketCols - 1, Math.floor(px * bucketCols));
      const candidates = buckets[by * bucketCols + bx];
      let minD = 0.09;
      for (let k = 0; k < candidates.length; k++) {
        const g = candidates[k];
        const d = Math.hypot((px - g.cx) * safeAsp, py - g.cy) - g.ry * 0.92;
        if (d < minD) minD = d;
      }
      sdf[idx] = minD;
      solid[idx] = minD <= 0.0008 ? 1 : 0;
    }
  }

  for (let j = 0; j < gridH; j++) {
    const jm = Math.max(0, j - 1);
    const jp = Math.min(gridH - 1, j + 1);
    for (let i = 0; i < gridW; i++) {
      const im = Math.max(0, i - 1);
      const ip = Math.min(gridW - 1, i + 1);
      const idx = j * gridW + i;
      const gx = sdf[j * gridW + ip] - sdf[j * gridW + im];
      const gy = sdf[jp * gridW + i] - sdf[jm * gridW + i];
      const len = Math.hypot(gx, gy) || 1;
      normX[idx] = gx / len;
      normY[idx] = gy / len;
    }
  }

  const vx = new Float32Array(total);
  const vy = new Float32Array(total);
  const pressure = new Float32Array(total);
  const div = new Float32Array(total);

  for (let j = 0; j < gridH; j++) {
    const py = (j + 0.5) / gridH;
    for (let i = 0; i < gridW; i++) {
      const px = (i + 0.5) / gridW;
      const idx = j * gridW + i;
      if (solid[idx]) {
        vx[idx] = 0;
        vy[idx] = 0;
      } else {
        vx[idx] = 1.0;
        vy[idx] = Math.sin(py * 10.0 + px * 3.5) * 0.04;
        if (sdf[idx] < 0.015) {
          const nx = normX[idx];
          const ny = normY[idx];
          const vn = vx[idx] * nx + vy[idx] * ny;
          if (vn < 0) {
            vx[idx] -= vn * nx;
            vy[idx] -= vn * ny;
          }
        }
      }
    }
  }

  for (let iter = 0; iter < 14; iter++) {
    for (let j = 1; j < gridH - 1; j++) {
      for (let i = 1; i < gridW - 1; i++) {
        const idx = j * gridW + i;
        if (solid[idx]) {
          div[idx] = 0;
          continue;
        }
        const vR = solid[idx + 1] ? 0 : vx[idx + 1];
        const vL = solid[idx - 1] ? 0 : vx[idx - 1];
        const vU = solid[idx - gridW] ? 0 : vy[idx - gridW];
        const vD = solid[idx + gridW] ? 0 : vy[idx + gridW];
        div[idx] = -0.5 * (vR - vL + vD - vU);
      }
    }
    for (let pIter = 0; pIter < 12; pIter++) {
      for (let j = 1; j < gridH - 1; j++) {
        for (let i = 1; i < gridW - 1; i++) {
          const idx = j * gridW + i;
          if (solid[idx]) continue;
          const pL = solid[idx - 1] ? pressure[idx] : pressure[idx - 1];
          const pR = solid[idx + 1] ? pressure[idx] : pressure[idx + 1];
          const pU = solid[idx - gridW] ? pressure[idx] : pressure[idx - gridW];
          const pD = solid[idx + gridW] ? pressure[idx] : pressure[idx + gridW];
          pressure[idx] = (div[idx] + pL + pR + pU + pD) * 0.25;
        }
      }
    }
    for (let j = 1; j < gridH - 1; j++) {
      for (let i = 1; i < gridW - 1; i++) {
        const idx = j * gridW + i;
        if (solid[idx]) {
          vx[idx] = 0;
          vy[idx] = 0;
          continue;
        }
        const pL = solid[idx - 1] ? pressure[idx] : pressure[idx - 1];
        const pR = solid[idx + 1] ? pressure[idx] : pressure[idx + 1];
        const pU = solid[idx - gridW] ? pressure[idx] : pressure[idx - gridW];
        const pD = solid[idx + gridW] ? pressure[idx] : pressure[idx + gridW];
        vx[idx] -= 0.5 * (pR - pL);
        vy[idx] -= 0.5 * (pD - pU);
        if (vx[idx] < 0.1 && sdf[idx] > 0.005) {
          vx[idx] = 0.1 + vx[idx] * 0.5;
        }
      }
    }
  }

  const sampleGrid = (arr, u, v) => {
    const cu = Math.max(0, Math.min(0.999, u)) * (gridW - 1);
    const cv = Math.max(0, Math.min(0.999, v)) * (gridH - 1);
    const x0 = Math.floor(cu);
    const y0 = Math.floor(cv);
    const x1 = Math.min(gridW - 1, x0 + 1);
    const y1 = Math.min(gridH - 1, y0 + 1);
    const fx = cu - x0;
    const fy = cv - y0;
    const i00 = y0 * gridW + x0;
    const i10 = y0 * gridW + x1;
    const i01 = y1 * gridW + x0;
    const i11 = y1 * gridW + x1;
    return (
      (arr[i00] * (1 - fx) + arr[i10] * fx) * (1 - fy) +
      (arr[i01] * (1 - fx) + arr[i11] * fx) * fy
    );
  };

  const flowTextureData = new Uint8Array(total * 4);
  for (let j = 0; j < gridH; j++) {
    const py = (j + 0.5) / gridH;
    const l = leftContour(py);
    const r = rightContour(py);
    const wContour = Math.max(0.10, r - l);
    for (let i = 0; i < gridW; i++) {
      const px = (i + 0.5) / gridW;
      const idx = j * gridW + i;
      const encVx = Math.max(0, Math.min(255, Math.round((vx[idx] * 0.38 + 0.25) * 255)));
      const encVy = Math.max(0, Math.min(255, Math.round((vy[idx] * 0.38 + 0.5) * 255)));
      const encSdf = Math.max(0, Math.min(255, Math.round((sdf[idx] * 8.0 + 0.35) * 255)));

      let t = (px - (l - 0.02)) / (wContour + 0.04);
      t = Math.max(0, Math.min(1, t));
      const smoothClarity = t * t * (3 - 2 * t);
      const off = idx * 4;
      flowTextureData[off] = encVx;
      flowTextureData[off + 1] = encVy;
      flowTextureData[off + 2] = encSdf;
      flowTextureData[off + 3] = Math.round(smoothClarity * 255);
    }
  }

  const backAll = [...layer0, ...strayGrains, ...extra0];
  const midAll = [...layer1, ...extra1];
  const frontAll = [...layer2, ...extra2];
  const heroGrainCount = layer0.length + strayGrains.length + layer1.length + layer2.length;

  return {
    aspect,
    isPortrait: false,
    variant,
    heroGrainCount,
    totalGrainCount: backAll.length + midAll.length + frontAll.length,
    strayCount: strayGrains.length,
    bedCenterX,
    bedWidth,
    leftContour,
    rightContour,
    heroGrain: { x: heroX, y: heroY, r: heroRy },
    gridW,
    gridH,
    flowTextureData,
    sampleSDF: (u, v) => ({
      d: sampleGrid(sdf, u, v),
      nx: sampleGrid(normX, u, v),
      ny: sampleGrid(normY, u, v),
    }),
    sampleFlow: (u, v) => ({
      vx: sampleGrid(vx, u, v),
      vy: sampleGrid(vy, u, v),
    }),
    layers: [
      { depth: 0.30, grains: backAll, instances: packLayerInstances(backAll) },
      { depth: 0.65, grains: midAll, instances: packLayerInstances(midAll) },
      { depth: 1.00, grains: frontAll, instances: packLayerInstances(frontAll) },
    ],
  };
}
