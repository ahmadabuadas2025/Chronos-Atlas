/**
 * Project-wide spending cap (agents/spend.json): all runs together may not spend more than
 * `cap_usd`. A run's budget is what is left (at most AGENT_RUN_BUDGET_USD). The run is booked
 * at its whole budget before the first call and corrected to its real cost at the end, so a
 * run that crashes or is killed still counts at the most it could have spent.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AGENTS_DIR } from './config.ts';

export interface SpendEntry {
  run_id: string;
  date: string;
  usd: number;
  status: 'reserved' | 'final' | 'estimated';
  note: string;
}
export interface SpendLedger {
  cap_usd: number;
  note: string;
  entries: SpendEntry[];
}

export const SPEND_FILE = join(AGENTS_DIR, 'spend.json');
/** Below this, a run is not worth starting. */
export const MIN_RUN_USD = 0.5;

export const readSpend = (file = SPEND_FILE): SpendLedger => JSON.parse(readFileSync(file, 'utf8'));
const write = (l: SpendLedger, file: string) => writeFileSync(file, `${JSON.stringify(l, null, 2)}\n`);

export const spentUsd = (l: SpendLedger) => l.entries.reduce((s, e) => s + e.usd, 0);

/** The budget this run may use: min(per-run limit, what is left of the cap). */
export function runAllowance(l: SpendLedger, perRun: number): number {
  return Math.max(0, Math.min(perRun, l.cap_usd - spentUsd(l)));
}

/** Book the run at its whole budget before it starts. Throws when too little is left. */
export function reserveRun(runId: string, perRun: number, file = SPEND_FILE, min = MIN_RUN_USD): number {
  const l = readSpend(file);
  if (!(l.cap_usd > 0)) throw new Error('agents/spend.json: cap_usd must be a positive number');
  const budget = Math.floor(runAllowance(l, perRun) * 100) / 100;
  if (budget < min)
    throw new Error(
      `Project API cap reached: $${spentUsd(l).toFixed(2)} of $${l.cap_usd} spent (agents/spend.json). No run started.`,
    );
  l.entries.push({ run_id: runId, date: new Date().toISOString().slice(0, 10), usd: budget, status: 'reserved', note: 'booked at its whole budget until it ends' });
  write(l, file);
  return budget;
}

/** Correct the run's entry to its real cost (never below what it reported). */
export function settleRun(runId: string, usd: number, note: string, file = SPEND_FILE): void {
  const l = readSpend(file);
  const e = l.entries.find((x) => x.run_id === runId);
  if (!e) return;
  e.usd = Math.round(usd * 10000) / 10000;
  e.status = 'final';
  e.note = note;
  write(l, file);
}
