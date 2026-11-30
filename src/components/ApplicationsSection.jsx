import React from 'react';
import { CONTENT } from '../content';

export default function ApplicationsSection() {
  const { applications } = CONTENT;

  return (
    <section id="aplicacoes" className="qm-section qm-section--applications" data-nav-theme="dark">
      <div className="qm-container">
        <div className="qm-apps-head">
          <h2 className="qm-section-title qm-section-title--light">{applications.title}</h2>
          <p className="qm-section-sub qm-section-sub--light">{applications.subtitle}</p>
        </div>

        <ul className="qm-apps-rows">
          {applications.items.map((app, idx) => (
            <li key={app.id} className="qm-app-row">
              <div className="qm-app-title-wrap">
                <span className="qm-app-index" aria-hidden="true">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <h3 className="qm-app-name">{app.name}</h3>
              </div>
              <p className="qm-app-desc">{app.description}</p>
              <div className="qm-app-formats" aria-label={applications.formatsLabel}>
                {app.formats.map((fmt) => (
                  <span key={fmt} className="qm-app-format-tag">
                    {fmt}
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
