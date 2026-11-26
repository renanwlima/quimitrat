import React from 'react';
import { CONTENT } from '../content';

export default function HistorySection() {
  const { history } = CONTENT;

  return (
    <section id="sobre" className="qm-section qm-section--history" data-nav-theme="dark">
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
