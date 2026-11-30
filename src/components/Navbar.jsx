import React, { useEffect, useRef, useState } from 'react';
import { CONTENT } from '../content';
import { PORTRAIT_MEDIA_QUERY } from '../webgl/grainBed';
import { handleSectionLinkClick } from '../utils/navigation';

export default function Navbar({ visible = true, theme = 'light' }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuRendered, setMenuRendered] = useState(false);
  const [menuActive, setMenuActive] = useState(false);
  const wrapperRef = useRef(null);
  const lastScrollY = useRef(0);
  const mobileAnchorY = useRef(0);
  const mobileDirRef = useRef('down');
  const mobileDockedRef = useRef(false);
  const hideTimerRef = useRef(null);
  const { brand, nav } = CONTENT;
  const isDark = theme === 'dark';

  // Wyllex Page pattern: keep portrait navbar non-fixed by default so iOS 26 Safari scrolls
  // edge-to-edge behind the URL pill, docking as a <80vw floating pill only on scroll up
  useEffect(() => {
    const portraitQuery = window.matchMedia(PORTRAIT_MEDIA_QUERY);
    let ticking = false;

    const clearMobileDock = (immediate = false) => {
      const wrapper = wrapperRef.current;
      if (!wrapper) return;

      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }

      if (immediate || !mobileDockedRef.current) {
        mobileDockedRef.current = false;
        delete wrapper.dataset.mobileDocked;
        delete wrapper.dataset.mobileHiding;
        return;
      }

      mobileDockedRef.current = false;
      wrapper.dataset.mobileHiding = 'true';
      hideTimerRef.current = window.setTimeout(() => {
        if (wrapperRef.current && !mobileDockedRef.current) {
          delete wrapperRef.current.dataset.mobileDocked;
          delete wrapperRef.current.dataset.mobileHiding;
        }
        hideTimerRef.current = null;
      }, 200);
    };

    const dockMobileNav = () => {
      const wrapper = wrapperRef.current;
      if (!wrapper) return;

      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }

      mobileDockedRef.current = true;
      delete wrapper.dataset.mobileHiding;
      wrapper.dataset.mobileDocked = 'true';
    };

    const evaluateScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - lastScrollY.current;
      const isPortrait = portraitQuery.matches;

      if (!isPortrait) {
        clearMobileDock(true);
        lastScrollY.current = currentY;
        return;
      }

      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const nearBottom = maxScroll > 0 && currentY >= maxScroll - 96;

      if (currentY <= 12) {
        clearMobileDock(true);
        mobileDirRef.current = 'down';
        mobileAnchorY.current = currentY;
      } else if (!menuOpen) {
        if (delta > 0) {
          if (mobileDirRef.current !== 'down') {
            mobileDirRef.current = 'down';
            mobileAnchorY.current = lastScrollY.current;
          }
          if (mobileDockedRef.current && currentY - mobileAnchorY.current > 14) {
            clearMobileDock(false);
          }
        } else if (delta < 0 && !nearBottom) {
          if (mobileDirRef.current !== 'up') {
            mobileDirRef.current = 'up';
            mobileAnchorY.current = lastScrollY.current;
          }
          if (
            !mobileDockedRef.current &&
            currentY >= 64 &&
            mobileAnchorY.current - currentY > 14
          ) {
            dockMobileNav();
          }
        }
      }

      lastScrollY.current = currentY;
    };

    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        evaluateScroll();
        ticking = false;
      });
    };

    evaluateScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    window.addEventListener('orientationchange', evaluateScroll, { passive: true });
    portraitQuery.addEventListener('change', evaluateScroll);
    return () => {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      window.removeEventListener('orientationchange', evaluateScroll);
      portraitQuery.removeEventListener('change', evaluateScroll);
    };
  }, [menuOpen]);

  useEffect(() => {
    let rafOne = 0;
    let rafTwo = 0;
    let unmountTimer = 0;

    if (menuOpen) {
      setMenuRendered(true);
      rafOne = window.requestAnimationFrame(() => {
        rafTwo = window.requestAnimationFrame(() => {
          setMenuActive(true);
        });
      });
    } else {
      setMenuActive(false);
      unmountTimer = window.setTimeout(() => {
        setMenuRendered(false);
      }, 240);
    }

    return () => {
      if (rafOne) window.cancelAnimationFrame(rafOne);
      if (rafTwo) window.cancelAnimationFrame(rafTwo);
      if (unmountTimer) window.clearTimeout(unmountTimer);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const handlePointerDown = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <>
      {menuRendered && (
        <div
          className={`qm-mobile-backdrop ${menuActive ? 'is-open' : ''}`}
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <div
        ref={wrapperRef}
        className={`qm-nav-wrap ${visible ? '' : 'qm-nav-wrap--hidden'} ${
          isDark ? 'qm-nav-wrap--dark' : ''
        }`}
      >
        <header className="qm-nav-float">
          <a
            href="/"
            className="qm-brand"
            aria-label={`${brand} — início`}
            onClick={(e) => handleSectionLinkClick(e, 'topo', () => setMenuOpen(false))}
          >
            <img
              src="/logo/quimitrat-horizontal-light.png?v=7"
              alt={brand}
              className="qm-brand-logo qm-brand-logo--light"
            />
            <img
              src="/logo/quimitrat-horizontal-dark.png?v=7"
              alt=""
              aria-hidden="true"
              className="qm-brand-logo qm-brand-logo--dark"
            />
          </a>

          <nav className="qm-nav-desktop" aria-label="Navegação principal">
            {nav.links.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="qm-nav-link"
                onClick={(e) => handleSectionLinkClick(e, item.href, () => setMenuOpen(false))}
              >
                {item.label}
              </a>
            ))}
            <a
              href="/orcamento"
              className={`qm-pill-cta ${isDark ? 'qm-pill-cta--on-dark' : ''}`}
              onClick={(e) => handleSectionLinkClick(e, 'orcamento', () => setMenuOpen(false))}
            >
              {nav.ctaLabel}
            </a>
          </nav>

          <div className="qm-nav-mobile-controls">
            <a
              href="/orcamento"
              className={`qm-pill-cta ${isDark ? 'qm-pill-cta--on-dark' : ''}`}
              onClick={(e) => handleSectionLinkClick(e, 'orcamento', () => setMenuOpen(false))}
            >
              {nav.mobileCtaLabel}
            </a>
            <button
              type="button"
              className="qm-mobile-menu-btn"
              aria-expanded={menuOpen}
              aria-controls="qm-mobile-menu"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              {menuOpen ? nav.menuCloseLabel : nav.menuOpenLabel}
            </button>
          </div>
        </header>

        {menuRendered && (
          <nav
            id="qm-mobile-menu"
            className={`qm-mobile-drawer ${menuActive ? 'is-open' : ''}`}
            aria-label="Menu móvel"
          >
            {nav.links.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleSectionLinkClick(e, item.href, () => setMenuOpen(false))}
              >
                {item.label}
              </a>
            ))}
            <a
              href="/orcamento"
              onClick={(e) => handleSectionLinkClick(e, 'orcamento', () => setMenuOpen(false))}
            >
              {nav.ctaLabel}
            </a>
          </nav>
        )}
      </div>
    </>
  );
}
