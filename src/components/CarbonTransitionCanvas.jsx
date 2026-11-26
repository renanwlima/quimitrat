import React, { useEffect, useRef } from 'react';
import { TransitionRenderer } from '../webgl/transitionRenderer';

export default function CarbonTransitionCanvas({ progressRef, reducedMotion }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (reducedMotion) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const getDims = () => {
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(320, Math.round(rect.width));
      const cssH = Math.max(200, Math.round(rect.height));
      const isMobile = cssW < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
      return {
        pxW: Math.round(cssW * dpr),
        pxH: Math.round(cssH * dpr),
        aspect: cssW / cssH,
      };
    };

    let dims = getDims();
    canvas.width = dims.pxW;
    canvas.height = dims.pxH;
    const renderer = new TransitionRenderer(canvas, dims.aspect);

    let rafId = null;
    let lastP = -1;

    const drawFrame = () => {
      rafId = null;
      const p = Math.max(0, Math.min(1, progressRef?.current ?? 0));
      if (Math.abs(p - lastP) < 0.0002) return;
      lastP = p;
      renderer.render(p);
    };

    const scheduleDraw = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    scheduleDraw();

    const ro = new ResizeObserver(() => {
      const next = getDims();
      if (next.pxW !== canvas.width || next.pxH !== canvas.height) {
        canvas.width = next.pxW;
        canvas.height = next.pxH;
        if (Math.abs(next.aspect - dims.aspect) > 0.14) {
          renderer.rebuildMesh(next.aspect);
        }
        dims = next;
        lastP = -1;
        scheduleDraw();
      }
    });
    ro.observe(canvas);

    window.addEventListener('scroll', scheduleDraw, { passive: true });
    window.addEventListener('resize', scheduleDraw, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('scroll', scheduleDraw);
      window.removeEventListener('resize', scheduleDraw);
      renderer.destroy();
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
