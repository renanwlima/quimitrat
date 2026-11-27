/**
 * Quimitrat — Compact 3-Layer Organic Activated Carbon Bed (Atlas Sprite Instances)
 * - Compact carbon mass (~25% desktop width, no open water gaps in the core)
 * - 3 overlapping depth layers: back (0.5 ±15%, widest), mid (0.75 ±15%), front (1.0 ±15%)
 * - Wide 1 : 2.5 skewed size variety (many small grains, few large grains)
 * - < 5% loose smaller grains around irregular organic flanks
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

function packLayerInstances(grains) {
  const data = new Float32Array(grains.length * 8);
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
  }
  return data;
}

export function buildGrainBed(aspect = 2.0, isMobile = false) {
  const rng = mulberry32(20261127);
  const safeAsp = Math.max(aspect, 0.5);

  // Organic tilted spine leaving upper-left headline clear on desktop & occupying ~25% screen width
  const bedCenterX = (y) => {
    const tilt =
      0.51 +
      Math.sin(y * 3.1 + 0.4) * 0.042 +
      Math.cos(y * 5.8 - 0.6) * 0.018 +
      (y - 0.5) * 0.08;
    if (isMobile) return tilt;
    const clearTopLeft = 0.075 * Math.pow(Math.max(0, 1 - y / 0.62), 1.45);
    return tilt + clearTopLeft;
  };

  const baseHalfW = isMobile ? 0.145 : 0.122; // ~24.4% total width on desktop
  const edgeWaveL = (y) =>
    Math.sin(y * 9.5 + 0.3) * 0.014 + Math.cos(y * 17.0 - 1.1) * 0.008;
  const edgeWaveR = (y) =>
    Math.cos(y * 8.8 + 1.2) * 0.014 + Math.sin(y * 15.5 + 0.7) * 0.008;

  const leftContour = (y) => bedCenterX(y) - baseHalfW + edgeWaveL(y);
  const rightContour = (y) => bedCenterX(y) + baseHalfW + edgeWaveR(y);

  // Skewed 1 : 2.5 size ratio (many small grains, few larger ones)
  const ryMin = isMobile ? 0.0105 : 0.0085;
  const ryMax = isMobile ? 0.0260 : 0.0212;
  const sampleSkewedRy = () => {
    const t = Math.pow(rng(), 2.2);
    return ryMin + t * (ryMax - ryMin);
  };

  // Builds a dense jittered stratified grid inside the organic bed strip so core has zero water gaps
  const packDenseLayer = (cols, rows, padX, baseBright) => {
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

        grains.push({
          cx,
          cy: y,
          ry: sampleSkewedRy(),
          rot: rng() * Math.PI * 2,
          cellIdx: Math.floor(rng() * ATLAS_GRAIN_COUNT),
          flipX: rng() < 0.5 ? -1.0 : 1.0,
          bright,
          seed: rng(),
        });
      }
    }
    return grains;
  };

  // 3 compact overlapping layers: back widest (0.5 ±15%), mid (0.75 ±15%), front (1.0 ±15%)
  const layer0 = packDenseLayer(isMobile ? 15 : 25, isMobile ? 42 : 62, isMobile ? 0.024 : 0.022, 0.50);
  const layer1 = packDenseLayer(isMobile ? 14 : 23, isMobile ? 39 : 59, isMobile ? 0.010 : 0.009, 0.75);
  const layer2 = packDenseLayer(isMobile ? 12 : 20, isMobile ? 35 : 53, 0.0, 1.00);

  // Few loose smaller grains along irregular outer edges (< 5% of total)
  const coreTotal = layer0.length + layer1.length + layer2.length;
  const maxStray = Math.floor(coreTotal * 0.038);
  const strayCount = Math.min(maxStray, isMobile ? 55 : 120);
  const strayGrains = [];
  for (let s = 0; s < strayCount; s++) {
    const y = -0.06 + rng() * 1.12;
    const isLeft = rng() < 0.54;
    const edgeX = isLeft ? leftContour(y) : rightContour(y);
    const cx = edgeX + (isLeft ? -1 : 1) * (0.014 + Math.pow(rng(), 1.4) * 0.042);
    if (!isMobile && cx < 0.36 && y < 0.56) continue;
    strayGrains.push({
      cx,
      cy: y,
      ry: ryMin * (0.76 + rng() * 0.42),
      rot: rng() * Math.PI * 2,
      cellIdx: Math.floor(rng() * ATLAS_GRAIN_COUNT),
      flipX: rng() < 0.5 ? -1.0 : 1.0,
      bright: 0.75 * (0.85 + rng() * 0.30),
      seed: rng(),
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
  });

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

  const backAll = [...layer0, ...strayGrains];
  const totalGrainCount = backAll.length + layer1.length + layer2.length;

  return {
    aspect,
    totalGrainCount,
    strayCount: strayGrains.length,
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
      { depth: 0.65, grains: layer1, instances: packLayerInstances(layer1) },
      { depth: 1.00, grains: layer2, instances: packLayerInstances(layer2) },
    ],
  };
}
