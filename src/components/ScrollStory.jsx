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

// Compute steady hold envelope: smooth fade on entry (0..0.16) and exit (0.84..1.0), 100% opaque in between
function stageEnvelope(progress, start, end) {
  if (progress < start || progress > end) return 0;
  const local = (progress - start) / Math.max(0.001, end - start);
  const fadeIn = smoothstep(local / 0.16);
  const fadeOut = smoothstep((1 - local) / 0.16);
  return Math.min(fadeIn, fadeOut);
}

export default function ScrollStory({ introRef, uiRevealed = true, onCurtainDarkChange, children }) {
  const trackRef = useRef(null);
  const spacerRef = useRef(null);
  const cameraRef = useRef({ x: 0.5, y: 0.5, zoom: 1.0 });
  const heroGrainRef = useRef({ x: 0.34, y: 0.5 });
  const curtainProgressRef = useRef(0);
  const lastCurtainDarkRef = useRef(false);
  const textClearRef = useRef({ cx: 0.25, cy: 0.8, rx: 0.22, ry: 0.16, strength: 0 });
  const captionRefs = useRef([]);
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
      const isMob = typeof window !== 'undefined' && window.innerWidth < 768;
      const keyframes = [
        { p: 0.0, x: 0.5, y: 0.5, zoom: 1.0 },
        { p: 0.22, x: 0.24, y: 0.5, zoom: 1.42 },
        { p: 0.44, x: 0.42, y: 0.5, zoom: 1.82 },
        { p: 0.65, x: hg.x - (isMob ? 0.01 : 0.045), y: hg.y + (isMob ? 0.035 : -0.015), zoom: 3.35 },
        { p: 0.84, x: 0.78, y: 0.5, zoom: 1.25 },
        { p: 1.0, x: 0.84, y: 0.5, zoom: 1.06 },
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

  // Stage opacity envelopes: full opacity hold during the middle of each stage
  const stageOpacities = [
    activeStageIdx === 0 ? 1 : 0,
    reducedMotion ? 0 : stageEnvelope(progress, 0.16, 0.36),
    reducedMotion ? 0 : stageEnvelope(progress, 0.36, 0.55),
    reducedMotion ? 0 : stageEnvelope(progress, 0.55, 0.75),
    reducedMotion ? 0 : stageEnvelope(progress, 0.75, 0.90),
    reducedMotion
      ? 0
      : clamp01(smoothstep((progress - 0.90) / 0.03) * clamp01(1 - (rawProgress - 0.76) / 0.05)),
  ];

  // Keep WebGL text-zone water smooth & >= 80px desktop (>= 32px mobile) clear of grains/impurities
  useEffect(() => {
    if (reducedMotion || activeStageIdx === 0) {
      textClearRef.current = { cx: 0.5, cy: 0.5, rx: 0.01, ry: 0.01, strength: 0 };
      return;
    }

    const strength = clamp01(stageOpacities[activeStageIdx] * 1.45);
    const captionEl = captionRefs.current[activeStageIdx];
    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 800;
    const marginPx = vw < 720 ? 44 : 96; // Guarantees >= 32px mobile / >= 80px desktop beyond organic edge

    if (captionEl) {
      const r = captionEl.getBoundingClientRect();
      if (r.width > 10 && r.height > 10) {
        textClearRef.current = {
          cx: (r.left + r.width * 0.5) / vw,
          cy: (r.top + r.height * 0.5) / vh,
          rx: (r.width * 0.5 + marginPx) / vw,
          ry: (r.height * 0.5 + marginPx) / vh,
          strength,
        };
        return;
      }
    }

    const isRight = activeStageIdx >= 4;
    textClearRef.current = {
      cx: vw < 720 ? 0.5 : isRight ? 0.74 : 0.26,
      cy: 0.80,
      rx: vw < 720 ? 0.46 : 0.26,
      ry: 0.16,
      strength,
    };
  }, [activeStageIdx, progress, rawProgress, reducedMotion]);

  const isHeroVisible = activeStageIdx === 0;
  const heroShown = isHeroVisible && uiRevealed;

  const renderLines = (lines, stageIdx) => {
    const startMap = { 1: 0.16, 2: 0.36, 3: 0.55, 4: 0.75, 5: 0.90 };
    const endMap = { 1: 0.36, 2: 0.55, 3: 0.75, 4: 0.90, 5: 1.00 };
    const start = startMap[stageIdx];
    const localP = clamp01((progress - start) / Math.max(0.01, endMap[stageIdx] - start));
    const exitP = stageIdx === 5
      ? clamp01(1 - (rawProgress - 0.76) / 0.05)
      : smoothstep((1 - localP) / 0.16);

    return lines.map((lineText, lineIdx) => {
      const lineStart = lineIdx * 0.055;
      const lineEnter = smoothstep((localP - lineStart) / 0.12);
      const lineAlpha = clamp01(Math.min(lineEnter, exitP));
      const yShift = (1 - lineEnter) * 14;
      return (
        <span
          key={lineText}
          className="qm-story-line"
          style={{
            opacity: lineAlpha,
            transform: `translateY(${yShift.toFixed(1)}px)`,
          }}
        >
          {lineText}
        </span>
      );
    });
  };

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
          textClearRef={textClearRef}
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

          {/* Stages 1–3: Left-aligned cardless editorial captions over clear amber water */}
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              ref={(el) => {
                captionRefs.current[idx] = el;
              }}
              className="qm-story-caption-wrap"
              style={{
                opacity: stageOpacities[idx] > 0.01 ? 1 : 0,
                pointerEvents: stageOpacities[idx] > 0.2 ? 'auto' : 'none',
              }}
            >
              <p className="qm-story-sentence">
                {renderLines(hero.stageLines[idx - 1], idx)}
              </p>
            </div>
          ))}

          {/* Stage 4: Right-aligned clean exit over smooth light blue water */}
          <div
            ref={(el) => {
              captionRefs.current[4] = el;
            }}
            className="qm-story-caption-wrap qm-story-caption-wrap--right"
            style={{
              opacity: stageOpacities[4] > 0.01 ? 1 : 0,
              pointerEvents: stageOpacities[4] > 0.2 ? 'auto' : 'none',
            }}
          >
            <p className="qm-story-sentence">
              {renderLines(hero.stageLines[3], 4)}
            </p>
          </div>

          {/* Stage 5: Right-aligned quote handoff using the exact same cardless editorial standard */}
          <div
            ref={(el) => {
              captionRefs.current[5] = el;
            }}
            className="qm-story-caption-wrap qm-story-caption-wrap--right"
            style={{
              opacity: stageOpacities[5] > 0.01 ? 1 : 0,
              pointerEvents: stageOpacities[5] > 0.2 ? 'auto' : 'none',
            }}
          >
            <p className="qm-story-sentence" style={{ marginBottom: '22px' }}>
              {renderLines(hero.stageLines[4], 5)}
            </p>
            <button
              type="button"
              className="qm-pill-cta"
              style={{ opacity: stageOpacities[5] }}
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
