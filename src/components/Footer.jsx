import React from 'react';
import { CONTENT } from '../content';
import { handleSectionLinkClick } from '../utils/navigation';

export default function Footer() {
  const { brand, nav, footer } = CONTENT;

  return (
    <footer className="qm-footer" data-nav-theme="dark">
      <div className="qm-container">
        <div className="qm-footer-top">
          <div className="qm-footer-contacts">
            {footer.contacts.map((c) => (
              <div key={c.label} className="qm-footer-contact-item">
                <span className="qm-footer-contact-label">{c.label}</span>
                {c.href ? (
                  <a
                    href={c.href}
                    className="qm-footer-contact-value"
                    target={c.href.startsWith('http') ? '_blank' : undefined}
                    rel={c.href.startsWith('http') ? 'noreferrer' : undefined}
                  >
                    {c.value}
                  </a>
                ) : (
                  <span className="qm-footer-contact-value">{c.value}</span>
                )}
              </div>
            ))}
          </div>

          <nav className="qm-footer-nav" aria-label="Links do rodapé">
            {nav.links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="qm-footer-link"
                onClick={(e) => handleSectionLinkClick(e, link.href)}
              >
                {link.label}
              </a>
            ))}
            <a
              href="/orcamento"
              className="qm-footer-link"
              onClick={(e) => handleSectionLinkClick(e, 'orcamento')}
            >
              {nav.ctaLabel}
            </a>
          </nav>
        </div>

        <div className="qm-footer-bottom">
          <img
            src="/logo/quimitrat-footer-dark.png?v=8"
            alt={brand}
            className="qm-footer-logo"
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>
    </footer>
  );
}
