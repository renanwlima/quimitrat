import React from 'react';
import { CONTENT } from '../content';

export default function HistorySection() {
  const { history } = CONTENT;

  return (
    <section id="sobre" className="qm-section qm-section--history">
      <div className="qm-container">
        <div className="qm-history-grid">
          <div className="qm-history-title-col">
            <h2 className="qm-section-title">{history.title}</h2>
          </div>
          <div className="qm-history-text-col">
            <p className="qm-editorial-headline">{history.headline}</p>
            <p className="qm-editorial-body">{history.body}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
