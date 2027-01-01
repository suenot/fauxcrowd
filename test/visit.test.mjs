// A real browser against a real local server: what gets out, what a visitor can do, what is counted.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

process.env.VISIT_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-'));
const { launch } = await import('../src/browser.mjs'), { openDesk } = await import('../src/desk.mjs'), { makeRun } = await import('../src/plan.mjs'), { loadTest } = await import('../src/config.mjs'), { report, states } = await import('../src/report.mjs'), { ask } = await import('../src/tabs.mjs'), { check } = await import('../src/check.mjs'), { sendVisitors } = await import('../src/run.mjs');
let skip = false; try { await (await launch()).close(); } catch (e) { if (process.env.CI) throw e; skip = 'no browser here'; }

const html = b => `<!doctype html><html><head><meta name="viewport" content="width=device-width"><title>x</title><style>body{margin:0;font:16px sans-serif}section{height:900px;padding:20px}</style></head><body>${b}</body></html>`;
const PAGE = html(`<section><h1>One two three</h1><p style="opacity:0">hidden words here</p><div style="position:relative"><p>covered words</p><div style="position:absolute;inset:0;background:#fff"></div></div>
<a href="/next">Go on</a> <a href="/next" target="_blank">New tab</a> <a href="https://elsewhere.example/a?b=1">Elsewhere</a> <a href="https://elsewhere.example/c" target="_blank">Elsewhere tab</a> <a href="mailto:a@b.example">Write</a> <a href="/moved">Moved</a> <a href="/away">Away</a>
<form action="/native" method="post"><input name="m" placeholder="Your mail"><button>Send natively</button></form><form action="/byget"><input name="g" placeholder="Get field"><button>Send by get</button></form>
<button onclick="fetch('/api/join',{method:'POST',body:'x'}).then(r=>r.json()).then(j=>{document.title=j.ok;this.textContent='Joined '+j.ok})">Join now</button><select><option>Small</option><option>Large</option></select></section>
<section><h2>Second part</h2><p>four five six</p></section><section><h2>Third part</h2></section><script>navigator.sendBeacon('/beacon','x');fetch('https://stats.example/hit',{method:'POST',body:'x',mode:'no-cors'});new Image().src='https://stats.example/p.gif'</script>`);

async function stage(extra = {}) {
  const hits = [], server = http.createServer((q, r) => { hits.push(`${q.method} ${q.url}`); if (q.url === '/moved') { r.writeHead(302, { location: '/next' }); return r.end(); } if (q.url === '/away') { r.writeHead(302, { location: 'https://elsewhere.example/landed' }); return r.end(); } r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(q.url.startsWith('/next') ? html('<section><h1>Next page</h1></section>') : PAGE); });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fx-'));
  const t = { title: 'T', address: 'https://shop.example', goal: { id: 'join', action: 'I join', reached: [{ submit: '/api/join' }] }, variants: { a: { url: `http://127.0.0.1:${server.address().port}` }, b: { url: `http://127.0.0.1:${server.address().port}` } }, replies: [{ path: '/api/join', json: { ok: 'yes' } }], ...extra }, v = [{ id: 'p', who: 'P, a person', how: 'by link' }];
  fs.writeFileSync(path.join(dir, 'test.json'), JSON.stringify(t)); fs.writeFileSync(path.join(dir, 'visitors.json'), JSON.stringify(v));
  const made = makeRun(loadTest(dir), { test: t, visitors: v }, { seed: 3 }); return { ...made, hits, server, dir, stop: () => { server.close(); server.closeAllConnections(); } };
}
const R = ['--read', 'full', '--stay', '5', '--want', '10'];
const answers = JSON.stringify({ offer: 'x', price: null, decided_where: 'x', tipped: 'x', lost: null, missing: null, annoyed: null, liked: null });

