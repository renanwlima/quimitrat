import React, { useCallback, useEffect, useRef, useState } from 'react';
import FiltrationCanvas from './FiltrationCanvas';

const STAGES = [
  { id: 'topo', label: 'Início', progress: 0.0 },
  { id: 'historia-entrada', label: 'Entrada', progress: 0.25 },
  { id: 'historia-leito', label: 'Leito', progress: 0.45 },
  { id: 'historia-poros', label: 'Poros', progress: 0.65 },
  { id: 'historia-saida', label: 'Saída', progress: 0.84 },
  { id: 'orcamento', label: 'Orçamento', progress: 0.98 },
];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t) {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

export default function ScrollStory() {
  const trackRef = useRef(null);
  const cameraRef = useRef({ x: 0.5, y: 0.5, zoom: 1.0 });
  const heroGrainRef = useRef({ x: 0.34, y: 0.5 });

  const [progress, setProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const handleBedReady = useCallback((bed) => {
    if (bed?.heroGrain) {
      heroGrainRef.current = { x: bed.heroGrain.x, y: bed.heroGrain.y };
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Natural non-hijacked scroll listener driving the camera track
  useEffect(() => {
    const computeCameraFromProgress = (p) => {
      const hg = heroGrainRef.current;
      const keyframes = [
        { p: 0.0, x: 0.5, y: 0.5, zoom: 1.0 },
        { p: 0.22, x: 0.26, y: 0.5, zoom: 1.42 },
        { p: 0.44, x: 0.44, y: 0.5, zoom: 1.85 },
        { p: 0.65, x: hg.x, y: hg.y, zoom: 3.6 },
        { p: 0.84, x: 0.78, y: 0.5, zoom: 1.25 },
        { p: 1.0, x: 0.85, y: 0.5, zoom: 1.06 },
      ];

      let k0 = keyframes[0];
      let k1 = keyframes[keyframes.length - 1];
      for (let i = 0; i < keyframes.length - 1; i++) {
        if (p >= keyframes[i].p && p <= keyframes[i + 1].p) {
          k0 = keyframes[i];
          k1 = keyframes[i + 1];
          break;
        }
      }

      const span = Math.max(0.0001, k1.p - k0.p);
      const t = smoothstep((p - k0.p) / span);
      cameraRef.current = {
        x: lerp(k0.x, k1.x, t),
        y: lerp(k0.y, k1.y, t),
        zoom: lerp(k0.zoom, k1.zoom, t),
      };
    };

    const updateFromScroll = () => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const p = clamp01(-rect.top / scrollable);
      setProgress(p);
      computeCameraFromProgress(p);
    };

    updateFromScroll();
    window.addEventListener('scroll', updateFromScroll, { passive: true });
    window.addEventListener('resize', updateFromScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateFromScroll);
      window.removeEventListener('resize', updateFromScroll);
    };
  }, []);

  const scrollToStage = (targetProgress) => {
    const el = trackRef.current;
    if (!el) return;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetY = el.offsetTop + targetProgress * scrollable;
    window.scrollTo({ top: targetY, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  // Determine active stage for clean single-sentence captions
  let activeStageIdx = 0;
  if (progress >= 0.9) activeStageIdx = 5;
  else if (progress >= 0.75) activeStageIdx = 4;
  else if (progress >= 0.55) activeStageIdx = 3;
  else if (progress >= 0.36) activeStageIdx = 2;
  else if (progress >= 0.16) activeStageIdx = 1;

  const isHeroVisible = activeStageIdx === 0;

  return (
    <div ref={trackRef} className="qm-story-track" id="topo">
      {/* Anchor markers along natural scroll height for nav & hash links */}
      <span id="historia-entrada" style={{ position: 'absolute', top: '22%' }} aria-hidden="true" />
      <span id="historia-leito" style={{ position: 'absolute', top: '42%' }} aria-hidden="true" />
      <span id="historia-poros" style={{ position: 'absolute', top: '62%' }} aria-hidden="true" />
      <span id="historia-saida" style={{ position: 'absolute', top: '80%' }} aria-hidden="true" />
      <span id="orcamento" style={{ position: 'absolute', bottom: '12%' }} aria-hidden="true" />

      <div className="qm-sticky-stage">
        <FiltrationCanvas cameraRef={cameraRef} onBedReady={handleBedReady} />

        <div className="qm-overlay-layer">
          {/* Soft radial mist ensuring crisp dark-on-light contrast over the top hero */}
          <div className="qm-hero-scrim" style={{ opacity: isHeroVisible ? 1 : 0 }} />

          {/* Stage 0: Opening Hero */}
          <div
            className="qm-hero-float"
            style={{
              opacity: isHeroVisible ? 1 : 0,
              transform: isHeroVisible ? 'translateY(0)' : 'translateY(-14px)',
              pointerEvents: isHeroVisible ? 'auto' : 'none',
            }}
          >
            <h1 className="qm-hero-title">Carvão ativado sem pedir carreta.</h1>
            <p className="qm-hero-lead">
              Compra e revenda em volumes menores para operações que grandes fornecedores não atendem.
            </p>
            <div className="qm-hero-cta-wrap">
              <button
                type="button"
                className="qm-pill-cta"
                onClick={() => scrollToStage(0.98)}
              >
                Pedir orçamento
              </button>
            </div>
          </div>

          {/* Unboxed minimal edge labels visible in opening overview */}
          <div className="qm-flow-labels" style={{ opacity: isHeroVisible ? 1 : 0 }}>
            <span className="qm-flow-word">Entra com impurezas</span>
            <span className="qm-flow-word">Sai tratada</span>
          </div>

          {/* Stage 1: Turbid entry */}
          <div
            className="qm-story-caption-wrap"
            style={{
              opacity: !reducedMotion && activeStageIdx === 1 ? 1 : 0,
              transform: activeStageIdx === 1 ? 'translateY(0)' : 'translateY(10px)',
              pointerEvents: activeStageIdx === 1 ? 'auto' : 'none',
            }}
          >
            <p className="qm-story-sentence">
              A água chega turva com impurezas em suspensão.
            </p>
          </div>

          {/* Stage 2: Traversing the bed */}
          <div
            className="qm-story-caption-wrap"
            style={{
              opacity: !reducedMotion && activeStageIdx === 2 ? 1 : 0,
              transform: activeStageIdx === 2 ? 'translateY(0)' : 'translateY(10px)',
              pointerEvents: activeStageIdx === 2 ? 'auto' : 'none',
            }}
          >
            <p className="qm-story-sentence qm-story-sentence--on-dark">
              Ao atravessar o leito, o fluxo contorna cada grão.
            </p>
          </div>

          {/* Stage 3: Grain zoom — Pores & Adsorption */}
          <div
            className="qm-story-caption-wrap"
            style={{
              opacity: !reducedMotion && activeStageIdx === 3 ? 1 : 0,
              transform: activeStageIdx === 3 ? 'translateY(0)' : 'translateY(10px)',
              pointerEvents: activeStageIdx === 3 ? 'auto' : 'none',
            }}
          >
            <p className="qm-story-sentence qm-story-sentence--on-dark">
              As impurezas aderem nos poros da superfície do carvão.
            </p>
          </div>

          {/* Stage 4: Clean exit */}
          <div
            className="qm-story-caption-wrap qm-story-caption-wrap--right"
            style={{
              opacity: !reducedMotion && activeStageIdx === 4 ? 1 : 0,
              transform: activeStageIdx === 4 ? 'translateY(0)' : 'translateY(10px)',
              pointerEvents: activeStageIdx === 4 ? 'auto' : 'none',
            }}
          >
            <p className="qm-story-sentence">
              Do outro lado, a água sai limpa.
            </p>
          </div>

          {/* Stage 5: Handoff to quote */}
          <div
            className="qm-story-caption-wrap qm-story-caption-wrap--right"
            style={{
              opacity: !reducedMotion && activeStageIdx === 5 ? 1 : 0,
              transform: activeStageIdx === 5 ? 'translateY(0)' : 'translateY(10px)',
              pointerEvents: activeStageIdx === 5 ? 'auto' : 'none',
            }}
          >
            <p className="qm-story-sentence" style={{ marginBottom: '18px' }}>
              Pronto para cotar o volume da sua operação?
            </p>
            <button
              type="button"
              className="qm-pill-cta"
              onClick={() => scrollToStage(0.0)}
            >
              Pedir orçamento
            </button>
            <p className="qm-stage-note">
              Formulário completo de orçamento entra na próxima etapa após aprovação do topo.
            </p>
          </div>

          {/* Floating bottom chapter selector (desktop & mobile) */}
          {!reducedMotion && (
            <nav className="qm-chapters-dock" aria-label="Etapas da filtração">
              {STAGES.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  className={`qm-chapter-btn ${activeStageIdx === idx ? 'active' : ''}`}
                  onClick={() => scrollToStage(st.progress)}
                >
                  {st.label}
                </button>
              ))}
            </nav>
          )}
        </div>
      </div>

      {/* Clean static sequence shown only when prefers-reduced-motion is active */}
      {reducedMotion && (
        <section className="qm-reduced-story" aria-label="Etapas da filtração">
          <div className="qm-reduced-step">
            <p>A água chega turva com impurezas em suspensão.</p>
          </div>
          <div className="qm-reduced-step">
            <p>Ao atravessar o leito, o fluxo contorna cada grão.</p>
          </div>
          <div className="qm-reduced-step">
            <p>As impurezas aderem nos poros da superfície do carvão.</p>
          </div>
          <div className="qm-reduced-step">
            <p>Do outro lado, a água sai limpa.</p>
          </div>
          <div className="qm-reduced-step">
            <p style={{ marginBottom: '16px' }}>Pronto para cotar o volume da sua operação?</p>
            <a href="#topo" className="qm-pill-cta">
              Pedir orçamento
            </a>
          </div>
        </section>
      )}
    </div>
  );
}
