import React from 'react';
import BrandLogo from './BrandLogo';
import { PRODUCT_LINES } from '../data/quimitratData';

export default function Footer() {
  return (
    <footer className="qm-footer">
      <div className="container">
        <div className="qm-footer-grid">
          <div>
            <BrandLogo />
            <p style={{ fontSize: '0.88rem', lineHeight: 1.65, marginTop: '14px', maxWidth: '330px' }}>
              Distribuição especializada de carvão ativado e meios filtrantes para empresas que exigem padrão
              industrial, agilidade logística e compra fracionada sem barreiras.
            </p>
          </div>

          <div className="qm-footer-col">
            <h4>Navegação</h4>
            <div className="qm-footer-links">
              <a href="#empresa">A Empresa</a>
              <a href="#produtos">Linhas de Carvão</a>
              <a href="#seletor">Seletor Técnico</a>
              <a href="#aplicacoes">Aplicações</a>
              <a href="#contato">Orçamento</a>
            </div>
          </div>

          <div className="qm-footer-col">
            <h4>Linhas</h4>
            <div className="qm-footer-links">
              {PRODUCT_LINES.map((p) => (
                <a key={p.id} href="#produtos">
                  {p.category}
                </a>
              ))}
            </div>
          </div>

          <div className="qm-footer-col">
            <h4>Atendimento (Esboço)</h4>
            <div className="qm-footer-links">
              <span>comercial@quimitrat.com.br</span>
              <span>(41) 99999-0000</span>
              <span>Seg a Sex • 08h às 18h</span>
              <span style={{ color: '#00C896' }}>Despacho fracionado nacional</span>
            </div>
          </div>
        </div>

        <div
          style={{
            paddingTop: '24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            fontSize: '0.8rem',
            color: '#64748B',
          }}
        >
          <span>© {new Date().getFullYear()} Quimitrat. Todos os direitos reservados.</span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem' }}>
            Esboço Institucional v1.0 • Carvão Ativado Industrial
          </span>
        </div>
      </div>
    </footer>
  );
}
