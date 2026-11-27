/**
 * Quimitrat — Compact 3-Layer Organic "<" Activated Carbon Bed (Atlas Sprite Instances)
 * - Smooth rounded "<" curve (desktop center ~66% top, ~48% middle, ~60% bottom), clear of hero title
 * - Reinforced Layer 0 background (0.5 ±15%, widest) eliminates core water pinholes
 * - Layer 1 mid (0.75 ±15%) and Layer 2 front (1.0 ±15%) with 1 : 2.5 skewed size variety
 * - < 5% loose smaller grains around irregular organic flanks
 * - Packs 12 floats/instance including deterministic scroll-fall targets + continuation top grains
 */

import { ATLAS_GRAIN_COUNT } from './grainAtlas';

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

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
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

export function buildGrainBed(aspect = 2.0, isMobile = false) {
  const rng = mulberry32(20261127);
  const safeAsp = Math.max(aspect, 0.5);

  // Smooth rounded "<" curve: desktop ~66% at y=0, ~49% at y=0.5, ~60% at y=1.0 (clear of headline)
  const bedCenterX = (y) => {
    const dy = y - 0.5;
    if (isMobile) {
      return 0.53 - 0.04 * dy + 0.36 * dy * dy;
    }
    return 0.495 - 0.06 * dy + 0.54 * dy * dy;
  };

  const baseHalfW = isMobile ? 0.140 : 0.106; // ~21-23% desktop width, clear of hero text & button
  const edgeWaveL = (y) =>
    Math.sin(y * 8.4 + 0.4) * 0.014 + Math.cos(y * 16.2 - 0.9) * 0.008;
  const edgeWaveR = (y) =>
    Math.cos(y * 7.9 + 1.1) * 0.014 + Math.sin(y * 14.8 + 0.6) * 0.008;

  const leftContour = (y) => bedCenterX(y) - baseHalfW + edgeWaveL(y);
  const rightContour = (y) => bedCenterX(y) + baseHalfW + edgeWaveR(y);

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
    // Bottom-to-top schedule with strong grain-by-grain stagger
    const baseDelay = (1.0 - yNorm) * 0.38;
    const fallDelay = clamp(baseDelay + (rng() - 0.35) * 0.16, 0.01, 0.54);
    return { landX, landY, fallDelay, isExtraTop: 0.0 };
  };

  // Builds a dense jittered stratified grid inside the "<" contour
  const packDenseLayer = (cols, rows, padX, baseBright, minRyFloor = 0) => {
    const grains = [];
    for (let iy = 0; iy < rows; iy++) {
      for (let ix = 0; ix < cols; ix++) {
        const y = -0.14 + ((iy + 0.15 + rng() * 0.70) / rows) * 1.28;
        const l = leftContour(y) - padX;
        const r = rightContour(y) + padX;
        const stagger = (iy % 2) * (0.45 / cols);
        const u = Math.min(0.995, Math.max(0.005, (ix + 0.12 + rng() * 0.76) / cols + stagger));
        const cx = l + u * (r - l);
        const bright = baseBright * (0.85 + rng() * 0.30); // ±15% per grain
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

  // Reinforce ONLY Layer 0 background (0.5 ±15%, widest) to seal small core pinholes
  const layer0 = packDenseLayer(
    isMobile ? 20 : 33,
    isMobile ? 52 : 78,
    isMobile ? 0.024 : 0.022,
    0.50,
    ryMin * 1.12
  );
  const layer1 = packDenseLayer(isMobile ? 14 : 23, isMobile ? 39 : 59, isMobile ? 0.010 : 0.009, 0.75);
  const layer2 = packDenseLayer(isMobile ? 12 : 20, isMobile ? 35 : 53, 0.0, 1.00);

  // Few loose smaller grains along irregular outer edges (< 5% of hero core)
  const coreTotal = layer0.length + layer1.length + layer2.length;
  const maxStray = Math.floor(coreTotal * 0.032);
  const strayCount = Math.min(maxStray, isMobile ? 55 : 120);
  const strayGrains = [];
  for (let s = 0; s < strayCount; s++) {
    const y = -0.06 + rng() * 1.12;
    const isLeft = rng() < 0.54;
    const edgeX = isLeft ? leftContour(y) : rightContour(y);
    const cx = edgeX + (isLeft ? -1 : 1) * (0.014 + Math.pow(rng(), 1.4) * 0.038);
    if (!isMobile && cx < 0.44 && y < 0.52) continue;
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
        const landY = -0.04 + ((iy + 0.12 + rng() * 0.76) / rows) * 0.74; // covers -0.04..0.70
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
    const wContour = Math.max(0.12, r - l);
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
    heroGrainCount,
    totalGrainCount: backAll.length + midAll.length + frontAll.length,
    strayCount: strayGrains.length,
    bedCenterX,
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
