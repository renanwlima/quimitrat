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

function drawGranulado(ctx, w, h) {
  const rng = mulberry32(41101);
  ctx.fillStyle = '#0D1012';
  ctx.fillRect(0, 0, w, h);

  const count = Math.max(95, Math.round((w * h) / 1700));
  for (let i = 0; i < count; i++) {
    const cx = rng() * w;
    const cy = rng() * h;
    const r = 10 + rng() * 19;
    const verts = 7 + Math.floor(rng() * 5);
    const pts = [];
    for (let k = 0; k < verts; k++) {
      const a = (k / verts) * Math.PI * 2 + (rng() - 0.5) * 0.35;
      const rad = r * (0.68 + rng() * 0.44);
      pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
    }

    // Contact shadow
    ctx.beginPath();
    pts.forEach(([px, py], idx) => {
      if (idx === 0) ctx.moveTo(px + 2.5, py + 3.5);
      else ctx.lineTo(px + 2.5, py + 3.5);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(6, 8, 10, 0.72)';
    ctx.fill();

    // Faceted matte charcoal body
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    const shade = Math.round(28 + rng() * 20);
    g.addColorStop(0, `rgb(${shade + 14}, ${shade + 17}, ${shade + 20})`);
    g.addColorStop(1, `rgb(${shade - 10}, ${shade - 8}, ${shade - 6})`);

    ctx.beginPath();
    pts.forEach(([px, py], idx) => {
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();

    // Fine micropores
    const pores = 4 + Math.floor(rng() * 5);
    for (let p = 0; p < pores; p++) {
      const pa = rng() * Math.PI * 2;
      const pr = rng() * r * 0.55;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(pa) * pr, cy + Math.sin(pa) * pr, 0.8 + rng() * 1.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(8, 10, 12, 0.68)';
      ctx.fill();
    }
  }
}

function drawPo(ctx, w, h) {
  const rng = mulberry32(41102);
  const bg = ctx.createRadialGradient(w * 0.35, h * 0.3, w * 0.05, w * 0.55, h * 0.65, w * 0.85);
  bg.addColorStop(0, '#272C31');
  bg.addColorStop(0.55, '#191D21');
  bg.addColorStop(1, '#101316');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Velvety powder drift contours
  for (let i = 0; i < 28; i++) {
    const y0 = rng() * h;
    const amp = 12 + rng() * 26;
    const g = ctx.createLinearGradient(0, y0 - 24, 0, y0 + 24);
    g.addColorStop(0, 'rgba(48, 54, 60, 0)');
    g.addColorStop(0.5, rng() > 0.45 ? 'rgba(54, 60, 66, 0.24)' : 'rgba(10, 12, 14, 0.32)');
    g.addColorStop(1, 'rgba(48, 54, 60, 0)');

    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(w * 0.33, y0 - amp, w * 0.66, y0 + amp, w, y0 + (rng() - 0.5) * 20);
    ctx.lineTo(w, y0 + 44);
    ctx.lineTo(0, y0 + 44);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
  }

  // Fine matte mineral powder speckle
  const dots = Math.max(900, Math.round((w * h) / 140));
  for (let i = 0; i < dots; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const sz = 0.6 + rng() * 1.4;
    const light = rng() > 0.5;
    ctx.fillStyle = light ? 'rgba(72, 80, 88, 0.26)' : 'rgba(8, 10, 12, 0.38)';
    ctx.fillRect(x, y, sz, sz);
  }
}

function drawPellet(ctx, w, h) {
  const rng = mulberry32(41103);
  ctx.fillStyle = '#0D1012';
  ctx.fillRect(0, 0, w, h);

  const count = Math.max(70, Math.round((w * h) / 2400));
  for (let i = 0; i < count; i++) {
    const cx = rng() * w;
    const cy = rng() * h;
    const len = 34 + rng() * 26;
    const rad = 6.5 + rng() * 3.2;
    const angle = rng() * Math.PI * 2;
    const shade = Math.round(24 + rng() * 14);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Contact shadow
    ctx.fillStyle = 'rgba(5, 7, 9, 0.65)';
    ctx.beginPath();
    ctx.roundRect(-len * 0.5 + 3, -rad + 4, len, rad * 2, rad * 0.45);
    ctx.fill();

    // Extruded cylinder body (matte shaded across diameter)
    const cylGrad = ctx.createLinearGradient(0, -rad, 0, rad);
    cylGrad.addColorStop(0, `rgb(${shade + 22}, ${shade + 25}, ${shade + 29})`);
    cylGrad.addColorStop(0.45, `rgb(${shade + 6}, ${shade + 8}, ${shade + 11})`);
    cylGrad.addColorStop(1, `rgb(${shade - 10}, ${shade - 9}, ${shade - 7})`);

    ctx.fillStyle = cylGrad;
    ctx.beginPath();
    ctx.roundRect(-len * 0.5, -rad, len, rad * 2, rad * 0.35);
    ctx.fill();

    // Flat cut end cap highlight
    ctx.fillStyle = `rgb(${shade + 10}, ${shade + 12}, ${shade + 15})`;
    ctx.beginPath();
    ctx.ellipse(len * 0.5 - 2, 0, rad * 0.32, rad * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle porous texture marks along the cylinder
    for (let m = 0; m < 6; m++) {
      ctx.fillStyle = 'rgba(10, 12, 14, 0.42)';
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
