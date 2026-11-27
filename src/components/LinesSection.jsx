import React, { useEffect } from 'react';
import { CONTENT } from '../content';

const PROVISIONAL_PHOTOS = {
  granulado: {
    src: '/provisorio/granulado-1600.jpg',
    width: 1600,
    height: 984,
    alt: 'Carvão ativado granulado',
  },
  po: {
    src: '/provisorio/po.webp',
    width: 600,
    height: 359,
    alt: 'Carvão ativado em pó',
  },
  pellet: {
    src: '/provisorio/pellet.jpg',
    width: 700,
    height: 420,
    alt: 'Carvão ativado em pellet',
  },
};

export default function LinesSection({ selectedLine, onSelectLine, onUseInQuote }) {
  const { lines } = CONTENT;
  const activeItem = lines.items.find((item) => item.id === selectedLine) || lines.items[0];

  // Preload & decode all three format photos upfront so switching never flickers or stutters
  useEffect(() => {
    Object.values(PROVISIONAL_PHOTOS).forEach(({ src }) => {
      const img = new Image();
      img.src = src;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    });
  }, []);

  const handleApplyToQuote = (lineId) => {
    if (onUseInQuote) onUseInQuote(lineId);
    const target = document.getElementById('orcamento');
    if (!target) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced && window.__lenis) {
      window.__lenis.scrollTo(target, { duration: 1.0 });
    } else {
      target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    }
  };

  return (
    <section id="linhas" className="qm-section qm-section--lines" data-nav-theme="light">
      <div className="qm-container">
        <div className="qm-lines-layout">
          <div className="qm-lines-controls">
            <h2 className="qm-section-title">{lines.title}</h2>
            <p className="qm-section-sub">{lines.subtitle}</p>

            <div className="qm-pill-group" role="tablist" aria-label="Formatos de carvão ativado">
              {lines.items.map((item) => {
                const isSelected = item.id === activeItem.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`qm-pill-choice ${isSelected ? 'is-active' : ''}`}
                    onClick={() => {
                      if (item.id !== activeItem.id) {
                        onSelectLine(item.id);
                      }
                    }}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>

            <div className="qm-line-detail">
              {lines.items.map((item) => {
                const isActive = item.id === activeItem.id;
                return (
                  <div
                    key={item.id}
                    aria-hidden={!isActive}
                    className={`qm-line-detail-panel${isActive ? ' is-active' : ''}`}
                  >
                    <h3 className="qm-line-name">{item.name}</h3>
                    <p className="qm-line-summary">{item.summary}</p>
                    <button
                      type="button"
                      className="qm-pill-cta"
                      tabIndex={isActive ? 0 : -1}
                      onClick={() => handleApplyToQuote(item.id)}
                    >
                      {item.useLabel}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="qm-lines-visual">
            <div className="qm-lines-photo-stage">
              <div className="qm-lines-ground-shadow" aria-hidden="true" />
              {lines.items.map((item) => {
                const photo = PROVISIONAL_PHOTOS[item.id];
                const isActive = item.id === activeItem.id;
                return (
                  <img
                    key={item.id}
                    src={photo.src}
                    width={photo.width}
                    height={photo.height}
                    alt={photo.alt}
                    loading="eager"
                    decoding="async"
                    aria-hidden={!isActive}
                    className={`qm-lines-photo qm-lines-photo--${item.id}${isActive ? ' is-active' : ''}`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
