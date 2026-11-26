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

function buildFallingGrains() {
  const rng = mulberry32(20261128);
  const grains = [];
  const count = 132;
  const tones = ['#14181B', '#1B2024', '#22282D', '#293036'];

  for (let i = 0; i < count; i++) {
    const uX = (i + 0.15 + rng() * 0.7) / count;
    const band = Math.floor(rng() * 3); // spread vertically along falling curtain
    const verts = 7 + Math.floor(rng() * 4);
    const shape = [];
    for (let k = 0; k < verts; k++) {
      const a = (k / verts) * Math.PI * 2 + (rng() - 0.5) * 0.42;
      const rad = 0.68 + rng() * 0.42;
      shape.push([Math.cos(a) * rad, Math.sin(a) * rad]);
    }
    grains.push({
      uX: Math.max(-0.04, Math.min(1.04, uX + (rng() - 0.5) * 0.08)),
      radius: 14 + rng() * 26,
      rot: rng() * Math.PI * 2,
      rotSpeed: (rng() - 0.5) * 1.4,
      delay: rng() * 0.34,
      crestBias: (rng() - 0.35) * 130 + band * 26,
      tone: tones[Math.floor(rng() * tones.length)],
      highlight: rng() > 0.4 ? 'rgba(244, 247, 248, 0.09)' : 'rgba(205, 235, 243, 0.06)',
      shape,
    });
  }
  return grains;
}

function organicCrestY(x, w, baseY, amplitude) {
  const nx = (x / Math.max(1, w)) * Math.PI * 2;
  return (
    baseY +
    Math.sin(nx * 1.4 + 0.6) * amplitude * 0.56 +
    Math.cos(nx * 3.1 - 0.9) * amplitude * 0.28 +
    Math.sin(nx * 6.3 + 2.1) * amplitude * 0.16
  );
}

export default function CarbonTransitionCanvas({ progressRef, reducedMotion }) {
  const canvasRef = useRef(null);
  const grainsRef = useRef(null);

  if (!grainsRef.current) {
    grainsRef.current = buildFallingGrains();
  }

  useEffect(() => {
    if (reducedMotion) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let rafId = null;
    let cssW = 0;
    let cssH = 0;
    let dpr = 1;
    let lastP = -1;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      cssW = Math.max(320, Math.round(rect.width));
      cssH = Math.max(200, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pxW = Math.round(cssW * dpr);
      const pxH = Math.round(cssH * dpr);
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
        lastP = -1;
      }
    };

    const drawFrame = () => {
      rafId = null;
      const p = Math.max(0, Math.min(1, progressRef?.current ?? 0));
      if (Math.abs(p - lastP) < 0.0002) return;
      lastP = p;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      if (p <= 0.001) {
        ctx.restore();
        return;
      }

      if (p >= 0.992) {
        ctx.fillStyle = '#14181B';
        ctx.fillRect(0, 0, cssW, cssH);
        ctx.restore();
        return;
      }

      // Smooth ease for rising organic charcoal accumulation (#14181B)
      const easeP = p * p * (3 - 2 * p);
      const baseCrestY = cssH + 76 - easeP * (cssH + 170);
      const waveAmp = Math.sin(p * Math.PI) * 44 + 14;

      // Subtle atmospheric depth behind falling front
      if (p > 0.1) {
        const veilAlpha = Math.min(0.28, (p - 0.1) * 0.32);
        const topGrad = ctx.createLinearGradient(0, Math.max(0, baseCrestY - 220), 0, baseCrestY + 40);
        topGrad.addColorStop(0, 'rgba(20, 24, 27, 0)');
        topGrad.addColorStop(1, `rgba(20, 24, 27, ${veilAlpha.toFixed(3)})`);
        ctx.fillStyle = topGrad;
        ctx.fillRect(0, Math.max(0, baseCrestY - 220), cssW, 260);
      }

      // Solid rising organic bed matching #sobre (#14181B)
      ctx.beginPath();
      const step = Math.max(12, Math.round(cssW / 44));
      ctx.moveTo(0, cssH + 10);
      for (let x = 0; x <= cssW + step; x += step) {
        const clampedX = Math.min(cssW, x);
        const cy = organicCrestY(clampedX, cssW, baseCrestY, waveAmp);
        ctx.lineTo(clampedX, cy);
      }
      ctx.lineTo(cssW, cssH + 10);
      ctx.closePath();
      ctx.fillStyle = '#14181B';
      ctx.fill();

      // Falling & settling irregular charcoal grains above and along the organic crest
      const grains = grainsRef.current;
      const scaleFactor = Math.max(0.75, Math.min(1.25, cssW / 1280));

      for (let i = 0; i < grains.length; i++) {
        const g = grains[i];
        const gp = Math.max(0, Math.min(1, (p - g.delay * 0.55) / (1 - g.delay * 0.55)));
        if (gp <= 0.01) continue;

        const fallEase = 1 - Math.pow(1 - gp, 2.3);
        const gx = g.uX * cssW;
        const targetY = organicCrestY(gx, cssW, baseCrestY, waveAmp) + g.crestBias * (1 - p * 0.45);
        const startY = -60 - g.radius * 2 - g.delay * 160;
        const gy = startY + (targetY - startY) * fallEase;

        if (gy > cssH + g.radius * 2) continue;

        const r = g.radius * scaleFactor;
        const ang = g.rot + g.rotSpeed * (1 - fallEase);
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);

        ctx.beginPath();
        for (let k = 0; k < g.shape.length; k++) {
          const sx = g.shape[k][0] * r;
          const sy = g.shape[k][1] * r;
          const px = gx + (sx * cos - sy * sin);
          const py = gy + (sx * sin + sy * cos);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = g.tone;
        ctx.fill();

        // Subtle rim highlight so falling chunks remain legible over #14181B crest
        ctx.strokeStyle = g.highlight;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.restore();
    };

    const scheduleDraw = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    syncSize();
    scheduleDraw();

    const ro = new ResizeObserver(() => {
      syncSize();
      scheduleDraw();
    });
    ro.observe(canvas);

    window.addEventListener('scroll', scheduleDraw, { passive: true });
    window.addEventListener('resize', scheduleDraw, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('scroll', scheduleDraw);
      window.removeEventListener('resize', scheduleDraw);
    };
  }, [progressRef, reducedMotion]);

  if (reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      className="qm-transition-canvas"
      aria-hidden="true"
    />
  );
}
