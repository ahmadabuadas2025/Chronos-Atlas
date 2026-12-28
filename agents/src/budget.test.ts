import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Budget, RESERVE, reserveFor } from './budget.ts';

test('a call never gets more than its share, the stage cap or the reserve', () => {
  const b = new Budget(5); // $4.50 spendable
  assert.ok(Math.abs(b.allowance(0.12) - 0.54) < 1e-9);
  b.phase(0.6);
  b.book('x', 2.6, 3);
  assert.ok(Math.abs(b.allowance(0.12) - 0.1) < 1e-9);
  b.phase(1);
  assert.ok(Math.abs(b.allowance(1) - (b.spendable - 2.6)) < 1e-9); // $4.50 spendable: $0.50 reserve
  const small = new Budget(3.1);
  assert.ok(Math.abs(small.spendable - 2.6) < 1e-9); // reserve: $0.50, more than 8%
});

test('a worst-case run (every call one turn over, some crashing) stays within the total', () => {
  for (const total of [0.8, 1, 3.1, 5, 20]) {
    const b = new Budget(total);
    const turn = reserveFor(total) * 0.9; // one late turn, just under the reserve
    let calls = 0;
    const call = (share: number) => {
      const a = b.allowance(share);
      if (a < 0.05) return false;
      calls++;
      b.book('agent', calls % 4 === 0 ? a : Math.min(a + turn, b.spendable - b.used + turn), a);
      return true;
    };
    call(0.08); // roster
    b.phase(0.6);
    while (call(0.12));
    b.phase(0.85);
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
  b.phase(0.85);
  assert.ok(b.canSpend(0.1));
});

test('a small run splits each stage over its calls', () => {
  const b = new Budget(1.75); // reserve: a quarter of the run
  b.book('roster', 0.23, 0.25);
  b.phase(0.6);
  const share = b.splitShare(1, 0.12); // one research batch gets the whole stage
  assert.ok(Math.abs(b.allowance(share) - (b.spendable * 0.6 - 0.23)) < 1e-9);
  assert.ok(Math.abs(new Budget(0.8).spendable - 0.6) < 1e-9);
});

test('crashed calls are booked at their allowance, so they still count', () => {
  const b = new Budget(5);
  b.book('crash', 0.4, 0.4, 'agent failed');
  assert.equal(b.used, 0.4);
  assert.match(b.log[0]!.note, /agent failed/);
});
