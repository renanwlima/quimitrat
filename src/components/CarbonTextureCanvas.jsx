import React, { useEffect, useRef } from 'react';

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

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t) {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function paintStudioSurface(ctx, w, h) {
  const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
  wallGrad.addColorStop(0, '#F5F8FA');
  wallGrad.addColorStop(0.56, '#EDF3F6');
  wallGrad.addColorStop(1, '#DFE8EC');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle surface plane depth shadow
  const horizon = h * 0.42;
  const planeShade = ctx.createLinearGradient(0, horizon, 0, horizon + h * 0.14);
  planeShade.addColorStop(0, 'rgba(20, 24, 27, 0.045)');
  planeShade.addColorStop(1, 'rgba(20, 24, 27, 0)');
  ctx.fillStyle = planeShade;
  ctx.fillRect(0, horizon, w, h * 0.14);
}

function buildGranuladoSet(w, h) {
  const rng = mulberry32(51001);
  const target = Math.max(54, Math.round((w * h) / 2600));
  const items = [];

  for (let i = 0; i < target * 2 && items.length < target; i++) {
    const cx = w * (0.11 + rng() * 0.78);
    const cy = h * (0.28 + rng() * 0.56);
    const r = 10 + rng() * 19;

    let overlap = false;
    for (let j = Math.max(0, items.length - 16); j < items.length; j++) {
      const o = items[j];
      if (Math.hypot(cx - o.cx, cy - o.cy) < (r + o.r) * 0.6) {
        overlap = true;
        break;
      }
    }
    if (overlap && rng() < 0.76) continue;

    const verts = 9 + Math.floor(rng() * 4);
    const rot = rng() * Math.PI * 2;
    const pts = [];
    for (let k = 0; k < verts; k++) {
      const a = rot + (k / verts) * Math.PI * 2 + (rng() - 0.5) * 0.36;
      const rad = r * (0.64 + rng() * 0.46) * (k % 4 === 0 ? 0.76 : 1);
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
    }

    const pores = [];
    const poreCount = 5 + Math.floor(rng() * 5);
    for (let p = 0; p < poreCount; p++) {
      const pa = rng() * Math.PI * 2;
      const pr = rng() * r * 0.48;
      pores.push([Math.cos(pa) * pr, Math.sin(pa) * pr, 0.9 + rng() * 1.5]);
    }

    items.push({
      cx,
      cy,
      r,
      pts,
      pores,
      tone: Math.round(28 + rng() * 16),
      delay: ((h - cy) / h) * 0.32 + rng() * 0.14,
      fallDist: 90 + rng() * 110,
      scatterX: (rng() - 0.5) * 34,
      bounceSeed: 0.7 + rng() * 0.5,
    });
  }

  items.sort((a, b) => a.cy - b.cy);
  return items;
}

function drawGranuladoSet(ctx, items, w, h, animT, mode) {
  for (let i = 0; i < items.length; i++) {
    const g = items[i];
    let dx = 0;
    let dy = 0;
    let alpha = 1;
    let shadowScale = 1;

    if (mode === 'in') {
      const localT = clamp01((animT - g.delay * 0.6) / Math.max(0.25, 1 - g.delay * 0.6));
      if (localT <= 0.01) continue;
      const fall = easeOutCubic(localT);
      const bounce =
        localT > 0.42
          ? Math.abs(Math.sin((localT - 0.42) * Math.PI * 2.1)) *
            Math.exp(-(localT - 0.42) * 5.2) *
            14 *
            g.bounceSeed
          : 0;
      dy = -g.fallDist * (1 - fall) - bounce;
      alpha = clamp01(localT * 3.2);
      shadowScale = 0.45 + 0.55 * fall;
    } else if (mode === 'out') {
      const fallOut = clamp01(animT * 1.3);
      dx = g.scatterX * fallOut;
      dy = Math.pow(fallOut, 1.8) * (h * 0.45);
      alpha = 1 - fallOut;
      shadowScale = 1 - fallOut;
    }

    if (alpha <= 0.01) continue;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Contact shadow anchored on the tabletop surface
    ctx.beginPath();
    g.pts.forEach(([px, py], idx) => {
      const sx = g.cx + dx + px * shadowScale + 3.5;
      const sy = g.cy + py * 0.72 * shadowScale + 6.5;
      if (idx === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(20, 24, 27, 0.22)';
    ctx.fill();

    // Matte fractured grain matching hero charcoal material
    const gx = g.cx + dx;
    const gy = g.cy + dy;
    const grad = ctx.createLinearGradient(gx - g.r, gy - g.r, gx + g.r, gy + g.r);
    grad.addColorStop(0, `rgb(${g.tone + 26}, ${g.tone + 30}, ${g.tone + 35})`);
    grad.addColorStop(0.55, `rgb(${g.tone + 6}, ${g.tone + 8}, ${g.tone + 10})`);
    grad.addColorStop(1, `rgb(${g.tone - 12}, ${g.tone - 10}, ${g.tone - 8})`);

    ctx.beginPath();
    g.pts.forEach(([px, py], idx) => {
      if (idx === 0) ctx.moveTo(gx + px, gy + py);
      else ctx.lineTo(gx + px, gy + py);
    });
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(244, 247, 248, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Crisp recessed micropores
    for (let p = 0; p < g.pores.length; p++) {
      const [ox, oy, pr] = g.pores[p];
      ctx.beginPath();
      ctx.arc(gx + ox, gy + oy, pr, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(8, 10, 12, 0.76)';
      ctx.fill();
    }

    ctx.restore();
  }
}

function buildPoSet(w, h) {
  const rng = mulberry32(51002);
  const cx = w * 0.5;
  const baseY = h * 0.72;
  const coneW = Math.min(w * 0.66, 360);
  const coneH = Math.min(h * 0.42, 195);
  const apexX = cx - coneW * 0.04;
  const apexY = baseY - coneH;

  // Irregular conical silhouette points (slight 3/4 perspective, ragged powder edges)
  const leftSlope = [];
  const rightSlope = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const jx = (rng() - 0.5) * 7 * Math.sin(t * Math.PI);
    const jy = (rng() - 0.5) * 5 * Math.sin(t * Math.PI);
    leftSlope.push([
      cx - coneW * 0.5 * (1 - t) + apexX * t - cx * t + jx,
      baseY - coneH * Math.pow(t, 0.88) + jy,
    ]);
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const jx = (rng() - 0.5) * 7 * Math.sin(t * Math.PI);
    const jy = (rng() - 0.5) * 5 * Math.sin(t * Math.PI);
    rightSlope.push([
      cx + coneW * 0.5 * (1 - t) + (apexX - cx) * t + jx,
      baseY - coneH * Math.pow(t, 0.88) + jy,
    ]);
  }

  // Granular matte surface texture speckles on the cone + loose particles around the base
  const coneDust = [];
  const totalConeDust = 1500;
  for (let i = 0; i < totalConeDust; i++) {
    const u = Math.pow(rng(), 0.68); // 0 apex -> 1 base
    const halfSpan = coneW * 0.49 * u;
    const xOff = (rng() * 2 - 1) * halfSpan;
    const yBase = apexY + coneH * Math.pow(u, 0.88);
    const perspDrop = Math.sin(((xOff + halfSpan) / Math.max(1, halfSpan * 2)) * Math.PI) * 20 * u;
    coneDust.push({
      x: cx + (apexX - cx) * (1 - u) + xOff,
      y: yBase + perspDrop + (rng() - 0.5) * 8,
      sz: 0.9 + rng() * 1.6,
      lit: xOff < 0 ? rng() < 0.45 : rng() < 0.14,
      delay: rng() * 0.45,
    });
  }

  const looseParticles = [];
  for (let i = 0; i < 420; i++) {
    const side = rng() * Math.PI * 2;
    const dist = 0.78 + rng() * 0.58;
    const px = cx + Math.cos(side) * (coneW * 0.5 * dist);
    const py = baseY + Math.sin(side) * (coneW * 0.11 * dist) + (rng() - 0.5) * 14;
    if (px < 12 || px > w - 12 || py < h * 0.45 || py > h - 10) continue;
    looseParticles.push({
      x: px,
      y: py,
      sz: rng() < 0.16 ? 2.4 + rng() * 1.8 : 0.9 + rng() * 1.3,
      alpha: 0.45 + rng() * 0.45,
      delay: 0.25 + rng() * 0.45,
    });
  }

  const streamDots = [];
  for (let i = 0; i < 65; i++) {
    streamDots.push({
      xOff: (rng() - 0.5) * 24,
      phase: rng(),
      sz: 1.2 + rng() * 1.6,
    });
  }

  return { cx, baseY, coneW, coneH, apexX, apexY, leftSlope, rightSlope, coneDust, looseParticles, streamDots };
}

function drawPoSet(ctx, po, w, h, animT, mode) {
  const { cx, baseY, coneW, coneH, apexX, apexY, leftSlope, rightSlope, coneDust, looseParticles, streamDots } = po;

  let grow = 1;
  let fade = 1;
  let dropY = 0;

  if (mode === 'in') {
    grow = easeOutCubic(clamp01(animT * 1.12));
    fade = clamp01(animT * 3);
  } else if (mode === 'out') {
    const out = clamp01(animT * 1.35);
    grow = 1 - out * 0.5;
    dropY = out * 36;
    fade = 1 - out;
  }

  if (fade <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = fade;

  // Contact ground shadow under base ellipse of conical mound
  const baseRx = coneW * 0.52 * (0.6 + 0.4 * grow);
  const baseRy = coneW * 0.115 * (0.6 + 0.4 * grow);
  const groundSh = ctx.createRadialGradient(
    cx + 10,
    baseY + 8 + dropY,
    baseRx * 0.2,
    cx + 10,
    baseY + 8 + dropY,
    baseRx * 1.18
  );
  groundSh.addColorStop(0, 'rgba(20, 24, 27, 0.34)');
  groundSh.addColorStop(0.7, 'rgba(20, 24, 27, 0.12)');
  groundSh.addColorStop(1, 'rgba(20, 24, 27, 0)');
  ctx.fillStyle = groundSh;
  ctx.beginPath();
  ctx.ellipse(cx + 8, baseY + 8 + dropY, baseRx * 1.18, baseRy * 1.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Conical pile silhouette clipped/scaled cleanly by grow height
  const curApexY = baseY - coneH * grow + dropY;
  const curBaseY = baseY + dropY;

  ctx.beginPath();
  leftSlope.forEach(([x, y], idx) => {
    const sy = curBaseY - (baseY - y) * grow;
    if (idx === 0) ctx.moveTo(x, sy);
    else ctx.lineTo(x, sy);
  });
  rightSlope.forEach(([x, y]) => {
    const sy = curBaseY - (baseY - y) * grow;
    ctx.lineTo(x, sy);
  });
  ctx.bezierCurveTo(
    cx + coneW * 0.24,
    curBaseY + baseRy * 1.65,
    cx - coneW * 0.24,
    curBaseY + baseRy * 1.65,
    leftSlope[0][0],
    curBaseY
  );
  ctx.closePath();

  // Directional lighting across conical slope (lit left matte charcoal -> deep right shade)
  const coneGrad = ctx.createLinearGradient(
    cx - coneW * 0.46,
    curApexY,
    cx + coneW * 0.44,
    curBaseY
  );
  coneGrad.addColorStop(0, '#444D55');
  coneGrad.addColorStop(0.38, '#282E34');
  coneGrad.addColorStop(0.74, '#181C20');
  coneGrad.addColorStop(1, '#111417');
  ctx.fillStyle = coneGrad;
  ctx.fill();

  // Soft volumetric crest highlight along left lit ridge
  const ridgeGrad = ctx.createLinearGradient(apexX - 18, curApexY, cx - coneW * 0.18, curBaseY);
  ridgeGrad.addColorStop(0, 'rgba(130, 145, 158, 0.24)');
  ridgeGrad.addColorStop(0.6, 'rgba(90, 102, 112, 0.08)');
  ridgeGrad.addColorStop(1, 'rgba(20, 24, 27, 0)');
  ctx.fillStyle = ridgeGrad;
  ctx.fill();

  // Granular matte texture dots over the conical slope
  for (let i = 0; i < coneDust.length; i++) {
    const d = coneDust[i];
    const dy = curBaseY - (baseY - d.y) * grow;
    ctx.fillStyle = d.lit ? 'rgba(96, 106, 116, 0.42)' : 'rgba(8, 10, 12, 0.56)';
    ctx.fillRect(d.x, dy, d.sz, d.sz);
  }

  // Loose scattered powder dust & tiny clumps resting on the studio surface
  for (let i = 0; i < looseParticles.length; i++) {
    const lp = looseParticles[i];
    const lpShow = mode === 'in' ? clamp01((animT - lp.delay) * 2.6) : 1;
    if (lpShow <= 0.02) continue;
    ctx.fillStyle = `rgba(20, 24, 27, ${(lp.alpha * lpShow).toFixed(2)})`;
    ctx.fillRect(lp.x, lp.y + dropY, lp.sz, lp.sz);
  }

  // Flowing stream of fine powder during entrance transition
  if (mode === 'in' && animT < 0.88) {
    const streamFade = 1 - clamp01((animT - 0.58) / 0.3);
    for (let i = 0; i < streamDots.length; i++) {
      const sd = streamDots[i];
      const streamT = (animT * 1.8 + sd.phase) % 1;
      const sx = apexX + sd.xOff * (0.3 + streamT * 0.7);
      const sy = curApexY * streamT;
      if (sy < curApexY) {
        ctx.fillStyle = `rgba(24, 29, 33, ${(0.55 * streamFade).toFixed(2)})`;
        ctx.fillRect(sx, sy, sd.sz, sd.sz * 1.4);
      }
    }
  }

  ctx.restore();
}

function buildPelletSet(w, h) {
  const rng = mulberry32(51003);
  const count = Math.max(38, Math.round((w * h) / 3600));
  const items = [];

  for (let i = 0; i < count; i++) {
    const cx = w * (0.12 + rng() * 0.76);
    const cy = h * (0.3 + rng() * 0.54);
    const len = 34 + rng() * 28;
    const rad = 6.2 + rng() * 3.0;
    const angle = rng() * Math.PI * 2;
    const shade = Math.round(28 + rng() * 14);

    const pores = [];
    for (let m = 0; m < 8; m++) {
      pores.push([(rng() - 0.5) * (len - 10), (rng() - 0.5) * (rad * 1.35)]);
    }

    items.push({
      cx,
      cy,
      len,
      rad,
      angle,
      shade,
      pores,
      delay: ((h - cy) / h) * 0.3 + rng() * 0.16,
      fallDist: 95 + rng() * 110,
      spin: (rng() - 0.5) * 3.4,
      scatterX: (rng() - 0.5) * 44,
    });
  }

  items.sort((a, b) => a.cy - b.cy);
  return items;
}

function drawPelletSet(ctx, items, w, h, animT, mode) {
  for (let i = 0; i < items.length; i++) {
    const p = items[i];
    let dx = 0;
    let dy = 0;
    let ang = p.angle;
    let alpha = 1;
    let shadowAlpha = 0.24;

    if (mode === 'in') {
      const localT = clamp01((animT - p.delay * 0.6) / Math.max(0.25, 1 - p.delay * 0.6));
      if (localT <= 0.01) continue;
      const ease = easeOutCubic(localT);
      dy = -p.fallDist * (1 - ease);
      ang = p.angle + p.spin * (1 - ease);
      alpha = clamp01(localT * 3.2);
      shadowAlpha = 0.24 * ease;
    } else if (mode === 'out') {
      const fallOut = clamp01(animT * 1.3);
      dx = p.scatterX * fallOut;
      dy = Math.pow(fallOut, 1.8) * (h * 0.45);
      ang = p.angle + p.spin * 0.65 * fallOut;
      alpha = 1 - fallOut;
      shadowAlpha = 0.24 * (1 - fallOut);
    }

    if (alpha <= 0.01) continue;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Contact shadow on tabletop surface
    ctx.save();
    ctx.translate(p.cx + dx + 3.5, p.cy + 6);
    ctx.rotate(ang);
    ctx.fillStyle = `rgba(20, 24, 27, ${shadowAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.roundRect(-p.len * 0.5, -p.rad, p.len, p.rad * 2, p.rad * 0.42);
    ctx.fill();
    ctx.restore();

    // Extruded cylinder body
    ctx.translate(p.cx + dx, p.cy + dy);
    ctx.rotate(ang);

    const cylGrad = ctx.createLinearGradient(0, -p.rad, 0, p.rad);
    cylGrad.addColorStop(0, `rgb(${p.shade + 38}, ${p.shade + 42}, ${p.shade + 47})`);
    cylGrad.addColorStop(0.42, `rgb(${p.shade + 8}, ${p.shade + 10}, ${p.shade + 13})`);
    cylGrad.addColorStop(1, `rgb(${p.shade - 12}, ${p.shade - 10}, ${p.shade - 8})`);

    ctx.fillStyle = cylGrad;
    ctx.beginPath();
    ctx.roundRect(-p.len * 0.5, -p.rad, p.len, p.rad * 2, p.rad * 0.35);
    ctx.fill();

    // Beveled flat circular cut end-face
    ctx.fillStyle = `rgb(${p.shade + 22}, ${p.shade + 25}, ${p.shade + 30})`;
    ctx.beginPath();
    ctx.ellipse(p.len * 0.5 - 2.2, 0, p.rad * 0.36, p.rad * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 12, 14, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle matte pores on cylinder side
    ctx.fillStyle = 'rgba(8, 10, 12, 0.48)';
    for (let m = 0; m < p.pores.length; m++) {
      ctx.fillRect(p.pores[m][0], p.pores[m][1], 1.5, 1.2);
    }

    ctx.restore();
  }
}

export default function CarbonTextureCanvas({ lineId }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stateRef = useRef({
    activeLine: lineId,
    prevLine: null,
    isTransitioning: false,
    startTime: 0,
    rafId: null,
    w: 0,
    h: 0,
    dpr: 1,
    sets: null,
  });

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    const st = stateRef.current;
    const TRANSITION_MS = 700;

    const ensureSets = (cssW, cssH) => {
      if (!st.sets || st.w !== cssW || st.h !== cssH) {
        st.w = cssW;
        st.h = cssH;
        st.sets = {
          granulado: buildGranuladoSet(cssW, cssH),
          po: buildPoSet(cssW, cssH),
          pellet: buildPelletSet(cssW, cssH),
        };
      }
    };

    const drawScene = (now) => {
      const ctx = canvas.getContext('2d');
      if (!ctx || !st.sets) return;

      ctx.save();
      ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
      paintStudioSurface(ctx, st.w, st.h);

      const drawFormat = (id, animT, mode) => {
        if (id === 'po') drawPoSet(ctx, st.sets.po, st.w, st.h, animT, mode);
        else if (id === 'pellet') drawPelletSet(ctx, st.sets.pellet, st.w, st.h, animT, mode);
        else drawGranuladoSet(ctx, st.sets.granulado, st.w, st.h, animT, mode);
      };

      if (!st.isTransitioning || reducedMotion) {
        drawFormat(st.activeLine, 1, 'rest');
        ctx.restore();
        st.isTransitioning = false;
        st.rafId = null;
        return;
      }

      const elapsed = now - st.startTime;
      const totalP = clamp01(elapsed / TRANSITION_MS);

      // Outgoing drops/disperses in 0..240ms; incoming arrives/settles in 130..700ms
      if (st.prevLine && st.prevLine !== st.activeLine && elapsed < 245) {
        drawFormat(st.prevLine, clamp01(elapsed / 245), 'out');
      }

      if (elapsed >= 120) {
        drawFormat(st.activeLine, clamp01((elapsed - 120) / (TRANSITION_MS - 120)), 'in');
      }

      ctx.restore();

      if (totalP < 1) {
        st.rafId = window.requestAnimationFrame(drawScene);
      } else {
        st.isTransitioning = false;
        st.prevLine = null;
        st.rafId = null;
      }
    };

    const syncSizeAndDraw = () => {
      const rect = container.getBoundingClientRect();
      const cssW = Math.max(240, Math.round(rect.width));
      const cssH = Math.max(200, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pxW = Math.round(cssW * dpr);
      const pxH = Math.round(cssH * dpr);

      st.dpr = dpr;
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }
      ensureSets(cssW, cssH);

      if (st.rafId !== null) {
        window.cancelAnimationFrame(st.rafId);
        st.rafId = null;
      }
      drawScene(performance.now());
    };

    if (st.activeLine !== lineId) {
      if (st.rafId !== null) {
        window.cancelAnimationFrame(st.rafId);
        st.rafId = null;
      }
      st.prevLine = st.activeLine;
      st.activeLine = lineId;
      st.isTransitioning = !reducedMotion;
      st.startTime = performance.now();
    }

    syncSizeAndDraw();

    const ro = new ResizeObserver(syncSizeAndDraw);
    ro.observe(container);

    return () => {
      ro.disconnect();
      if (st.rafId !== null) {
        window.cancelAnimationFrame(st.rafId);
        st.rafId = null;
      }
    };
  }, [lineId]);

  return (
    <div ref={containerRef} className="qm-texture-frame">
      <canvas
        key={reducedMotion ? lineId : 'live'}
        ref={canvasRef}
        className={reducedMotion ? 'qm-texture-canvas qm-fade-swap' : 'qm-texture-canvas'}
        aria-label={`Textura representativa do carvão ativado formato ${lineId}`}
      />
    </div>
  );
}
