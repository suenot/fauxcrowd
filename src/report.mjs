// Turns the journals into numbers and a report. Counting is done here, never by a language model.
import fs from 'node:fs';
import path from 'node:path';
import { loadRun, print } from './config.mjs';
import { words as lang } from './lang/index.mjs';
import { compare, mean, median, steadiness, switchesNeeded } from './stats.mjs';

const lines = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
export function states(run, sessions) {
  return sessions.map(s => {
    const log = lines(path.join(run, 'logs', s.id + '.jsonl')), last = log.at(-1);
    const state = !log.length ? 'waiting' : last.kind === 'finish' ? 'done' : 'inside';
    return { ...s, state, decided: log.findLast(e => e.kind === 'decide')?.decision ?? null, idle: last ? Math.round((Date.now() - Date.parse(last.at)) / 1000) : null, steps: log.filter(e => e.picture).length };
  });
}

export function collect(run, test, sessions) {
  const rows = [];
  for (const s of sessions) {
    const log = lines(path.join(run, 'logs', s.id + '.jsonl')), dec = log.filter(e => e.kind === 'decide'), last = dec.at(-1); if (!last) continue;
    let t = last.t; for (const d of dec.toReversed()) { if (d.decision !== last.decision) break; t = d.t; } // since when this decision has stood
    const reads = log.filter(e => e.kind === 'read'), ans = path.join(run, 'answers', s.id + '.json'), sec = {}; let prev = 0;
    for (const e of log) {
      if (e.picture) for (const t of new Set([...(e.sections ?? []), e.section])) if (t) sec[t] ??= { at: e.t, spent: 0, shift: null };
      if (e.kind === 'read') { if (e.section && sec[e.section]) { sec[e.section].spent += e.sec; sec[e.section].shift = (sec[e.section].shift ?? 0) + e.want - prev; } prev = e.want; }
    }
    rows.push({ id: s.id, visitor: s.visitor, variant: s.variant, round: s.round, device: s.device, decision: last.decision, why: last.why, yes: test.goal.success.includes(last.decision) ? 1 : 0, through: log.some(e => e.kind === 'reached'), t, want: reads.at(-1)?.want ?? null, words: reads.reduce((a, e) => a + e.words * test.reading[e.read], 0), screens: log.filter(e => e.picture).length, sections: sec, path: reads.map(e => [e.t, e.section, e.read, e.want, e.note]), finished: log.at(-1).kind === 'finish', answers: fs.existsSync(ans) ? JSON.parse(fs.readFileSync(ans, 'utf8')) : null });
  }
  return rows;
}

