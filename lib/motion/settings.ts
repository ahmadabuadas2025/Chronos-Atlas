'use client';

import { useSyncExternalStore } from 'react';
import { prefersReducedMotion } from './index';

/**
 * The motion setting (phase 12): every decorative animation (camera drift, travellers on the
 * roads, conquest waves, the odometer, the timeline spring, ink reveals, story transitions)
 * runs only when the user's Animations toggle is on AND the system does not ask for reduced
 * motion. The answer is mirrored to <html data-motion="on|off"> so CSS-only effects can key on
 * it. Stored in localStorage (`chronos-motion` = "off" when switched off).
 */
const KEY = 'chronos-motion';
const QUERY = '(prefers-reduced-motion: reduce)';
const listeners = new Set<() => void>();

function userSetting(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

/** True when decorative animation may run (false on the server). */
export function motionEnabled(): boolean {
  return typeof window !== 'undefined' && userSetting() && !prefersReducedMotion();
}

/** The user's own toggle, whatever the system says. */
export function motionSettingOn(): boolean {
  return typeof window !== 'undefined' && userSetting();
}

function sync() {
  if (typeof document !== 'undefined')
    document.documentElement.dataset.motion = motionEnabled() ? 'on' : 'off';
  for (const l of listeners) l();
}

export function setMotionSetting(on: boolean) {
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, 'off');
  } catch {
    /* private mode: the toggle lasts for this page only */
  }
  sync();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', sync);
  const onStorage = (e: StorageEvent) => e.key === KEY && sync();
  window.addEventListener('storage', onStorage);
  if (listeners.size === 1) sync();
  return () => {
    listeners.delete(onChange);
    mq.removeEventListener('change', sync);
    window.removeEventListener('storage', onStorage);
  };
}

/** True when decorative animation may run; re-renders when the toggle or the system changes. */
export function useMotion(): boolean {
  return useSyncExternalStore(subscribe, motionEnabled, () => false);
}

/** The user's toggle (for the button's pressed state). */
export function useMotionSetting(): boolean {
  return useSyncExternalStore(subscribe, motionSettingOn, () => true);
}
