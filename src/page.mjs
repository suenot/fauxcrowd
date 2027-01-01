// Functions that run inside the page. Each must stand alone: Playwright sends only its source.

// What is on the screen: words that can really be seen, which of them are new, the headings and the place on the page.
export function survey({ seen, lang }) {
  const w = innerWidth, h = innerHeight, known = new Set(seen), fresh = [], memo = new Map(); let words = 0;
  const opacity = e => { if (!e || e === document.documentElement) return 1; if (!memo.has(e)) memo.set(e, +getComputedStyle(e).opacity * opacity(e.parentElement)); return memo.get(e); };
  const solid = e => { const c = getComputedStyle(e); const m = /rgba?\(([^)]+)\)/.exec(c.backgroundColor); const p = m ? m[1].split(/[ ,/]+/).filter(Boolean) : []; return (p.length < 4 ? p.length === 3 : +p[3] > 0.5) || c.backgroundImage !== 'none' || /^(IMG|VIDEO)$/.test(e.tagName); };
  const covered = (x, y, own) => { let t = document.elementFromPoint(x, y); if (!t || t.contains(own) || own.contains(t) || getComputedStyle(own).pointerEvents === 'none') return false; for (; t && !t.contains(own); t = t.parentElement) if (solid(t)) return true; return false; };
  const hash = s => { let a = 5381; for (let i = 0; i < s.length; i++) a = ((a * 33) ^ s.charCodeAt(i)) >>> 0; return a; };
  const cut = new Intl.Segmenter(lang, { granularity: 'word' });
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), r = document.createRange();
  for (let n; (n = walk.nextNode());) {
    const p = n.parentElement; if (!p || !n.data.trim() || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION|TEXTAREA)$/.test(p.tagName)) continue;
    r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (b.width < 2 || b.bottom < 0 || b.top > h || b.right < 0 || b.left > w) continue;
    const cs = getComputedStyle(p); if (cs.visibility !== 'visible' || opacity(p) < 0.45) continue;
    const text = hash(n.data.trim());
    for (const s of cut.segment(n.data)) {
      if (!s.isWordLike) continue;
      r.setStart(n, s.index); r.setEnd(n, s.index + s.segment.length); const q = r.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2;
      if (q.width < 1 || x < 0 || x > w || y < 0 || y > h || covered(x, y, p)) continue;
      words++; const k = text + ':' + s.index; if (!known.has(k)) { known.add(k); fresh.push(k); }
    }
  }
  const heads = [...document.querySelectorAll('h1,h2,h3,[role=heading]')].map(e => ({ r: e.getBoundingClientRect(), t: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 80), e }))
    .filter(x => x.t && x.r.width > 2 && getComputedStyle(x.e).visibility === 'visible' && opacity(x.e) > 0.45).sort((a, b) => a.r.top - b.r.top);
  // A section runs from its heading to the next one. The screen belongs to the section that takes up most of it.
  const marks = heads.filter(x => /^H[12]$/.test(x.e.tagName) && x.r.right > 0 && x.r.left < w), parts = marks.map((m, i) => ({ t: m.t, top: m.r.top, share: (Math.min(h, marks[i + 1]?.r.top ?? h) - Math.max(0, i ? m.r.top : Math.min(0, m.r.top))) / h }));
  const sections = [...new Set(parts.filter(p => p.share > 0.3 || (p.share > 0.15 && p.top > 0 && p.top < h * 0.85)).map(p => p.t))], main = parts.reduce((a, p) => (p.share > (a?.share ?? 0) ? p : a), null);
  const box = window.__box?.isConnected ? window.__box : document.scrollingElement;
  return { fresh, words, y: Math.round(box.scrollTop), max: Math.max(0, box.scrollHeight - box.clientHeight), section: main?.t ?? null, sections, path: location.pathname + location.search + location.hash };
}

// A swipe: the scrollable thing under the finger moves, or the page if there is none.
export async function swipe({ screens, steps }) {
  const down = screens > 0, can = e => down ? e.scrollTop + e.clientHeight < e.scrollHeight - 2 : e.scrollTop > 2;
  let box = null;
  for (let e = document.elementFromPoint(innerWidth / 2, innerHeight * 0.6); e; e = e.parentElement) if (e !== document.body && e !== document.documentElement && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 4 && can(e)) { box = e; break; }
  box ??= document.scrollingElement; window.__box = box;
  const from = box.scrollTop, way = Math.round(Math.min(box.clientHeight, innerHeight) * 0.82 * screens);
  for (let i = 1; i <= steps; i++) { box.scrollTo({ top: from + way * i / steps, behavior: 'instant' }); await new Promise(r => setTimeout(r, 28)); }
  return box.scrollTop !== from;
}