export function report(runDir) {
  const { run, test, sessions, prints, load, seed, made } = loadRun(runDir), W = lang(test.lang), L = W.report, { mm, num } = W;
  const rows = collect(run, test, sessions), V = Object.keys(test.variants), name = v => test.variants[v].name, of = v => rows.filter(r => r.variant === v), D = Object.keys(test.goal.decisions);
  const people = [...new Set(rows.map(r => r.visitor))], who = Object.fromEntries(test.visitors.map(v => [v.id, v])), cmp = compare(rows, test.baseline, V), steady = steadiness(rows), need = switchesNeeded(Math.max(1, V.length - 1));
  const discarded = fs.readdirSync(path.join(run, 'discarded')).filter(f => f.endsWith('.jsonl')).length, themesFile = path.join(run, 'themes.json'), themes = fs.existsSync(themesFile) ? JSON.parse(fs.readFileSync(themesFile, 'utf8')) : null;
  const o = [], row = c => '| ' + c.map(x => String(x).replaceAll('|', '/').replace(/\s*\n\s*/g, ' ')).join(' | ') + ' |', table = (h, b) => [row(h), row(h.map(() => '---')), ...b.map(row), ''].join('\n'), range = a => a.length ? `${mm(Math.min(...a))}-${mm(Math.max(...a))}` : L.none;

  o.push(`# ${test.title}`, '', L.head(rows.length, people.length), '');
  if (V.length < 2) o.push(L.one, ''); else for (const c of cmp) o.push(c.people < need ? L.blind(c.people, need) : c.real ? (c.diff > 0 ? L.more : L.fewer)(name(test.baseline), name(c.variant)) : L.same(name(test.baseline), name(c.variant)), '');
  const col = f => V.map(v => f(of(v), v));
  o.push(`## ${L.what}`, '', table([L.variant, ...V.map(v => name(v) + (v === test.baseline && V.length > 1 ? ` (${L.baseline})` : ''))], [
    [L.visits, ...col(r => r.length)], ...D.map(d => [test.goal.success.includes(d) ? `**${d}**` : d, ...col(r => r.filter(x => x.decision === d).length)]),
    ...(test.goal.reached.length ? [[L.through, ...col(r => r.filter(x => x.yes && x.through).length)]] : []),
    [L.time, ...col(r => { const t = r.filter(x => x.yes).map(x => x.t); return t.length ? mm(median(t)) : L.none; })], [L.range, ...col(r => range(r.filter(x => x.yes).map(x => x.t)))], [L.want, ...col(r => num(mean(r.map(x => x.want).filter(x => x !== null)), 0))],
  ]));
  o.push(D.map(d => `- **${d}**: ${test.goal.decisions[d]}`).join('\n'), '', `## ${L.real}`, '');
  for (const c of cmp) o.push(`- ${L.pair({ ...c, name: name(c.variant) })}`, `- ${L.wantPair(c)}`, `- ${L.timePair({ ...c, name: name(c.variant) })}`);
  o.push(`- ${L.steady(steady)}`); if (V.length > 1) o.push(`- ${L.needs(need, people.length)}`);
  const unfit = rows.filter(r => !who[r.visitor].fit); if (unfit.length) o.push(`- ${L.fit(unfit.filter(r => r.yes).length, unfit.length)}`);
  o.push('', `## ${L.people}`, '', table([L.visitor, ...V.map(name)], people.toSorted((a, b) => test.visitors.findIndex(v => v.id === a) - test.visitors.findIndex(v => v.id === b)).map(p => [who[p].name + (who[p].fit ? '' : ` (${L.notFor})`), ...V.map(v => of(v).filter(r => r.visitor === p).sort((a, b) => a.round - b.round).map(r => `${r.yes ? `**${r.decision}**` : r.decision} ${mm(r.t)}`).join(', ') || L.none)])));
  o.push(`## ${L.page}`, '', L.pageNote, '');
  for (const v of V) {
    const m = new Map(), rs = of(v); for (const r of rs) for (const [h, q] of Object.entries(r.sections)) { if (!m.has(h)) m.set(h, []); m.get(h).push(q); }
    const list = [...m].map(([h, a]) => ({ h, n: a.length, at: median(a.map(x => x.at)), spent: median(a.filter(x => x.shift !== null).map(x => x.spent)), shift: mean(a.map(x => x.shift).filter(x => x !== null)) })).filter(x => x.n > 1 || rs.length < 4).sort((a, b) => a.at - b.at);
    o.push(`### ${name(v)}`, '', table([L.section, L.seen, L.after, L.spent, L.shift], list.map(x => [x.h, `${x.n}/${rs.length}`, mm(x.at), Number.isFinite(x.spent) ? mm(x.spent) : L.none, Number.isFinite(x.shift) ? (x.shift > 0 ? '+' : '') + num(x.shift) : L.none])));
  }
  if (themes) o.push(`## ${L.themes}`, '', table([L.theme, ...V.map(name), L.persons], Object.entries(themes).map(([t, ids]) => { const hit = rows.filter(r => ids.includes(r.id)); return { c: [t, ...V.map(v => `${hit.filter(r => r.variant === v).length}/${of(v).length}`), new Set(hit.map(r => r.visitor)).size], n: hit.length }; }).sort((a, b) => b.n - a.n).map(x => x.c)));
  o.push(`## ${L.words}`, ''); for (const [k, title] of Object.entries(L.fields)) { o.push(`### ${title}`, ''); for (const v of V) for (const r of of(v)) { const a = r.answers?.[k]; if (a && a !== 'null') o.push(`- \`${r.id}\` ${name(v)}, ${who[r.visitor].name}: ${String(a).replace(/\s+/g, ' ')}`); } o.push(''); }
  o.push(`## ${L.how}`, '', L.howText(test.reading, Object.keys(load).length > 0), '', L.gaps(discarded, states(run, sessions).filter(s => s.state !== 'done').length), '');
  if (V.some(v => test.variants[v].dir && prints[v] !== print(test.variants[v].dir))) o.push(`**${L.changed}**`, '');
  o.push(`## ${L.limits}`, '', ...L.limit.map(x => `- ${x}`), '', `${L.made}: ${made.slice(0, 10)}, ${path.basename(run)}, ${L.seed} ${seed}.`, '');
  const results = { title: test.title, made, seed, baseline: test.baseline, visits: rows.length, visitors: people.length, discarded, compare: cmp, steady, switchesNeeded: need, rows };
  fs.writeFileSync(path.join(run, 'report.md'), o.join('\n')); fs.writeFileSync(path.join(run, 'results.json'), JSON.stringify(results, null, 1)); return results;
}
