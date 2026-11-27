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
  const [navTheme, setNavTheme] = useState('light');
  const curtainDarkRef = useRef(false);

  const shouldSkipIntro = () =>
    typeof window !== 'undefined' &&
    (window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.scrollY > 2);

  const introRef = useRef(
    shouldSkipIntro() ? { bedSettle: 1, waterReveal: 1 } : { bedSettle: 0, waterReveal: 1 }
  );
  const [uiRevealed, setUiRevealed] = useState(() => shouldSkipIntro());
  const [atlasReady, setAtlasReady] = useState(false);
  const introFinishedRef = useRef(shouldSkipIntro());
  const handleAtlasReady = useCallback(() => setAtlasReady(true), []);

  // Lenis smooth page scroll matching Wyllex Group, disabled when prefers-reduced-motion is active
  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let lenis = null;
    let rafId = null;

    const startLenis = () => {
      if (lenis || motionQuery.matches) return;
      lenis = new Lenis({
        lerp: 0.1,
        smoothWheel: true,
        wheelMultiplier: 1.1,
        touchMultiplier: 1.5,
        anchors: true,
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

    const onMotionChange = (e) => {
      if (e.matches) stopLenis();
      else startLenis();
    };

    startLenis();
    motionQuery.addEventListener('change', onMotionChange);

    return () => {
      motionQuery.removeEventListener('change', onMotionChange);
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

      // Water already amber+blue from frame 1; grains drop from top border over ~1.5s; UI enters mid-fall
      const bedSettle = Math.min(1, Math.max(0, elapsedSec / 1.5));

      introRef.current = { bedSettle, waterReveal: 1 };

      if (elapsedSec >= 0.45) {
        setUiRevealed(true);
      }

      if (elapsedSec >= 1.52) {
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
  }, []);

  const handleCurtainDarkChange = useCallback(
    (isDark) => {
      curtainDarkRef.current = isDark;
      updateNavThemeFromViewport();
    },
    [updateNavThemeFromViewport]
  );

  useEffect(() => {
    updateNavThemeFromViewport();
    window.addEventListener('scroll', updateNavThemeFromViewport, { passive: true });
    window.addEventListener('resize', updateNavThemeFromViewport, { passive: true });
    window.addEventListener('hashchange', updateNavThemeFromViewport, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateNavThemeFromViewport);
      window.removeEventListener('resize', updateNavThemeFromViewport);
      window.removeEventListener('hashchange', updateNavThemeFromViewport);
    };
  }, [updateNavThemeFromViewport]);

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
          onChangeSackCount={setSackCount}
          onSendToQuote={setSackCount}
        />
        <QuoteSection
          selectedLine={selectedLine}
          onSelectLine={handleSelectLine}
          sackCount={sackCount}
        />
      </main>
      <MemoFooter />
    </>
  );
}
