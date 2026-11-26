/**
 * Quimitrat — Organic Granular Activated Carbon Bed
 * - Bleeds vertically past top and bottom viewport edges (y in [-0.14 .. 1.14])
 * - Wide asymmetric organic entry/exit heap contours (no straight central rectangle!)
 * - Density tapers naturally toward the sides + loose individual stray edge granules
 * - Multi-depth edge grains (Layer -1 background fringe grains blurred/lightened in depth)
 * - True isotropic rotations (no horizontal stretch alignment)
 * - Tight contact occlusion shadows (no hazy gray border halo)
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
 * Isotropically rotated compact asymmetric granule (radius is in viewport height units).
 */
function createIsotropicGrain(cx, cy, radiusY, aspect, rot, rng, seed, forceArchetype = null) {
  const archetype = forceArchetype !== null ? forceArchetype : Math.floor(rng() * 4);
  const outer = [];
  const local = [];
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  const safeAsp = Math.max(aspect, 0.5);

  let numVerts = 9;
  let angleJitterScale = 0.65;
  let axisX = radiusY * (0.84 + rng() * 0.34);
  let axisY = radiusY * (0.84 + rng() * 0.34);
  let shear = 0.0;

  if (archetype === 0) {
    // Chipped irregular chunk: 9..11 broken vertices, cleaved flat/recessed faces & jagged corners
    numVerts = 9 + Math.floor(rng() * 3);
    angleJitterScale = 0.68;
  } else if (archetype === 1) {
    // Asymmetric fractured wedge: broader aspect + subtle shear
    numVerts = 7 + Math.floor(rng() * 4);
    angleJitterScale = 0.72;
    axisX = radiusY * (0.78 + rng() * 0.46);
    axisY = radiusY * (0.78 + rng() * 0.46);
    shear = (rng() - 0.5) * 0.44;
  } else if (archetype === 2) {
    // Notched lump: 9..12 vertices with 1-2 concave chipped notches
    numVerts = forceArchetype === 2 ? 11 : 9 + Math.floor(rng() * 4);
    angleJitterScale = 0.64;
  } else {
    // Broken blocky shard: 6..9 vertices with one clipped side & wide angular irregularity
    numVerts = 6 + Math.floor(rng() * 4);
    angleJitterScale = 0.76;
  }

  const cleaveA = Math.floor(rng() * numVerts);
  const cleaveB = (cleaveA + Math.max(2, Math.floor(numVerts * 0.45))) % numVerts;
  const peakIdx = (cleaveA + 1) % numVerts;
  const peakIdx2 = (cleaveB + 1) % numVerts;
  const notchA = Math.floor(rng() * numVerts);
  const notchB = (notchA + Math.max(3, Math.floor(numVerts * 0.5))) % numVerts;
  const hasSecondNotch = rng() < 0.55;

  for (let i = 0; i < numVerts; i++) {
    const baseAngle = (i / numVerts) * Math.PI * 2;
    const angleJitter = (rng() - 0.5) * ((Math.PI * angleJitterScale) / numVerts);
    const a = baseAngle + angleJitter;

    let rad = 0.8 + rng() * 0.34;

    if (archetype === 0) {
      rad = 0.82 + rng() * 0.28;
      if (i === cleaveA || i === cleaveB) rad *= 0.68 + rng() * 0.1;
      else if (i === peakIdx || (i === peakIdx2 && rng() < 0.65)) rad *= 1.14 + rng() * 0.11;
    } else if (archetype === 1) {
      rad = 0.72 + rng() * 0.52;
    } else if (archetype === 2) {
      rad = 0.88 + rng() * 0.26;
      if (i === notchA || (hasSecondNotch && i === notchB)) {
        rad = 0.6 + rng() * 0.12;
      } else if (
        i === (notchA + 1) % numVerts ||
        i === (notchA + numVerts - 1) % numVerts ||
        (hasSecondNotch && (i === (notchB + 1) % numVerts || i === (notchB + numVerts - 1) % numVerts))
      ) {
        rad = 1.08 + rng() * 0.14;
      }
    } else {
      rad = 0.68 + rng() * 0.58;
      if (i === cleaveA || i === (cleaveA + 1) % numVerts) rad *= 0.78;
    }

    // 1:1 world coordinates -> shear/rotate isotropically -> divide X by aspect for UV space
    const rawLx = Math.cos(a) * rad * axisX;
    const rawLy = Math.sin(a) * rad * axisY;
    const lx = rawLx + rawLy * shear;
    const ly = rawLy;
    const rxWorld = lx * cosR - ly * sinR;
    const ryWorld = lx * sinR + ly * cosR;

    const wx = cx + rxWorld / safeAsp;
    const wy = cy + ryWorld;
    outer.push([wx, wy]);

    const rawUx = Math.cos(a) * rad;
    const rawUy = Math.sin(a) * rad;
    const ux = rawUx + rawUy * shear;
    const uy = rawUy;
    local.push([ux * cosR - uy * sinR, ux * sinR + uy * cosR]);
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
    rx: radiusY / safeAsp,
    ry: radiusY,
    outer,
    local,
    minX,
    maxX,
    minY,
    maxY,
    seed,
    albedo: 0.85 + rng() * 0.3,
  };
}

