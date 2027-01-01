// The unit is the visitor, not the session: repeats of one visitor are not new people.
import { random } from './plan.mjs';

export const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
export const median = a => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };

// Sign-flip test on paired differences. If the variants were the same, each difference could as well have had the other sign.
export function signFlip(diffs, draws = 20000) {
  const d = diffs.filter(x => Math.abs(x) > 1e-12), n = d.length;
  if (!n) return 1;
  const real = Math.abs(d.reduce((a, b) => a + b, 0)) - 1e-9;
  if (n <= 16) {
    let hit = 0; const all = 2 ** n;
    for (let m = 0; m < all; m++) { let s = 0; for (let i = 0; i < n; i++) s += (m >> i) & 1 ? d[i] : -d[i]; if (Math.abs(s) >= real) hit++; }
    return hit / all;
  }
  const rnd = random(20270101); let hit = 1;
  for (let k = 0; k < draws; k++) { let s = 0; for (const x of d) s += rnd() < 0.5 ? x : -x; if (Math.abs(s) >= real) hit++; }
  return hit / (draws + 1);
}

export function holm(ps) { // several variants against one baseline
  const order = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), out = []; let top = 0;
  order.forEach(([p, i], k) => { top = Math.max(top, Math.min(1, p * (ps.length - k))); out[i] = top; });
  return out;
}

// How many visitors must switch the same way, and none the other way, before the test can call it more than chance.
export function switchesNeeded(comparisons = 1, level = 0.05) { let k = 1; while (2 ** (1 - k) >= level / comparisons) k++; return k; }

export function wilson(x, n, z = 1.96) { if (!n) return [0, 1]; const p = x / n, d = 1 + z * z / n, c = p + z * z / (2 * n), h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [Math.max(0, (c - h) / d), Math.min(1, (c + h) / d)]; }

// rows: {visitor, variant, yes: 0|1, want: number|null, t: seconds to the decision, whatever it was}
export function compare(rows, baseline, variants) {
  const by = (variant, key) => { const m = new Map(); for (const r of rows) if (r.variant === variant && r[key] !== null && r[key] !== undefined) { if (!m.has(r.visitor)) m.set(r.visitor, []); m.get(r.visitor).push(+r[key]); } return m; };
  const pairs = (v, key) => { const a = by(baseline, key), b = by(v, key); return [...b.keys()].filter(k => a.has(k)).map(k => mean(b.get(k)) - mean(a.get(k))); };
  const others = variants.filter(v => v !== baseline);
  const res = others.map(v => { const d = pairs(v, 'yes'), w = pairs(v, 'want'), t = pairs(v, 't'); return { variant: v, people: d.length, up: d.filter(x => x > 0).length, down: d.filter(x => x < 0).length, diff: mean(d), p: signFlip(d), wantDiff: mean(w), wantP: signFlip(w), timeDiff: median(t), timeP: signFlip(t), sooner: t.filter(x => x < 0).length, later: t.filter(x => x > 0).length }; });
  const adj = holm(res.map(r => r.p));
  return res.map((r, i) => ({ ...r, pAdjusted: adj[i], real: adj[i] < 0.05 }));
}

// Same visitor, same variant, another time: how often does the decision come out the same?
export function steadiness(rows) {
  const m = new Map(); for (const r of rows) { const k = r.visitor + '|' + r.variant; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
  let pairs = 0, same = 0, sameYes = 0;
  for (const g of m.values()) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { pairs++; same += g[i].decision === g[j].decision; sameYes += g[i].yes === g[j].yes; }
  return { pairs, same, sameYes };
}
