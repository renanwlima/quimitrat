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

function paintStudioFloor(ctx, w, h) {
  const floor = ctx.createRadialGradient(w * 0.45, h * 0.4, w * 0.08, w * 0.5, h * 0.5, w * 0.78);
  floor.addColorStop(0, '#F5F8FA');
  floor.addColorStop(0.65, '#E9F0F3');
  floor.addColorStop(1, '#DCE5E9');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, w, h);
}

function drawGranulado(ctx, w, h) {
  const rng = mulberry32(41101);
  paintStudioFloor(ctx, w, h);

  const count = Math.max(76, Math.round((w * h) / 2150));
  const placed = [];

  for (let i = 0; i < count; i++) {
    // Cluster loosely toward center while leaving clean breathing edges on bright floor
    const cx = w * (0.1 + rng() * 0.8);
    const cy = h * (0.1 + rng() * 0.8);
    const r = 11 + rng() * 19;

    let overlap = false;
    for (let j = Math.max(0, placed.length - 18); j < placed.length; j++) {
      const o = placed[j];
      if (Math.hypot(cx - o.cx, cy - o.cy) < (r + o.r) * 0.58) {
        overlap = true;
        break;
      }
    }
    if (overlap && rng() < 0.75) continue;
    placed.push({ cx, cy, r });

    const verts = 7 + Math.floor(rng() * 5);
    const rot = rng() * Math.PI * 2;
    const pts = [];
    for (let k = 0; k < verts; k++) {
      const a = rot + (k / verts) * Math.PI * 2 + (rng() - 0.5) * 0.36;
      const rad = r * (0.64 + rng() * 0.46);
      pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
    }

    // Crisp cast shadow on bright studio surface
    ctx.beginPath();
    pts.forEach(([px, py], idx) => {
      if (idx === 0) ctx.moveTo(px + 3.5, py + 5.5);
      else ctx.lineTo(px + 3.5, py + 5.5);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(20, 24, 27, 0.22)';
    ctx.fill();

    // Lit charcoal chunk (top-left studio key light)
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    const tone = Math.round(28 + rng() * 18);
    g.addColorStop(0, `rgb(${tone + 26}, ${tone + 30}, ${tone + 34})`);
    g.addColorStop(0.55, `rgb(${tone + 6}, ${tone + 8}, ${tone + 10})`);
    g.addColorStop(1, `rgb(${tone - 12}, ${tone - 10}, ${tone - 8})`);

    ctx.beginPath();
    pts.forEach(([px, py], idx) => {
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();

    // Subtle specular highlight rim on lit upper-left face
    ctx.strokeStyle = 'rgba(244, 247, 248, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Dark matte micropores across grain face
    const pores = 4 + Math.floor(rng() * 5);
    for (let p = 0; p < pores; p++) {
      const pa = rng() * Math.PI * 2;
      const pr = rng() * r * 0.52;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(pa) * pr, cy + Math.sin(pa) * pr, 0.9 + rng() * 1.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(8, 10, 12, 0.72)';
      ctx.fill();
    }
  }
}

function drawPo(ctx, w, h) {
  const rng = mulberry32(41102);
  paintStudioFloor(ctx, w, h);

  const cx = w * 0.5;
  const cy = h * 0.52;
  const moundR = Math.min(w, h) * 0.4;

  // Soft cast shadow beneath the fine powder pile
  const cast = ctx.createRadialGradient(cx + 12, cy + 16, moundR * 0.2, cx + 12, cy + 16, moundR * 1.25);
  cast.addColorStop(0, 'rgba(20, 24, 27, 0.28)');
  cast.addColorStop(0.65, 'rgba(20, 24, 27, 0.08)');
  cast.addColorStop(1, 'rgba(20, 24, 27, 0)');
  ctx.fillStyle = cast;
  ctx.beginPath();
  ctx.ellipse(cx + 10, cy + 14, moundR * 1.22, moundR * 0.96, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Velvety sculpted powder mound with directional top-left shading
  const pileGrad = ctx.createRadialGradient(
    cx - moundR * 0.28,
    cy - moundR * 0.28,
    moundR * 0.08,
    cx + moundR * 0.08,
    cy + moundR * 0.08,
    moundR * 1.02
  );
  pileGrad.addColorStop(0, '#3B434A');
  pileGrad.addColorStop(0.38, '#23282D');
  pileGrad.addColorStop(0.76, '#14181B');
  pileGrad.addColorStop(1, 'rgba(20, 24, 27, 0)');

  ctx.fillStyle = pileGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, moundR * 1.05, 0, Math.PI * 2);
  ctx.fill();

  // Organic fine powder slope ripples on top of the mound
  for (let i = 0; i < 16; i++) {
    const ry = cy + (rng() - 0.5) * moundR * 1.1;
    const rx = cx + (rng() - 0.5) * moundR * 0.8;
    const rw = moundR * (0.3 + rng() * 0.45);
    const rg = ctx.createLinearGradient(rx - rw, ry - 12, rx + rw, ry + 12);
    rg.addColorStop(0, 'rgba(58, 66, 74, 0)');
    rg.addColorStop(0.5, rng() > 0.45 ? 'rgba(64, 72, 80, 0.24)' : 'rgba(10, 12, 14, 0.28)');
    rg.addColorStop(1, 'rgba(58, 66, 74, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(rx, ry, rw, 8 + rng() * 10, (rng() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dense fine micron dust particles feathering out across the light floor
  const dots = Math.max(2600, Math.round((w * h) / 65));
  for (let i = 0; i < dots; i++) {
    const a = rng() * Math.PI * 2;
    const dist = Math.pow(rng(), 0.72) * moundR * 1.32;
    const x = cx + Math.cos(a) * dist * 1.12;
    const y = cy + Math.sin(a) * dist * 0.92;
    const insideCore = dist < moundR * 0.8;
    const sz = insideCore ? 0.8 + rng() * 1.5 : 0.7 + rng() * 1.2;
    if (insideCore && rng() > 0.52) {
      ctx.fillStyle = 'rgba(84, 94, 102, 0.28)';
    } else {
      const alpha = insideCore ? 0.46 : Math.max(0.08, 0.45 * (1 - dist / (moundR * 1.4)));
      ctx.fillStyle = `rgba(20, 24, 27, ${alpha.toFixed(2)})`;
    }
    ctx.fillRect(x, y, sz, sz);
  }
}

function drawPellet(ctx, w, h) {
  const rng = mulberry32(41103);
  paintStudioFloor(ctx, w, h);

  const count = Math.max(46, Math.round((w * h) / 3400));
  for (let i = 0; i < count; i++) {
    const cx = w * (0.1 + rng() * 0.8);
    const cy = h * (0.1 + rng() * 0.8);
    const len = 36 + rng() * 28;
    const rad = 6.5 + rng() * 3.0;
    const angle = rng() * Math.PI * 2;
    const shade = Math.round(28 + rng() * 14);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Distinct ground shadow under cylinder
    ctx.fillStyle = 'rgba(20, 24, 27, 0.24)';
    ctx.beginPath();
    ctx.roundRect(-len * 0.5 + 4, -rad + 5, len, rad * 2, rad * 0.45);
    ctx.fill();

    // Extruded cylindrical matte body lit from upper side
    const cylGrad = ctx.createLinearGradient(0, -rad, 0, rad);
    cylGrad.addColorStop(0, `rgb(${shade + 36}, ${shade + 40}, ${shade + 45})`);
    cylGrad.addColorStop(0.42, `rgb(${shade + 8}, ${shade + 10}, ${shade + 13})`);
    cylGrad.addColorStop(1, `rgb(${shade - 12}, ${shade - 10}, ${shade - 8})`);

    ctx.fillStyle = cylGrad;
    ctx.beginPath();
    ctx.roundRect(-len * 0.5, -rad, len, rad * 2, rad * 0.35);
    ctx.fill();

    // Distinct flat extruded cut end-cap
    ctx.fillStyle = `rgb(${shade + 18}, ${shade + 21}, ${shade + 25})`;
    ctx.beginPath();
    ctx.ellipse(len * 0.5 - 2, 0, rad * 0.34, rad * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10, 12, 14, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle matte charcoal pores on cylinder surface
    for (let m = 0; m < 7; m++) {
      ctx.fillStyle = 'rgba(8, 10, 12, 0.45)';
      ctx.fillRect((rng() - 0.5) * (len - 10), (rng() - 0.5) * (rad * 1.4), 1.6, 1.2);
    }

    ctx.restore();
  }
}

export default function CarbonTextureCanvas({ lineId }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const renderTexture = () => {
      const rect = container.getBoundingClientRect();
      const cssW = Math.max(240, Math.round(rect.width));
      const cssH = Math.max(200, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pxW = Math.round(cssW * dpr);
      const pxH = Math.round(cssH * dpr);

      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      if (lineId === 'po') drawPo(ctx, cssW, cssH);
      else if (lineId === 'pellet') drawPellet(ctx, cssW, cssH);
      else drawGranulado(ctx, cssW, cssH);

      ctx.restore();
    };

    renderTexture();
    const ro = new ResizeObserver(renderTexture);
    ro.observe(container);
    return () => ro.disconnect();
  }, [lineId]);

  return (
    <div ref={containerRef} className="qm-texture-frame">
      <canvas
        ref={canvasRef}
        className="qm-texture-canvas"
        aria-label={`Textura representativa do carvão ativado formato ${lineId}`}
      />
    </div>
  );
}
