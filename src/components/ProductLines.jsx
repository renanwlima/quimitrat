import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { PRODUCT_LINES } from '../data/quimitratData';

const FILTERS = [
  { id: 'all', label: 'Todas as Linhas' },
  { id: 'liquida', label: 'Fase Líquida' },
  { id: 'descoloracao', label: 'Descoloração' },
  { id: 'gasosa', label: 'Fase Gasosa' },
  { id: 'complementares', label: 'Reativado & Meios' },
];

export default function ProductLines({ onSelectProductForQuote }) {
  const [activeFilter, setActiveFilter] = useState('all');
  const [expandedId, setExpandedId] = useState('coco-fisico');

  const visibleProducts =
    activeFilter === 'all'
      ? PRODUCT_LINES
      : PRODUCT_LINES.filter((p) => p.filterTag === activeFilter);

  return (
    <section id="produtos" className="section-obsidian-alt section-pad">
      <div className="container">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: '20px',
          }}
        >
          <div>
            <span className="eyebrow eyebrow-dark">Portfólio Industrial</span>
            <h2 className="section-title">Linhas de Carvão Ativado & Meios Filtrantes</h2>
            <p className="section-subtitle-dark">
              Trabalhamos com matérias-primas de casca de coco, madeira ativada quimicamente, extrudados peletizados e
              leitos filtrantes complementares — prontos para envio em sacaria ou Big Bag.
            </p>
          </div>
        </div>

        {/* Studio Specimen Banner */}
        <motion.div
          className="qm-textures-banner"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55 }}
        >
          <img
            src="/images/carbon-textures.jpg"
            alt="Amostras de carvão ativado granulado, pulverizado em pó e peletizado extrudado"
          />
          <div className="qm-textures-caption">
            <div>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.72rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.1em',
                  color: '#00C896',
                  display: 'block',
                  marginBottom: '4px',
                }}
              >
                Morfologia & Granulometrias Disponíveis
              </span>
              <strong style={{ fontSize: '1.05rem', color: '#FFFFFF' }}>
                Granulado (8x30, 12x40, 20x50) • Pulverizado (200/325 mesh) • Peletizado (3mm / 4mm)
              </strong>
            </div>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.76rem',
                padding: '6px 12px',
                borderRadius: '999px',
                background: 'rgba(7, 10, 13, 0.85)',
                border: '1px solid rgba(0, 200, 150, 0.35)',
                color: '#5EEAD4',
              }}
            >
              Sacos 25 kg • Big Bags 500 kg
            </span>
          </div>
        </motion.div>

        {/* Filter Tabs */}
        <div className="qm-filter-pills" role="tablist" aria-label="Filtrar linhas de produto">
          {FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              role="tab"
              aria-selected={activeFilter === filter.id}
              className={`qm-filter-pill ${activeFilter === filter.id ? 'active' : ''}`}
              onClick={() => setActiveFilter(filter.id)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {/* Product Cards Grid */}
        <div className="qm-products-grid">
          {visibleProducts.map((product) => {
            const isExpanded = expandedId === product.id;

            return (
              <motion.article
                key={product.id}
                layout
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.4 }}
                className="qm-product-card"
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                  <div>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.09em',
                        color: '#00C896',
                      }}
                    >
                      {product.category}
                    </span>
                    <h3
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: '1.28rem',
                        fontWeight: 800,
                        color: '#FFFFFF',
                        marginTop: '4px',
                        lineHeight: 1.25,
                      }}
                    >
                      {product.name}
                    </h3>
                  </div>

                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.7rem',
                      fontWeight: 600,
                      padding: '5px 10px',
                      borderRadius: '8px',
                      background: 'rgba(0, 200, 150, 0.1)',
                      border: '1px solid rgba(0, 200, 150, 0.25)',
                      color: '#5EEAD4',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {product.badge}
                  </span>
                </div>

                <p style={{ fontSize: '0.92rem', color: 'var(--text-dark-secondary)', lineHeight: 1.62 }}>
                  {product.summary}
                </p>

                {/* Technical Specs Matrix */}
                <div className="qm-specs-grid">
                  <div className="qm-spec-chip">
                    <span className="qm-spec-key">Ativação</span>
                    <span className="qm-spec-val">{product.activation}</span>
                  </div>
                  <div className="qm-spec-chip">
                    <span className="qm-spec-key">Granulometria</span>
                    <span className="qm-spec-val">{product.granulometry}</span>
                  </div>
                  <div className="qm-spec-chip">
                    <span className="qm-spec-key">Adsorção / Iodo</span>
                    <span className="qm-spec-val">{product.iodine}</span>
                  </div>
                  <div className="qm-spec-chip">
                    <span className="qm-spec-key">Embalagens</span>
                    <span className="qm-spec-val">{product.packaging}</span>
                  </div>
                </div>

                {/* Expandable Ideal Applications */}
                {isExpanded && (
                  <div
                    style={{
                      background: 'rgba(7, 10, 13, 0.55)',
                      border: '1px solid rgba(0, 200, 150, 0.2)',
                      borderRadius: '14px',
                      padding: '14px 16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.72rem',
                        color: '#5EEAD4',
                        textTransform: 'uppercase',
                        letterSpacing: '0.07em',
                      }}
                    >
                      Principais Aplicações • {product.hardness}
                    </div>
                    {product.idealFor.map((use) => (
                      <div
                        key={use}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '8px',
                          fontSize: '0.86rem',
                          color: '#CBD5E1',
                        }}
                      >
                        <Check size={15} color="#00C896" style={{ flexShrink: 0, marginTop: '4px' }} />
                        <span>{use}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Card Actions */}
                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : product.id)}
                    style={{
                      background: 'transparent',
                      border: '1px solid var(--border-dark)',
                      color: 'var(--text-dark-secondary)',
                      padding: '9px 14px',
                      borderRadius: '10px',
                      fontSize: '0.83rem',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <span>{isExpanded ? 'Ocultar Aplicações' : 'Ver Aplicações'}</span>
                    {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  </button>

                  <button
                    type="button"
                    className="btn-primary"
                    style={{ padding: '10px 18px', fontSize: '0.86rem' }}
                    onClick={() =>
                      onSelectProductForQuote({
                        line: product.name,
                        volume: '200 kg a 1.000 kg',
                        notes: `Interesse na linha ${product.name} (${product.granulometry}).`,
                      })
                    }
                  >
                    <span>Cotar esta Linha</span>
                    <ArrowUpRight size={16} />
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