test('a visit from start to finish, and nothing leaves the machine', { skip }, async () => {
  const s = await stage(), desk = await openDesk(s.run), [one, two] = s.sessions, go = (...a) => ask(one.id, a[0], a.slice(1)), log = () => fs.readFileSync(path.join(s.run, 'logs', one.id + '.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  try {
    assert.match(await ask(one.id, 'hello'), /You play one living person/);
    assert.match(await go('scroll', '1', ...R), /not open yet/);
    const first = await go('start'); assert.match(first, /Address: shop\.example\//); assert.ok(!first.includes('127.0.0.1')); assert.ok(!/fauxcrowd/i.test(first));
    const land = log().find(e => e.kind === 'land'); assert.equal(land.section, 'One two three');
    assert.ok(land.fresh >= 18 && land.fresh <= 30, `counted ${land.fresh}: three words of the heading and the labels, without hidden and covered ones`);
    assert.match(await go('tap', 'Go on'), /add read/);
    assert.match(await go('tap', 'No such thing', ...R), /cannot see/);
    assert.match(await go('tap', 'Elsewhere', ...R), /Another site opened in a new tab: elsewhere\.example/);
    assert.match(await go('tap', 'Elsewhere tab', ...R), /elsewhere\.example/);
    assert.match(await go('tap', 'Write', ...R), /Nothing was sent/);
    assert.match(await go('tap', 'New tab', ...R), /shop\.example\/next/); assert.match(await go('back', ...R), /shop\.example\//);
    assert.match(await go('tap', 'Moved', ...R), /shop\.example\/next/); assert.match(await go('back', ...R), /shop\.example\//);
    assert.match(await go('tap', 'Away', ...R), /Another site opened/); assert.equal(log().findLast(e => e.kind === 'outside').url, 'https://elsewhere.example/landed');
    await go('type', 'maria@post.example', '--into', 'Your mail', ...R); assert.match(await go('tap', 'Send natively', ...R), /shop\.example\/native/); await go('back', ...R);
    await go('type', 'secretword', '--into', 'Get field', ...R); await go('tap', 'Send by get', ...R); await go('back', ...R);
    assert.match(await go('pick', 'Large', ...R), /Large/);
    assert.match(await go('finish', answers), /record a decision first/);
    assert.match(await go('decide', 'maybe', 'why', ...R), /can be: join, ask, later, leave/);
    assert.match(await go('decide', 'join', 'I like it', ...R), /Noted/);
    await go('tap', 'Join now', ...R); assert.ok(log().some(e => e.kind === 'reached'));
    assert.match(await go('scroll', '1.3', ...R), /Scrolled: \d+%/); assert.equal(log().findLast(e => e.kind === 'scroll').section, 'Second part');
    assert.match(await go('scroll', '9', ...R), /100%/); assert.match(await go('scroll', '1', ...R), /does not scroll/);
    assert.match(await go('finish', '{"offer":1}'), /lack: price/); assert.match(await go('finish', answers), /tab is closed/); assert.match(await go('start'), /already closed/);
    assert.deepEqual(s.hits.filter(h => !h.startsWith('GET')), [], 'only reading reached the server'); assert.ok(!s.hits.some(h => h.includes('secretword')), 'typed text did not reach it either');
    assert.ok(log().some(e => e.kind === 'submit' && e.path === '/byget')); assert.ok(log().some(e => e.kind === 'blocked' && /stats\.example/.test(e.what)));
    const wrong = await fetch(`http://127.0.0.1:${desk.port}/`, { method: 'POST', body: '{}' }); assert.equal(wrong.status, 403);
    await ask(two.id, 'start'); await ask(two.id, 'decide', ['leave', 'no', '--read', 'skim', '--stay', '1', '--want', '0']); await ask(two.id, 'finish', [], answers);
    assert.ok(states(s.run, s.sessions).every(x => x.state === 'done'));
    const r = report(s.run), join = r.rows.find(x => x.decision === 'join'); assert.equal(join.through, true); assert.equal(r.visits, 2); assert.equal(r.switchesNeeded, 6);
    const md = fs.readFileSync(path.join(s.run, 'report.md'), 'utf8'); assert.match(md, /could not have shown a difference/); assert.match(md, /not buyers/); assert.ok(!md.includes(s.dir));
  } finally { await desk.close(); s.stop(); }
});
test('check lists what is cut off and what the page sends by itself', { skip }, async () => {
  const s = await stage(); try { const r = await check(loadTest(s.dir), { times: 1 }); assert.ok(Object.keys(r.variants.a.blocked).some(k => k.includes('stats.example'))); assert.ok(r.variants.a.sent['POST /beacon']); assert.ok(r.load.a.phone > 0); assert.deepEqual(r.variants.a.pages[0].sections, ['One two three', 'Second part', 'Third part']); assert.ok(!s.hits.some(h => h.startsWith('POST'))); } finally { s.stop(); }
});
test('send: another agent can play the visitors, each in an empty folder', { skip }, async () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ag-')), 'agent.mjs');
  fs.writeFileSync(f, `import fs from 'node:fs';import {execFileSync as x} from 'node:child_process';let b='';for await(const c of process.stdin)b+=c;const id=/visit (\\w+) start/.exec(b)[1];if(fs.readdirSync('.').length)process.exit(3);const v=(...a)=>x('visit',[id,...a],{encoding:'utf8'});v('start');v('decide','later','hm','--read','skim','--stay','3','--want','20');x('visit',[id,'finish'],{input:${JSON.stringify(answers)}});`);
  const s = await stage({ agent: [process.execPath, f] }), desk = await openDesk(s.run);
  try { const { loadRun } = await import('../src/config.mjs'); const u = await sendVisitors(loadRun(s.run), { parallel: 2 }); assert.equal(u.length, 2); assert.ok(u.every(x => x.code === 0)); assert.ok(states(s.run, s.sessions).every(x => x.state === 'done' && x.decided === 'later')); } finally { await desk.close(); s.stop(); }
});
test('a changed site stops the run, and heavy pages can be stepped', { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fx-')); fs.mkdirSync(path.join(dir, 'a')); const f = path.join(dir, 'a/index.html');
  fs.writeFileSync(f, html('<section><h1>Counter</h1><p id=c>0</p></section><script>let n=0;(function go(){n++;document.getElementById("c").textContent=n;requestAnimationFrame(go)})()</script>'));
  const t = { title: 'T', address: 'https://shop.example', goal: { id: 'join', action: 'I join' }, variants: { a: { dir: 'a' } }, motion: 'stepped' }, v = [{ id: 'p', who: 'P', how: 'h' }]; fs.writeFileSync(path.join(dir, 'test.json'), JSON.stringify(t)); fs.writeFileSync(path.join(dir, 'visitors.json'), JSON.stringify(v));
  const m = makeRun(loadTest(dir), { test: t, visitors: v }, {}), desk = await openDesk(m.run); try { assert.match(await ask(m.sessions[0].id, 'start'), /Picture/); assert.match(await ask(m.sessions[0].id, 'look'), /Picture/); } finally { await desk.close(); }
  fs.appendFileSync(f, '<!-- edited -->'); await assert.rejects(openDesk(m.run), /changed after this run was planned/);
});
