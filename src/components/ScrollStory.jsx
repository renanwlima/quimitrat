import React, { useCallback, useEffect, useRef, useState } from 'react';
import FiltrationCanvas from './FiltrationCanvas';
import CarbonTransitionCanvas from './CarbonTransitionCanvas';
import { CONTENT } from '../content';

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

export default function ScrollStory({ introRef, uiRevealed = true, onCurtainDarkChange, children }) {
  const trackRef = useRef(null);
  const spacerRef = useRef(null);
  const cameraRef = useRef({ x: 0.5, y: 0.5, zoom: 1.0 });
  const heroGrainRef = useRef({ x: 0.34, y: 0.5 });
  const curtainProgressRef = useRef(0);
  const lastCurtainDarkRef = useRef(false);
  const { hero } = CONTENT;

  const [rawProgress, setRawProgress] = useState(0);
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

  // Natural non-hijacked scroll listener driving the camera track + final grain transition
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
      const spacer = spacerRef.current;
      if (!el || !spacer) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, spacer.offsetHeight);
      const rawP = clamp01(-rect.top / scrollable);

      // 0..0.80 preserves the 5-stage scroll story; 0.80..1.0 (~96svh <= 1 viewport) drops grains into #sobre
      const storyP = clamp01(rawP / 0.8);
      const curtainP = clamp01((rawP - 0.8) / 0.2);
      curtainProgressRef.current = curtainP;

      const curtainDark = curtainP > 0.55;
      if (curtainDark !== lastCurtainDarkRef.current) {
        lastCurtainDarkRef.current = curtainDark;
        if (onCurtainDarkChange) onCurtainDarkChange(curtainDark);
      }

      setRawProgress(rawP);
      setProgress(storyP);
      computeCameraFromProgress(storyP);
    };

    updateFromScroll();
    window.addEventListener('scroll', updateFromScroll, { passive: true });
    window.addEventListener('resize', updateFromScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateFromScroll);
      window.removeEventListener('resize', updateFromScroll);
    };
  }, [onCurtainDarkChange]);

  const scrollToQuote = () => {
    const target = document.getElementById('orcamento');
    if (target) {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  };

  // Determine active stage for clean single-sentence captions
  let activeStageIdx = 0;
  if (progress >= 0.9) activeStageIdx = 5;
  else if (progress >= 0.75) activeStageIdx = 4;
  else if (progress >= 0.55) activeStageIdx = 3;
  else if (progress >= 0.36) activeStageIdx = 2;
  else if (progress >= 0.16) activeStageIdx = 1;

  const isHeroVisible = activeStageIdx === 0;
  const heroShown = isHeroVisible && uiRevealed;
  // Fade Stage 5 out smoothly BEFORE the transition grains pass over it (reversible on scroll-up)
  const stage5Opacity =
    !reducedMotion && activeStageIdx === 5 ? clamp01(1 - (rawProgress - 0.76) / 0.05) : 0;

  return (
    <div ref={trackRef} className="qm-story-track" id="topo" data-nav-theme="light">
      {/* Anchor markers along natural scroll distance (scaled to 480svh spacer) */}
      <span id="historia-entrada" style={{ position: 'absolute', top: '96svh' }} aria-hidden="true" />
      <span id="historia-leito" style={{ position: 'absolute', top: '192svh' }} aria-hidden="true" />
      <span id="historia-poros" style={{ position: 'absolute', top: '288svh' }} aria-hidden="true" />
      <span id="historia-saida" style={{ position: 'absolute', top: '384svh' }} aria-hidden="true" />

      <div className="qm-sticky-stage">
        <FiltrationCanvas
          cameraRef={cameraRef}
          introRef={introRef}
          onBedReady={handleBedReady}
        />

        <div className="qm-overlay-layer">
          {/* Localized top-left subtle mist for hero headline contrast only */}
          <div className="qm-hero-scrim" style={{ opacity: heroShown ? 1 : 0 }} />

          {/* Stage 0: Opening Hero */}
          <div
            className="qm-hero-float"
            style={{
              opacity: heroShown ? 1 : 0,
              transform: heroShown ? 'translateY(0)' : 'translateY(10px)',
              pointerEvents: heroShown ? 'auto' : 'none',
            }}
          >
            <h1 className="qm-hero-title">{hero.title}</h1>
            <p className="qm-hero-lead">{hero.lead}</p>
            <div className="qm-hero-cta-wrap">
              <button
                type="button"
                className="qm-pill-cta"
                onClick={scrollToQuote}
              >
                {hero.cta}
              </button>
            </div>
          </div>

          {/* Unboxed minimal edge labels visible in opening overview */}
          <div className="qm-flow-labels" style={{ opacity: heroShown ? 1 : 0 }}>
            <span className="qm-flow-word">{hero.flowLabels.left}</span>
            <span className="qm-flow-word">{hero.flowLabels.right}</span>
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
            <p className="qm-story-sentence">{hero.stages[0]}</p>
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
            <p className="qm-story-sentence">{hero.stages[1]}</p>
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
            <p className="qm-story-sentence">{hero.stages[2]}</p>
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
            <p className="qm-story-sentence">{hero.stages[3]}</p>
          </div>

          {/* Stage 5: Handoff to quote (fades out cleanly before falling grains arrive) */}
          <div
            className="qm-story-caption-wrap qm-story-caption-wrap--right"
            style={{
              opacity: stage5Opacity,
              transform: stage5Opacity > 0.05 ? 'translateY(0)' : 'translateY(-10px)',
              pointerEvents: stage5Opacity > 0.25 ? 'auto' : 'none',
            }}
          >
            <p className="qm-story-sentence" style={{ marginBottom: '18px' }}>
              {hero.stages[4]}
            </p>
            <button
              type="button"
              className="qm-pill-cta"
              onClick={scrollToQuote}
            >
              {hero.cta}
            </button>
          </div>
        </div>

        {/* Scroll-linked falling charcoal grains staying pinned behind #sobre */}
        <CarbonTransitionCanvas
          progressRef={curtainProgressRef}
          reducedMotion={reducedMotion}
        />
      </div>

      {/* Scroll distance spacer driving stages 0..5 + 1-viewport grain transition */}
      <div ref={spacerRef} className="qm-story-spacer" aria-hidden="true" />

      {/* Clean static sequence shown only when prefers-reduced-motion is active */}
      {reducedMotion && (
        <section className="qm-reduced-story" aria-label="Etapas da filtração">
          {hero.stages.slice(0, 4).map((text) => (
            <div key={text} className="qm-reduced-step">
              <p>{text}</p>
            </div>
          ))}
          <div className="qm-reduced-step">
            <p style={{ marginBottom: '16px' }}>{hero.stages[4]}</p>
            <a href="#orcamento" className="qm-pill-cta">
              {hero.cta}
            </a>
          </div>
        </section>
      )}

      {/* HistorySection rises smoothly with transparent background over pinned dark WebGL grains */}
      {children}
    </div>
  );
}
