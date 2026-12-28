import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { readSpend, reserveRun, settleRun, spentUsd } from './spend.ts';

const ledger = (entries: { usd: number }[]) => {
  const f = join(mkdtempSync(join(tmpdir(), 'spend-')), 'spend.json');
  writeFileSync(f, JSON.stringify({ cap_usd: 5, note: '', entries: entries.map((e, i) => ({ run_id: `r${i}`, date: 'd', status: 'final', note: '', ...e })) }));
  return f;
};

test('a run gets only what is left of the project cap and is booked before it starts', () => {
  const f = ledger([{ usd: 1.9 }]);
  assert.equal(reserveRun('new', 5, f), 3.1);
  assert.equal(spentUsd(readSpend(f)), 5);
  settleRun('new', 2.25, 'done', f);
  assert.equal(spentUsd(readSpend(f)), 4.15);
});

test('no run starts once the cap is (nearly) reached, and killed runs still count', () => {
  const f = ledger([{ usd: 1.9 }]);
  reserveRun('killed', 5, f); // never settled
  assert.throws(() => reserveRun('next', 5, f), /cap reached/);
  const g = ledger([{ usd: 4.6 }]);
  assert.throws(() => reserveRun('next', 5, g), /cap reached/);
});