const TAPPABLE = 'a,button,label,summary,input,textarea,select,[role=button],[role=link],[role=tab],[role=checkbox],[role=radio],[onclick],h2,h3,h4';
export function find({ text, sel, fields }) {
  const clean = z => (z ?? '').toLowerCase().replace(/\s+/g, ' ').trim(), t = clean(text); let best = null;
  const label = e => clean(e.innerText) || clean(e.getAttribute('aria-label')) || clean(e.placeholder) || clean(e.value) || clean(e.title) || clean(e.querySelector?.('img')?.alt);
  const all = e => fields ? [...(e.labels ?? [])].map(l => clean(l.innerText)).concat(clean(e.placeholder), clean(e.getAttribute('aria-label')), clean(e.name)).join(' ') : label(e);
  for (const e of document.querySelectorAll(sel)) {
    const r = e.getBoundingClientRect(); if (r.width < 3 || r.height < 3 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
    const cs = getComputedStyle(e); if (cs.visibility !== 'visible' || +cs.opacity < 0.2) continue;
    const q = all(e); if (!q.includes(t)) continue;
    const x = Math.min(innerWidth - 2, Math.max(1, r.left + r.width / 2)), y = Math.min(innerHeight - 2, Math.max(1, Math.max(r.top, 0) + Math.min(r.height / 2, 40)));
    const o = document.elementFromPoint(x, y); if (!o || !(e.contains(o) || o.contains(e))) continue;
    const score = q.length + (/^(A|BUTTON|INPUT|SUMMARY|SELECT|TEXTAREA)$/.test(e.tagName) ? 0 : 500); if (!best || score < best.score) best = { score, x, y };
  }
  return best;
}
find.tappable = TAPPABLE; find.fields = 'input:not([type=hidden]),textarea,select,[contenteditable=true]';

export function whatIs([x, y]) {
  const e = document.elementFromPoint(x, y), c = e?.closest('a,button,label,summary,input,textarea,select,[role=button]') ?? e; if (!c) return null;
  const list = c.tagName === 'SELECT' ? c : c.tagName === 'LABEL' && c.control?.tagName === 'SELECT' ? c.control : null;
  return { what: (c.innerText || c.getAttribute('aria-label') || c.placeholder || c.value || '').trim().replace(/\s+/g, ' ').slice(0, 80) || c.tagName.toLowerCase(), options: list ? [...list.options].map(o => o.text.trim()).filter(Boolean) : null, mail: /^(mailto|tel|sms):/.exec(c.getAttribute?.('href') ?? '') ? c.getAttribute('href').split('?')[0] : null };
}

export function choose(text) {
  const t = text.toLowerCase().trim();
  for (const s of document.querySelectorAll('select')) { const r = s.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) continue; const o = [...s.options].find(o => o.text.toLowerCase().includes(t)); if (o) { s.value = o.value; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); return o.text.trim(); } }
  return null;
}

// motion: "stepped". Pages with heavy 3D choke a machine without a graphics card when several visitors are in.
// Animation frames are then handed out only when a visitor looks; the page clock still moves on.
export const STEPPED = `(() => { const real = requestAnimationFrame.bind(window), q = new Map(); let id = 1, stamp = 0;
  Object.defineProperty(window, 'devicePixelRatio', { get: () => 1 });
  window.requestAnimationFrame = f => { q.set(id, f); return id++; }; window.cancelAnimationFrame = i => { q.delete(i); };
  window.__frames = n => new Promise(done => { const t0 = performance.now(); const go = () => { if (n-- <= 0 || performance.now() - t0 > 14000) return done(); stamp = Math.max(stamp + 50, performance.now()); const now = [...q]; q.clear(); if (!now.length && n > 2) n = 2; for (const [, f] of now) { try { f(stamp); } catch (e) { console.error(e); } } real(go); }; go(); });
})()`;
