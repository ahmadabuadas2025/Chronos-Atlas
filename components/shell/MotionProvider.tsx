'use client';

import { LazyMotion } from 'motion/react';
import type { ReactNode } from 'react';

const loadFeatures = () => import('@/lib/motion/features').then((m) => m.default);

/**
 * Motion components are the light `m.*` ones; their animation features (~35 kB gzipped) load in
 * their own chunk after the page is interactive. `strict` makes a stray `motion.*` an error.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      {children}
    </LazyMotion>
  );
}
