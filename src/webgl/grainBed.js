/**
 * Quimitrat — Compact Sieved Granular Activated Carbon Bed
 * Generates dense, chunky, nearly-equant crushed granules (random orientations,
 * tight sieved size distribution, broken corners — no long slivers or Voronoi mosaics)
 * packed inside a nearly straight column cross-section, with dark contact shadows,
 * smooth local-normal vertex data (no flat low-poly facets), and a fast spatial-hashed
 * obstacle SDF + deflected flow velocity field.
 */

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

function pointInPolygon(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegmentSq(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy + 1e-12;
  let t = (wx * vx + wy * vy) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const dx = px - (ax + t * vx);
  const dy = py - (ay + t * vy);
  return dx * dx + dy * dy;
}

function signedDistancePolygon(px, py, pts) {
  let minSq = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dSq = distToSegmentSq(px, py, a[0], a[1], b[0], b[1]);
    if (dSq < minSq) minSq = dSq;
  }
  const d = Math.sqrt(minSq);
  return pointInPolygon(px, py, pts) ? -d : d;
}

/**
 * Creates a compact chunky carbon granule (almost as tall as wide) with broken angular corners.
 */
function createCompactGrain(cx, cy, rx, ry, rot, rng, seed) {
  const numVerts = 7 + Math.floor(rng() * 3); // 7 to 9 broken corners
  const outer = [];
  const local = [];
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  // 1 or 2 chipped flat shoulders
  const flatA = Math.floor(rng() * numVerts);
  const flatB = (flatA + 3) % numVerts;

  for (let i = 0; i < numVerts; i++) {
    const baseAngle = (i / numVerts) * Math.PI * 2;
    const angleJitter = (rng() - 0.5) * (Math.PI * 0.42 / numVerts);
    const a = baseAngle + angleJitter;

    let rad = 0.8 + rng() * 0.34;
    if (i === flatA || i === flatB) rad *= 0.87;

    const ux = Math.cos(a) * rad;
    const uy = Math.sin(a) * rad;
    const lx = ux * rx;
    const ly = uy * ry;

    const wx = cx + lx * cosR - ly * sinR;
    const wy = cy + lx * sinR + ly * cosR;
    outer.push([wx, wy]);

    // Store rotated normalized radial direction for smooth 3D dome curvature in shader
    const rlx = ux * cosR - uy * sinR;
    const rly = ux * sinR + uy * cosR;
    local.push([rlx, rly]);
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of outer) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  return {
    cx,
    cy,
    rx,
    ry,
    outer,
    local,
    minX,
    maxX,
    minY,
    maxY,
    seed,
    albedo: 0.84 + rng() * 0.32,
  };
}

/**
 * Builds smooth volumetric triangle-fan geometry (zero flat low-poly facet seams)
 * plus contact occlusion shadow triangles behind each grain.
 * Vertex layout (7 floats): posX, posY, localX, localY, edgeFactor, shadeSeed, layerDepth
 */
function buildGrainMeshVertices(grains, layerDepth, aspect) {
  const floats = [];
  const shadowFloats = [];

  for (const g of grains) {
    const { outer, local, cx, cy, seed, albedo } = g;
    const n = outer.length;
    const gSeed = seed + albedo * 0.17;

    // Slight off-center dome apex for natural rocky asymmetry
    const apexX = cx + (Math.sin(seed * 11.3) * 0.16) * g.rx;
    const apexY = cy + (Math.cos(seed * 7.9) * 0.16) * g.ry;

    for (let i = 0; i < n; i++) {
      const o0 = outer[i];
      const o1 = outer[(i + 1) % n];
      const l0 = local[i];
      const l1 = local[(i + 1) % n];

      floats.push(
        apexX, apexY, 0.0, 0.0, 0.0, gSeed, layerDepth,
        o0[0], o0[1], l0[0], l0[1], 1.0, gSeed, layerDepth,
        o1[0], o1[1], l1[0], l1[1], 1.0, gSeed, layerDepth
      );
    }

    // Contact shadow slightly down-right behind the grain
    const shX = (0.0045 / Math.max(aspect, 0.8)) * (0.6 + layerDepth * 0.45);
    const shY = 0.0068 * (0.6 + layerDepth * 0.45);
    const shScale = 1.18;
    const shCenter = [cx + shX, cy + shY];
    const shOuter = outer.map(([vx, vy]) => [
      cx + shX + (vx - cx) * shScale,
      cy + shY + (vy - cy) * shScale,
    ]);
    for (let i = 0; i < n; i++) {
      const a = shOuter[i];
      const b = shOuter[(i + 1) % n];
      shadowFloats.push(
        shCenter[0], shCenter[1], 0.0,
        a[0], a[1], 1.0,
        b[0], b[1], 1.0
      );
    }
  }

  return {
    vertices: new Float32Array(floats),
    shadowVertices: new Float32Array(shadowFloats),
  };
}

