import { describe, expect, it, vi } from 'vitest';
import { debounce, rafThrottle } from './rafThrottle';

function fakeFrames() {
  let next = 1;
  const queue = new Map<number, FrameRequestCallback>();
  return {
    raf: (cb: FrameRequestCallback) => {
      queue.set(next, cb);
      return next++;
    },
    caf: (id: number) => void queue.delete(id),
    tick: () => {
      const cbs = [...queue.values()];
      queue.clear();
      cbs.forEach((cb) => cb(0));
    },
    get pending() {
      return queue.size;
    },
  };
}

describe('rafThrottle', () => {
  it('calls at most once per frame, with the latest arguments', () => {
    const f = fakeFrames();
    const fn = vi.fn();
    const t = rafThrottle(fn, f.raf, f.caf);
    for (let i = 0; i < 20; i++) t(i);
    expect(fn).not.toHaveBeenCalled();
    expect(f.pending).toBe(1);
    f.tick();
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenLastCalledWith(19);
    t(20);
    t(21);
    f.tick();
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenLastCalledWith(21);
    f.tick();
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('flush runs the pending call immediately; cancel drops it', () => {
    const f = fakeFrames();
    const fn = vi.fn();
    const t = rafThrottle(fn, f.raf, f.caf);
    t('a');
    t.flush();
    expect(fn).toHaveBeenCalledWith('a');
    expect(f.pending).toBe(0);
    t('b');
    t.cancel();
    f.tick();
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('debounce', () => {
  it('runs once after the calls stop', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const d = debounce(fn, 200);
    d(1);
    d(2);
    vi.advanceTimersByTime(199);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledExactlyOnceWith(2);
    vi.useRealTimers();
  });
});
