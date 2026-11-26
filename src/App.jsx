import React, { useCallback, useEffect, useRef, useState } from 'react';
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
    shouldSkipIntro() ? { bedSettle: 1, waterReveal: 1 } : { bedSettle: 0, waterReveal: 0 }
  );
  const [uiRevealed, setUiRevealed] = useState(() => shouldSkipIntro());

  useEffect(() => {
    if (shouldSkipIntro()) {
      introRef.current = { bedSettle: 1, waterReveal: 1 };
      setUiRevealed(true);
      return undefined;
    }

    let rafId = null;
    let finished = false;
    const start = performance.now();

    const completeIntro = () => {
      if (finished) return;
      finished = true;
      introRef.current = { bedSettle: 1, waterReveal: 1 };
      setUiRevealed(true);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener('scroll', onScroll);
    };

    const onScroll = () => {
      if (window.scrollY > 2) {
        completeIntro();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const smoothstep = (t) => {
      const c = clamp01(t);
      return c * c * (3 - 2 * c);
    };

    const stepIntro = (now) => {
      if (finished) return;
      const elapsedSec = (now - start) / 1000;

      // 0.00..0.12s amber water -> 0.12..1.05s bed settles -> 0.62..1.42s blue reveal -> 1.28s UI reveal (total <= 1.85s)
      const bedSettle = smoothstep((elapsedSec - 0.12) / 0.93);
      const waterReveal = smoothstep((elapsedSec - 0.62) / 0.8);

      introRef.current = { bedSettle, waterReveal };

      if (elapsedSec >= 1.28) {
        setUiRevealed(true);
      }

      if (elapsedSec >= 1.48) {
        completeIntro();
        return;
      }

      rafId = window.requestAnimationFrame(stepIntro);
    };

    rafId = window.requestAnimationFrame(stepIntro);

    return () => {
      finished = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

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
