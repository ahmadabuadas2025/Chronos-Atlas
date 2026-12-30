'use client';

import { lazy, Suspense, type ReactNode } from 'react';
import { DEEP_TIME_SCENES } from '@/lib/flags';

/**
 * The scene layer, in its own chunk: with DEEP_TIME_SCENES off (production) none of the scene
 * code reaches the first load. With it on, the small overlay loads at once and the scene itself
 * (and three.js) only before 10,000 BCE.
 */
const DeepTimeStageOverlay = DEEP_TIME_SCENES ? lazy(() => import('./DeepTimeStageOverlay')) : null;

/**
 * The map panel: the page's own stage (the world map, or the deep-time scale), with the
 * deep-time scene over it before 10,000 BCE. The stage stays mounted, so the map is ready at
 * once when the time reaches 10,000 BCE. Off: the stage alone.
 */
export function DeepTimeStageSwitch({
  children,
  allowScale = false,
}: {
  children: ReactNode;
  /** The deep-time page: a Scene / Scale switch shows the log scale under the scene. */
  allowScale?: boolean;
}) {
  return (
    <>
      {children}
      {DeepTimeStageOverlay ? (
        <Suspense fallback={null}>
          <DeepTimeStageOverlay allowScale={allowScale} />
        </Suspense>
      ) : null}
    </>
  );
}
