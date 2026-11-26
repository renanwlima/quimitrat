import React from 'react';
import CarbonTextureCanvas from './CarbonTextureCanvas';
import { CONTENT } from '../content';

export default function LinesSection({ selectedLine, onSelectLine, onUseInQuote }) {
  const { lines } = CONTENT;
  const activeItem = lines.items.find((item) => item.id === selectedLine) || lines.items[0];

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
            <CarbonTextureCanvas lineId={activeItem.id} />
          </div>
        </div>
      </div>
    </section>
  );
}
