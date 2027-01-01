// The same commands as tools, for Claude Code, Codex and any other program that speaks MCP: JSON-RPC over stdin and stdout, one message a line.
// Visitors use the tool "visit" of this server, so its name, its description and its server's greeting say nothing about a test.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Problem } from './config.mjs';
import { VERSION, commandsFor } from './commands.mjs';
import { VISIT_HOME, ask } from './tabs.mjs';

const PROTOCOLS = ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'], PATIENCE = +process.env.FAUXCROWD_PATIENCE || 45000, KEPT = 300000;
const S = (description, more) => ({ type: 'string', description, ...more }), N = (description, more) => ({ type: 'number', description, ...more }), I = (description, more) => ({ type: 'integer', minimum: 1, description, ...more });
const RUN = S('Folder of the run, or folder of the test for its last run'), TEST = S('Folder with test.json, full path');
const reads = { readOnlyHint: true, openWorldHint: false }, writes = { readOnlyHint: false, destructiveHint: false, openWorldHint: false }, goesOut = { ...writes, openWorldHint: true };

const TOOLS = [
  { name: 'doctor', description: 'Checks that there is a browser to run the visits in, and fetches Playwright, which drives it. Run it first.', annotations: goesOut,
    properties: { install: { type: 'boolean', description: 'Also download Chromium, about 150 MB. Only after the person has agreed' } }, call: (c, a) => c.doctor({ install: a.install === true }) },
  { name: 'init', description: 'Starts a new test: puts test.json and visitors.json to fill in into a folder. Files that are there stay as they are.', annotations: { ...writes, idempotentHint: true },
    properties: { folder: S('Where to, full path') }, required: ['folder'], call: (c, a) => c.init({ _: [full(a.folder)] }) },
  { name: 'check', description: 'Opens every variant once: what breaks, what is cut off, what it sends, how fast it loads. Saves the first screens and the texts.', annotations: goesOut,
    properties: { test: TEST }, required: ['test'], call: (c, a) => c.check({ _: [full(a.test)] }) },
  { name: 'plan', description: 'Makes a run: who sees which variant, in random order. Says how big a difference this run can show.', annotations: writes,
    properties: { test: TEST, repeats: I('How many times each visitor comes to each variant'), only: { type: 'array', items: { type: 'string' }, description: 'Ids of the visitors to take, all if left out' }, seed: I('Seed of the random order') }, required: ['test'],
    call: (c, a) => c.plan({ _: [full(a.test)], repeats: a.repeats, seed: a.seed, only: [a.only ?? []].flat().join(',') || undefined }) },
  { name: 'open', description: 'Starts the browser for the visitors, in the background.', annotations: { ...goesOut, idempotentHint: true }, properties: { run: RUN }, required: ['run'], call: (c, a) => c.open({ _: [full(a.run)] }) },
  { name: 'next', description: 'The next free tabs, one line for each. Each line, word for word and with nothing added, is the whole task of one fresh agent.', annotations: reads,
    properties: { run: RUN, count: I('How many, "parallel" of the test if left out') }, required: ['run'], call: (c, a) => c.next({ _: [full(a.run), a.count] }) },
  { name: 'status', description: 'Who is in, who is done, who went silent.', annotations: reads, properties: { run: RUN }, required: ['run'], call: (c, a) => c.status({ _: [full(a.run)] }) },
  { name: 'discard', description: 'Throws a broken visit away, so that its tab can be used again. Never because of what the visitor decided.', annotations: { ...writes, destructiveHint: true },
    properties: { run: RUN, tab: S('Number of the tab'), why: S('What broke. It stays in the run') }, required: ['run', 'tab', 'why'], call: (c, a) => c.discard({ _: [full(a.run), String(a.tab), a.why] }) },
  { name: 'close', description: 'Closes the browser.', annotations: { ...writes, idempotentHint: true }, properties: { run: RUN }, required: ['run'], call: (c, a) => c.close({ _: [full(a.run)] }) },
  { name: 'report', description: 'Counts everything: writes report.md and results.json into the run and shows the beginning.', annotations: { ...writes, idempotentHint: true },
    properties: { run: RUN, themes: { type: 'object', additionalProperties: { type: 'array', items: { type: 'string' } }, description: 'What visitors said, grouped by you after reading all answers: theme to the tabs that said it. The report counts visits and different visitors behind each' } }, required: ['run'],
    call: (c, a) => c.report({ _: [full(a.run)], themes: typeof a.themes === 'string' ? JSON.parse(a.themes) : a.themes }) },
  { name: 'visit', description: 'Drives one browser tab: opens the site, scrolls, taps, types, and shows the screen after each action. "hello" tells who you are and how to go on.', annotations: goesOut, _meta: { 'anthropic/alwaysLoad': true },
    properties: {
      tab: S('Number of your tab'), do: S('The action', { enum: ['hello', 'start', 'look', 'scroll', 'tap', 'type', 'pick', 'key', 'back', 'decide', 'finish'] }),
      screens: N('scroll: how many screens down, minus is up'), text: S('tap: what to tap; type: what to type; pick: the option; key: the key'), x: N('tap: point in picture pixels'), y: N('tap: point in picture pixels'), into: S('type: the field'),
      decision: S('decide: the decision'), why: S('decide: why, in one phrase'), answers: { type: 'object', description: 'finish: the answers', additionalProperties: true },
      read: S('How you read the screen you were just looking at', { enum: ['full', 'skim', 'glance'] }), stay: N('How much you want to stay, 0-10'), want: N('How likely you are to do it, 0-100'), note: S('The thought in your head, up to 15 words'),
    }, required: ['tab', 'do'] },
];

