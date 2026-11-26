import React from 'react';
import Navbar from './Navbar';
import FiltrationCanvas from './FiltrationCanvas';

export default function Hero() {
  return (
    <section id="topo" className="qm-hero">
      <Navbar />

      <div className="qm-hero-head">
        <h1 className="qm-hero-title">
          <span className="qm-title-line">Carvão ativado</span>
          <span className="qm-title-line">sem pedir carreta.</span>
        </h1>

        <div className="qm-hero-aside">
          <p className="qm-hero-lead">
            A Quimitrat compra e revende carvão ativado em volumes menores para empresas que não compram cargas fechadas de grandes fabricantes.
          </p>
          <a href="#orcamento" className="qm-btn-action">
            Pedir orçamento
          </a>
        </div>
      </div>

      <FiltrationCanvas />
    </section>
  );
}
