'use client';

import { useTranslations } from 'next-intl';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

/** Set once the intro has played or been skipped: it plays on the first visit only. */
export const INTRO_SEEN_KEY = 'chronos-intro-seen';
const FADE_MS = 600;

// three.js and react-three-fiber load only when the intro actually plays, after first paint.
const IntroScene = lazy(() => import('./IntroScene'));

function seen(): boolean {
  try {
    return localStorage.getItem(INTRO_SEEN_KEY) === '1';
  } catch {
    return true; // no storage: never force the intro on every visit
  }
}

function markSeen() {
  try {
    localStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    /* private mode: fine */
  }
}

/**
 * Cinematic intro (Big Bang → cooling into the Earth → the camera dives into the map).
 * First visit only, never under prefers-reduced-motion, skippable (button, Escape), and
 * lazy-loaded when the browser is idle after the page has painted, so it never slows the
 * first paint. The page underneath is already rendered and keeps its URL state.
 */
export function IntroGate() {
  const t = useTranslations('intro');
  const [phase, setPhase] = useState<'off' | 'on' | 'out'>('off');
  const skipRef = useRef<HTMLButtonElement>(null);
  const before = useRef<Element | null>(null);

  useEffect(() => {
    if (seen() || prefersReducedMotion()) return;
    const start = () => {
      before.current = document.activeElement;
      markSeen(); // first visit only, even when the tab closes mid-intro
      setPhase('on');
    };
    const ric = window.requestIdleCallback;
    if (ric) {
      const id = ric(start, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(start, 300);
    return () => window.clearTimeout(id);
  }, []);

  const finish = useCallback(() => {
    markSeen();
    setPhase((p) => (p === 'on' ? 'out' : p));
    window.setTimeout(() => {
      setPhase('off');
      (before.current as HTMLElement | null)?.focus?.();
    }, FADE_MS);
  }, []);

  useEffect(() => {
    if (phase !== 'on') return;
    skipRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, finish]);

  if (phase === 'off') return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('label')}
      className="fixed inset-0 z-50 bg-obsidian transition-opacity ease-out"
      style={{ opacity: phase === 'out' ? 0 : 1, transitionDuration: `${FADE_MS}ms` }}
      data-testid="intro"
      data-phase={phase}
    >
      <Suspense fallback={null}>
        <IntroScene onDone={finish} />
      </Suspense>
      <button
        ref={skipRef}
        type="button"
        onClick={finish}
        className="t-label absolute end-6 bottom-6 min-h-11 border border-gold px-4 text-gold hover:text-gold-bright focus-visible:outline-2 focus-visible:outline-gold-bright"
        data-testid="intro-skip"
      >
        {t('skip')}
      </button>
    </div>
  );
}
