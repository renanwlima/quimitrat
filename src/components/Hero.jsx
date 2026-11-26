import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Compass, FileCheck2, Headphones, PackageCheck, Truck } from 'lucide-react';

const TRUST_METRICS = [
  {
    icon: PackageCheck,
    label: 'A partir de 25 kg',
    desc: 'Venda fracionada sem lote mínimo de fábrica',
  },
  {
    icon: Truck,
    label: 'Estoque Pronta Entrega',
    desc: 'Despacho ágil para pequenas e médias empresas',
  },
  {
    icon: FileCheck2,
    label: 'Laudo & FISPQ por Lote',
    desc: 'Procedência industrial certificada em cada envio',
  },
  {
    icon: Headphones,
    label: 'Atendimento Técnico Direto',
    desc: 'Apoio real na escolha da malha e aplicação ideal',
  },
];

export default function Hero() {
  return (
    <section id="topo" className="qm-hero">
      <div className="qm-hero-bg" aria-hidden="true">
        <img src="/images/hero-carbon.jpg" alt="" />
        <div className="qm-hero-scrim" />
      </div>
      <div className="qm-hero-glow" aria-hidden="true" />
      <div className="qm-molecular-grid" aria-hidden="true" />

      <div className="container qm-hero-content">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        >
          <span className="eyebrow eyebrow-dark">
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: '#00C896',
                boxShadow: '0 0 10px #00C896',
              }}
            />
            Distribuição Especializada • Grau Industrial
          </span>

          <h1 className="qm-hero-title">
            Carvão ativado de alta performance,{' '}
            <span>na escala do seu negócio.</span>
          </h1>

          <p className="qm-hero-lead">
            A Quimitrat conecta pequenas e médias indústrias, sistemas de tratamento de água e empresas de processo ao
            melhor carvão ativado do mercado — com venda fracionada, pronta entrega e suporte técnico direto, onde as
            grandes usinas não alcançam.
          </p>

          <div className="qm-hero-ctas">
            <a href="#seletor" className="btn-primary">
              <Compass size={18} />
              <span>Encontrar o Carvão Ideal</span>
            </a>
            <a href="#contato" className="btn-secondary-dark">
              <span>Solicitar Cotação Rápida</span>
              <ArrowRight size={17} />
            </a>
          </div>
        </motion.div>
      </div>

      <div className="container">
        <motion.div
          className="qm-trust-bar"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
        >
          {TRUST_METRICS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="qm-trust-item">
                <div className="qm-trust-icon">
                  <Icon size={18} />
                </div>
                <div>
                  <div className="qm-trust-label">{item.label}</div>
                  <div className="qm-trust-desc">{item.desc}</div>
                </div>
              </div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
