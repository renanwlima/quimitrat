export const SECTION_ROUTES = ['sobre', 'linhas', 'aplicacoes', 'volume', 'orcamento'];

function normalizeSectionId(value) {
  if (!value) return '';
  return String(value).replace(/^\/+|#+/g, '').trim().toLowerCase();
}

export function getSectionFromLocation() {
  if (typeof window === 'undefined') return '';
  const fromPath = normalizeSectionId(window.location.pathname);
  if (SECTION_ROUTES.includes(fromPath)) return fromPath;
  const fromHash = normalizeSectionId(window.location.hash);
  if (SECTION_ROUTES.includes(fromHash)) return fromHash;
  return '';
}

export function scrollToSection(sectionId, { push = true, instant = false } = {}) {
  if (typeof window === 'undefined') return;
  const cleanId = normalizeSectionId(sectionId);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const useInstant = instant || reduced;
  const targetUrl = !cleanId || cleanId === 'topo' ? '/' : `/${cleanId}`;

  if (push && `${window.location.pathname}${window.location.hash}` !== targetUrl) {
    window.history.pushState(null, '', targetUrl);
  }

  if (!cleanId || cleanId === 'topo') {
    if (!useInstant && window.__lenis) {
      window.__lenis.scrollTo(0, { duration: 1.0 });
    } else {
      window.scrollTo({ top: 0, behavior: useInstant ? 'auto' : 'smooth' });
    }
    return;
  }

  const target = document.getElementById(cleanId);
  if (!target) return;

  if (!useInstant && window.__lenis) {
    window.__lenis.scrollTo(target, { duration: 1.0 });
  } else {
    target.scrollIntoView({ behavior: useInstant ? 'auto' : 'smooth' });
  }
}

export function handleSectionLinkClick(event, sectionId, onNavigate) {
  if (
    event &&
    (event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0)
  ) {
    return;
  }
  if (event) {
    event.preventDefault();
    if (event.detail > 0 && event.currentTarget && typeof event.currentTarget.blur === 'function') {
      event.currentTarget.blur();
    }
  }
  if (onNavigate) onNavigate();
  scrollToSection(sectionId, { push: true });
}
