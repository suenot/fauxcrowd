import test from 'node:test';
import assert from 'node:assert/strict';
import { signFlip, holm, switchesNeeded, compare, steadiness, median } from '../src/stats.mjs';

test('sign-flip test gives the exact chance of a one-sided run of switches', () => {
  assert.equal(signFlip([1, 1, 1, 1, 1, 1]), 2 / 64);
  assert.equal(signFlip([1, 1, 1, 1, 1]), 2 / 32);
  assert.equal(signFlip([1, -1]), 1);
  assert.equal(signFlip([0, 0, 0]), 1);
  assert.equal(signFlip([]), 1);
});
test('many visitors: the sampled probability is close to the exact one', () => {
  const d = Array.from({ length: 20 }, (_, i) => (i < 15 ? 1 : -1)); // binomial, two-sided: 0.0414
  assert.ok(Math.abs(signFlip(d) - 0.0414) < 0.006);
});
test('the number of switches needed matches the test itself', () => {
  for (const m of [1, 2, 3]) { const k = switchesNeeded(m); assert.ok(signFlip(Array(k).fill(1)) < 0.05 / m); assert.ok(signFlip(Array(k - 1).fill(1)) >= 0.05 / m); }
  assert.equal(switchesNeeded(1), 6);
});
test('Holm keeps the order and never goes above 1', () => { assert.deepEqual(holm([0.01, 0.04, 0.5]).map(x => +x.toFixed(3)), [0.03, 0.08, 0.5]); assert.deepEqual(holm([0.9, 0.8]), [1, 1]); });
test('repeats of one visitor do not count as new people', () => {
  const rows = []; for (let round = 1; round <= 50; round++) { rows.push({ visitor: 'a', variant: 'x', yes: 0, want: 10 }, { visitor: 'a', variant: 'y', yes: 1, want: 90 }); }
  const [c] = compare(rows, 'x', ['x', 'y']); assert.equal(c.people, 1); assert.equal(c.p, 1); assert.equal(c.real, false); assert.equal(c.diff, 1);
});
test('a clear switch of six visitors is called real, the other way round too', () => {
  const rows = [...'abcdef'].flatMap(v => [{ visitor: v, variant: 'x', yes: 1, want: 80 }, { visitor: v, variant: 'y', yes: 0, want: 20 }]);
  const [c] = compare(rows, 'x', ['x', 'y']); assert.equal(c.real, true); assert.equal(c.diff, -1); assert.equal(c.down, 6);
});
test('same crowd, same site: false alarms stay under five in a hundred', () => {
  let seed = 7, hit = 0; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 1000; i++) { const rows = []; for (let v = 0; v < 12; v++) { const lean = rnd(); for (const variant of ['x', 'y']) rows.push({ visitor: 'v' + v, variant, yes: rnd() < lean ? 1 : 0, want: 0 }); } hit += compare(rows, 'x', ['x', 'y'])[0].real; }
  assert.ok(hit <= 50, `${hit} of 1000`);
});
test('steadiness counts pairs of the same visitor on the same variant', () => {
  const r = (visitor, variant, decision, yes) => ({ visitor, variant, decision, yes });
  assert.deepEqual(steadiness([r('a', 'x', 'buy', 1), r('a', 'x', 'later', 0), r('a', 'y', 'buy', 1), r('b', 'x', 'leave', 0), r('b', 'x', 'later', 0)]), { pairs: 2, same: 0, sameYes: 1 });
  assert.equal(median([3, 1, 2, 10]), 2.5);
});
