// The front desk: one browser, one closed tab per visitor, a journal of everything they did.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { launch } from './browser.mjs';
import { isolate, lock } from './site.mjs';
import { survey, swipe, find, whatIs, choose, STEPPED } from './page.mjs';
import { loadRun, print, Problem } from './config.mjs';
import { VISIT_HOME, tabFile } from './tabs.mjs';
import { words as lang } from './lang/index.mjs';

const ANSWERS = ['offer', 'price', 'decided_where', 'tipped', 'lost', 'missing', 'annoyed', 'liked'];
const wait = ms => new Promise(r => setTimeout(r, ms));

export async function openDesk(runDir, { quiet = true } = {}) {
  const { run, test, sessions, prints, load } = loadRun(runDir), L = lang(test.lang).visit, mm = lang(test.lang).mm, R = test.reading, g = test.goal;
  for (const [k, v] of Object.entries(test.variants)) if (v.dir && prints[k] !== print(v.dir)) throw new Problem(`The files of variant "${k}" changed after this run was planned. Plan a new run: visits to different versions must not be mixed.`);
  const browser = await launch([...(test.browserArgs ?? []), ...lock(test)]), open = new Map(), shots = path.join(VISIT_HOME, 'pictures'), people = Object.fromEntries(test.visitors.map(v => [v.id, v]));
  const journal = id => path.join(run, 'logs', id + '.jsonl');
  const bad = text => { const e = new Error(text); e.visitor = true; return e; };

  async function settle(s, first) {
    if (first) {
      await s.page.waitForLoadState('load', { timeout: 30000 }).catch(() => {});
      await s.page.evaluate(() => Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 3000))])).catch(() => {});
      if (test.ready) await s.page.waitForFunction(test.ready, null, { timeout: 15000 }).catch(() => s.log({ kind: 'trouble', what: 'not ready in 15 s' }));
      await wait(500);
    }
    await wait(300); await s.page.evaluate(n => window.__frames?.(n), first ? 4 : 9).catch(() => {});
    if (test.motion === 'stepped') await wait(150);
  }
  async function look(s, kind, say = [], more = {}) {
    const w = await s.page.evaluate(survey, { seen: [...s.seen], lang: test.locale });
    const n = String(++s.n).padStart(2, '0') + '.jpg', f = path.join(shots, s.id, n);
    await s.page.screenshot({ path: f, type: 'jpeg', quality: 75, scale: s.dpr > 1 ? 'device' : 'css', timeout: 60000 });
    for (const k of w.fresh) s.seen.add(k);
    s.last = { ...w, fresh: w.fresh.length }; s.time += R.screen; s.log({ kind, ...more, ...s.last, picture: n }); reached(s, { path: w.path });
    return [L.picture(f), L.address(new URL(test.address).host + w.path), L.scrolled(w.max ? Math.round(100 * w.y / w.max) : 100), L.clock(s.time, s.v.minutes), ...say, ...(s.time > s.v.minutes * 90 ? [L.late] : [])].filter(Boolean).join('\n');
  }
  function account(s, a) { // how the visitor read the screen they have just been looking at
    if (!['full', 'skim', 'glance'].includes(a.read)) throw bad(L.needRead);
    for (const [k, max] of [['stay', 10], ['want', 100]]) if (a[k] === undefined || !(+a[k] >= 0 && +a[k] <= max)) throw bad(L.needNumber(k, max));
    const l = s.last, sec = l ? l.fresh * R[a.read] / R.wpm * 60 : 0; s.time += sec; s.last = null;
    s.log({ kind: 'read', read: a.read, words: l?.fresh ?? 0, sec: +sec.toFixed(1), stay: +a.stay, want: +a.want, note: a.note ?? '', section: l?.section ?? null, path: l?.path ?? null });
  }
  function reached(s, e) {
    if (s.reached) return;
    const hit = g.reached.some(r => (r.submit && e.submit && e.submit === r.submit) || (r.path && e.path && e.path.split(/[?#]/)[0].replace(/(.)\/$/, '$1') === r.path) || (r.outside && e.outside?.includes(r.outside)));
    if (hit) { s.reached = true; s.log({ kind: 'reached', by: e }); }
  }
  const loadOf = s => test.variants[s.variant].load ?? load[s.variant]?.[s.device] ?? 0;

  async function afterAction(s, kind, say, more, from, out0) {
    await wait(500);
    if (s.popup) { const u = s.popup; s.popup = null; await s.page.goto(u, { waitUntil: 'load' }).catch(() => {}); } // a link of this site that asked for a new tab
    await s.page.waitForLoadState('load', { timeout: 30000 }).catch(() => {});
    if (s.out.length > out0) { const u = s.out.at(-1), known = test.outside.find(o => u.includes(o.match)); say.push(known?.say ?? L.outside(new URL(u).host)); s.time += R.outside; }
    if (s.page.url().split('#')[0] !== from.split('#')[0]) { const sec = loadOf(s); s.time += sec; await settle(s, true); say.push(L.newPage(sec)); }
    else { let y = -1; for (let i = 0; i < 15; i++) { const q = await s.page.evaluate(() => scrollY).catch(() => 0); if (q === y) break; y = q; await wait(150); } await settle(s); }
    return look(s, kind, say, more);
  }
  async function press(s, x, y) { if (s.phone) await s.page.touchscreen.tap(x, y); else await s.page.mouse.click(x, y); }

  const act = {
    async start(s) {
      fs.mkdirSync(path.join(shots, s.id), { recursive: true });
      const { viewport, ...dev } = test.devices[s.device];
      s.ctx = await browser.newContext({ ...dev, viewport, locale: test.locale, timezoneId: test.timezone, serviceWorkers: 'block', acceptDownloads: false });
      s.vp = viewport; s.dpr = dev.deviceScaleFactor ?? 1; s.phone = !!dev.hasTouch;
      if (test.motion === 'stepped') await s.ctx.addInitScript(STEPPED);
      await isolate(s.ctx, test, s.variant, s);
      s.page = await s.ctx.newPage(); s.page.on('dialog', d => d.dismiss().catch(() => {}));
      s.ctx.on('page', async p => { if (p === s.page) return; await p.waitForURL(/^https?:/, { timeout: 1500, waitUntil: 'commit' }).catch(() => {}); const u = p.url(); if (u.startsWith(test.address)) s.popup = u; await p.close().catch(() => {}); });
      s.loading = true; await s.page.goto(test.address + s.path, { waitUntil: 'load', timeout: 60000 }); await settle(s, true); s.loading = false;
      const sec = loadOf(s); s.time += sec;
      return look(s, 'land', [L.opened(sec)]);
    },
    async look(s) { await settle(s); return look(s, 'look'); },
    async scroll(s, a) {
      account(s, a); const k = Math.max(-12, Math.min(12, +a._[0] || 1));
      const moved = await s.page.evaluate(swipe, { screens: k, steps: Math.max(8, Math.round(Math.abs(k) * 8)) }); let went = moved;
      if (!moved) { const before = await s.page.evaluate(() => scrollY); await s.page.mouse.move(s.vp.width / 2, s.vp.height * 0.6); await s.page.mouse.wheel(0, s.vp.height * 0.82 * k).catch(() => {}); await wait(400); went = before !== await s.page.evaluate(() => scrollY); }
      s.time += Math.max(1, Math.abs(k)) * R.swipe; await settle(s);
      return look(s, 'scroll', went ? [] : [L.noScroll], { k });
    },
    async tap(s, a) {
      account(s, a); const from = s.page.url(), out0 = s.out.length; let x, y;
      if (a._.length === 2 && a._.every(z => /^\d+(\.\d+)?$/.test(z))) { x = +a._[0] / s.dpr; y = +a._[1] / s.dpr; if (x > s.vp.width || y > s.vp.height) throw bad(L.offPicture); }
      else { const p = await s.page.evaluate(find, { text: a._.join(' '), sel: find.tappable }); if (!p) throw bad(L.nothingThere(a._.join(' '))); ({ x, y } = p); }
      const w = await s.page.evaluate(whatIs, [x, y]), say = [L.tapped(w?.what)]; s.time += R.tap;
      if (w?.options) { say.push(L.options(w.options)); return look(s, 'tap', say, { what: w.what }); }
      if (w?.mail) { s.log({ kind: 'outside', url: w.mail }); reached(s, { outside: w.mail }); say.push(L.mail(w.mail)); s.time += R.outside; return look(s, 'tap', say, { what: w.what }); }
      await press(s, x, y); return afterAction(s, 'tap', say, { what: w?.what ?? null }, from, out0);
    },
    async type(s, a) {
      account(s, a); const text = a._.join(' ');
      if (a.into) { const p = await s.page.evaluate(find, { text: a.into, sel: find.fields, fields: true }); if (!p) throw bad(L.nothingThere(a.into)); await press(s, p.x, p.y); s.time += R.tap; }
      s.typed.push(text); await s.page.keyboard.type(text, { delay: 8 }); s.time += text.length * R.key; await settle(s);
      return look(s, 'type', [], { chars: text.length, into: a.into ?? null });
    },
    async pick(s, a) { account(s, a); const o = await s.page.evaluate(choose, a._.join(' ')); if (!o) throw bad(L.noList); s.time += R.tap; await settle(s); return look(s, 'pick', [L.tapped(o)], { what: o }); },
    async key(s, a) { account(s, a); const from = s.page.url(), out0 = s.out.length; await s.page.keyboard.press(a._[0] ?? 'Enter'); s.time += R.key; return afterAction(s, 'key', [], { what: a._[0] }, from, out0); },
    async back(s, a) {
      account(s, a); const from = s.page.url(); await s.page.goBack({ waitUntil: 'load', timeout: 15000 }).catch(() => {}); if (s.page.url() === 'about:blank') await s.page.goForward().catch(() => {});
      s.time += R.tap; const same = s.page.url() === from; await settle(s, !same); return look(s, 'back', same ? [L.noBack] : []);
    },
    async decide(s, a) {
      const d = a._[0], why = a._.slice(1).join(' '); if (!g.decisions[d]) throw bad(L.decisionIs(Object.keys(g.decisions))); if (!why) throw bad(L.why);
      account(s, a); s.decided = d; s.log({ kind: 'decide', decision: d, why }); return L.noted(s.time, d);
    },
    async finish(s, a) {
      if (!s.decided) throw bad(L.decideFirst);
      let j; try { j = JSON.parse((a._.join(' ') || a.stdin || '').trim()); if (!j || typeof j !== 'object') throw new Error('not an object'); } catch (e) { throw bad(L.badAnswers(e.message)); }
      const gone = ANSWERS.filter(k => !(k in j)); if (gone.length) throw bad(L.missing(gone));
      fs.writeFileSync(path.join(run, 'answers', s.id + '.json'), JSON.stringify(j, null, 1)); s.log({ kind: 'finish' }); await s.ctx.close().catch(() => {}); open.delete(s.id); return L.done;
    },
  };

  function enter(id) {
    const d = sessions.find(x => x.id === id); if (!d) throw bad(L.unknown);
    const s = { ...d, v: people[d.visitor], words: L, n: 0, time: 0, last: null, seen: new Set(), typed: [], out: [], popup: null };
    s.log = o => {
      fs.appendFileSync(journal(id), JSON.stringify({ t: +s.time.toFixed(1), at: new Date().toISOString(), ...o }) + '\n');
      if (o.kind === 'outside') { s.out.push(o.url); reached(s, { outside: o.url }); } if (o.kind === 'submit' && !o.loading) reached(s, { submit: o.path });
    };
    return s;
  }
  async function handle({ id, cmd, args, stdin, via }) {
    const d = sessions.find(x => x.id === id); if (!d) throw bad(L.unknown);
    if (cmd === 'hello') return lang(test.lang).brief({ id, v: people[d.visitor], goal: g, decisions: g.decisions, phone: !!test.devices[d.device].hasTouch, tool: via === 'tool' });
    if (cmd === 'forget') { const s = open.get(id); open.delete(id); await s?.ctx.close().catch(() => {}); return ''; } // after: fauxcrowd discard
    if (!act[cmd]) throw bad(L.commands(['hello', ...Object.keys(act)]));
    const a = { _: [], stdin }; for (let i = 0; i < args.length; i++) { const m = /^--(read|stay|want|note|into)(?:=(.*))?$/s.exec(args[i]); if (m) a[m[1]] = m[2] ?? args[++i]; else a._.push(args[i]); }
    let s = open.get(id);
    if (cmd === 'start') {
      if (s) throw bad(L.isOpen); if (fs.existsSync(journal(id))) throw bad(L.closed);
      s = enter(id); open.set(id, s); s.busy = true;
      try { return await act.start(s); } catch (e) { open.delete(id); await s.ctx?.close().catch(() => {}); fs.rmSync(journal(id), { force: true }); throw e; } finally { s.busy = false; }
    }
    if (!s) throw bad(fs.existsSync(journal(id)) ? L.closed : L.notOpen); if (s.busy) throw bad(L.busy);
    if (s.n >= test.maxSteps && !['decide', 'finish'].includes(cmd)) throw bad(L.steps);
    s.busy = true; try { return await act[cmd](s, a); } finally { s.busy = false; }
  }

  const token = crypto.randomBytes(16).toString('hex');
  const server = http.createServer(async (q, r) => {
    r.setHeader('content-type', 'text/plain; charset=utf-8');
    if (q.headers['x-visit'] !== token) { r.statusCode = 403; return r.end('no'); } // only the visit command knows the token
    let b = ''; for await (const c of q) b += c;
    try { r.end(await handle(JSON.parse(b))); } catch (e) { if (!e.visitor) { if (!quiet) console.error(e); fs.appendFileSync(path.join(run, 'trouble.log'), `${new Date().toISOString()} ${e.stack}\n`); } r.end(L.bad(e.message.split('\n')[0])); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const port = server.address().port;
  fs.mkdirSync(path.join(VISIT_HOME, 'tabs'), { recursive: true, mode: 0o700 });
  for (const s of sessions) fs.writeFileSync(tabFile(s.id), JSON.stringify({ port, token }), { mode: 0o600 });
  fs.writeFileSync(path.join(run, 'desk.json'), JSON.stringify({ pid: process.pid, port }));
  let closing; const close = () => closing ??= (async () => { server.close(); server.closeAllConnections?.(); await browser.close().catch(() => {}); for (const s of sessions) fs.rmSync(tabFile(s.id), { force: true }); fs.rmSync(path.join(run, 'desk.json'), { force: true }); })();
  return { port, token, close, handle, run, browser };
}
