import React, { useEffect, useRef } from 'react';
import { CONTENT } from '../content';
import { TransitionRenderer } from '../webgl/transitionRenderer';

export default function HistorySection() {
  const { history } = CONTENT;
  const frameCanvasRef = useRef(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return undefined;

    const canvas = frameCanvasRef.current;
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
    renderer.render(1, true);

    const ro = new ResizeObserver(() => {
      const next = getDims();
      if (next.pxW !== canvas.width || next.pxH !== canvas.height) {
        canvas.width = next.pxW;
        canvas.height = next.pxH;
        if (Math.abs(next.aspect - dims.aspect) > 0.14) {
          renderer.rebuildMesh(next.aspect);
        }
        dims = next;
        renderer.render(1, true);
      }
    });
    ro.observe(canvas);

    return () => {
      ro.disconnect();
      renderer.destroy();
    };
  }, []);

  return (
    <section id="sobre" className="qm-section qm-section--history" data-nav-theme="dark">
      {/* Subtle darkened charcoal grains along top & lateral borders framing the story */}
      <canvas ref={frameCanvasRef} className="qm-history-frame-canvas" aria-hidden="true" />

      {/* Static organic contour shown only when prefers-reduced-motion disables the grain fall */}
      <svg
        className="qm-reduced-edge"
        viewBox="0 0 1440 84"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0,24 C240,68 420,4 720,40 C980,72 1210,12 1440,46 L1440,84 L0,84 Z"
          fill="#14181B"
        />
      </svg>

      <div className="qm-container">
        <div className="qm-history-grid">
          <div className="qm-history-title-col">
            <h2 className="qm-section-title qm-section-title--light">{history.title}</h2>
          </div>
          <div className="qm-history-text-col">
            <p className="qm-editorial-headline qm-editorial-headline--light">{history.headline}</p>
            <p className="qm-editorial-body qm-editorial-body--light">{history.body}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
