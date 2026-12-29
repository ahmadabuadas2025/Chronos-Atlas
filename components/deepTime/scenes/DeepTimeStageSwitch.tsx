'use client';

import { lazy, Suspense, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { DEEP_TIME_SCENES } from '@/lib/flags';
import { showsScene } from '@/lib/deepTime/stages';
import { useAtlas } from '@/lib/store/provider';

/** Loaded on first use only: the scene (and three.js after it) never reach recorded history. */
const DeepTimeStage = lazy(() => import('./DeepTimeStage'));

/**
 * The map panel before 10,000 BCE: the deep-time scene over the page's own stage (the world
 * map, or the deep-time scale). The stage below stays mounted, so the map is ready at once when
 * the time reaches 10,000 BCE. Off (DEEP_TIME_SCENES unset in production): the stage alone.
 */
export function DeepTimeStageSwitch({
  children,
  allowScale = false,
}: {
  children: ReactNode;
  /** The deep-time page: a Scene / Scale switch shows the log scale under the scene. */
  allowScale?: boolean;
}) {
  const on = useAtlas((s) => DEEP_TIME_SCENES && showsScene(s.time));
  const [view, setView] = useState<'scene' | 'scale'>('scene');
  const t = useTranslations('deepScenes');
  if (!DEEP_TIME_SCENES) return <>{children}</>;
  const sceneShown = on && view === 'scene';
  return (
    <>
      {children}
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
          <DeepTimeStage />
        </Suspense>
      ) : null}
      {on && allowScale ? (
        <div
          role="group"
          aria-label={t('view')}
          className="absolute end-3 top-3 z-20 flex border border-(--line) bg-panel/90"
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
