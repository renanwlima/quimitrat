import React, { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import Navbar from './components/Navbar';
import ScrollStory from './components/ScrollStory';
import HistorySection from './components/HistorySection';
import PurposeSection from './components/PurposeSection';
import LinesSection from './components/LinesSection';
import ApplicationsSection from './components/ApplicationsSection';
import VolumeSection from './components/VolumeSection';
import QuoteSection from './components/QuoteSection';
import Footer from './components/Footer';
import { isPortraitViewport } from './webgl/grainBed';
import { getSectionFromLocation, scrollToSection } from './utils/navigation';

const MemoNavbar = React.memo(Navbar);
const MemoScrollStory = React.memo(ScrollStory);
const MemoHistorySection = React.memo(HistorySection);
const MemoPurposeSection = React.memo(PurposeSection);
const MemoApplicationsSection = React.memo(ApplicationsSection);
const MemoVolumeSection = React.memo(VolumeSection);
const MemoFooter = React.memo(Footer);

export default function App() {
  const [selectedLine, setSelectedLine] = useState('granulado');
  const [sackCount, setSackCount] = useState(4);
  const [sackWeightKg, setSackWeightKg] = useState(25);
  const [navTheme, setNavTheme] = useState('light');
  const curtainDarkRef = useRef(false);
  const heroChromeRef = useRef({ curtainDark: false, cleanWaterBase: false, isPortrait: false });

  const shouldSkipIntro = () =>
    typeof window !== 'undefined' &&
    (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      window.scrollY > 2 ||
      Boolean(getSectionFromLocation()));

  const introRef = useRef(
    shouldSkipIntro() ? { bedSettle: 1, waterReveal: 1 } : { bedSettle: 0, waterReveal: 1 }
  );
  const [uiRevealed, setUiRevealed] = useState(() => shouldSkipIntro());
  const [atlasReady, setAtlasReady] = useState(false);
  const introFinishedRef = useRef(shouldSkipIntro());
  const handleAtlasReady = useCallback(() => setAtlasReady(true), []);

  // Lenis smooth wheel scrolling only on desktop fine pointers; touch devices keep native momentum scroll
  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointerQuery = window.matchMedia('(pointer: fine)');
    let lenis = null;
    let rafId = null;

    const startLenis = () => {
      if (lenis || motionQuery.matches || !finePointerQuery.matches) return;
      lenis = new Lenis({
        lerp: 0.1,
        smoothWheel: true,
        wheelMultiplier: 1.1,
        touchMultiplier: 1.5,
        anchors: false,
      });
      window.__lenis = lenis;
      const raf = (time) => {
        lenis.raf(time);
        rafId = window.requestAnimationFrame(raf);
      };
      rafId = window.requestAnimationFrame(raf);
    };

    const stopLenis = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (lenis) {
        lenis.destroy();
        lenis = null;
      }
      if (window.__lenis) {
        window.__lenis = null;
      }
    };

    const syncLenis = () => {
      if (motionQuery.matches || !finePointerQuery.matches) stopLenis();
      else startLenis();
    };

    syncLenis();
    motionQuery.addEventListener('change', syncLenis);
    finePointerQuery.addEventListener('change', syncLenis);

    return () => {
      motionQuery.removeEventListener('change', syncLenis);
      finePointerQuery.removeEventListener('change', syncLenis);
      stopLenis();
    };
  }, []);

  useEffect(() => {
    if (introFinishedRef.current || shouldSkipIntro()) {
      introFinishedRef.current = true;
      introRef.current = { bedSettle: 1, waterReveal: 1 };
      setUiRevealed(true);
      return undefined;
    }

    let rafId = null;
    let fallbackTimer = null;
    let cancelled = false;
    let start = null;

    const completeIntro = () => {
      if (cancelled) return;
      cancelled = true;
      introFinishedRef.current = true;
      introRef.current = { bedSettle: 1, waterReveal: 1 };
      setUiRevealed(true);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      window.removeEventListener('scroll', onScroll);
    };

    const onScroll = () => {
      if (window.scrollY > 2) {
        completeIntro();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    if (!atlasReady) {
      fallbackTimer = window.setTimeout(() => {
        setAtlasReady(true);
      }, 1200);
      return () => {
        cancelled = true;
        if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
        window.removeEventListener('scroll', onScroll);
      };
    }

    const stepIntro = (now) => {
      if (cancelled) return;
      if (start === null) start = now;
      const elapsedSec = (now - start) / 1000;
      const portraitIntro = isPortraitViewport();
      const durationSec = portraitIntro ? 1.2 : 1.5;
      const uiDelaySec = portraitIntro ? 0.96 : 0.45;

      // Water already visible from frame 1; grains drop from top border; in portrait UI enters after grains pass text zone
      const bedSettle = Math.min(1, Math.max(0, elapsedSec / durationSec));

      introRef.current = { bedSettle, waterReveal: 1 };

      if (elapsedSec >= uiDelaySec) {
        setUiRevealed(true);
      }

      if (elapsedSec >= durationSec + 0.02) {
        completeIntro();
        return;
      }

      rafId = window.requestAnimationFrame(stepIntro);
    };

    rafId = window.requestAnimationFrame(stepIntro);

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [atlasReady]);

  const updateNavThemeFromViewport = useCallback(() => {
    const probeY = 48;
    const sections = document.querySelectorAll('[data-nav-theme]');
    let detected = 'light';

    for (const sec of sections) {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= probeY && rect.bottom > probeY) {
        if (sec.id === 'topo' && curtainDarkRef.current) {
          detected = 'dark';
        } else {
          detected = sec.dataset.navTheme || 'light';
        }
      }
    }

    setNavTheme((prev) => (prev === detected ? prev : detected));

    // iOS 26 Safari uses html/body background-color for top & bottom bar tinting; probe top bar in portrait/<1024px
    const isSmallOrPortrait =
      isPortraitViewport() || (typeof window !== 'undefined' && window.innerWidth < 1024);
    if (isSmallOrPortrait) {
      const topProbeY = 20;
      let bg = '#F4F7F8';
      const orderedSecs = document.querySelectorAll(
        '.qm-sticky-stage, #processo, #sobre, .qm-section--purpose, #linhas, #aplicacoes, #volume, #orcamento, .qm-footer'
      );
      let hit = null;
      for (const sec of orderedSecs) {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= topProbeY && rect.bottom > topProbeY) {
          hit = sec;
        }
      }
      if (!hit || hit.classList.contains('qm-sticky-stage')) {
        const { curtainDark } = heroChromeRef.current;
        bg = curtainDark ? '#14181B' : '#D99A3E';
      } else if (
        hit.id === 'processo' ||
        hit.id === 'sobre' ||
        hit.classList.contains('qm-section--purpose') ||
        hit.classList.contains('qm-footer')
      ) {
        bg = '#14181B';
      } else if (hit.id === 'aplicacoes') {
        bg = '#0E3440';
      } else {
        bg = '#F4F7F8';
      }
      if (document.documentElement.style.backgroundColor !== bg) {
        document.documentElement.style.backgroundColor = bg;
        document.body.style.backgroundColor = bg;
      }
    } else if (document.documentElement.style.backgroundColor) {
      document.documentElement.style.backgroundColor = '';
      document.body.style.backgroundColor = '';
    }
  }, []);

  const handleCurtainDarkChange = useCallback(
    (isDark) => {
      curtainDarkRef.current = isDark;
      updateNavThemeFromViewport();
    },
    [updateNavThemeFromViewport]
  );

  const handleHeroChromeChange = useCallback(
    (state) => {
      heroChromeRef.current = state;
      updateNavThemeFromViewport();
    },
    [updateNavThemeFromViewport]
  );

  useEffect(() => {
    updateNavThemeFromViewport();
    window.addEventListener('scroll', updateNavThemeFromViewport, { passive: true });
    window.addEventListener('resize', updateNavThemeFromViewport, { passive: true });
    window.addEventListener('orientationchange', updateNavThemeFromViewport, { passive: true });
    window.addEventListener('hashchange', updateNavThemeFromViewport, { passive: true });
    window.addEventListener('popstate', updateNavThemeFromViewport, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateNavThemeFromViewport);
      window.removeEventListener('resize', updateNavThemeFromViewport);
      window.removeEventListener('orientationchange', updateNavThemeFromViewport);
      window.removeEventListener('hashchange', updateNavThemeFromViewport);
      window.removeEventListener('popstate', updateNavThemeFromViewport);
    };
  }, [updateNavThemeFromViewport]);

  useEffect(() => {
    const initialSection = getSectionFromLocation();
    if (window.location.hash) {
      const normalizedUrl = initialSection ? `/${initialSection}` : '/';
      window.history.replaceState(null, '', normalizedUrl);
    }

    let rafId = 0;
    if (initialSection) {
      rafId = window.requestAnimationFrame(() => {
        scrollToSection(initialSection, { push: false, instant: true });
      });
    }

    const handlePopState = () => {
      const section = getSectionFromLocation();
      scrollToSection(section || 'topo', { push: false });
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const handleSelectLine = useCallback((id) => {
    setSelectedLine((prev) => (prev === id ? prev : id));
  }, []);

  return (
    <>
      <MemoNavbar visible={uiRevealed} theme={navTheme} />
      <main>
        <MemoScrollStory
          introRef={introRef}
          uiRevealed={uiRevealed}
          onCurtainDarkChange={handleCurtainDarkChange}
          onHeroChromeChange={handleHeroChromeChange}
          onAtlasReady={handleAtlasReady}
        >
          <MemoHistorySection />
        </MemoScrollStory>
        <MemoPurposeSection />
        <LinesSection
          selectedLine={selectedLine}
          onSelectLine={handleSelectLine}
          onUseInQuote={handleSelectLine}
        />
        <MemoApplicationsSection />
        <MemoVolumeSection
          sackCount={sackCount}
          sackWeightKg={sackWeightKg}
          onChangeSackWeight={setSackWeightKg}
          onChangeSackCount={setSackCount}
          onSendToQuote={setSackCount}
        />
        <QuoteSection
          selectedLine={selectedLine}
          onSelectLine={handleSelectLine}
          sackCount={sackCount}
          sackWeightKg={sackWeightKg}
        />
      </main>
      <MemoFooter />
    </>
  );
}
