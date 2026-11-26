import React from 'react';
import { motion } from 'framer-motion';
import { Coffee, Droplets, Factory, FlaskConical, ShieldPlus, Wind } from 'lucide-react';
import { MARKETS } from '../data/quimitratData';

const ICON_MAP = {
  agua: Droplets,
  efluentes: Factory,
  alimentos: Coffee,
  'ar-biogas': Wind,
  quimico: FlaskConical,
  farma: ShieldPlus,
};

export default function Applications() {
  return (
    <section id="aplicacoes" className="section-dark section-pad">
      <div className="container">
        <div>
          <span className="eyebrow eyebrow-dark">Setores Atendidos</span>
          <h2 className="section-title">Soluções de Adsorção para Múltiplos Processos</h2>
          <p className="section-subtitle-dark">
            Do tratamento de água em condomínios e poços até descoloração em alimentos e purificação de biogás,
            entregamos o carvão correto no volume exato da sua planta.
          </p>
        </div>

        <div className="qm-bento-grid">
          {MARKETS.map((market, idx) => {
            const Icon = ICON_MAP[market.id] || Droplets;
            return (
              <motion.div
                key={market.id}
                className="qm-bento-card"
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, delay: idx * 0.06 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '12px',
                      background: 'rgba(0, 200, 150, 0.12)',
                      border: '1px solid rgba(0, 200, 150, 0.28)',
                      color: '#00C896',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon size={21} />
                  </div>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.69rem',
                      color: '#94A3B8',
                      border: '1px solid rgba(148, 163, 184, 0.18)',
                      padding: '4px 10px',
                      borderRadius: '999px',
                    }}
                  >
                    {market.tag}
                  </span>
                </div>

                <div>
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: '1.15rem',
                      fontWeight: 700,
                      color: '#FFFFFF',
                      marginBottom: '8px',
                    }}
                  >
                    {market.title}
                  </h3>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-dark-secondary)', lineHeight: 1.6 }}>
                    {market.description}
                  </p>
                </div>

                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: '12px',
                    borderTop: '1px solid rgba(148, 163, 184, 0.1)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.75rem',
                    color: '#5EEAD4',
                  }}
                >
                  {market.highlight}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
