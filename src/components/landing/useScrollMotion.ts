import { RefObject, useEffect, useState } from 'react';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(media.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/**
 * Computes normalized scroll progress (0..1) through a target section container.
 * Uses rAF throttling for smooth compositor-only transforms.
 */
export function useSectionProgress(
  ref: RefObject<HTMLElement | null>,
  mode: 'through' | 'sticky' = 'through',
): number {
  const [progress, setProgress] = useState(mode === 'sticky' ? 0 : 0.5);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (reduced) {
      setProgress(mode === 'sticky' ? 1 : 0.5);
      return;
    }

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;

      if (mode === 'sticky') {
        const scrollable = Math.max(1, rect.height - vh);
        const raw = -rect.top / scrollable;
        setProgress(Math.min(1, Math.max(0, raw)));
      } else {
        const total = rect.height + vh;
        const raw = (vh - rect.top) / Math.max(1, total);
        setProgress(Math.min(1, Math.max(0, raw)));
      }
    };

    const schedule = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [ref, mode, reduced]);

  return progress;
}
