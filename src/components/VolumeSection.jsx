import React from 'react';
import { CONTENT } from '../content';
import { scrollToSection } from '../utils/navigation';

export default function VolumeSection({
  sackCount,
  sackWeightKg = 25,
  onChangeSackWeight,
  onChangeSackCount,
  onSendToQuote,
}) {
  const { volume } = CONTENT;
  const weightKg = sackCount * sackWeightKg;
  const sackLabel = sackCount === 1 ? volume.summarySackSingular : volume.summarySackPlural;

  const sacks = Array.from({ length: volume.maxQuickSacks }, (_, idx) => idx + 1);

  const handleToggleSack = (countValue) => {
    if (countValue === sackCount) {
      onChangeSackCount(countValue - 1);
    } else {
      onChangeSackCount(countValue);
    }
  };

  const handleGoToQuote = () => {
    if (onSendToQuote) onSendToQuote(sackCount > 0 ? sackCount : 1);
    scrollToSection('orcamento', { push: true });
  };

  return (
    <section id="volume" className="qm-section qm-section--volume" data-nav-theme="light">
      <div className="qm-container">
        <div className="qm-volume-layout">
          <div className="qm-volume-summary-col">
            <h2 className="qm-section-title">{volume.title}</h2>
            <p className="qm-section-sub">{volume.subtitle}</p>

            <div className="qm-volume-weight-picker">
              <span className="qm-field-label">{volume.weightSelectorLabel}</span>
              <div className="qm-pill-group" role="radiogroup" aria-label={volume.weightSelectorLabel}>
                {volume.weightOptionsKg.map((kg) => {
                  const active = kg === sackWeightKg;
                  return (
                    <button
                      key={kg}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`qm-pill-choice ${active ? 'is-active' : ''}`}
                      onClick={() => onChangeSackWeight && onChangeSackWeight(kg)}
                    >
                      Saco de {kg} kg
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="qm-volume-readout" aria-live="polite">
              <span className="qm-volume-count">
                {sackCount} {sackLabel}
              </span>
              <span className="qm-volume-kg">{weightKg} kg</span>
            </div>

            <p className="qm-volume-note">{volume.note}</p>

            <div className="qm-volume-actions">
              <button
                type="button"
                className="qm-pill-cta"
                onClick={handleGoToQuote}
              >
                {volume.sendLabel}
              </button>
              <button
                type="button"
                className="qm-pill-ghost"
                onClick={() => onChangeSackCount(sackCount + 1)}
              >
                {volume.addOneLabel}
              </button>
              {sackCount > 0 && (
                <button
                  type="button"
                  className="qm-pill-ghost"
                  onClick={() => onChangeSackCount(0)}
                >
                  {volume.resetLabel}
                </button>
              )}
            </div>
          </div>

          <div className="qm-sacks-grid" role="group" aria-label="Selecionar quantidade de sacos">
            {sacks.map((num) => {
              const isSelected = num <= sackCount;
              const unitLabel = num === 1 ? volume.summarySackSingular : volume.summarySackPlural;
              return (
                <button
                  key={num}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`${num} ${unitLabel} de ${sackWeightKg} kg (${num * sackWeightKg} kg)`}
                  className={`qm-sack-btn ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => handleToggleSack(num)}
                >
                  <span className="qm-sack-ear" aria-hidden="true" />
                  <span className="qm-sack-kg">{sackWeightKg} kg</span>
                  <span className="qm-sack-ex">{volume.sackUnitLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
