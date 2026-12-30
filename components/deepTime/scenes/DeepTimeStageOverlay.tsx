'use client';

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { showsScene } from '@/lib/deepTime/stages';
import { useAtlas } from '@/lib/store/provider';
import { useMotion } from '@/lib/motion/settings';

/** The scene fades into (and back out of) the map this long at 10,000 BCE. */
const FADE_MS = 700;

/** Loaded on first use only: the scene (and three.js after it) never reach recorded history. */
const DeepTimeStage = lazy(() => import('./DeepTimeStage'));

/**
 * The deep-time scene over the page's own stage before 10,000 BCE (and the Scene / Scale switch
 * on the deep-time page). Rendered beside the stage by DeepTimeStageSwitch, loaded only when
 * DEEP_TIME_SCENES is on.
 */
export default function DeepTimeStageOverlay({
  allowScale = false,
}: {
  /** The deep-time page: a Scene / Scale switch shows the log scale under the scene. */
  allowScale?: boolean;
}) {
  const on = useAtlas((s) => showsScene(s.time));
  const [view, setView] = useState<'scene' | 'scale'>('scene');
  const t = useTranslations('deepScenes');
  const motion = useMotion();
  // Handover: leaving the scene (at 10,000 BCE) it stays a moment and fades into the map.
  const [leaving, setLeaving] = useState(false);
  const was = useRef(on);
  useEffect(() => {
    if (was.current && !on && motion) {
      setLeaving(true);
      const id = window.setTimeout(() => setLeaving(false), FADE_MS);
      was.current = on;
      return () => window.clearTimeout(id);
    }
    was.current = on;
    setLeaving(false);
  }, [on, motion]);
  const sceneShown = (on || leaving) && view === 'scene';
  return (
    <>
      {sceneShown ? (
        <Suspense
          fallback={
            <div
              className="t-body absolute inset-0 z-10 grid place-items-center bg-obsidian text-(--fg-muted)"
              role="status"
            >
              {t('loading')}
            </div>
          }
        >
          <div
            className={`deep-scene-fade absolute inset-0 z-10 ${on ? '' : 'deep-scene-leaving'}`}
            data-testid="deep-scene-layer"
          >
            {/* A panel taller than the screen (the sacred lane beside it) keeps the scene in view. */}
            <div className="sticky top-0 h-full max-h-dvh bg-obsidian">
              <DeepTimeStage sacred={allowScale} />
            </div>
          </div>
        </Suspense>
      ) : null}
      {on && allowScale ? (
        <div
          role="group"
          aria-label={t('view')}
          className={`absolute end-3 z-20 flex border border-(--line) bg-panel/90 ${view === 'scene' ? 'top-3' : 'bottom-3'}`}
          data-testid="scene-view"
        >
          {(['scene', 'scale'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`t-label min-h-11 min-w-11 px-3 ${view === v ? 'bg-gold text-ink' : 'text-(--fg)'}`}
            >
              {t(v === 'scene' ? 'viewScene' : 'viewScale')}
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
