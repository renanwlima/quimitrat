import React from 'react';
import { CONTENT } from '../content';

export default function PurposeSection() {
  const { objective, vision, values } = CONTENT.purpose;

  return (
    <section className="qm-section qm-section--purpose" data-nav-theme="dark" aria-label="Objetivo, visão e valores">
      <div className="qm-container">
        <div className="qm-purpose-block qm-purpose-block--left">
          <h2 className="qm-purpose-label">{objective.label}</h2>
          <p className="qm-purpose-statement">{objective.text}</p>
        </div>

        <div className="qm-purpose-block qm-purpose-block--right">
          <h2 className="qm-purpose-label">{vision.label}</h2>
          <p className="qm-purpose-statement">{vision.text}</p>
        </div>

        <div className="qm-purpose-values">
          <h2 className="qm-purpose-label">{values.label}</h2>
          <ul className="qm-values-list">
            {values.items.map((item) => (
              <li key={item} className="qm-value-row">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
