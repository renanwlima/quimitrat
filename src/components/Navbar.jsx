import React, { useState } from 'react';

const LINKS = [
  { href: '#topo', label: 'Início' },
  { href: '#historia-leito', label: 'Como funciona' },
  { href: '#historia-poros', label: 'Poros e adsorção' },
  { href: '#historia-saida', label: 'Água tratada' },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="qm-nav-wrap">
      <header className="qm-nav-float">
        <a href="#topo" className="qm-brand">
          Quimitrat
        </a>

        <nav className="qm-nav-desktop" aria-label="Navegação principal">
          {LINKS.map((item) => (
            <a key={item.href} href={item.href} className="qm-nav-link">
              {item.label}
            </a>
          ))}
          <a href="#orcamento" className="qm-pill-cta">
            Pedir orçamento
          </a>
        </nav>

        <div className="qm-nav-mobile-controls">
          <a href="#orcamento" className="qm-pill-cta">
            Orçamento
          </a>
          <button
            type="button"
            className="qm-mobile-menu-btn"
            aria-expanded={menuOpen}
            aria-controls="qm-mobile-menu"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? 'Fechar' : 'Menu'}
          </button>
        </div>
      </header>

      {menuOpen && (
        <nav id="qm-mobile-menu" className="qm-mobile-drawer" aria-label="Menu móvel">
          {LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </a>
          ))}
          <a href="#orcamento" onClick={() => setMenuOpen(false)}>
            Pedir orçamento
          </a>
        </nav>
      )}
    </div>
  );
}
