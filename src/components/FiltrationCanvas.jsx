import React, { useEffect, useRef } from 'react';
import { buildGrainBed } from '../webgl/grainBed';
import { ImpuritySystem } from '../webgl/impuritySystem';
import { FiltrationRenderer } from '../webgl/filtrationRenderer';

export default function FiltrationCanvas({ cameraRef, introRef, collapseRef, onBedReady, onAtlasReady }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const onAtlasReadyRef = useRef(onAtlasReady);
  onAtlasReadyRef.current = onAtlasReady;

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
    if (onBedReady) onBedReady(bed);

    const startIntro = !reducedMotion && (introRef?.current?.bedSettle ?? 1) < 0.999;
    let impurities = new ImpuritySystem(bed, dims.isMobile ? 150 : 380, {
      startUnfiltered: startIntro,
    });
    if (!startIntro) {
      impurities.prewarm(360);
    }

    const renderer = new FiltrationRenderer(canvas, bed, impurities, () => {
      if (onAtlasReadyRef.current) onAtlasReadyRef.current();
    });
    canvas.dataset.rendererMode = renderer.mode;

    let isVisible = true;
    let isTabActive = !document.hidden;
    let rafId = null;
    let lastTime = performance.now();
    let elapsedSim = 0;

    // Smooth camera damping for Seasats-style tactile feel
    const currentCam = { x: 0.5, y: 0.5, zoom: 1.0 };

    const getTargetCam = () => cameraRef?.current || { x: 0.5, y: 0.5, zoom: 1.0 };
    const getIntroState = () =>
      reducedMotion
        ? { bedSettle: 1, waterReveal: 1 }
        : introRef?.current || { bedSettle: 1, waterReveal: 1 };

    const getCollapse = () =>
      collapseRef?.current !== undefined ? collapseRef.current : 0;

    const drawSingleFrame = () => {
      const target = getTargetCam();
      renderer.render(
        elapsedSim,
        reducedMotion ? { x: 0.5, y: 0.5, zoom: 1.0 } : target,
        getIntroState(),
        getCollapse(),
        reducedMotion
      );
    };

    const tick = (now) => {
      if (!isVisible || !isTabActive || reducedMotion) {
        rafId = null;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsedSim += dt;

      const target = getTargetCam();
      const camSmooth = 1 - Math.exp(-dt * 16.0);
      currentCam.x += (target.x - currentCam.x) * camSmooth;
      currentCam.y += (target.y - currentCam.y) * camSmooth;
      currentCam.zoom += (target.zoom - currentCam.zoom) * camSmooth;

      impurities.step(dt, getIntroState().bedSettle);
      renderer.render(elapsedSim, currentCam, getIntroState(), getCollapse(), false);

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

    // Observe ONLY container contentRect; update canvas internal buffer only when pixel size changes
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
        if (onBedReady) onBedReady(bed);
        const isSettled = reducedMotion || getIntroState().bedSettle >= 0.999;
        const targetCount = next.isMobile ? 150 : 380;
        if (targetCount !== impurities.count) {
          impurities = new ImpuritySystem(bed, targetCount, { startUnfiltered: !isSettled });
          if (isSettled) impurities.prewarm(320);
          renderer.updateImpuritiesRef(impurities);
        } else {
          impurities.setBed(bed, isSettled);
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
        impurities.prewarm(120);
        impurities.seedHeroCluster();
        drawSingleFrame();
      } else {
        ensureLoop();
      }
    };
    motionQuery.addEventListener('change', onMotionChange);

    const onReducedMotionScroll = () => {
      if (reducedMotion && isVisible) {
        drawSingleFrame();
      }
    };
    window.addEventListener('scroll', onReducedMotionScroll, { passive: true });

    return () => {
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      motionQuery.removeEventListener('change', onMotionChange);
      window.removeEventListener('scroll', onReducedMotionScroll);
      renderer.destroy();
    };
  }, [cameraRef, introRef, collapseRef, onBedReady]);

  return (
    <div
      ref={containerRef}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      aria-label="Animação de filtração em leito orgânico de carvão ativado"
    >
      <canvas ref={canvasRef} className="qm-filtration-canvas" />
    </div>
  );
}
