import React, { useEffect, useState } from 'react';
import { CONTENT } from '../content';

function formatVolumeText(sackCount, sackWeightKg) {
  if (!sackCount || sackCount <= 0) return '';
  const unit = sackCount === 1 ? 'saco' : 'sacos';
  return `${sackCount} ${unit} de ${sackWeightKg} kg (${sackCount * sackWeightKg} kg)`;
}

export default function QuoteSection({ selectedLine, onSelectLine, sackCount, sackWeightKg = 25 }) {
  const { lines, quote } = CONTENT;
  const [name, setName] = useState('');
  const [volumeText, setVolumeText] = useState(() =>
    formatVolumeText(sackCount, sackWeightKg)
  );
  const [notes, setNotes] = useState('');
  const [copyState, setCopyState] = useState('idle'); // idle | copied | manual

  useEffect(() => {
    setVolumeText(formatVolumeText(sackCount, sackWeightKg));
  }, [sackCount, sackWeightKg]);

  const activeLineObj = lines.items.find((l) => l.id === selectedLine) || lines.items[0];

  const readyMessage = [
    'Olá, gostaria de solicitar um orçamento de carvão ativado com a Quimitrat:',
    `- Nome / empresa: ${name.trim() || quote.defaultCompanyLabel}`,
    `- Linha: ${activeLineObj.name}`,
    `- Volume estimado: ${volumeText.trim() || 'A definir'}`,
    `- Aplicação / observação: ${notes.trim() || quote.defaultNotesLabel}`,
  ].join('\n');

  const whatsappHref = `https://wa.me/5541991170888?text=${encodeURIComponent(readyMessage)}`;
  const emailHref = `mailto:quimitrat@gmail.com?subject=${encodeURIComponent(
    quote.emailSubject
  )}&body=${encodeURIComponent(readyMessage)}`;

  const handleCopy = async (e) => {
    e.preventDefault();
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(readyMessage);
        setCopyState('copied');
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = readyMessage;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        setCopyState(ok ? 'copied' : 'manual');
      } catch {
        setCopyState('manual');
      }
    }
  };

  useEffect(() => {
    if (copyState !== 'copied') return;
    const t = setTimeout(() => setCopyState('idle'), 4000);
    return () => clearTimeout(t);
  }, [copyState]);

  return (
    <section id="orcamento" className="qm-section qm-section--quote" data-nav-theme="light">
      <div className="qm-container">
        <div className="qm-quote-layout">
          <div className="qm-quote-form-col">
            <h2 className="qm-section-title">{quote.title}</h2>
            <p className="qm-section-sub">{quote.subtitle}</p>

            <form className="qm-quote-form" onSubmit={handleCopy}>
              <div className="qm-field">
                <label htmlFor="qm-name" className="qm-field-label">
                  {quote.fields.nameLabel}
                </label>
                <input
                  id="qm-name"
                  type="text"
                  className="qm-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={quote.fields.namePlaceholder}
                />
              </div>

              <div className="qm-field">
                <span className="qm-field-label">{quote.fields.lineLabel}</span>
                <div className="qm-pill-group" role="radiogroup" aria-label={quote.fields.lineLabel}>
                  {lines.items.map((item) => {
                    const checked = item.id === activeLineObj.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        className={`qm-pill-choice ${checked ? 'is-active' : ''}`}
                        onClick={() => onSelectLine(item.id)}
                      >
                        {item.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="qm-field">
                <label htmlFor="qm-volume-input" className="qm-field-label">
                  {quote.fields.volumeLabel}
                </label>
                <input
                  id="qm-volume-input"
                  type="text"
                  className="qm-input"
                  value={volumeText}
                  onChange={(e) => setVolumeText(e.target.value)}
                  placeholder={quote.fields.volumePlaceholder}
                />
              </div>

              <div className="qm-field">
                <label htmlFor="qm-notes" className="qm-field-label">
                  {quote.fields.notesLabel}
                </label>
                <textarea
                  id="qm-notes"
                  className="qm-input qm-textarea"
                  data-lenis-prevent
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={quote.fields.notesPlaceholder}
                />
              </div>

              <div className="qm-quote-submit-row">
                <button type="submit" className="qm-pill-cta">
                  {quote.copyButton}
                </button>
                {copyState === 'copied' && (
                  <p className="qm-copy-status" role="status">
                    {quote.copiedFeedback}
                  </p>
                )}
                {copyState === 'manual' && (
                  <p className="qm-copy-status" role="status">
                    {quote.copyFallbackHint}
                  </p>
                )}
              </div>
            </form>
          </div>

          <div className="qm-quote-side-col">
            <div className="qm-quote-preview-col">
              <p className="qm-preview-title">{quote.previewTitle}</p>
              <pre className="qm-preview-text" data-lenis-prevent>
                {readyMessage}
              </pre>
              <div className="qm-preview-actions">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="qm-pill-cta"
                >
                  {quote.whatsappButton}
                </a>
                <a href={emailHref} className="qm-pill-ghost">
                  {quote.emailButton}
                </a>
              </div>
            </div>

            <div className="qm-quote-info-card">
              <p className="qm-quote-info-title">{quote.infoTitle}</p>
              <dl className="qm-quote-info-list">
                {quote.infoItems.map((item) => (
                  <div key={item.label} className="qm-quote-info-item">
                    <dt className="qm-quote-info-label">{item.label}</dt>
                    <dd className="qm-quote-info-dd">
                      {item.href ? (
                        <a
                          href={item.href}
                          className="qm-quote-info-value qm-quote-info-link"
                          target={item.href.startsWith('http') ? '_blank' : undefined}
                          rel={item.href.startsWith('http') ? 'noreferrer' : undefined}
                        >
                          {item.value}
                        </a>
                      ) : (
                        <span className="qm-quote-info-value">{item.value}</span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
