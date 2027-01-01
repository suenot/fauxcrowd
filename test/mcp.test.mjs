// The tools as Claude Code and Codex see them: a real server process, real messages, a whole visit.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const home = fileURLToPath(new URL('..', import.meta.url)), json = f => JSON.parse(fs.readFileSync(path.join(home, f), 'utf8')), temp = p => fs.mkdtempSync(path.join(os.tmpdir(), p));
const { launch } = await import('../src/browser.mjs'); let skip = false; try { await (await launch()).close(); } catch (e) { if (process.env.CI) throw e; skip = 'no browser here'; }

function server(env = {}) {
  const p = spawn(process.execPath, [path.join(home, 'cli/mcp.mjs')], { cwd: os.tmpdir(), env: { ...process.env, CLAUDE_PROJECT_DIR: '', VISIT_HOME: temp('vm-'), ...env }, stdio: ['pipe', 'pipe', 'inherit'] }), waiting = new Map(); let n = 0;
  readline.createInterface({ input: p.stdout }).on('line', l => { const m = JSON.parse(l); waiting.get(m.id)?.(m); waiting.delete(m.id); });
  const ask = (method, params) => new Promise(done => { const id = ++n; waiting.set(id, done); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  const call = async (name, args = {}) => { const { result: r, error } = await ask('tools/call', { name, arguments: args }); if (error) throw new Error(error.message); return { text: r.content.filter(c => c.type === 'text').map(c => c.text).join('\n'), image: r.content.find(c => c.type === 'image'), error: !!r.isError }; };
  return { p, ask, call, stop: () => new Promise(done => { p.on('exit', done); p.stdin.end(); }) };
}
const PAGE = name => `<!doctype html><html><head><meta name="viewport" content="width=device-width"><title>x</title></head><body style="margin:0;font:16px sans-serif"><h1>${name} garden club</h1><div style="height:1500px">Ten letters a year</div>
<input placeholder="Your mail"><button onclick="fetch('/api/join',{method:'POST',body:'x'}).then(()=>{this.textContent='Welcome'})">Join now</button></body></html>`;
function stage() {
  const dir = temp('mt-'); for (const v of ['a', 'b']) { fs.mkdirSync(path.join(dir, v)); fs.writeFileSync(path.join(dir, v, 'index.html'), PAGE(v === 'a' ? 'Green' : 'Blue')); }
  fs.writeFileSync(path.join(dir, 'test.json'), JSON.stringify({ title: 'T', address: 'https://club.example', goal: { id: 'join', action: 'I join', want: 'join', reached: [{ submit: '/api/join' }] }, variants: { a: { name: 'A', dir: 'a' }, b: { name: 'B', dir: 'b' } }, baseline: 'a' }));
  fs.writeFileSync(path.join(dir, 'visitors.json'), JSON.stringify(json('examples/windowsill-post/visitors.json').slice(0, 1))); return dir;
}
const mind = { read: 'full', stay: 6, want: 40, note: 'hm' }, answers = { offer: 'x', price: null, decided_where: 'x', tipped: 'x', lost: null, missing: null, annoyed: null, liked: null };

test('one version everywhere, and both manifests start the same server', () => {
  const { version } = json('package.json'), claude = json('.claude-plugin/plugin.json'), codex = json('plugin.json');
  assert.equal(claude.version, version); assert.equal(codex.version, version); assert.equal(json('package-lock.json').version, version);
  assert.deepEqual(Object.keys(claude.mcpServers), Object.keys(json('mcp.json').mcpServers)); assert.match(fs.readFileSync(path.join(home, 'agents/visitor.md'), 'utf8'), /^tools: mcp__plugin_fauxcrowd_site__visit$/m);
  for (const m of [claude.mcpServers.site, json('mcp.json').mcpServers.site]) assert.ok(fs.existsSync(path.join(home, m.args[0].replace(/^\$\{\w+\}/, ''))));
});
test('the protocol: greeting, list, errors, a broken line', async () => {
  const s = server(); try {
    assert.equal((await s.ask('initialize', { protocolVersion: '2025-06-18' })).result.protocolVersion, '2025-06-18'); assert.ok((await s.ask('initialize', { protocolVersion: '1999-01-01' })).result.protocolVersion > '2025');
    const { tools } = (await s.ask('tools/list')).result; assert.equal(tools.length, 11); for (const t of tools) { assert.equal(t.inputSchema.type, 'object'); for (const k of t.inputSchema.required) assert.ok(t.inputSchema.properties[k], `${t.name}.${k}`); }
    assert.ok(!/variant|test|compar|crowd|other visitor/i.test(JSON.stringify(tools.find(t => t.name === 'visit'))), 'the tool of the visitors gives nothing away');
    assert.equal((await s.ask('nope')).error.code, -32601); assert.equal((await s.ask('tools/call', { name: 'nope' })).error.code, -32602);
    s.p.stdin.write('not json\n'); assert.deepEqual((await s.ask('ping')).result, {});
    assert.match((await s.call('plan')).text, /Needed: test/); assert.match((await s.call('plan', { test: 'here' })).text, /full path/); assert.match((await s.call('visit', { tab: 'zz99', do: 'hello' })).text, /\w/);
  } finally { await s.stop(); }
});
test('a whole run through the tools', { skip }, async () => {
  const dir = stage(), s = server({ CLAUDE_PROJECT_DIR: path.dirname(dir) }), rel = path.basename(dir); let pid;
  try {
    assert.match((await s.call('plan', { test: rel, repeats: 1 })).text, /2 visits, 1 visitor, 2 variants/); const early = await s.call('next', { run: dir }); assert.ok(early.error); assert.match(early.text, /the tool open/);
    assert.match((await s.call('open', { run: dir })).text, /Open/); pid = JSON.parse(fs.readFileSync(path.join(dir, 'runs', fs.readdirSync(path.join(dir, 'runs'))[0], 'desk.json'), 'utf8')).pid;
    const lines = (await s.call('next', { run: dir, count: 5 })).text.split('\n'); assert.equal(lines.length, 2); const tabs = lines.map(l => /Your tab is (\w+)\./.exec(l)[1]); assert.ok(!/variant|test/i.test(lines[0]));
    const go = (tab, d, a) => s.call('visit', { tab, do: d, ...a }), [one, two] = tabs;
    const hello = await go(one, 'hello'); assert.match(hello.text, /You play one living person/); assert.match(hello.text, /tool visit/); assert.ok(!/--\w|visit \w+ start|\.jpg/.test(hello.text), 'no traces of the command line');
    const first = await go(one, 'start'); assert.match(first.text, /club\.example/); assert.equal(first.image.mimeType, 'image/jpeg'); assert.equal(Buffer.from(first.image.data, 'base64').readUInt16BE(0), 0xffd8); assert.ok(!/\.jpg|fauxcrowd/i.test(first.text));
    assert.match((await go(one, 'scroll', { screens: 9 })).text, /add read/); assert.match((await go(one, 'scroll', { screens: 9, ...mind })).text, /100%/);
    assert.match((await go(one, 'finish', { answers })).text, /decide/); await go(one, 'type', { text: 'me@mail.example', into: 'Your mail', ...mind });
    assert.match((await go(one, 'decide', { decision: 'join', why: 'cheap', ...mind })).text, /\w/); await go(one, 'tap', { text: 'Join now', ...mind });
    assert.match((await go(one, 'finish', { answers: { offer: 'x' } })).text, /price/); assert.match((await go(one, 'finish', { answers })).text, /closed/);
    await go(two, 'start'); await go(two, 'decide', { decision: 'leave', why: 'no', ...mind }); await go(two, 'finish', { answers: JSON.stringify(answers) });
    assert.match((await s.call('status', { run: dir })).text, /2 done, 0 inside/); const r = await s.call('report', { run: dir }); assert.equal(r.error, false); assert.match(r.text, /2 visits/);
    const odd = await s.call('report', { run: dir, themes: { 'Too dear': ['zz99'] } }); assert.ok(odd.error); assert.match(odd.text, /zz99/);
    assert.equal((await s.call('report', { run: dir, themes: { 'Too dear': [two] } })).error, false); assert.match(fs.readFileSync(path.join(dir, 'runs', fs.readdirSync(path.join(dir, 'runs'))[0], 'report.md'), 'utf8'), /Too dear/);
  } finally { await s.stop(); }
  for (let i = 0; i < 50; i++) { try { process.kill(pid, 0); } catch { return; } await new Promise(r => setTimeout(r, 100)); } assert.fail('the browser outlived the server');
});
test('a long job is picked up by the same call', { skip }, async () => {
  const dir = stage(), s = server({ FAUXCROWD_PATIENCE: '30' }); try { const first = await s.call('check', { test: dir }); assert.match(first.text, /Still going/); let r; for (let i = 0; i < 900; i++) { r = await s.call('check', { test: dir }); if (!/Still going/.test(r.text)) break; } assert.match(r.text, /a: A/); assert.equal(r.error, false); } finally { await s.stop(); }
});
