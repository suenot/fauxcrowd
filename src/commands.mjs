// What Fauxcrowd can do. The command line (main.mjs) and the tools (mcp.mjs) both call this, each in its own voice:
// say(text), how(command, arguments): how to call another one, shown(path), brief(tab): the line that sends a visitor in, loud: may installers write to the screen, started(pid): a browser went into the background.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadTest, loadRun, Problem } from './config.mjs';
import { makeRun } from './plan.mjs';
import { switchesNeeded } from './stats.mjs';

export const HOME = fileURLToPath(new URL('..', import.meta.url)), VERSION = JSON.parse(fs.readFileSync(path.join(HOME, 'package.json'), 'utf8')).version;
const number = (a, k) => { if (a[k] === undefined) return undefined; const n = Number(a[k]); if (!Number.isInteger(n) || n < 1) throw new Problem(`${k} must be a whole number, 1 or more`); return n; };
function runOf(p, how) {
  if (!p) throw new Problem('Which run? Give its folder, or the folder of the test for the last one');
  if (fs.existsSync(path.join(p, 'plan.json'))) return path.resolve(p);
  const root = path.join(p, 'runs'), all = fs.existsSync(root) ? fs.readdirSync(root).filter(x => fs.existsSync(path.join(root, x, 'plan.json'))).sort((a, b) => parseInt(a, 10) - parseInt(b, 10)) : [];
  if (!all.length) throw new Problem(`No runs in ${p}. Make one first: ${how('plan', p)}`); return path.resolve(root, all.at(-1));
}
const some = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const wait = ms => new Promise(r => setTimeout(r, ms));
const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
const desk = run => { const f = path.join(run, 'desk.json'); if (!fs.existsSync(f)) return null; const d = JSON.parse(fs.readFileSync(f, 'utf8')); if (alive(d.pid)) return d; fs.rmSync(f); return null; };

