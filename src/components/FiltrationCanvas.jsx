import React, { useEffect, useRef } from 'react';
import { buildGrainBed, PORTRAIT_MEDIA_QUERY } from '../webgl/grainBed';
import { ImpuritySystem } from '../webgl/impuritySystem';
import { FiltrationRenderer } from '../webgl/filtrationRenderer';

export default function FiltrationCanvas({
  cameraRef,
  introRef,
  collapseRef,
  onBedReady,
  onAtlasReady,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const onAtlasReadyRef = useRef(onAtlasReady);
  onAtlasReadyRef.current = onAtlasReady;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const portraitQuery = window.matchMedia(PORTRAIT_MEDIA_QUERY);
    let reducedMotion = motionQuery.matches;

    const computeDims = (width, height) => {
      const cssW = Math.max(320, Math.round(width));
      const cssH = Math.max(200, Math.round(height));
      const isPortrait = portraitQuery.matches;
      const isMobile = cssW < 768;
      // Cap DPR at 1.5 on portrait phones for smooth 60fps fill-rate, and <= 2 everywhere else
      const dprMax = isPortrait && cssW < 600 ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, dprMax);
      return {
        cssW,
        cssH,
        isPortrait,
        isMobile,
        dpr,
        pxW: Math.round(cssW * dpr),
        pxH: Math.round(cssH * dpr),
        aspect: cssW / cssH,
      };
    };

    const getImpurityTargetCount = (d) => {
      if (d.isPortrait) {
        return d.cssW < 600 ? 110 : 180;
      }
      return d.isMobile ? 150 : 380;
    };

    const initialRect = container.getBoundingClientRect();
    let dims = computeDims(initialRect.width, initialRect.height);
    canvas.width = dims.pxW;
    canvas.height = dims.pxH;

    let bed = buildGrainBed(dims.aspect, dims.isMobile, undefined, {
      isPortrait: dims.isPortrait,
      viewportH: dims.cssH,
      viewportW: dims.cssW,
    });
    if (onBedReady) onBedReady(bed);

    const startIntro = !reducedMotion && (introRef?.current?.bedSettle ?? 1) < 0.999;
    let impurities = new ImpuritySystem(bed, getImpurityTargetCount(dims), {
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

    // Smooth camera damping for tactile scroll response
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
      if (rafId === null && isVisible && isTabActive) {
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

    const applyResize = (width, height, forceRebuild = false) => {
      const next = computeDims(width, height);
      const orientationFlipped = next.isPortrait !== dims.isPortrait;

      // Ignore minor Safari URL-bar height changes in portrait so the charcoal bed never resizes mid-scroll
      if (
        !forceRebuild &&
        !orientationFlipped &&
        next.isPortrait &&
        Math.abs(next.cssW - dims.cssW) < 4 &&
        Math.abs(next.cssH - dims.cssH) < 160
      ) {
        return;
      }

      if (!forceRebuild && !orientationFlipped && next.pxW === canvas.width && next.pxH === canvas.height) {
        return;
      }

      const aspectChanged =
        orientationFlipped ||
        Math.abs(next.aspect - dims.aspect) > 0.14 ||
        next.isMobile !== dims.isMobile;
      dims = next;
      canvas.width = next.pxW;
      canvas.height = next.pxH;
      renderer.syncViewport();

      if (orientationFlipped) {
        const t = getTargetCam();
        currentCam.x = t.x ?? 0.5;
        currentCam.y = t.y ?? 0.5;
        currentCam.zoom = t.zoom ?? 1.0;
      }

      if (forceRebuild || aspectChanged) {
        bed = buildGrainBed(next.aspect, next.isMobile, undefined, {
          isPortrait: next.isPortrait,
          viewportH: next.cssH,
          viewportW: next.cssW,
        });
        if (onBedReady) onBedReady(bed);
        const isSettled = reducedMotion || getIntroState().bedSettle >= 0.999;
        const targetCount = getImpurityTargetCount(next);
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
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      applyResize(entry.contentRect.width, entry.contentRect.height);
    });
    resizeObserver.observe(container);

    const onOrientationOrMediaChange = () => {
      const rect = container.getBoundingClientRect();
      applyResize(rect.width, rect.height, true);
    };
    portraitQuery.addEventListener('change', onOrientationOrMediaChange);
    window.addEventListener('orientationchange', onOrientationOrMediaChange);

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
      portraitQuery.removeEventListener('change', onOrientationOrMediaChange);
      window.removeEventListener('orientationchange', onOrientationOrMediaChange);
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