function full(p) {
  p = String(p).replace(/^~(?=$|[\\/])/, () => os.homedir()); if (path.isAbsolute(p)) return p;
  const root = process.env.CLAUDE_PROJECT_DIR; if (!root) throw new Problem(`Give the full path: it is not clear from which folder "${p}" counts`); return path.resolve(root, p);
}
const text = (t, isError) => ({ content: [{ type: 'text', text: t }], ...(isError && { isError }) });

async function visit(a) {
  const given = k => a[k] !== undefined && a[k] !== null, own = { scroll: [a.screens ?? 1], tap: given('x') && given('y') ? [a.x, a.y] : [a.text], type: [a.text, ...(given('into') ? [`--into=${a.into}`] : [])], pick: [a.text], key: [a.text], decide: [a.decision, a.why] }[a.do] ?? [];
  const args = [...own, ...['read', 'stay', 'want', 'note'].filter(given).map(k => `--${k}=${a[k]}`)].filter(x => x !== undefined && x !== null).map(String);
  const stdin = a.do === 'finish' && given('answers') ? (typeof a.answers === 'string' ? a.answers : JSON.stringify(a.answers)) : '';
  let t; try { t = await ask(String(a.tab), a.do, args, stdin, 'tool'); } catch (e) { return text(e.cause ? 'The browser does not answer.' : e.message, true); }
  const [first, ...rest] = t.split('\n'), at = first.indexOf(VISIT_HOME); if (at < 0 || !first.endsWith('.jpg')) return text(t);
  return { content: [{ type: 'text', text: rest.join('\n') }, { type: 'image', mimeType: 'image/jpeg', data: fs.readFileSync(first.slice(at)).toString('base64') }] };
}

const desks = new Set(), jobs = new Map();
async function work(tool, a) {
  const lines = [], say = t => lines.push(t), c = commandsFor({ say, how: cmd => `the tool ${cmd}`, shown: p => p, started: p => { desks.add(p.pid); p.on('exit', () => desks.delete(p.pid)); },
    brief: id => `Your tab is ${id}. Call the tool visit with this tab and do hello. It says who you are and what to do: that is your whole task, follow it to the end.` });
  try { await tool.call(c, a); return text(lines.join('\n')); } catch (e) { if (!(e instanceof Problem)) console.error(e); return text([...lines, e.message].join('\n'), true); }
}
// Programs give up on a slow tool, Codex after a minute. So a long job goes on by itself, and the same call picks it up.
async function patiently(tool, a) {
  const key = JSON.stringify([tool.name, a]); let job = jobs.get(key);
  if (!job) { job = work(tool, a); jobs.set(key, job); job.then(() => setTimeout(() => { if (jobs.get(key) === job) jobs.delete(key); }, KEPT).unref()); }
  let timer; const r = await Promise.race([job, new Promise(done => { timer = setTimeout(done, PATIENCE); })]); clearTimeout(timer);
  if (!r) return text('Still going. Call it again with the same arguments to get the result.'); jobs.delete(key); return r;
}

async function answer({ method, params = {} }) {
  if (method === 'initialize') return { protocolVersion: PROTOCOLS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOLS.at(-1), capabilities: { tools: {} }, serverInfo: { name: 'fauxcrowd', version: VERSION } };
  if (method === 'ping') return {};
  if (method === 'tools/list') return { tools: TOOLS.map(({ call, properties, required = [], ...t }) => ({ ...t, inputSchema: { type: 'object', properties, required, additionalProperties: false } })) };
  if (method !== 'tools/call') throw Object.assign(new Error(`No method ${method}`), { code: -32601 });
  const tool = TOOLS.find(t => t.name === params.name), a = params.arguments ?? {}; if (!tool) throw Object.assign(new Error(`No tool ${params.name}`), { code: -32602 });
  const missing = (tool.required ?? []).filter(k => a[k] === undefined || a[k] === ''); if (missing.length) return text(`Needed: ${missing.join(', ')}`, true);
  return tool.call ? patiently(tool, a) : visit(a);
}

export function serve(input = process.stdin, output = process.stdout) {
  const send = m => output.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n'); let rest = '';
  const take = async line => {
    let m; try { m = JSON.parse(line); } catch { return send({ id: null, error: { code: -32700, message: 'Not JSON' } }); }
    if (m?.id === undefined || !m.method) return; // a notification, or an answer to a question this server never asks
    try { send({ id: m.id, result: await answer(m) }); } catch (e) { send({ id: m.id, error: { code: e.code ?? -32603, message: e.message } }); }
  };
  input.setEncoding('utf8'); input.on('data', d => { const lines = (rest + d).split('\n'); rest = lines.pop(); for (const l of lines) if (l.trim()) take(l); });
  // the browsers this server opened go with it
  process.on('exit', () => { for (const pid of desks) try { process.kill(pid, 'SIGTERM'); } catch { /* gone already */ } });
  const end = () => process.exit(0); input.on('end', end); process.on('SIGINT', end); process.on('SIGTERM', end);
}
