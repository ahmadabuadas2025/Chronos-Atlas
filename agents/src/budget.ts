/**
 * One spending cap for a whole run. Each agent call gets `maxBudgetUsd` = its allowance (the
 * SDK stops the call when it is reached), and its reported cost is booked here.
 *
 * The SDK checks the cap between turns, so a call can end up to one turn past its allowance.
 * A reserve (8% of the total, at least $0.50) is never handed out, so that last turn still
 * fits under the total. Phases cap how far the run may get before the next stage (research ≤ 60%,
 * verification ≤ 80%, translation up to the reserve), so a late stage always has money left.
 */
export const RESERVE = 0.08;
/** The reserve is never less than this (one long turn of a large model). */
export const MIN_RESERVE_USD = 0.5;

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
    return this.total - Math.max(this.total * RESERVE, MIN_RESERVE_USD);
  }

  /** What one call may spend: its share, within the stage's ceiling, never into the reserve. */
  allowance(share: number): number {
    const cap = Math.min(this.total * this.ceiling, this.spendable);
    return Math.max(0, Math.min(this.total * share, cap - this.spent));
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
