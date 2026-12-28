/**
 * Sliding-window rate limits for error reports, kept in memory. On Vercel each function
 * instance has its own memory (Fluid Compute reuses instances, so this holds for bursts);
 * a firewall rate-limit rule on /api/report-error is the stronger guard (launch checklist).
 * Keys are hashes, never raw IP addresses.
 */
export interface Limit {
  max: number;
  windowMs: number;
}

export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(private readonly limits: Limit[]) {}

  /** Records the hit and returns 0 when allowed, else the milliseconds until it would be. */
  hit(key: string, now = Date.now()): number {
    const longest = Math.max(...this.limits.map((l) => l.windowMs));
    const times = (this.hits.get(key) ?? []).filter((t) => now - t < longest);
    for (const l of this.limits) {
      const inWindow = times.filter((t) => now - t < l.windowMs);
      if (inWindow.length >= l.max) {
        this.hits.set(key, times);
        return (inWindow[0] ?? now) + l.windowMs - now;
      }
    }
    times.push(now);
    this.hits.set(key, times);
    if (this.hits.size > 10_000) this.prune(now, longest);
    return 0;
  }

  private prune(now: number, longest: number) {
    for (const [k, ts] of this.hits) if (!ts.some((t) => now - t < longest)) this.hits.delete(k);
  }
}

const MINUTE = 60_000;
/** Per visitor: 3 in 10 minutes, 10 a day. */
export const PER_CLIENT: Limit[] = [
  { max: 3, windowMs: 10 * MINUTE },
  { max: 10, windowMs: 24 * 60 * MINUTE },
];
/** Whole site: 60 an hour (so a flood cannot fill the issue tracker). */
export const GLOBAL: Limit[] = [{ max: 60, windowMs: 60 * MINUTE }];
