import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Budget, RESERVE } from './budget.ts';

test('a call never gets more than its share, the stage cap or the reserve', () => {
  const b = new Budget(5);
  assert.equal(b.allowance(0.12), 0.6);
  b.phase(0.6);
  b.book('x', 2.9, 3);
  assert.ok(Math.abs(b.allowance(0.12) - 0.1) < 1e-9);
  b.phase(1);
  assert.ok(Math.abs(b.allowance(1) - (5 * (1 - RESERVE) - 2.9)) < 1e-9);
});

test('a worst-case run (every call one turn over, some crashing) stays within the total', () => {
  for (const total of [1, 5, 20]) {
    const b = new Budget(total);
    const turn = total * 0.07; // one late turn: up to 7% of the run, under the 8% reserve
    let calls = 0;
    const call = (share: number) => {
      const a = b.allowance(share);
      if (a < 0.05) return false;
      calls++;
      b.book('agent', calls % 4 === 0 ? a : Math.min(a + turn, b.total * (1 - RESERVE) - b.used + turn), a);
      return true;
    };
    call(0.08); // roster
    b.phase(0.6);
    while (call(0.12));
    b.phase(0.8);
    while (call(0.1));
    b.phase(1);
    call(0.1);
    assert.ok(b.used <= total + 1e-9, `spent ${b.used} of ${total}`);
  }
});

test('the stage cap leaves money for later stages', () => {
  const b = new Budget(5);
  b.phase(0.6);
  while (b.canSpend(0.12)) b.book('research', b.allowance(0.12), b.allowance(0.12));
  assert.ok(b.used <= 3 + 1e-9);
  b.phase(0.8);
  assert.ok(b.canSpend(0.1));
});

test('crashed calls are booked at their allowance, so they still count', () => {
  const b = new Budget(5);
  b.book('crash', 0.4, 0.4, 'agent failed');
  assert.equal(b.used, 0.4);
  assert.match(b.log[0]!.note, /agent failed/);
});
