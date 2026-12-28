/**
 * Settings for one run of the Historian pipeline. Everything comes from the environment
 * (never from files an agent can write) so that a run is reproducible from its log.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TierConfig } from '../../lib/agents/evidence.ts';

export const AGENTS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
export const REPO = join(AGENTS_DIR, '..');
export const DATA = join(REPO, 'data');
/** Full page texts by SHA-256 (gitignored; evidence keeps an excerpt and the hash). */
export const SNAPSHOTS = join(DATA, 'raw', 'snapshots');
export const RUNS = join(AGENTS_DIR, 'runs');

/** Every agent runs on this model (owner's default; change it here only). */
export const MODEL = process.env.AGENT_MODEL || 'claude-opus-5-5';

/** Hard cap for one run, in US dollars, across all agents (AGENT_RUN_BUDGET_USD, default 5). */
export function runBudgetUsd(): number {
  const v = Number(process.env.AGENT_RUN_BUDGET_USD ?? '5');
  if (!Number.isFinite(v) || v <= 0) throw new Error('AGENT_RUN_BUDGET_USD must be a positive number');
  return v;
}

/** At most this many records in one PR. */
export const MAX_RECORDS = 50;

export const tiers = JSON.parse(
  readFileSync(join(AGENTS_DIR, 'config', 'source-tiers.json'), 'utf8'),
) as TierConfig;

/**
 * Generic client name for outside services (privacy: no person or project details). Wikimedia
 * asks for a descriptive agent; this one names the software only.
 */
export const USER_AGENT = 'historian-pipeline/0.1 (research bot; +https://www.mediawiki.org/wiki/API:Etiquette)';
