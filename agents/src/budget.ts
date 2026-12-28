/**
 * One spending cap for a whole run. Each agent call gets `maxBudgetUsd` = what is left of its
 * share (the SDK stops the call when it is reached), and its reported cost is booked here.
 */
export class Budget {
  private spent = 0;
  readonly log: { agent: string; usd: number; note: string }[] = [];

  constructor(readonly total: number) {}

  get remaining(): number {
    return Math.max(0, this.total - this.spent);
  }

  get used(): number {
    return this.spent;
  }

  /** What one call may spend: a share of the total, never more than is left. */
  allowance(share: number): number {
    return Math.min(this.remaining, this.total * share);
  }

  book(agent: string, usd: number, note = ''): void {
    this.spent += usd;
    this.log.push({ agent, usd: Math.round(usd * 10000) / 10000, note });
  }

  /** Enough left to start another call worth doing. */
  canSpend(min = 0.05): boolean {
    return this.remaining >= min;
  }
}