function buildGrainMeshVertices(grains, layerDepth, aspect) {
  const floats = [];
  const shadowFloats = [];
  const safeAsp = Math.max(aspect, 0.5);

  for (const g of grains) {
    const { outer, local, cx, cy, seed, albedo } = g;
    const n = outer.length;
    const gSeed = seed + albedo * 0.17;

    const apexX = cx + Math.sin(seed * 11.3) * 0.11 * g.rx;
    const apexY = cy + Math.cos(seed * 7.9) * 0.11 * g.ry;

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

    // Tight directional contact shadow (only for mid & foreground layers, no large gray blur halo)
    if (layerDepth > 0.18) {
      const shX = (0.0028 / safeAsp) * (0.65 + layerDepth * 0.35);
      const shY = 0.0042 * (0.65 + layerDepth * 0.35);
      const shScale = 1.06;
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
  }

  return {
    vertices: new Float32Array(floats),
    shadowVertices: new Float32Array(shadowFloats),
  };
}

export function buildGrainBed(aspect = 2.0, isMobile = false) {
  const rng = mulberry32(20261127);
  const safeAsp = Math.max(aspect, 0.5);

  // Broad, asymmetric, sweeping organic contours (gentle upper-left clearance away from desktop headline)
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

  // Density taper function: 1.0 in core, tapering softly toward contours + allowing loose outer strays
  const keepInTaperedHeap = (x, y, strayReach) => {
    const l = leftContour(y);
    const r = rightContour(y);
    const span = Math.max(0.15, r - l);
    const u = (x - l) / span; // 0 at left contour, 1 at right contour

    if (u >= 0.14 && u <= 0.86) return true; // Dense central core

    const distEdge = u < 0.14 ? (0.14 - u) / (0.14 + strayReach) : (u - 0.86) / (0.14 + strayReach);
    const prob = Math.max(0.0, 1.0 - Math.pow(Math.min(1, distEdge), 1.35));
    return rng() < prob;
  };

  const packMoundLayer = (cols, rows, ryMin, ryMax, minDistFactor, strayPad, allowSkipProb) => {
    const result = [];
    for (let ix = 0; ix < cols; ix++) {
      for (let iy = 0; iy < rows; iy++) {
        // Vertical span bleeds past top (-0.14) and bottom (1.14) edges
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

        result.push(createIsotropicGrain(x, y, ry, safeAsp, rng() * Math.PI * 2, rng, rng()));
      }
    }
    return result;
  };

  // Layer -1 (depth 0.08): Smaller, softer, lighter background fringe grains scattered along both organic edges
  const farBgGrains = [];
  const farTarget = isMobile ? 44 : 88;
  for (let i = 0; i < farTarget * 3 && farBgGrains.length < farTarget; i++) {
    const y = -0.08 + rng() * 1.16;
    const isLeftSide = rng() < 0.52;
    const contourX = isLeftSide ? leftContour(y) : rightContour(y);
    const offsetDir = isLeftSide ? -1 : 1;
    // Scatter from slight inside fringe outward into water, keeping desktop hero text zone clear
    const x = contourX + offsetDir * (-0.02 + rng() * 0.095);
    if (!isMobile && x < 0.42 && y < 0.54) continue;
    const ry = baseRyMin * (0.62 + rng() * 0.38);
    farBgGrains.push(createIsotropicGrain(x, y, ry, safeAsp, rng() * Math.PI * 2, rng, rng()));
  }

  // Layer 0: Deep submerged bed inside core
  const layer0 = packMoundLayer(isMobile ? 16 : 30, isMobile ? 18 : 26, baseRyMin * 1.0, baseRyMax * 1.08, 0.72, 0.015, 0.94);
  // Layer 1: Mid dense mound tapering outward
  const layer1 = packMoundLayer(isMobile ? 15 : 28, isMobile ? 17 : 24, baseRyMin * 0.96, baseRyMax * 1.02, 0.87, 0.045, 0.86);
  // Layer 2: Foreground overlapping mound + loose grains detaching at edges
  const layer2 = packMoundLayer(isMobile ? 13 : 24, isMobile ? 15 : 21, baseRyMin * 0.92, baseRyMax * 0.98, 0.94, 0.075, 0.76);

  // Add deliberate loose individual grains drifting slightly outward on both irregular flanks
  const strayCount = isMobile ? 14 : 28;
  for (let s = 0; s < strayCount; s++) {
    const y = 0.06 + rng() * 0.88;
    const isLeft = rng() < 0.56;
    const baseEdge = isLeft ? leftContour(y) : rightContour(y);
    const x = baseEdge + (isLeft ? -1 : 1) * (0.045 + rng() * 0.065);
    if (!isMobile && x < 0.42 && y < 0.54) continue;
    const ry = baseRyMin * (0.74 + rng() * 0.36);
    layer2.push(createIsotropicGrain(x, y, ry, safeAsp, rng() * Math.PI * 2, rng, rng()));
  }

  // Prominent foreground Hero Grain near inlet-center for the Stage 3 pore zoom
  const heroY = 0.5;
  const heroX = leftContour(heroY) + 0.055;
  const heroRy = isMobile ? 0.024 : 0.0215;
  const heroGrainObj = createIsotropicGrain(heroX, heroY, heroRy, safeAsp, 0.72, mulberry32(9911), 0.777, 2);
  layer2.push(heroGrainObj);

  const obstacleGrains = [...layer1, ...layer2];

  // Spatial grid for fast SDF generation across all mound granules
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
      const bx = Math.min(bucketCols - 1, Math.floor(px * bucketCols));
      const candidates = buckets[by * bucketCols + bx];
      let minD = 0.09;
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

  // Obstacle-deflected flow solver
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

  // Encode exact contour-following clarity in channel A so water transition matches the irregular heap shape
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
      { depth: 0.08, grains: farBgGrains, mesh: buildGrainMeshVertices(farBgGrains, 0.08, safeAsp) },
      { depth: 0.28, grains: layer0, mesh: buildGrainMeshVertices(layer0, 0.28, safeAsp) },
      { depth: 0.64, grains: layer1, mesh: buildGrainMeshVertices(layer1, 0.64, safeAsp) },
      { depth: 0.98, grains: layer2, mesh: buildGrainMeshVertices(layer2, 0.98, safeAsp) },
    ],
  };
}
