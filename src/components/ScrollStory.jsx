import React, { useCallback, useEffect, useRef, useState } from 'react';
import FiltrationCanvas from './FiltrationCanvas';
import { CONTENT } from '../content';
import { PORTRAIT_MEDIA_QUERY } from '../webgl/grainBed';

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

export default function ScrollStory({
  introRef,
  uiRevealed = true,
  onCurtainDarkChange,
  onHeroChromeChange,
  onAtlasReady,
  children,
}) {
  const trackRef = useRef(null);
  const spacerRef = useRef(null);
  const cameraRef = useRef({ x: 0.5, y: 0.5, zoom: 1.0 });
  const curtainProgressRef = useRef(0);
  const lastCurtainDarkRef = useRef(false);
  const lastRawPRef = useRef(-1);
  const lastStoryPRef = useRef(-1);
  const { hero } = CONTENT;

  const [rawProgress, setRawProgress] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(PORTRAIT_MEDIA_QUERY).matches : false
  );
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

  useEffect(() => {
    const pq = window.matchMedia(PORTRAIT_MEDIA_QUERY);
    const syncPortrait = () => setIsPortrait(pq.matches);
    syncPortrait();
    pq.addEventListener('change', syncPortrait);
    window.addEventListener('orientationchange', syncPortrait);
    return () => {
      pq.removeEventListener('change', syncPortrait);
      window.removeEventListener('orientationchange', syncPortrait);
    };
  }, []);

  // Desktop & landscape >= 1024px keep rigid camera framing + grain collapse; portrait uses natural page scroll
  useEffect(() => {
    const portraitQuery = window.matchMedia(PORTRAIT_MEDIA_QUERY);

    const computeCameraFromProgress = (p) => {
      const isNarrowLandscape =
        typeof window !== 'undefined' && window.innerWidth < 720;

      const keyframes = isNarrowLandscape
        ? [
            { p: 0.0, x: 0.5, y: 0.5, zoom: 1.0 },
            { p: 0.10, x: 0.36, y: 1.04, zoom: 1.12 },
            { p: 0.31, x: 0.38, y: 1.05, zoom: 1.18 },
            { p: 0.50, x: 0.44, y: 1.06, zoom: 1.28 },
            { p: 0.67, x: 0.44, y: 1.06, zoom: 1.38 },
            { p: 0.76, x: 0.66, y: 1.04, zoom: 1.12 },
            { p: 0.89, x: 0.66, y: 1.04, zoom: 1.12 },
            { p: 1.0, x: 0.66, y: 1.04, zoom: 1.10 },
          ]
        : [
            { p: 0.0, x: 0.5, y: 0.5, zoom: 1.0 },
            { p: 0.10, x: 0.20, y: 0.5, zoom: 1.18 },
            { p: 0.31, x: 0.20, y: 0.5, zoom: 1.24 },
            { p: 0.50, x: 0.21, y: 0.5, zoom: 1.34 },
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
      const rawT = clamp01((p - k0.p) / span);
      const t = k0.p === 0 ? 1 - Math.pow(1 - rawT, 1.8) : smoothstep(rawT);
      cameraRef.current = {
        x: lerp(k0.x, k1.x, t),
        y: lerp(k0.y, k1.y, t),
        zoom: lerp(k0.zoom, k1.zoom, t),
      };
    };

    const updateFromScroll = () => {
      const portraitNow = portraitQuery.matches;
      if (portraitNow) {
        cameraRef.current = { x: 0.5, y: 0.5, zoom: 1.0 };
        curtainProgressRef.current = 0;
        if (lastCurtainDarkRef.current) {
          lastCurtainDarkRef.current = false;
          if (onCurtainDarkChange) onCurtainDarkChange(false);
        }
        if (onHeroChromeChange) {
          onHeroChromeChange({
            curtainDark: false,
            cleanWaterBase: false,
            isPortrait: true,
          });
        }
        return;
      }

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

      if (onHeroChromeChange) {
        onHeroChromeChange({
          curtainDark,
          cleanWaterBase: false,
          isPortrait: false,
        });
      }

      if (
        rawP === 0 ||
        rawP === 1 ||
        Math.abs(rawP - lastRawPRef.current) >= 0.002 ||
        Math.abs(storyP - lastStoryPRef.current) >= 0.002
      ) {
        lastRawPRef.current = rawP;
        lastStoryPRef.current = storyP;
        setRawProgress(rawP);
        setProgress(storyP);
      }
      computeCameraFromProgress(storyP);
    };

    updateFromScroll();
    window.addEventListener('scroll', updateFromScroll, { passive: true });
    window.addEventListener('resize', updateFromScroll, { passive: true });
    window.addEventListener('orientationchange', updateFromScroll, { passive: true });
    portraitQuery.addEventListener('change', updateFromScroll);
    return () => {
      window.removeEventListener('scroll', updateFromScroll);
      window.removeEventListener('resize', updateFromScroll);
      window.removeEventListener('orientationchange', updateFromScroll);
      portraitQuery.removeEventListener('change', updateFromScroll);
    };
  }, [onCurtainDarkChange, onHeroChromeChange]);

  const scrollToQuote = () => {
    const target = document.getElementById('orcamento');
    if (!target) return;
    if (!reducedMotion && window.__lenis) {
      window.__lenis.scrollTo(target, { duration: 1.0 });
    } else {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  };

  // Desktop scroll caption envelopes
  const heroScrollOpacity = reducedMotion ? (progress < 0.08 ? 1 : 0) : clamp01(1 - progress / 0.065);
  const desktopHeroOpacity = uiRevealed ? heroScrollOpacity : 0;
  const desktopHeroTranslateY = !uiRevealed ? 10 : -Math.min(1, progress / 0.065) * 24;

  const heroOpacity = isPortrait ? (uiRevealed ? 1 : 0) : desktopHeroOpacity;
  const heroTranslateY = isPortrait ? (uiRevealed ? 0 : 10) : desktopHeroTranslateY;

  const stageOpacities = [
    heroOpacity,
    reducedMotion ? 0 : stageEnvelope(progress, 0.11, 0.30),
    reducedMotion ? 0 : stageEnvelope(progress, 0.32, 0.49),
    reducedMotion ? 0 : stageEnvelope(progress, 0.51, 0.67),
    reducedMotion ? 0 : stageEnvelope(progress, 0.77, 0.88),
    reducedMotion
      ? 0
      : clamp01(smoothstep((progress - 0.90) / 0.03) * clamp01(1 - (rawProgress - 0.74) / 0.05)),
  ];

  const stageVerticalShift = (idx) => {
    if (idx < 1 || idx > 5) return 0;
    const startMap = { 1: 0.11, 2: 0.32, 3: 0.51, 4: 0.77, 5: 0.90 };
    const endMap = { 1: 0.30, 2: 0.49, 3: 0.67, 4: 0.88, 5: 1.00 };
    const local = clamp01((progress - startMap[idx]) / Math.max(0.01, endMap[idx] - startMap[idx]));
    const enter = smoothstep(local / 0.11);
    return (1 - enter) * 14;
  };

  return (
    <div
      ref={trackRef}
      className={`qm-story-track${isPortrait ? ' qm-story-track--portrait' : ''}`}
      id="topo"
      data-nav-theme={isPortrait ? undefined : 'light'}
    >
      {/* Anchor markers (desktop scroll story) */}
      {!isPortrait && (
        <>
          <span id="historia-entrada" style={{ position: 'absolute', top: '96svh' }} aria-hidden="true" />
          <span id="historia-leito" style={{ position: 'absolute', top: '192svh' }} aria-hidden="true" />
          <span id="historia-poros" style={{ position: 'absolute', top: '288svh' }} aria-hidden="true" />
          <span id="historia-saida" style={{ position: 'absolute', top: '384svh' }} aria-hidden="true" />
        </>
      )}

      <div className="qm-sticky-stage" data-nav-theme={isPortrait ? 'light' : undefined}>
        <FiltrationCanvas
          cameraRef={cameraRef}
          introRef={introRef}
          collapseRef={curtainProgressRef}
          onBedReady={handleBedReady}
          onAtlasReady={onAtlasReady}
        />

        <div className="qm-overlay-layer">
          {/* Opening Hero */}
          <div
            className="qm-hero-float"
            style={{
              opacity: heroOpacity,
              transform: `translateY(${heroTranslateY.toFixed(1)}px)`,
              pointerEvents: heroOpacity > 0.35 ? 'auto' : 'none',
              transition: !isPortrait && progress > 0.002 ? 'none' : undefined,
            }}
          >
            <h1 className="qm-hero-title">{hero.title}</h1>
            <p className="qm-hero-lead">{hero.lead}</p>
            {!isPortrait && (
              <div className="qm-hero-cta-wrap">
                <button
                  type="button"
                  className="qm-pill-cta"
                  onClick={scrollToQuote}
                >
                  {hero.cta}
                </button>
              </div>
            )}
          </div>

          {/* Unboxed minimal edge labels + floating captions (desktop / landscape only) */}
          {!isPortrait && (
            <>
              <div
                className="qm-flow-labels"
                style={{
                  opacity: heroOpacity,
                  transition: progress > 0.002 ? 'none' : undefined,
                }}
              >
                <span className="qm-flow-word">{hero.flowLabels.left}</span>
                <span className="qm-flow-word">{hero.flowLabels.right}</span>
              </div>

              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="qm-story-caption-wrap"
                  style={{
                    opacity: stageOpacities[idx],
                    marginTop: `${stageVerticalShift(idx).toFixed(1)}px`,
                    pointerEvents: stageOpacities[idx] > 0.25 ? 'auto' : 'none',
                  }}
                >
                  <p className="qm-story-sentence">{hero.stages[idx - 1]}</p>
                </div>
              ))}

              <div
                className="qm-story-caption-wrap qm-story-caption-wrap--right"
                style={{
                  opacity: stageOpacities[4],
                  marginTop: `${stageVerticalShift(4).toFixed(1)}px`,
                  pointerEvents: stageOpacities[4] > 0.25 ? 'auto' : 'none',
                }}
              >
                <p className="qm-story-sentence">{hero.stages[3]}</p>
              </div>

              <div
                className="qm-story-caption-wrap qm-story-caption-wrap--right"
                style={{
                  opacity: stageOpacities[5],
                  marginTop: `${stageVerticalShift(5).toFixed(1)}px`,
                  pointerEvents: stageOpacities[5] > 0.35 ? 'auto' : 'none',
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
            </>
          )}
        </div>
      </div>

      {/* Desktop scroll distance spacer (omitted on portrait so page scrolls natively) */}
      {!isPortrait && <div ref={spacerRef} className="qm-story-spacer" aria-hidden="true" />}

      {/* Portrait editorial filtration flow (replaces sticky scroll-swap on mobile/tablet upright) */}
      {isPortrait && !reducedMotion && (
        <section id="processo" className="qm-portrait-story" data-nav-theme="dark" aria-label="Como funciona a filtração">
          <div className="qm-container">
            <ol className="qm-portrait-steps">
              {hero.stages.slice(0, 4).map((text, idx) => (
                <li key={text} className="qm-portrait-step">
                  <span className="qm-portrait-step-num" aria-hidden="true">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <p className="qm-portrait-step-text">{text}</p>
                </li>
              ))}
            </ol>

            <div className="qm-portrait-story-cta">
              <p className="qm-portrait-step-text">{hero.stages[4]}</p>
              <button
                type="button"
                className="qm-pill-cta qm-pill-cta--on-dark"
                onClick={scrollToQuote}
              >
                {hero.cta}
              </button>
            </div>
          </div>
        </section>
      )}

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

      {/* HistorySection continues seamlessly over #14181B */}
      {children}
    </div>
  );
}
