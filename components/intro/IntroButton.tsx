'use client';

import { useTranslations } from 'next-intl';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useMotion } from '@/lib/motion/settings';

const FADE_MS = 600;

// three.js and react-three-fiber load only when the intro is asked for.
const IntroScene = lazy(() => import('./IntroScene'));

/**
 * Cinematic intro (Big Bang → cooling into the Earth → the camera dives into the map), opt-in
 * only (phase 14): the "Watch the origin of everything" button on the deep-time page opens
 * it; it never plays by itself. The button shows only while animations are allowed (the
 * Animations setting and prefers-reduced-motion). Skippable (button, Escape); focus returns
 * to the button.
 */
export function IntroButton() {
  const t = useTranslations('intro');
  const motion = useMotion();
  const [phase, setPhase] = useState<'off' | 'on' | 'out'>('off');
  const skipRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);

  const open = () => {
    setPhase('on');
  };

  const finish = useCallback(() => {
    setPhase((p) => (p === 'on' ? 'out' : p));
    window.setTimeout(() => {
      setPhase('off');
      openRef.current?.focus();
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

  // The button stays mounted while the intro plays, so focus can return to it.
  if (!motion && phase === 'off') return null;
  return (
    <>
      <button
        ref={openRef}
        type="button"
        onClick={open}
        className="t-label inline-flex min-h-11 items-center border border-(--line) px-4 text-(--fg) hover:text-(--accent-strong)"
        data-testid="intro-open"
      >
        {t('watch')}
      </button>
      {phase === 'off' ? null : (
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
      )}
    </>
  );
}
