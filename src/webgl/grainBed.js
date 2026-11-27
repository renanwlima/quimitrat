/**
 * Quimitrat — Organic Granular Activated Carbon Bed (Atlas Sprite Instances)
 * - Preserves exact bed contours, positions, grain counts, sizes, and water flow SDF
 * - Assigns each grain a deterministic fixed atlas cell (0..18), rotation, horizontal flip,
 *   scale jitter, and brightness multiplier (0.85..1.10)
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

function createGrainDescriptor(cx, cy, radiusY, rot, rng, seed, forcedCell = null) {
  const cellIdx = forcedCell !== null ? forcedCell : Math.floor(rng() * ATLAS_GRAIN_COUNT);
  const flipX = rng() < 0.5 ? -1.0 : 1.0;
  const ry = radiusY * (0.90 + rng() * 0.22);
  const bright = 0.85 + rng() * 0.25;
  return { cx, cy, ry, rot, cellIdx, flipX, bright, seed };
}

/**
 * Packs layer descriptors into an interleaved instance Float32Array (8 floats/grain):
 * [cx, cy, ry, rot, cellIdx, flipX, bright, seed]
 */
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

  const leftContour = (y) => {
    const base =
      0.29 +
      Math.sin(y * 3.1 + 0.4) * 0.075 +
      Math.cos(y * 7.2 - 0.8) * 0.042 +
      (y - 0.5) * 0.09;
    if (isMobile) return base;
    const clearTopLeft = 0.14 * Math.pow(Math.max(0, 1 - y / 0.62), 1.45);
    return base + clearTopLeft;
  };

  const rightContour = (y) =>
    0.69 +
    Math.cos(y * 2.8 + 1.1) * 0.08 +
    Math.sin(y * 6.5 + 0.5) * 0.044 -
    (y - 0.5) * 0.07;

  const baseRyMin = isMobile ? 0.0175 : 0.0138;
  const baseRyMax = isMobile ? 0.0255 : 0.0205;

  const keepInTaperedHeap = (x, y, strayReach) => {
    const l = leftContour(y);
    const r = rightContour(y);
    const span = Math.max(0.15, r - l);
    const u = (x - l) / span;
    if (u >= 0.14 && u <= 0.86) return true;
    const distEdge = u < 0.14 ? (0.14 - u) / (0.14 + strayReach) : (u - 0.86) / (0.14 + strayReach);
    const prob = Math.max(0.0, 1.0 - Math.pow(Math.min(1, distEdge), 1.35));
    return rng() < prob;
  };

  const packMoundLayer = (cols, rows, ryMin, ryMax, minDistFactor, strayPad, allowSkipProb) => {
    const result = [];
    for (let ix = 0; ix < cols; ix++) {
      for (let iy = 0; iy < rows; iy++) {
        const y = -0.14 + ((iy + 0.15 + rng() * 0.72) / rows) * 1.28;
        const l = leftContour(y) - strayPad;
        const r = rightContour(y) + strayPad;
        const stagger = (iy % 2) * (0.45 / cols);
        const uSpan = Math.min(0.99, Math.max(0.01, (ix + 0.12 + rng() * 0.76) / cols + stagger * (rng() * 0.6)));
        const x = l + uSpan * (r - l);

        if (!keepInTaperedHeap(x, y, strayPad / Math.max(0.2, rightContour(y) - leftContour(y)))) {
          continue;
        }
        if (rng() > allowSkipProb) continue;

        const ry = ryMin + rng() * (ryMax - ryMin);
        let tooClose = false;
        const checkBack = Math.min(result.length, 52);
        for (let k = result.length - checkBack; k < result.length; k++) {
          const other = result[k];
          const dx = (x - other.cx) * safeAsp;
          const dy = y - other.cy;
          if (Math.hypot(dx, dy) < (ry + other.ry) * minDistFactor) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        result.push(createGrainDescriptor(x, y, ry, rng() * Math.PI * 2, rng, rng()));
      }
    }
    return result;
  };

  const farBgGrains = [];
  const farTarget = isMobile ? 44 : 88;
  for (let i = 0; i < farTarget * 3 && farBgGrains.length < farTarget; i++) {
    const y = -0.08 + rng() * 1.16;
    const isLeftSide = rng() < 0.52;
    const contourX = isLeftSide ? leftContour(y) : rightContour(y);
    const offsetDir = isLeftSide ? -1 : 1;
    const x = contourX + offsetDir * (-0.02 + rng() * 0.095);
    if (!isMobile && x < 0.42 && y < 0.54) continue;
    const ry = baseRyMin * (0.62 + rng() * 0.38);
    farBgGrains.push(createGrainDescriptor(x, y, ry, rng() * Math.PI * 2, rng, rng()));
  }

  const layer0 = packMoundLayer(isMobile ? 16 : 30, isMobile ? 18 : 26, baseRyMin * 1.0, baseRyMax * 1.08, 0.72, 0.015, 0.94);
  const layer1 = packMoundLayer(isMobile ? 15 : 28, isMobile ? 17 : 24, baseRyMin * 0.96, baseRyMax * 1.02, 0.87, 0.045, 0.86);
  const layer2 = packMoundLayer(isMobile ? 13 : 24, isMobile ? 15 : 21, baseRyMin * 0.92, baseRyMax * 0.98, 0.94, 0.075, 0.76);

  const strayCount = isMobile ? 14 : 28;
  for (let s = 0; s < strayCount; s++) {
    const y = 0.06 + rng() * 0.88;
    const isLeft = rng() < 0.56;
    const baseEdge = isLeft ? leftContour(y) : rightContour(y);
    const x = baseEdge + (isLeft ? -1 : 1) * (0.045 + rng() * 0.065);
    if (!isMobile && x < 0.42 && y < 0.54) continue;
    const ry = baseRyMin * (0.74 + rng() * 0.36);
    layer2.push(createGrainDescriptor(x, y, ry, rng() * Math.PI * 2, rng, rng()));
  }

  const heroY = 0.5;
  const heroX = leftContour(heroY) + 0.055;
  const heroRy = isMobile ? 0.024 : 0.0215;
  const heroGrainObj = createGrainDescriptor(heroX, heroY, heroRy, 0.72, mulberry32(9911), 0.777, 1);
  layer2.push(heroGrainObj);

  const obstacleGrains = [...layer1, ...layer2];

  // Fast spatial SDF & flow solver matching original contour behavior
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
    const wContour = Math.max(0.18, r - l);
    for (let i = 0; i < gridW; i++) {
      const px = (i + 0.5) / gridW;
      const idx = j * gridW + i;
      const encVx = Math.max(0, Math.min(255, Math.round((vx[idx] * 0.38 + 0.25) * 255)));
      const encVy = Math.max(0, Math.min(255, Math.round((vy[idx] * 0.38 + 0.5) * 255)));
      const encSdf = Math.max(0, Math.min(255, Math.round((sdf[idx] * 8.0 + 0.35) * 255)));

      let t = (px - (l - 0.03)) / (wContour + 0.06);
      t = Math.max(0, Math.min(1, t));
      const smoothClarity = t * t * (3 - 2 * t);
      const off = idx * 4;
      flowTextureData[off] = encVx;
      flowTextureData[off + 1] = encVy;
      flowTextureData[off + 2] = encSdf;
      flowTextureData[off + 3] = Math.round(smoothClarity * 255);
    }
  }

  return {
    aspect,
    leftContour,
    rightContour,
    heroGrain: { x: heroGrainObj.cx, y: heroGrainObj.cy, r: heroRy },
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
      { depth: 0.08, grains: farBgGrains, instances: packLayerInstances(farBgGrains) },
      { depth: 0.28, grains: layer0, instances: packLayerInstances(layer0) },
      { depth: 0.64, grains: layer1, instances: packLayerInstances(layer1) },
      { depth: 0.98, grains: layer2, instances: packLayerInstances(layer2) },
    ],
  };
}
