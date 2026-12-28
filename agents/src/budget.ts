/**
 * One spending cap for a whole run. Each agent call gets `maxBudgetUsd` = its allowance (the
 * SDK stops the call when it is reached), and its reported cost is booked here.
 *
 * The SDK checks the cap between turns, so a call can end up to one turn past its allowance.
 * A reserve (8% of the total, at least $0.50) is never handed out, so that last turn still
 * fits under the total. Phases cap how far the run may get before the next stage (of the
 * spendable money: research ≤ 60%, verification ≤ 85%, translation the rest), so a late stage
 * always has money left. Shares and phases are fractions of the spendable money, so they scale
 * with small runs.
 */
export const RESERVE = 0.08;
/** The reserve is never less than this (one long turn of a large model)… */
export const MIN_RESERVE_USD = 0.5;

/** …except in a small run, where it is at most a quarter of the run (and a cheaper model is used). */
export function reserveFor(total: number): number {
  return Math.max(total * RESERVE, Math.min(MIN_RESERVE_USD, total * 0.25));
}

export class Budget {
  private spent = 0;
  private ceiling = 1;
  /** Allowance of the call running now (counted if the process ends during it). */
  inFlight = 0;
  readonly log: { agent: string; usd: number; allowance: number; note: string }[] = [];

  constructor(readonly total: number) {
    if (!(total > 0)) throw new Error(`invalid run budget: ${total}`);
  }

  get remaining(): number {
    return Math.max(0, this.total - this.spent);
  }

  get used(): number {
    return this.spent;
  }

  /** Spending may reach `fraction` of the total in this stage (never past the reserve). */
  phase(fraction: number): void {
    this.ceiling = fraction;
  }

  /** The part of the total that may be handed out. */
  get spendable(): number {
    return this.total - reserveFor(this.total);
  }

  /**
   * What one call may spend: `share` of the spendable money, within the stage's ceiling (also
   * a fraction of the spendable money), never into the reserve.
   */
  allowance(share: number): number {
    return Math.max(0, Math.min(this.spendable * share, this.spendable * this.ceiling - this.spent));
  }

  /** A share that splits what is left in this stage evenly over `calls` calls (at least `min`). */
  splitShare(calls: number, min: number): number {
    return Math.max(min, this.allowance(1) / this.spendable / Math.max(1, calls));
  }

  book(agent: string, usd: number, allowance: number, note = ''): void {
    this.spent += usd;
    this.inFlight = 0;
    const over = usd > allowance + 1e-9 ? ` (over its allowance by $${(usd - allowance).toFixed(4)})` : '';
    this.log.push({ agent, usd: Math.round(usd * 10000) / 10000, allowance: Math.round(allowance * 10000) / 10000, note: note + over });
  }

  /** Enough left in this stage to start another call worth doing. */
  canSpend(share: number, min = 0.05): boolean {
    return this.allowance(share) >= min;
  }
}
