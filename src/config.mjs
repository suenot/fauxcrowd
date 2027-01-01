// Reads a test folder (test.json + visitors.json), fills in the defaults and refuses what cannot work.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export class Problem extends Error {}
const need = (ok, text) => { if (!ok) throw new Problem(text); };
const isId = s => typeof s === 'string' && /^[a-z0-9][a-z0-9_-]{0,39}$/i.test(s);
const readJson = f => {
  need(fs.existsSync(f), `No file ${f}`);
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Problem(`${f} is not valid JSON: ${e.message}`); }
};

export const READING = { // seconds, and words per minute; see docs/method.md
  wpm: 184, full: 1, skim: 0.3, glance: 0.05, screen: 1, swipe: 0.7, tap: 1.5, key: 0.28, outside: 2,
};
export const DEVICES = {
  phone: {
    viewport: { width: 390, height: 700 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  },
  desktop: { viewport: { width: 1440, height: 800 }, deviceScaleFactor: 1 },
};
const DECISIONS = {
  en: { ask: 'I would ask a person a question first and cannot decide without the answer', later: 'not now: I would put it off, think about it, maybe come back', leave: 'I am closing this, it is not for me' },
  ru: { ask: 'сначала напишу живому человеку с вопросом, без ответа не решу', later: 'не сейчас: отложу, подумаю, может быть вернусь', leave: 'закрываю, не мое' },
};

export function normalise(raw, people, dir) {
  const t = structuredClone(raw);
  need(t.title, 'test.json: "title" is missing');
  t.lang ??= 'en';
  need(DECISIONS[t.lang], `test.json: "lang" can be ${Object.keys(DECISIONS).join(' or ')}`);
  need(/^https:\/\/[^/]+$/.test(t.address ?? ''), 'test.json: "address" must be the address visitors see, like "https://shop.example", with no path');
  t.locale ??= t.lang === 'ru' ? 'ru-RU' : 'en-US';
  t.timezone ??= 'UTC';

  need(t.variants && Object.keys(t.variants).length >= 1, 'test.json: "variants" is missing');
  for (const [id, v] of Object.entries(t.variants)) {
    need(isId(id), `Variant id "${id}": use letters, digits, - and _`);
    v.name ??= id;
    need(!!v.dir !== !!v.url, `Variant "${id}" needs either "dir" (a folder with the built site) or "url" (a live or preview address)`);
    if (v.dir) {
      v.dir = path.resolve(dir, v.dir);
      need(fs.existsSync(v.dir) && fs.statSync(v.dir).isDirectory(), `Variant "${id}": no folder ${v.dir}`);
    } else need(/^https?:\/\/[^/]+\/?$/.test(v.url), `Variant "${id}": "url" must be an address with no path`);
  }
  t.baseline ??= Object.keys(t.variants)[0];
  need(t.variants[t.baseline], `"baseline" is "${t.baseline}", and there is no such variant`);

  const g = t.goal;
  need(g?.action, 'test.json: "goal.action" is missing. Say in one sentence what the visitor would do and what it costs them');
  need(g.id && isId(g.id), 'test.json: "goal.id" is missing. One word for the target action, like "subscribe"');
  need(!DECISIONS.en[g.id], `"goal.id" cannot be "${g.id}"`);
  g.want ??= g.action;
  g.decisions = { [g.id]: g.action, ...(g.decisions ?? {}), ...Object.fromEntries(Object.entries(DECISIONS[t.lang]).filter(([k]) => !g.decisions?.[k])) };
  for (const id of Object.keys(g.decisions)) need(isId(id), `Decision id "${id}": use letters, digits, - and _`);
  g.success = [].concat(g.success ?? g.id);
  for (const id of g.success) need(g.decisions[id], `"goal.success" names "${id}", and there is no such decision`);
  g.reached ??= [];
  for (const r of g.reached) need(['submit', 'path', 'outside'].some(k => typeof r[k] === 'string'), '"goal.reached": each rule needs "submit", "path" or "outside"');

  t.replies ??= []; t.outside ??= []; t.allow ??= []; t.allowTyped ??= [];
  t.repeats ??= 1; t.parallel ??= 3; t.maxSteps ??= 60;
  need(Number.isInteger(t.repeats) && t.repeats >= 1, '"repeats" must be 1 or more');
  need(Number.isInteger(t.parallel) && t.parallel >= 1 && t.parallel <= 12, '"parallel" must be from 1 to 12');
  t.motion ??= 'live';
  need(['live', 'stepped'].includes(t.motion), '"motion" can be "live" or "stepped"');
  t.reading = { ...READING, ...(t.reading ?? {}) };
  t.devices = { ...DEVICES, ...(t.devices ?? {}) };

  need(Array.isArray(people) && people.length, 'visitors.json must be a list with at least one visitor');
  const seen = new Set();
  const visitors = people.map((p, i) => {
    need(isId(p.id), `Visitor ${i + 1}: "id" is missing or has odd characters`);
    need(!seen.has(p.id), `Two visitors have the id "${p.id}"`); seen.add(p.id);
    for (const k of ['who', 'how']) need(p[k], `Visitor "${p.id}": "${k}" is missing`);
    const v = { name: p.id, device: 'phone', path: '/', minutes: 4, fit: true, ...p };
    need(t.devices[v.device], `Visitor "${p.id}": there is no device "${v.device}"`);
    need(typeof v.fit === 'boolean', `Visitor "${p.id}": "fit" must be true or false`);
    need(v.path.startsWith('/'), `Visitor "${p.id}": "path" must start with /`);
    return v;
  });
  return { ...t, dir, visitors };
}

export function loadTest(dir) {
  dir = path.resolve(dir);
  return normalise(readJson(path.join(dir, 'test.json')), readJson(path.join(dir, 'visitors.json')), dir);
}

// A run keeps its own copy of the test, so that a later edit cannot change what was measured.
export function loadRun(run) {
  run = path.resolve(run);
  const plan = readJson(path.join(run, 'plan.json')), dir = path.resolve(run, '../..');
  const test = normalise(plan.test, plan.visitors, dir);
  const loads = path.join(dir, 'check.json');
  return { run, test, sessions: plan.sessions, prints: plan.prints, made: plan.made, seed: plan.seed, load: fs.existsSync(loads) ? readJson(loads).load ?? {} : {} };
}

export function print(dir) { // fingerprint of a folder with a site
  const h = crypto.createHash('sha256');
  const walk = d => { for (const n of fs.readdirSync(d).sort()) { if (n === '.git' || n === 'node_modules') continue; const f = path.join(d, n), s = fs.statSync(f); if (s.isDirectory()) walk(f); else h.update(path.relative(dir, f)).update('\0').update(fs.readFileSync(f)); } };
  walk(dir);
  return h.digest('hex').slice(0, 16);
}