export function buildGrainBed(aspect = 3.0, isMobile = false) {
  const rng = mulberry32(20261126);
  const bedStart = isMobile ? 0.25 : 0.27;
  const bedEnd = isMobile ? 0.75 : 0.73;
  const bedWidth = bedEnd - bedStart;
  const safeAsp = Math.max(aspect, 0.8);

  // Nearly straight filter column boundaries (tiny grain-scale variation)
  const leftBoundary = (y) => bedStart + (Math.sin(y * 37.0) * 0.0035 + Math.cos(y * 61.0) * 0.002);
  const rightBoundary = (y) => bedEnd + (Math.cos(y * 33.0) * 0.0035 + Math.sin(y * 57.0) * 0.002);

  // Sieved compact granule size range (much smaller and far denser)
  const baseRyMin = isMobile ? 0.017 : 0.0135;
  const baseRyMax = isMobile ? 0.025 : 0.0205;

  // Spatial bucket check for fast dense packing (keeps O(1) neighbor lookup)
  const packLayer = (cols, rows, ryMin, ryMax, minDistFactor, jitterScale, channelKeepProb) => {
    const result = [];
    for (let ix = 0; ix < cols; ix++) {
      for (let iy = 0; iy < rows; iy++) {
        // Subtle staggered hexagonal-like jitter without looking like a regular grid
        const stagger = (iy % 2) * (0.45 / cols);
        const u = Math.min(0.985, Math.max(0.015, (ix + 0.15 + rng() * 0.72) / cols + stagger * (rng() * 0.6)));
        const v = (iy + 0.14 + rng() * 0.72) / rows;
        const y = 0.02 + v * 0.96;
        const x0 = leftBoundary(y);
        const x1 = rightBoundary(y);
        const x = x0 + u * (x1 - x0);

        if (rng() > channelKeepProb) continue;

        const ry = ryMin + rng() * (ryMax - ryMin);
        // Chunky, almost as tall as wide (0.85 .. 1.18)
        const aspectChunk = 0.85 + rng() * 0.33;
        const rx = (ry * aspectChunk) / safeAsp;

        // Check nearby grains in the same layer to preserve real micro-gaps
        let tooClose = false;
        const checkBack = Math.min(result.length, 45);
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

        const jx = x + (rng() - 0.5) * jitterScale * rx;
        const jy = y + (rng() - 0.5) * jitterScale * ry;
        result.push(createCompactGrain(jx, jy, rx, ry, rng() * Math.PI * 2, rng, rng()));
      }
    }
    return result;
  };

  // Layer 0: Deep submerged carbon bed behind gaps
  const layer0 = packLayer(
    isMobile ? 16 : 30,
    isMobile ? 16 : 22,
    baseRyMin * 1.02,
    baseRyMax * 1.08,
    0.72,
    0.25,
    0.94
  );

  // Layer 1: Dense mid bed with real interstitial flow gaps (~85% occupancy)
  const layer1 = packLayer(
    isMobile ? 13 : 26,
    isMobile ? 14 : 20,
    baseRyMin * 0.96,
    baseRyMax * 1.02,
    0.88,
    0.32,
    0.84
  );

  // Layer 2: Foreground overlapping sieved grains with visible channels & contact shadows
  const layer2 = packLayer(
    isMobile ? 11 : 22,
    isMobile ? 12 : 17,
    baseRyMin * 0.92,
    baseRyMax * 0.98,
    0.95,
    0.38,
    0.74
  );

  // Foreground obstacle grains (Layer 1 + Layer 2)
  const obstacleGrains = [...layer1, ...layer2];

  // Build spatial grid acceleration for fast SDF generation across ~750+ granules
  const gridW = isMobile ? 160 : 256;
  const gridH = isMobile ? 80 : 120;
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
    const bx0 = Math.max(0, Math.floor((g.minX - pad) * bucketCols));
    const bx1 = Math.min(bucketCols - 1, Math.floor((g.maxX + pad) * bucketCols));
    const by0 = Math.max(0, Math.floor((g.minY - pad) * bucketRows));
    const by1 = Math.min(bucketRows - 1, Math.floor((g.maxY + pad) * bucketRows));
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
      if (px < bedStart - 0.04 || px > bedEnd + 0.04) {
        sdf[idx] = 0.08;
        continue;
      }
      const bx = Math.min(bucketCols - 1, Math.floor(px * bucketCols));
      const candidates = buckets[by * bucketCols + bx];
      let minD = 0.08;
      for (let k = 0; k < candidates.length; k++) {
        const g = candidates[k];
        if (px < g.minX - pad || px > g.maxX + pad || py < g.minY - pad || py > g.maxY + pad) continue;
        const d = signedDistancePolygon(px, py, g.outer);
        if (d < minD) minD = d;
      }
      sdf[idx] = minD;
      solid[idx] = minD <= 0.0008 ? 1 : 0;
    }
  }

  // Outward surface normals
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

  // Solve obstacle-deflected flow around all individual granules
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
        vy[idx] = Math.sin(py * 12.0 + px * 4.0) * 0.04;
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
    const top = arr[i00] * (1 - fx) + arr[i10] * fx;
    const bot = arr[i01] * (1 - fx) + arr[i11] * fx;
    return top * (1 - fy) + bot * fy;
  };

  const sampleSDF = (u, v) => ({
    d: sampleGrid(sdf, u, v),
    nx: sampleGrid(normX, u, v),
    ny: sampleGrid(normY, u, v),
  });

  const sampleFlow = (u, v) => ({
    vx: sampleGrid(vx, u, v),
    vy: sampleGrid(vy, u, v),
  });

  const flowTextureData = new Uint8Array(total * 4);
  for (let i = 0; i < total; i++) {
    const gx = i % gridW;
    const px = (gx + 0.5) / gridW;
    const encVx = Math.max(0, Math.min(255, Math.round((vx[i] * 0.38 + 0.25) * 255)));
    const encVy = Math.max(0, Math.min(255, Math.round((vy[i] * 0.38 + 0.5) * 255)));
    const encSdf = Math.max(0, Math.min(255, Math.round((sdf[i] * 8.0 + 0.35) * 255)));
    const bedZone = px < bedStart ? 0 : px > bedEnd ? 255 : Math.round(((px - bedStart) / bedWidth) * 255);
    const off = i * 4;
    flowTextureData[off] = encVx;
    flowTextureData[off + 1] = encVy;
    flowTextureData[off + 2] = encSdf;
    flowTextureData[off + 3] = bedZone;
  }

  return {
    aspect,
    bedStart,
    bedEnd,
    gridW,
    gridH,
    flowTextureData,
    sampleSDF,
    sampleFlow,
    layers: [
      { depth: 0.2, grains: layer0, mesh: buildGrainMeshVertices(layer0, 0.2, safeAsp) },
      { depth: 0.6, grains: layer1, mesh: buildGrainMeshVertices(layer1, 0.6, safeAsp) },
      { depth: 0.96, grains: layer2, mesh: buildGrainMeshVertices(layer2, 0.96, safeAsp) },
    ],
  };
}
