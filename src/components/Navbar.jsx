import React, { useState, useEffect } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import BrandLogo from './BrandLogo';

const NAV_LINKS = [
  { href: '#empresa', label: 'A Empresa' },
  { href: '#produtos', label: 'Linhas de Carvão' },
  { href: '#seletor', label: 'Seletor Técnico' },
  { href: '#aplicacoes', label: 'Aplicações' },
  { href: '#contato', label: 'Contato' },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <header className={`qm-nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="container qm-nav-inner">
          <a href="#topo" aria-label="Quimitrat — Início">
            <BrandLogo />
          </a>

          <nav className="qm-nav-links" aria-label="Navegação principal">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>

          <div className="qm-nav-actions">
            <a href="#contato" className="btn-primary" style={{ padding: '10px 18px', fontSize: '0.86rem' }}>
              <span>Solicitar Orçamento</span>
              <ArrowRight size={16} />
            </a>

            <button
              type="button"
              className="qm-mobile-toggle"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <div className="qm-mobile-drawer">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
            >
              {link.label}
            </a>
          ))}
          <a
            href="#contato"
            className="btn-primary"
            style={{ marginTop: '8px' }}
            onClick={() => setMobileOpen(false)}
          >
            <span>Solicitar Orçamento</span>
            <ArrowRight size={16} />
          </a>
        </div>
      )}
    </>
  );
}
