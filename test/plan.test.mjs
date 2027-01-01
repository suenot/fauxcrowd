import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadTest, normalise, Problem } from '../src/config.mjs';
import { makeSessions } from '../src/plan.mjs';
import { words } from '../src/lang/index.mjs';
import { CLAUDE } from '../src/run.mjs';

const EXAMPLE = new URL('../examples/windowsill-post', import.meta.url).pathname;
const t = loadTest(EXAMPLE);

test('every visitor meets every variant equally often', () => {
  const s = makeSessions(t, { seed: 1 }), n = {}; for (const x of s) n[`${x.visitor} ${x.variant}`] = (n[`${x.visitor} ${x.variant}`] ?? 0) + 1;
  for (const v of t.visitors) for (const k of Object.keys(t.variants)) assert.equal(n[`${v.id} ${k}`], v.repeats ?? 1);
  assert.equal(new Set(s.map(x => x.id)).size, s.length);
});
test('the order is mixed, and the same seed gives the same plan', () => {
  assert.deepEqual(makeSessions(t, { seed: 5 }), makeSessions(t, { seed: 5 })); assert.notDeepEqual(makeSessions(t, { seed: 5 }), makeSessions(t, { seed: 6 }));
});
test('the brief is blind: no variant, no test, no name of the tool', () => {
  for (const lang of ['en', 'ru']) for (const v of t.visitors) {
    const b = words(lang).brief({ id: 'k101', v, goal: t.goal, decisions: t.goal.decisions, phone: true });
    for (const bad of [/fauxcrowd/i, /variant/i, /a\/b/i, /\btest/i, /вариант[а-я]* сайта/i, /тестир/i, /сравн/i, ...Object.entries(t.variants).flatMap(([, x]) => [new RegExp(x.name, 'i')])]) assert.ok(!bad.test(b), `${lang}: ${bad}`);
    assert.ok(b.includes(v.who) && b.includes('visit k101 start'));
  }
});
test('both languages have the same phrases', () => {
  const keys = o => Object.entries(o).flatMap(([k, v]) => v && typeof v === 'object' && !Array.isArray(v) ? keys(v).map(x => k + '.' + x) : [k + (Array.isArray(v) ? v.length : '')]).sort();
  assert.deepEqual(keys(words('ru')), keys(words('en')));
});
test('a visitor process gets two tools and none of the owner\'s settings', () => { const a = CLAUDE({ pictures: '/p' }); for (const x of ['--safe-mode', '--strict-mcp-config', 'Bash,Read', 'Bash(visit *)', 'Read(//p/**)']) assert.ok(a.includes(x), x); });
test('mistakes in the set-up are named', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fx-')); fs.mkdirSync(path.join(dir, 'a'));
  const ok = { title: 'x', address: 'https://a.example', goal: { id: 'buy', action: 'I buy' }, variants: { a: { dir: 'a' } } }, people = [{ id: 'p', who: 'w', how: 'h' }];
  assert.ok(normalise(ok, people, dir));
  for (const [change, who, said] of [[{ address: 'a.example' }, people, /address/], [{ goal: { action: 'I buy' } }, people, /goal\.id/], [{ variants: { a: { dir: 'b' } } }, people, /no folder/], [{ variants: { a: {} } }, people, /either/], [{ baseline: 'z' }, people, /baseline/], [{}, [], /at least one/], [{}, [...people, ...people], /Two visitors/], [{ lang: 'xx' }, people, /lang/]]) assert.throws(() => normalise({ ...ok, ...change }, who, dir), e => e instanceof Problem && said.test(e.message));
});
