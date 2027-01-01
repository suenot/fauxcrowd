import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
// A neutral place: visitors see these paths, so they say nothing about a test.
export const VISIT_HOME = process.env.VISIT_HOME || path.join(os.homedir(), '.cache', 'visit');
export const tabFile = id => path.join(VISIT_HOME, 'tabs', path.basename(id) + '.json');
export async function ask(id, cmd, args = [], stdin = '', via = 'command') {
  const f = tabFile(id); if (!fs.existsSync(f)) throw new Error('There is no such tab, or the browser is closed.');
  const { port, token } = JSON.parse(fs.readFileSync(f, 'utf8'));
  const r = await fetch(`http://127.0.0.1:${port}/`, { method: 'POST', headers: { 'x-visit': token }, body: JSON.stringify({ id, cmd, args, stdin, via }) });
  return r.text();
}
