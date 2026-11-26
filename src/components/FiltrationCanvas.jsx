import React, { useEffect, useRef } from 'react';
import { buildGrainBed } from '../webgl/grainBed';
import { ImpuritySystem } from '../webgl/impuritySystem';
import { FiltrationRenderer } from '../webgl/filtrationRenderer';

export default function FiltrationCanvas() {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;

    const computeDims = (width, height) => {
      const cssW = Math.max(320, Math.round(width));
      const cssH = Math.max(200, Math.round(height));
      const isMobile = cssW < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
      return {
        cssW,
        cssH,
        isMobile,
        dpr,
        pxW: Math.round(cssW * dpr),
        pxH: Math.round(cssH * dpr),
        aspect: cssW / cssH,
      };
    };

    const initialRect = container.getBoundingClientRect();
    let dims = computeDims(initialRect.width, initialRect.height);
    canvas.width = dims.pxW;
    canvas.height = dims.pxH;

    let bed = buildGrainBed(dims.aspect, dims.isMobile);
    let impurities = new ImpuritySystem(bed, dims.isMobile ? 150 : 380);
    impurities.prewarm(360);

    const renderer = new FiltrationRenderer(canvas, bed, impurities);
    canvas.dataset.rendererMode = renderer.mode;

    let isVisible = true;
    let isTabActive = !document.hidden;
    let rafId = null;
    let lastTime = performance.now();
    let elapsedSim = 0;

    const drawSingleFrame = () => {
      renderer.render(elapsedSim);
    };

    const tick = (now) => {
      if (!isVisible || !isTabActive || reducedMotion) {
        rafId = null;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsedSim += dt;

      impurities.step(dt);
      renderer.render(elapsedSim);

      rafId = window.requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (reducedMotion) {
        drawSingleFrame();
        return;
      }
      if (isVisible && isTabActive && rafId === null) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    drawSingleFrame();
    ensureLoop();

    // Observe ONLY container contentRect; update internal buffer only when pixel size actually changes
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      const next = computeDims(width, height);

      if (next.pxW === canvas.width && next.pxH === canvas.height) return;

      const aspectChanged =
        Math.abs(next.aspect - dims.aspect) > 0.14 || next.isMobile !== dims.isMobile;
      dims = next;
      canvas.width = next.pxW;
      canvas.height = next.pxH;
      renderer.syncViewport();

      if (aspectChanged) {
        bed = buildGrainBed(next.aspect, next.isMobile);
        const targetCount = next.isMobile ? 150 : 380;
        if (targetCount !== impurities.count) {
          impurities = new ImpuritySystem(bed, targetCount);
          impurities.prewarm(320);
          renderer.updateImpuritiesRef(impurities);
        } else {
          impurities.setBed(bed);
        }
        renderer.uploadBedData(bed);
      }
      drawSingleFrame();
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) ensureLoop();
        else stopLoop();
      },
      { threshold: 0.02 }
    );
    intersectionObserver.observe(container);

    const onVisibilityChange = () => {
      isTabActive = !document.hidden;
      if (isTabActive) ensureLoop();
      else stopLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onMotionChange = (e) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        stopLoop();
        drawSingleFrame();
      } else {
        ensureLoop();
      }
    };
    motionQuery.addEventListener('change', onMotionChange);

    return () => {
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      motionQuery.removeEventListener('change', onMotionChange);
      renderer.destroy();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="qm-filtration-band"
      aria-label="Animação de água com impurezas atravessando leito de carvão ativado granulado e saindo tratada"
    >
      <canvas ref={canvasRef} className="qm-filtration-canvas" />

      <div className="qm-flow-labels">
        <span className="qm-flow-tag">Entra com impurezas</span>
        <span className="qm-flow-tag">Sai tratada</span>
      </div>
    </div>
  );
}
