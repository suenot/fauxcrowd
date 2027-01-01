// Sends the visitors in without a chat around them: one process of an agent per visitor, each in an empty folder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { VISIT_HOME } from './tabs.mjs';
import { ask } from './tabs.mjs';
import { states } from './report.mjs';
import { Problem } from './config.mjs';

const CLI = path.dirname(fileURLToPath(new URL('../cli/visit', import.meta.url)));
// --safe-mode keeps the owner's CLAUDE.md, memory, skills and servers away from the visitor, so that nobody hints what the site is for.
export const CLAUDE = ({ model, pictures }) => ['claude', '-p', '--safe-mode', '--strict-mcp-config', '--no-session-persistence', '--output-format', 'json', '--tools', 'Bash,Read', '--allowedTools', 'Bash(visit *)', `Read(/${pictures}/**)`, '--add-dir', pictures, ...(model ? ['--model', model] : [])];

export async function sendVisitors({ run, test, sessions }, { model, parallel = test.parallel, limit, minutes = 20, say = () => {} } = {}) {
  let queue = states(run, sessions).filter(s => s.state === 'waiting'); if (limit) queue = queue.slice(0, limit);
  const pictures = path.join(VISIT_HOME, 'pictures'); fs.mkdirSync(pictures, { recursive: true }); const usage = [];
  async function one(s) {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'visit-')), brief = await ask(s.id, 'hello');
    const argv = test.agent ? test.agent.map(x => x.replaceAll('{pictures}', pictures).replaceAll('{model}', model ?? '')) : CLAUDE({ model, pictures });
    const t0 = Date.now(), r = await new Promise(done => {
      const p = spawn(argv[0], argv.slice(1), { cwd, env: { ...process.env, PATH: CLI + path.delimiter + process.env.PATH, VISIT_HOME }, stdio: ['pipe', 'pipe', 'pipe'] }); let out = '', err = '';
      const timer = setTimeout(() => p.kill('SIGTERM'), minutes * 60000);
      p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { err += d; }); p.stdin.on('error', () => {});
      p.on('error', e => { clearTimeout(timer); done({ code: -1, out, err: e.message }); }); p.on('close', code => { clearTimeout(timer); done({ code, out, err }); }); p.stdin.end(brief);
    });
    fs.rmSync(cwd, { recursive: true, force: true }); let j = null; try { j = JSON.parse(r.out); } catch { /* another agent, or it died */ }
    const u = { id: s.id, seconds: Math.round((Date.now() - t0) / 1000), code: r.code, ...(j?.usage ? { input: (j.usage.input_tokens ?? 0) + (j.usage.cache_creation_input_tokens ?? 0), cached: j.usage.cache_read_input_tokens ?? 0, output: j.usage.output_tokens ?? 0, usd: j.total_cost_usd ?? null, model: Object.keys(j.modelUsage ?? {}).join(', ') } : {}) };
    usage.push(u); fs.appendFileSync(path.join(run, 'usage.jsonl'), JSON.stringify(u) + '\n');
    const state = states(run, sessions).find(x => x.id === s.id).state; say(`${s.id}  ${state}  ${u.seconds} s`);
    if (state === 'waiting') throw new Problem(`The agent never opened its tab. It said: ${(j?.result ?? r.err ?? r.out).slice(0, 300)}`);
    return state;
  }
  let stop = null; const worker = async () => { while (queue.length && !stop) await one(queue.shift()).catch(e => { stop ??= e; }); };
  await Promise.all(Array.from({ length: Math.min(parallel, queue.length) }, worker)); if (stop) throw stop;
  return usage;
}
