import React, { useState } from 'react';

const LINKS = [
  { href: '#sobre', label: 'Sobre' },
  { href: '#volume', label: 'Volume' },
  { href: '#linhas', label: 'Linhas' },
  { href: '#aplicacoes', label: 'Aplicações' },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="qm-topbar">
      <a href="#topo" className="qm-brand">
        Quimitrat
      </a>

      <nav className="qm-nav-desktop" aria-label="Navegação principal">
        {LINKS.map((item) => (
          <a key={item.href} href={item.href} className="qm-nav-link">
            {item.label}
          </a>
        ))}
        <a href="#orcamento" className="qm-btn-action">
          Pedir orçamento
        </a>
      </nav>

      {/* Mobile keeps direct access to navigation drawer and quote CTA */}
      <div className="qm-nav-mobile-controls">
        <a href="#orcamento" className="qm-btn-action">
          Orçamento
        </a>
        <button
          type="button"
          className="qm-btn-menu-mobile"
          aria-expanded={menuOpen}
          aria-controls="qm-mobile-menu"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? 'Fechar' : 'Menu'}
        </button>
      </div>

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
    </header>
  );
}
