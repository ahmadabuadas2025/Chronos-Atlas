type Raf = (cb: FrameRequestCallback) => number;
type Caf = (id: number) => void;

export interface RafThrottled<A extends unknown[]> {
  (...args: A): void;
  /** Run the pending call now (e.g. on pointerup) so the last value is never lost. */
  flush: () => void;
  cancel: () => void;
}

/**
 * Coalesce calls to at most one per animation frame, always with the latest arguments.
 * Used for dragging the timeline: pointermove can fire several times per frame, but the
 * store (and everything subscribed to it) updates once.
 */
export function rafThrottle<A extends unknown[]>(
  fn: (...args: A) => void,
  raf: Raf = (cb) => requestAnimationFrame(cb),
  caf: Caf = (id) => cancelAnimationFrame(id),
): RafThrottled<A> {
  let frame: number | null = null;
  let pending: A | null = null;

  const run = () => {
    frame = null;
    if (pending) {
      const args = pending;
      pending = null;
      fn(...args);
    }
  };

  const throttled = ((...args: A) => {
    pending = args;
    if (frame === null) frame = raf(run);
  }) as RafThrottled<A>;

  throttled.flush = () => {
    if (frame !== null) caf(frame);
    run();
  };
  throttled.cancel = () => {
    if (frame !== null) caf(frame);
    frame = null;
    pending = null;
  };
  return throttled;
}

/** Trailing debounce (URL writes during a drag: browsers rate-limit history.replaceState). */
export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const debounced = (...args: A) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn(...args);
    }, ms);
  };
  debounced.cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  return debounced;
}
