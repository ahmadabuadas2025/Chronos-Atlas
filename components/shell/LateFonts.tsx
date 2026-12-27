'use client';

import { useEffect } from 'react';

const HREF = '/fonts/web/fonts.css';

/**
 * Attaches every @font-face (public/fonts/web/fonts.css) once the page has loaded and the
 * browser is idle: the first paint gets only the two faces its language preloads (inlined by
 * the [locale] layout); other weights and scripts show in the size-adjusted fallbacks until
 * then. Without JavaScript the layout's <noscript> link loads the stylesheet.
 */
export function LateFonts() {
  useEffect(() => {
    if (document.querySelector(`link[href="${HREF}"]`)) return;
    let idle = 0;
    const attach = () => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = HREF;
      document.head.append(link);
    };
    const whenIdle = () => {
      idle =
        'requestIdleCallback' in window
          ? requestIdleCallback(attach, { timeout: 2000 })
          : Number(globalThis.setTimeout(attach, 200));
    };
    if (document.readyState === 'complete') whenIdle();
    else addEventListener('load', whenIdle, { once: true });
    return () => {
      removeEventListener('load', whenIdle);
      if (idle && 'cancelIdleCallback' in window) cancelIdleCallback(idle);
    };
  }, []);
  return null;
}
