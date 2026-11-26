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

// Steady full-opacity hold during almost the entire stage; quick clean fade inside clear framing plateau
function stageEnvelope(progress, start, end) {
  if (progress < start || progress > end) return 0;
  const local = (progress - start) / Math.max(0.001, end - start);
  const fadeIn = smoothstep(local / 0.11);
  const fadeOut = smoothstep((1 - local) / 0.11);
  return Math.min(fadeIn, fadeOut);
}

export default function ScrollStory({ introRef, uiRevealed = true, onCurtainDarkChange, children }) {
  const trackRef = useRef(null);
  const spacerRef = useRef(null);
  const cameraRef = useRef({ x: 0.5, y: 0.5, zoom: 1.0 });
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

  const handleBedReady = useCallback(() => {}, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Natural non-hijacked scroll listener driving rigid camera framing + final grain transition
  useEffect(() => {
    const computeCameraFromProgress = (p) => {
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 720;

      // Move bed as a rigid block to the opposite half BEFORE each phrase appears, and hold steady until phrase exits
      const keyframes = isMobile
        ? [
            { p: 0.0, x: 0.5, y: 0.5, zoom: 1.0 },
            { p: 0.06, x: 0.5, y: 0.5, zoom: 1.0 },
            { p: 0.15, x: 0.36, y: 1.04, zoom: 1.12 },
            { p: 0.34, x: 0.38, y: 1.05, zoom: 1.18 },
            { p: 0.52, x: 0.44, y: 1.06, zoom: 1.28 },
            { p: 0.67, x: 0.44, y: 1.06, zoom: 1.38 },
            { p: 0.76, x: 0.66, y: 1.04, zoom: 1.12 },
            { p: 0.89, x: 0.66, y: 1.04, zoom: 1.12 },
            { p: 1.0, x: 0.66, y: 1.04, zoom: 1.10 },
          ]
        : [
            { p: 0.0, x: 0.5, y: 0.5, zoom: 1.0 },
            { p: 0.06, x: 0.5, y: 0.5, zoom: 1.0 },
            { p: 0.15, x: 0.20, y: 0.5, zoom: 1.18 },
            { p: 0.34, x: 0.20, y: 0.5, zoom: 1.24 },
            { p: 0.52, x: 0.21, y: 0.5, zoom: 1.34 },
            { p: 0.67, x: 0.22, y: 0.5, zoom: 1.46 },
            { p: 0.76, x: 0.80, y: 0.5, zoom: 1.18 },
            { p: 0.89, x: 0.80, y: 0.5, zoom: 1.18 },
            { p: 1.0, x: 0.80, y: 0.5, zoom: 1.12 },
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
  if (progress >= 0.895) activeStageIdx = 5;
  else if (progress >= 0.765) activeStageIdx = 4;
  else if (progress >= 0.525) activeStageIdx = 3;
  else if (progress >= 0.345) activeStageIdx = 2;
  else if (progress >= 0.155) activeStageIdx = 1;

  // Stage opacity envelopes: appear ONLY once bed is settled on opposite half; exit BEFORE bed crosses
  const stageOpacities = [
    activeStageIdx === 0 ? clamp01(1 - smoothstep((progress - 0.05) / 0.04)) : 0,
    reducedMotion ? 0 : stageEnvelope(progress, 0.16, 0.33),
    reducedMotion ? 0 : stageEnvelope(progress, 0.35, 0.51),
    reducedMotion ? 0 : stageEnvelope(progress, 0.53, 0.67),
    reducedMotion ? 0 : stageEnvelope(progress, 0.77, 0.88),
    reducedMotion
      ? 0
      : clamp01(smoothstep((progress - 0.90) / 0.03) * clamp01(1 - (rawProgress - 0.76) / 0.05)),
  ];

  const stageVerticalShift = (idx) => {
    if (idx < 1 || idx > 5) return 0;
    const startMap = { 1: 0.16, 2: 0.35, 3: 0.53, 4: 0.77, 5: 0.90 };
    const endMap = { 1: 0.33, 2: 0.51, 3: 0.67, 4: 0.88, 5: 1.00 };
    const local = clamp01((progress - startMap[idx]) / Math.max(0.01, endMap[idx] - startMap[idx]));
    const enter = smoothstep(local / 0.11);
    return (1 - enter) * 14;
  };

  const isHeroVisible = activeStageIdx === 0;
  const heroShown = isHeroVisible && uiRevealed;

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

          {/* Stages 1–3: Vertically centered in the grain-free left 42% on desktop / bottom 40% on mobile */}
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="qm-story-caption-wrap"
              style={{
                opacity: stageOpacities[idx],
                marginTop: `${stageVerticalShift(idx).toFixed(1)}px`,
                pointerEvents: stageOpacities[idx] > 0.2 ? 'auto' : 'none',
              }}
            >
              <p className="qm-story-sentence">{hero.stages[idx - 1]}</p>
            </div>
          ))}

          {/* Stage 4: Vertically centered in the grain-free right 42% on desktop / bottom 40% on mobile */}
          <div
            className="qm-story-caption-wrap qm-story-caption-wrap--right"
            style={{
              opacity: stageOpacities[4],
              marginTop: `${stageVerticalShift(4).toFixed(1)}px`,
              pointerEvents: stageOpacities[4] > 0.2 ? 'auto' : 'none',
            }}
          >
            <p className="qm-story-sentence">{hero.stages[3]}</p>
          </div>

          {/* Stage 5: Quote callout using the exact same framing & typography */}
          <div
            className="qm-story-caption-wrap qm-story-caption-wrap--right"
            style={{
              opacity: stageOpacities[5],
              marginTop: `${stageVerticalShift(5).toFixed(1)}px`,
              pointerEvents: stageOpacities[5] > 0.2 ? 'auto' : 'none',
            }}
          >
            <p className="qm-story-sentence" style={{ marginBottom: '22px' }}>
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
