// Who sees what, in which order. Session ids say nothing about the variant.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { print } from './config.mjs';

export function random(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(list, rnd) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function makeSessions(test, { repeats, only, seed }) {
  const rnd = random(seed), out = [], used = new Set();
  const people = only?.length ? test.visitors.filter(v => only.includes(v.id)) : test.visitors;
  const times = v => repeats ?? v.repeats ?? test.repeats;
  const id = () => { for (;;) { const s = 'bdfghkmnprtwxz'[Math.floor(rnd() * 14)] + String(Math.floor(rnd() * 900) + 100); if (!used.has(s)) { used.add(s); return s; } } };
  for (let round = 1; round <= Math.max(...people.map(times)); round++) {
    const wave = [];
    for (const v of people) if (times(v) >= round) for (const variant of Object.keys(test.variants)) wave.push({ visitor: v.id, variant, round, device: v.device, path: v.path });
    for (const s of shuffle(wave, rnd)) out.push({ id: id(), ...s }); // every round is mixed on its own, so no variant gets all the early slots
  }
  return out;
}

export function makeRun(test, raw, opt = {}) {
  const seed = opt.seed ?? crypto.randomInt(2 ** 31);
  const sessions = makeSessions(test, { ...opt, seed });
  const root = path.join(test.dir, 'runs'); fs.mkdirSync(root, { recursive: true });
  const n = Math.max(0, ...fs.readdirSync(root).map(x => parseInt(x, 10) || 0)) + 1;
  const run = path.join(root, String(n).padStart(2, '0'));
  for (const d of ['logs', 'answers', 'discarded']) fs.mkdirSync(path.join(run, d), { recursive: true });
  const prints = Object.fromEntries(Object.entries(test.variants).filter(([, v]) => v.dir).map(([k, v]) => [k, print(v.dir)]));
  fs.writeFileSync(path.join(run, 'plan.json'), JSON.stringify({ made: new Date().toISOString(), seed, test: raw.test, visitors: raw.visitors, prints, sessions }, null, 1));
  return { run, sessions, seed };
}
