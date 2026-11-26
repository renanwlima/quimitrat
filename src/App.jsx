import React, { useEffect, useRef, useState } from 'react';
import Navbar from './components/Navbar';
import ScrollStory from './components/ScrollStory';
import HistorySection from './components/HistorySection';
import PurposeSection from './components/PurposeSection';
import LinesSection from './components/LinesSection';
import ApplicationsSection from './components/ApplicationsSection';
import VolumeSection from './components/VolumeSection';
import QuoteSection from './components/QuoteSection';
import Footer from './components/Footer';

export default function App() {
  const [selectedLine, setSelectedLine] = useState('granulado');
  const [sackCount, setSackCount] = useState(4);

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

  return (
    <>
      <Navbar visible={uiRevealed} />
      <main>
        <ScrollStory introRef={introRef} uiRevealed={uiRevealed} />
        <HistorySection />
        <PurposeSection />
        <LinesSection
          selectedLine={selectedLine}
          onSelectLine={setSelectedLine}
          onUseInQuote={setSelectedLine}
        />
        <ApplicationsSection />
        <VolumeSection
          sackCount={sackCount}
          onChangeSackCount={setSackCount}
          onSendToQuote={setSackCount}
        />
        <QuoteSection
          selectedLine={selectedLine}
          onSelectLine={setSelectedLine}
          sackCount={sackCount}
        />
      </main>
      <Footer />
    </>
  );
}
