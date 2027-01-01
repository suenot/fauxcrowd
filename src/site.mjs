// Shows one variant under the neutral address and lets nothing out: no form, no message, no analytics hit.
import fs from 'node:fs';
import path from 'node:path';

const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', json: 'application/json', webmanifest: 'application/manifest+json', xml: 'application/xml', txt: 'text/plain; charset=utf-8', mp4: 'video/mp4', webm: 'video/webm', glb: 'model/gltf-binary', wasm: 'application/wasm' };
const FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

export function fileOf(root, pathname) {
  let p; try { p = decodeURIComponent(pathname); } catch { return null; }
  const f = path.normalize(path.join(root, p)); if (f !== root && !f.startsWith(root + path.sep)) return null;
  for (const c of [f, f.replace(/[\\/]$/, '') + '.html', path.join(f, 'index.html')]) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  return null;
}
export const hostAllowed = (host, list) => [...FONTS, ...list].some(a => a === '*' || a === host || (a.startsWith('*.') && host.endsWith(a.slice(1))));
// A second lock under the first: the browser cannot even find a host that the test does not allow.
export const lock = test => test.allow.includes('*') ? [] : [`--host-resolver-rules=MAP * ~NOTFOUND${[...FONTS, ...test.allow].map(h => ` , EXCLUDE ${h}`).join('')}`];
const secret = v => String(v).replace(/^\$([A-Z0-9_]+)$/, (_, n) => process.env[n] ?? '');

// s: { typed: [], log(event) }. Events: submit, outside, blocked.
export async function isolate(ctx, test, variantId, s) {
  const variant = test.variants[variantId], here = new URL(test.address), live = variant.url ? new URL(variant.url) : null;
  const reply = (q, u) => {
    const r = test.replies.find(r => (r.method ?? 'POST') === q.method() && u.pathname === r.path) ?? null;
    if (r) return { status: r.status ?? 200, contentType: r.type ?? (r.json !== undefined ? 'application/json' : 'text/html; charset=utf-8'), body: r.json !== undefined ? JSON.stringify(r.json) : r.body ?? '' };
    if (q.isNavigationRequest()) return { status: 200, contentType: MIME.html, body: `<!doctype html><meta name=viewport content="width=device-width"><title>${s.words.sent}</title><p style="font:18px system-ui;margin:3rem 1.5rem">${s.words.sentPage}` };
    return { status: 200, contentType: 'application/json', body: '{"ok":true}' };
  };
  const main = q => { try { return q.frame().parentFrame() === null; } catch { return true; } };
  const typedIn = u => { let t; try { t = decodeURIComponent((u.pathname + u.search).replace(/\+/g, ' ')); } catch { t = u.search; } return s.typed.some(x => x.length > 3 && t.toLowerCase().includes(x.toLowerCase())); };

  await ctx.routeWebSocket(/.*/, ws => { s.log({ kind: 'blocked', what: 'socket ' + new URL(ws.url()).host }); ws.close(); });
  await ctx.route('**/*', async route => {
    const q = route.request(), u = new URL(q.url()), get = q.method() === 'GET' || q.method() === 'HEAD', home = u.host === here.host || u.host === live?.host;
    try {
      if (!home) {
        if (get && q.isNavigationRequest() && main(q)) { s.log({ kind: 'outside', url: u.href }); return await route.abort('aborted'); }
        if (get && hostAllowed(u.hostname, test.allow) && !typedIn(u)) return await route.continue();
        s.log({ kind: 'blocked', what: `${q.method()} ${u.host}`, type: q.resourceType() });
        return get ? await route.abort() : await route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
      }
      const leak = live && get && typedIn(u) && !test.allowTyped.some(p => u.pathname.startsWith(p)); // a form sent with GET
      if (!get || leak) { s.log({ kind: 'submit', method: q.method(), path: u.pathname, loading: !!s.loading }); return await route.fulfill(reply(q, u)); }
      if (!live) {
        const f = fileOf(variant.dir, u.pathname), lost = f ? null : fileOf(variant.dir, '/404.html');
        if (!f) return await route.fulfill({ status: 404, contentType: MIME.html, body: lost ? fs.readFileSync(lost) : '<h1>404</h1>' });
        return await route.fulfill({ contentType: MIME[f.split('.').pop().toLowerCase()] ?? 'application/octet-stream', body: fs.readFileSync(f) });
      }
      // The browser follows a redirect by itself, past this guard. So a redirect of a page becomes a step that the page makes, and comes back here.
      const step = to => route.fulfill({ status: 200, contentType: MIME.html, body: `<!doctype html><script>location.replace(${JSON.stringify(to).replaceAll('<', '\\u003c')})</script>` });
      if (u.host === live.host && live.host !== here.host && q.isNavigationRequest()) return await step(here.origin + u.pathname + u.search + u.hash);
      const own = Object.fromEntries(Object.entries(variant.headers ?? {}).map(([k, v]) => [k, secret(v)]));
      const headers = { ...q.headers(), ...own }; for (const k of ['referer', 'origin']) if (headers[k]) headers[k] = headers[k].replaceAll(here.origin, live.origin);
      let url = live.origin + u.pathname + u.search, res;
      for (let i = 0; i < 10; i++) {
        res = await route.fetch({ url, headers, maxRedirects: 0, timeout: 30000 }); const to = res.headers().location;
        if (res.status() < 300 || res.status() > 399 || !to) break;
        const next = new URL(to, url), inside = next.host === live.host || next.host === here.host; if (next.host === here.host) next.host = live.host, next.protocol = live.protocol;
        if (q.isNavigationRequest() && main(q)) { if (inside) return await step(here.origin + next.pathname + next.search + next.hash); s.log({ kind: 'outside', url: next.href }); return await route.abort('aborted'); }
        if (!inside && !hostAllowed(next.hostname, test.allow)) { s.log({ kind: 'blocked', what: `GET ${next.host}`, type: q.resourceType() }); return await route.abort(); }
        for (const k of inside ? [] : Object.keys(own)) delete headers[k.toLowerCase()], delete headers[k]; url = next.href; // the preview key stays at home
      }
      const back = { ...res.headers() }; delete back['content-encoding']; delete back['content-length']; delete back.location;
      return await route.fulfill({ status: res.status(), headers: back, body: await res.body() });
    } catch (e) { s.log({ kind: 'trouble', what: `${u.pathname}: ${e.message.split('\n')[0]}` }); await route.abort().catch(() => {}); }
  });
}
