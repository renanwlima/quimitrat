import React, { useState } from 'react';
import { CONTENT } from '../content';

export default function Navbar({ visible = true, theme = 'light' }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { brand, nav } = CONTENT;
  const isDark = theme === 'dark';

  return (
    <div
      className={`qm-nav-wrap ${visible ? '' : 'qm-nav-wrap--hidden'} ${
        isDark ? 'qm-nav-wrap--dark' : ''
      }`}
    >
      <header className="qm-nav-float">
        <a href="#topo" className="qm-brand">
          {brand}
        </a>

        <nav className="qm-nav-desktop" aria-label="Navegação principal">
          {nav.links.map((item) => (
            <a key={item.href} href={item.href} className="qm-nav-link">
              {item.label}
            </a>
          ))}
          <a
            href="#orcamento"
            className={`qm-pill-cta ${isDark ? 'qm-pill-cta--on-dark' : ''}`}
          >
            {nav.ctaLabel}
          </a>
        </nav>

        <div className="qm-nav-mobile-controls">
          <a
            href="#orcamento"
            className={`qm-pill-cta ${isDark ? 'qm-pill-cta--on-dark' : ''}`}
          >
            {nav.mobileCtaLabel}
          </a>
          <button
            type="button"
            className="qm-mobile-menu-btn"
            aria-expanded={menuOpen}
            aria-controls="qm-mobile-menu"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? nav.menuCloseLabel : nav.menuOpenLabel}
          </button>
        </div>
      </header>

      {menuOpen && (
        <nav id="qm-mobile-menu" className="qm-mobile-drawer" aria-label="Menu móvel">
          {nav.links.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </a>
          ))}
          <a href="#orcamento" onClick={() => setMenuOpen(false)}>
            {nav.ctaLabel}
          </a>
        </nav>
      )}
    </div>
  );
}
