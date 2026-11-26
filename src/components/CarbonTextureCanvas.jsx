import React, { useEffect, useRef } from 'react';
import { LinesShowcaseRenderer } from '../webgl/linesShowcaseRenderer';

export default function CarbonTextureCanvas({ lineId }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const animRef = useRef({
    activeLine: lineId,
    prevLine: null,
    transStart: 0,
    transActive: false,
    targetCursorX: 0,
    targetCursorY: 0,
    cursorX: 0,
    cursorY: 0,
    drawTrigger: null,
  });

  // Track format switches safely without remounting the WebGL context or stacking loops
  useEffect(() => {
    const a = animRef.current;
    if (a.activeLine !== lineId) {
      a.prevLine = a.activeLine;
      a.activeLine = lineId;
      a.transStart = performance.now();
      a.transActive = !reducedMotion;
      if (a.drawTrigger) a.drawTrigger();
    }
  }, [lineId, reducedMotion]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    const renderer = new LinesShowcaseRenderer(canvas);
    let isVisible = false;
    let isTabActive = !document.hidden;
    let rafId = null;
    const startClock = performance.now();

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const cssW = Math.max(240, Math.round(rect.width));
      const cssH = Math.max(200, Math.round(rect.height));
      const isMobile = cssW < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
      const pxW = Math.round(cssW * dpr);
      const pxH = Math.round(cssH * dpr);
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }
    };

    const renderNow = (now) => {
      const a = animRef.current;
      a.cursorX += (a.targetCursorX - a.cursorX) * 0.08;
      a.cursorY += (a.targetCursorY - a.cursorY) * 0.08;

      const transElapsedMs = a.transActive ? now - a.transStart : 999;
      if (a.transActive && transElapsedMs >= 700) {
        a.transActive = false;
        a.prevLine = null;
      }

      renderer.render({
        timeSec: (now - startClock) / 1000,
        cursorX: a.cursorX,
        cursorY: a.cursorY,
        activeLine: a.activeLine,
        prevLine: a.prevLine,
        transElapsedMs,
        reducedMotion,
      });
    };

    const tick = (now) => {
      if (!isVisible || !isTabActive || reducedMotion) {
        rafId = null;
        return;
      }
      renderNow(now);
      rafId = window.requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (reducedMotion) {
        renderNow(performance.now());
        return;
      }
      if (isVisible && isTabActive && rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    animRef.current.drawTrigger = ensureLoop;

    syncSize();
    renderNow(performance.now());

    const ro = new ResizeObserver(() => {
      syncSize();
      renderNow(performance.now());
    });
    ro.observe(container);

    // Render continuously ONLY when the Linhas showcase is visible in viewport
    const io = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) ensureLoop();
        else stopLoop();
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    const onVisibilityChange = () => {
      isTabActive = !document.hidden;
      if (isTabActive) ensureLoop();
      else stopLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onPointerMove = (e) => {
      if (reducedMotion) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      animRef.current.targetCursorX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      animRef.current.targetCursorY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const onPointerLeave = () => {
      animRef.current.targetCursorX = 0;
      animRef.current.targetCursorY = 0;
    };

    container.addEventListener('pointermove', onPointerMove, { passive: true });
    container.addEventListener('pointerleave', onPointerLeave, { passive: true });

    return () => {
      animRef.current.drawTrigger = null;
      stopLoop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      renderer.destroy();
    };
  }, [reducedMotion]);

  return (
    <div ref={containerRef} className="qm-texture-frame">
      <canvas
        key={reducedMotion ? lineId : 'live-3d'}
        ref={canvasRef}
        className={reducedMotion ? 'qm-texture-canvas qm-fade-swap' : 'qm-texture-canvas'}
        aria-label={`Representação 3D do carvão ativado formato ${lineId}`}
      />
    </div>
  );
}
