import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Layers, Scale, ShieldCheck, Zap } from 'lucide-react';
import { COMPARISON_ROWS } from '../data/quimitratData';

const PILLARS = [
  {
    icon: ShieldCheck,
    title: 'Curadoria Industrial Certificada',
    description:
      'Selecionamos lotes de alta microporosidade e pureza junto aos principais produtores globais, garantindo performance constante, Índice de Iodo verificado e FISPQ completa.',
  },
  {
    icon: Scale,
    title: 'Venda Fracionada de Verdade',
    description:
      'Sem exigir carretas fechadas ou pedidos de toneladas. Atendemos desde a troca pontual de um filtro de 25 kg até paletes mistos para sua operação girar capital com inteligência.',
  },
  {
    icon: Zap,
    title: 'Agilidade Logística & Técnica',
    description:
      'Estoque nacional estratégico para despacho rápido e consultoria técnica objetiva: indicamos a granulometria exata (granulado, pó ou peletizado) para o seu processo.',
  },
];

export default function AboutSection() {
  return (
    <section id="empresa" className="section-light section-pad">
      <div className="container">
        <motion.div
          className="qm-about-grid"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        >
          <div>
            <span className="eyebrow eyebrow-light">Quem Somos • Modelo Quimitrat</span>
            <h2 className="section-title" style={{ color: 'var(--text-light-primary)' }}>
              A ponte entre a qualidade das grandes fábricas e a agilidade que sua empresa precisa.
            </h2>
            <p className="section-subtitle-light" style={{ marginBottom: '18px' }}>
              Grandes fabricantes de carvão ativado concentram sua operação em contratos industriais gigantes, deixando
              empresas regionais, integradores de ETEs, poços artesianos e indústrias de pequeno e médio porte sem
              atendimento ágil ou presas a pedidos mínimos inviáveis.
            </p>
            <p className="section-subtitle-light" style={{ marginBottom: '26px' }}>
              A <strong>Quimitrat</strong> nasceu exatamente para resolver essa lacuna: compramos insumos certificados
              em larga escala e distribuímos com fracionamento flexível, estoque pronto e suporte técnico próximo.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
              <a href="#produtos" className="btn-primary">
                <Layers size={17} />
                <span>Explorar Linhas de Produtos</span>
              </a>
              <a href="#contato" className="btn-secondary-light">
                <span>Falar com Especialista</span>
              </a>
            </div>
          </div>

          <div className="qm-about-image-wrap">
            <img
              src="/images/lab-purity.jpg"
              alt="Coluna laboratorial com carvão ativado purificando água cristalina"
            />
            <div className="qm-about-floating-badge">
              <div>
                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.68rem',
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    color: '#00C896',
                  }}
                >
                  Qualidade Comprovada
                </div>
                <div style={{ fontSize: '0.9rem', fontWeight: 700 }}>
                  Boletim Técnico + FISPQ em cada lote
                </div>
              </div>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  padding: '6px 11px',
                  borderRadius: '9px',
                  background: 'rgba(0, 200, 150, 0.16)',
                  color: '#5EEAD4',
                  border: '1px solid rgba(0, 200, 150, 0.35)',
                  whiteSpace: 'nowrap',
                }}
              >
                Iodo 900–1100+
              </span>
            </div>
          </div>
        </motion.div>

        {/* 3 Operational Pillars */}
        <div className="qm-pillars-grid">
          {PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <motion.div
                key={pillar.title}
                className="qm-pillar-card"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
              >
                <div className="qm-pillar-icon">
                  <Icon size={22} />
                </div>
                <h3
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.12rem',
                    fontWeight: 700,
                    marginBottom: '8px',
                    color: 'var(--text-light-primary)',
                  }}
                >
                  {pillar.title}
                </h3>
                <p style={{ fontSize: '0.92rem', color: 'var(--text-light-secondary)', lineHeight: 1.62 }}>
                  {pillar.description}
                </p>
              </motion.div>
            );
          })}
        </div>

        {/* Comparison Table: Traditional Factory vs Quimitrat */}
        <motion.div
          className="qm-comparison-box"
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
        >
          <div className="qm-comparison-head">
            <div>
              <h3
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.22rem',
                  fontWeight: 800,
                  color: 'var(--text-light-primary)',
                }}
              >
                Por que comprar com a Quimitrat?
              </h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-light-secondary)', marginTop: '2px' }}>
                Mesmo padrão de pureza dos grandes produtores, com agilidade comercial desenhada para a sua realidade.
              </p>
            </div>
            <span className="eyebrow eyebrow-light" style={{ marginBottom: 0 }}>
              Comparativo Operacional
            </span>
          </div>

          <div className="qm-comp-row qm-comp-header-row">
            <span>Critério Comercial</span>
            <span>Fábrica / Produtor Tradicional</span>
            <span style={{ color: '#059669' }}>Quimitrat Distribuição</span>
          </div>

          {COMPARISON_ROWS.map((row) => (
            <div key={row.criterion} className="qm-comp-row">
              <strong style={{ fontWeight: 700, color: 'var(--text-light-primary)' }}>{row.criterion}</strong>
              <span style={{ color: 'var(--text-light-muted)' }}>{row.factory}</span>
              <span
                style={{
                  color: '#065F46',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <CheckCircle2 size={17} color="#059669" style={{ flexShrink: 0 }} />
                <span>{row.quimitrat}</span>
              </span>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