export function commandsFor({ say, how, shown, brief, loud = false, cli = false, started = () => {} }) {
  const commands = {
    async doctor(a) {
      const { launch, prepare, installBrowser } = await import('./browser.mjs'); if (await prepare({ loud })) say('Playwright: fetched'); if (a.install) await installBrowser({ loud });
      const b = await launch(); say(`Browser: Chromium ${b.version()}, works`); await b.close(); if (!cli) return;
      const c = spawnSync('claude', ['--version'], { encoding: 'utf8' }); say(c.status === 0 ? `Claude Code: ${c.stdout.trim()}` : 'Claude Code: not found. "send" needs it; "next" works with any agent that can run a command and look at a picture');
    },
    async init(a) {
      const dir = a._[0]; if (!dir) throw new Problem(`Where to? ${how('init', '<folder>')}`); fs.mkdirSync(dir, { recursive: true });
      for (const f of ['test.json', 'visitors.json']) { const to = path.join(dir, f); if (fs.existsSync(to)) { say(`${to} is already there, left as it is`); continue; } fs.copyFileSync(path.join(HOME, 'src/template', f), to); say(`${to}: made`); }
      say(`Fill both in. Every field: ${path.join(HOME, 'docs/config.md')}`);
    },
    async check(a) {
      const t = loadTest(a._[0] ?? '.'), { check } = await import('./check.mjs'), r = await check(t);
      for (const [id, v] of Object.entries(r.variants)) {
        say(`\n${id}: ${v.name}`); for (const p of v.pages) say(`  ${p.path} on ${p.device}: ${p.status}, ${p.screens} screens, ${p.words} words\n    ${p.sections.join(' > ')}`);
        if (r.load[id]) say(`  loads in ${Object.entries(r.load[id]).map(([k, x]) => `${x} s (${k})`).join(', ')}`);
        if (Object.keys(v.blocked).length) say(`  cut off: ${Object.entries(v.blocked).map(([k, n]) => `${k} x${n}`).join(', ')}\n    if the page needs one of these to look right, add its host to "allow"`);
        if (Object.keys(v.sent).length) say(`  sends while loading: ${Object.keys(v.sent).join(', ')}\n    these get a made-up answer; if the page needs a real one, describe it in "replies"`);
        if (v.errors.length) say(`  errors: ${v.errors.slice(0, 5).join(' | ')}`);
      }
      say(`\nLook at the first screens and compare the texts in ${path.join(t.dir, 'check')}: the variants should differ only in what you test.`);
    },
    async plan(a) {
      const dir = a._[0] ?? '.', t = loadTest(dir), raw = { test: JSON.parse(fs.readFileSync(path.join(t.dir, 'test.json'), 'utf8')), visitors: JSON.parse(fs.readFileSync(path.join(t.dir, 'visitors.json'), 'utf8')) };
      const only = typeof a.only === 'string' ? a.only.split(',') : undefined; for (const x of only ?? []) if (!t.visitors.some(v => v.id === x)) throw new Problem(`There is no visitor "${x}"`);
      const { run, sessions } = makeRun(t, raw, { repeats: number(a, 'repeats'), seed: number(a, 'seed'), only }), people = new Set(sessions.map(s => s.visitor)).size, v = Object.keys(t.variants).length, k = switchesNeeded(Math.max(1, v - 1));
      say(`${shown(run)}: ${some(sessions.length, 'visit')}, ${some(people, 'visitor')}, ${some(v, 'variant')}`);
      if (v > 1) say(people < k ? `This run cannot show a difference: at least ${k} visitors must switch the same way, and there are ${people}. Add visitors.` : `To be called more than chance, at least ${k} of ${people} visitors must switch the same way and none the other way.`);
      if (!sessions.some(s => s.round > 1)) say('No repeats: the report will not be able to say how much of the result is chance.');
      if (!t.visitors.some(x => !x.fit)) say('Every visitor fits the offer. Add one or two for whom it is wrong: if they say yes too, the crowd is too agreeable.');
    },
    async open(a) {
      const run = runOf(a._[0], how); loadRun(run); if (desk(run)) return say('Already open');
      if (a.here) { const { openDesk } = await import('./desk.mjs'); const d = await openDesk(run, { quiet: false }); const end = async () => { await d.close(); process.exit(0); }; process.on('SIGTERM', end); process.on('SIGINT', end); say('Open'); return; }
      const log = fs.openSync(path.join(run, 'desk.log'), 'a'), p = spawn(process.execPath, [path.join(HOME, 'cli/fauxcrowd'), 'open', run, '--here'], { detached: true, stdio: ['ignore', log, log] }); p.unref(); let code = null; started(p); p.on('exit', c => { code = c; });
      for (let i = 0; i < 300; i++) { await wait(100); if (desk(run)) return say('Open. The visitors can come in'); if (code !== null) break; }
      throw new Problem(`The browser did not open:\n${fs.readFileSync(path.join(run, 'desk.log'), 'utf8').slice(-800)}`);
    },
    async close(a) { const run = runOf(a._[0], how), d = desk(run); if (!d) return say('Already closed'); process.kill(d.pid, 'SIGTERM'); for (let i = 0; i < 50 && desk(run); i++) await wait(100); say('Closed'); },
    async send(a) {
      const run = runOf(a._[0], how), r = loadRun(run), mine = !desk(run); if (mine) await commands.open({ _: [run] }); const { sendVisitors } = await import('./run.mjs');
      try { const u = await sendVisitors(r, { model: typeof a.model === 'string' ? a.model : undefined, parallel: number(a, 'parallel'), limit: number(a, 'limit'), minutes: number(a, 'minutes'), say }); const sum = k => u.reduce((x, y) => x + (y[k] ?? 0), 0); say(`${u.length} visitors. Tokens: ${sum('input')} in, ${sum('cached')} from cache, ${sum('output')} out${sum('usd') ? `, about $${sum('usd').toFixed(2)} at API prices` : ''}`); } finally { if (mine) await commands.close({ _: [run] }); }
    },
    async next(a) {
      const run = runOf(a._[0], how), { sessions, test } = loadRun(run), { states } = await import('./report.mjs'); if (!desk(run)) throw new Problem(`Open the browser first: ${how('open', a._[0])}`);
      const list = states(run, sessions).filter(s => s.state === 'waiting').slice(0, Number(a._[1]) || test.parallel); if (!list.length) return say('Nobody is waiting');
      for (const s of list) say(brief(s.id));
    },
    async status(a) {
      const run = runOf(a._[0], how), { sessions } = loadRun(run), { states } = await import('./report.mjs'), all = states(run, sessions), n = k => all.filter(s => s.state === k).length;
      say(`${n('done')} done, ${n('inside')} inside, ${n('waiting')} waiting, of ${all.length}. Browser: ${desk(run) ? 'open' : 'closed'}`);
      for (const s of all.filter(s => s.state === 'inside')) say(`  ${s.id}: ${s.steps} screens, last move ${s.idle} s ago${s.decided ? ', has decided' : ''}${s.idle > 420 ? '. Silent for long: if its agent is gone, discard it' : ''}`);
    },
    async discard(a) {
      const run = runOf(a._[0], how), id = a._[1], why = a._.slice(2).join(' '); if (!id || !why) throw new Problem(`${how('discard', '<run> <tab> why')}. The reason stays in the run: a visit is thrown away because it broke, never because of what it decided`);
      const f = path.join(run, 'logs', id + '.jsonl'); if (!loadRun(run).sessions.some(s => s.id === id) || !fs.existsSync(f)) throw new Problem(`There is no visit ${id} to discard`);
      const n = fs.readdirSync(path.join(run, 'discarded')).length + 1; fs.appendFileSync(f, JSON.stringify({ kind: 'discarded', why, at: new Date().toISOString() }) + '\n'); fs.renameSync(f, path.join(run, 'discarded', `${id}-${n}.jsonl`)); fs.rmSync(path.join(run, 'answers', id + '.json'), { force: true });
      if (desk(run)) { const { ask } = await import('./tabs.mjs'); await ask(id, 'forget').catch(() => {}); } say(`${id} is waiting again`);
    },
    async report(a) {
      const run = runOf(a._[0], how), { report } = await import('./report.mjs');
      if (a.themes) {
        const known = new Set(loadRun(run).sessions.map(s => s.id)), wrong = Object.entries(a.themes).flatMap(([t, ids]) => Array.isArray(ids) ? ids.filter(id => !known.has(id)) : [t]);
        if (wrong.length) throw new Problem(`themes: each theme needs a list of tabs of this run. Not one: ${wrong.join(', ')}`);
        fs.writeFileSync(path.join(run, 'themes.json'), JSON.stringify(a.themes, null, 2) + '\n');
      }
      const r = report(run); say(fs.readFileSync(path.join(run, 'report.md'), 'utf8').split('\n## ').slice(0, 3).join('\n## ')); say(`\nAll of it, ${r.visits} visits: ${shown(path.join(run, 'report.md'))}`); },
  };
  return commands;
}
