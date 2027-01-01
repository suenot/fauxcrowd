// Opens every variant the way the visitors will, before any of them comes: does it work, what is cut off, how fast is it.
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './browser.mjs';
import { isolate, lock } from './site.mjs';
import { STEPPED } from './page.mjs';
import { median } from './stats.mjs';
import { words } from './lang/index.mjs';

export async function check(test, { times = 3 } = {}) {
  const browser = await launch([...(test.browserArgs ?? []), ...lock(test)]), out = path.join(test.dir, 'check'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const places = [...new Set(test.visitors.map(v => v.device + ' ' + v.path))].map(x => x.split(' ')), res = { at: new Date().toISOString(), load: {}, variants: {} };
  try {
    for (const [id, v] of Object.entries(test.variants)) {
      const r = res.variants[id] = { name: v.name, blocked: {}, sent: {}, errors: [], pages: [] }, secs = {}; let text = '';
      for (const [device, p] of places) for (let i = 0; i < (v.url ? times : 1); i++) {
        const ctx = await browser.newContext({ ...test.devices[device], locale: test.locale, timezoneId: test.timezone, serviceWorkers: 'block' });
        if (test.motion === 'stepped') await ctx.addInitScript(STEPPED);
        await isolate(ctx, test, id, { typed: [], words: words(test.lang).visit, log: e => { if (e.kind === 'blocked') r.blocked[e.what] = (r.blocked[e.what] ?? 0) + 1; if (e.kind === 'submit') r.sent[`${e.method} ${e.path}`] = (r.sent[`${e.method} ${e.path}`] ?? 0) + 1; if (e.kind === 'trouble') r.errors.push(e.what); } });
        const page = await ctx.newPage(); page.on('pageerror', e => r.errors.push(e.message.split('\n')[0])); let status = null;
        try { status = (await page.goto(test.address + p, { waitUntil: 'load', timeout: 60000 }))?.status() ?? null; } catch (e) { r.errors.push(`${p}: ${e.message.split('\n')[0]}`); }
        await page.waitForTimeout(700);
        const seen = await page.evaluate(() => new Promise(done => { let last = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) last = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); setTimeout(() => done({ lcp: last / 1000, load: (performance.getEntriesByType('navigation')[0]?.loadEventEnd ?? 0) / 1000, heads: [...document.querySelectorAll('h1,h2')].map(e => e.textContent.trim().replace(/\s+/g, ' ')).filter(Boolean), text: document.body.innerText, tall: Math.round(document.documentElement.scrollHeight / innerHeight * 10) / 10 }), 100); })).catch(() => null);
        if (!seen) { await ctx.close(); continue; }
        (secs[device] ??= []).push(seen.lcp || seen.load);
        if (i === 0) {
          const name = `${id}-${device}${p === '/' ? '' : p.replace(/[^a-z0-9]+/gi, '-')}`; await page.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 70 }).catch(() => {});
          r.pages.push({ device, path: p, status, screens: seen.tall, words: seen.text.split(/\s+/).filter(Boolean).length, sections: seen.heads }); text += `\n\n===== ${p} (${device})\n\n${seen.text}`;
        }
        await ctx.close();
      }
      r.errors = [...new Set(r.errors)]; fs.writeFileSync(path.join(out, id + '.txt'), text.trim() + '\n');
      if (v.url) res.load[id] = Object.fromEntries(Object.entries(secs).map(([k, a]) => [k, +median(a).toFixed(2)]));
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(test.dir, 'check.json'), JSON.stringify(res, null, 1)); return res;
}
