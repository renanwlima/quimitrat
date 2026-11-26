import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, SlidersHorizontal, Sparkles } from 'lucide-react';
import { SELECTOR_OPTIONS, getRecommendation } from '../data/quimitratData';

export default function CarbonSelector({ onApplyRecommendation }) {
  const [application, setApplication] = useState('agua');
  const [equipment, setEquipment] = useState('coluna');
  const [volume, setVolume] = useState('pequeno');

  const rec = getRecommendation(application, equipment, volume);

  return (
    <section id="seletor" className="section-light section-pad">
      <div className="container">
        <div>
          <span className="eyebrow eyebrow-light">
            <SlidersHorizontal size={13} />
            <span>Ferramenta Interativa • Pré-Especificação</span>
          </span>
          <h2 className="section-title" style={{ color: 'var(--text-light-primary)' }}>
            Encontre o Carvão Ativado Ideal em 3 Passos
          </h2>
          <p className="section-subtitle-light">
            Em vez de decifrar catálogos rígidos de usina, selecione sua aplicação, equipamento e volume para receber
            uma indicação técnica imediata e já encaminhar para cotação.
          </p>
        </div>

        <div className="qm-selector-layout">
          {/* Left: Interactive Options */}
          <div className="qm-selector-panel">
            <div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--accent-strong)',
                  marginBottom: '10px',
                }}
              >
                1. Qual é a sua aplicação principal?
              </div>
              <div className="qm-option-grid">
                {SELECTOR_OPTIONS.applications.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`qm-option-btn ${application === opt.id ? 'selected' : ''}`}
                    onClick={() => setApplication(opt.id)}
                  >
                    <strong style={{ fontSize: '0.88rem', fontWeight: 700 }}>{opt.label}</strong>
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-light-muted)' }}>{opt.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--accent-strong)',
                  marginBottom: '10px',
                }}
              >
                2. Tipo de filtro ou processo
              </div>
              <div className="qm-option-grid">
                {SELECTOR_OPTIONS.equipments.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`qm-option-btn ${equipment === opt.id ? 'selected' : ''}`}
                    onClick={() => setEquipment(opt.id)}
                  >
                    <strong style={{ fontSize: '0.88rem', fontWeight: 700 }}>{opt.label}</strong>
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-light-muted)' }}>{opt.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--accent-strong)',
                  marginBottom: '10px',
                }}
              >
                3. Volume estimado do pedido
              </div>
              <div className="qm-option-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                {SELECTOR_OPTIONS.volumes.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`qm-option-btn ${volume === opt.id ? 'selected' : ''}`}
                    onClick={() => setVolume(opt.id)}
                  >
                    <strong style={{ fontSize: '0.85rem', fontWeight: 700 }}>{opt.label}</strong>
                    <span style={{ fontSize: '0.73rem', color: 'var(--text-light-muted)' }}>{opt.hint}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Live Technical Recommendation */}
          <motion.div
            key={`${application}-${equipment}-${volume}`}
            initial={{ opacity: 0.8, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="qm-result-card"
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.09em',
                  color: '#00C896',
                }}
              >
                <Sparkles size={14} />
                Recomendação Técnica Quimitrat
              </span>

              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.7rem',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  background: 'rgba(0, 200, 150, 0.14)',
                  border: '1px solid rgba(0, 200, 150, 0.3)',
                  color: '#5EEAD4',
                }}
              >
                {rec.logisticsBadge}
              </span>
            </div>

            <h3
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.45rem',
                fontWeight: 800,
                color: '#FFFFFF',
                lineHeight: 1.2,
                marginBottom: '10px',
              }}
            >
              {rec.lineName}
            </h3>

            <p style={{ fontSize: '0.92rem', color: '#CBD5E1', lineHeight: 1.62, marginBottom: '22px' }}>
              {rec.rationale}
            </p>

            <div className="qm-specs-grid" style={{ marginBottom: '22px' }}>
              <div className="qm-spec-chip">
                <span className="qm-spec-key">Granulometria / Formato</span>
                <span className="qm-spec-val" style={{ color: '#5EEAD4' }}>{rec.mesh}</span>
              </div>
              <div className="qm-spec-chip">
                <span className="qm-spec-key">Especificação Chave</span>
                <span className="qm-spec-val">{rec.iodineNote}</span>
              </div>
              <div className="qm-spec-chip" style={{ gridColumn: '1 / -1' }}>
                <span className="qm-spec-key">Formato de Fornecimento Sugerido</span>
                <span className="qm-spec-val">{rec.packaging}</span>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '0.82rem',
                color: '#94A3B8',
                marginBottom: '20px',
              }}
            >
              <CheckCircle2 size={15} color="#00C896" />
              <span>Inclui validação técnica da equipe Quimitrat antes do faturamento.</span>
            </div>

            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%' }}
              onClick={() => {
                const selectedVol = SELECTOR_OPTIONS.volumes.find((v) => v.id === volume)?.label || volume;
                const selectedApp = SELECTOR_OPTIONS.applications.find((a) => a.id === application)?.label || application;
                const selectedEq = SELECTOR_OPTIONS.equipments.find((e) => e.id === equipment)?.label || equipment;
                onApplyRecommendation({
                  line: rec.lineName,
                  volume: selectedVol,
                  notes: `Aplicação: ${selectedApp} | Equipamento: ${selectedEq} | Indicação sugerida: ${rec.mesh} (${rec.packaging}).`,
                });
              }}
            >
              <span>Usar esta Recomendação no Orçamento</span>
              <ArrowRight size={17} />
            </button>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
