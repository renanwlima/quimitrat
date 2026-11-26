import React, { useEffect } from 'react';
import { CONTENT } from '../content';

const PROVISIONAL_PHOTOS = {
  granulado: {
    src: '/provisorio/granulado.jpg',
    width: 960,
    height: 486,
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

  const handleApplyToQuote = () => {
    if (onUseInQuote) onUseInQuote(activeItem.id);
    const target = document.getElementById('orcamento');
    if (target) target.scrollIntoView({ behavior: 'smooth' });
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
                      if (item.id === activeItem.id) return;
                      onSelectLine(item.id);
                    }}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>

            <div className="qm-line-detail">
              <div key={activeItem.id} className="qm-line-detail-copy qm-fade-swap">
                <h3 className="qm-line-name">{activeItem.name}</h3>
                <p className="qm-line-summary">{activeItem.summary}</p>
              </div>
              <button type="button" className="qm-pill-cta" onClick={handleApplyToQuote}>
                {activeItem.useLabel}
              </button>
            </div>
          </div>

          <div className="qm-lines-visual">
            <figure className="qm-lines-photo-stage">
              <div
                className={`qm-lines-ground-shadow${activeItem.id === 'granulado' ? ' is-hidden' : ''}`}
                aria-hidden="true"
              />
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
              <figcaption className="qm-lines-provisional-tag">Foto provisória</figcaption>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}
