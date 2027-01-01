// Finds Playwright and a Chromium. Playwright: next to this program, or in STORE, where doctor puts it when the program came as a plugin without it.
// Chromium: FAUXCROWD_BROWSER, Playwright's own, or Chrome or Edge that is already installed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Problem } from './config.mjs';

const HOME = fileURLToPath(new URL('..', import.meta.url)), STORE = process.env.FAUXCROWD_STORE || path.join(os.homedir(), '.cache', 'fauxcrowd'), LOCK = 'package-lock.json';
const json = f => JSON.parse(fs.readFileSync(f, 'utf8')), need = json(path.join(HOME, 'package.json')).dependencies['playwright-core'].replace('^', '').split('.').map(Number);
// Node looks in the folders above too, so a stranger's old Playwright may turn up: it does not count.
const fits = dir => { const [a, b] = json(path.join(dir, 'package.json')).version.split('.').map(Number); return a === need[0] && b >= need[1]; };
const playwrightIn = root => { try { const dir = path.dirname(createRequire(path.join(root, 'package.json')).resolve('playwright-core/package.json')); return fits(dir) ? dir : null; } catch { return null; } };
function playwright() { const dir = playwrightIn(HOME) ?? playwrightIn(STORE); if (!dir) throw new Problem('Playwright, which drives the browser, is not here yet. Run doctor first: it fetches it'); return dir; }
const run = (cmd, args, { loud, ...rest }) => new Promise(done => {
  let text = ''; const p = spawn(cmd, args, { ...rest, stdio: loud ? 'inherit' : ['ignore', 'pipe', 'pipe'] });
  for (const s of [p.stdout, p.stderr]) s?.on('data', d => { text = (text + d).slice(-2000); }); p.on('error', e => done({ code: 1, text: e.message })); p.on('close', code => done({ code, text }));
});

// true: something was fetched
export async function prepare({ loud = false } = {}) {
  if (playwrightIn(HOME)) return false; const from = path.join(HOME, LOCK), to = path.join(STORE, LOCK); if (!fs.existsSync(from)) throw new Problem(`${from} is missing: install Fauxcrowd again`);
  if (playwrightIn(STORE) && fs.existsSync(to) && fs.readFileSync(to).equals(fs.readFileSync(from))) return false;
  fs.mkdirSync(STORE, { recursive: true }); for (const f of ['package.json', LOCK]) fs.copyFileSync(path.join(HOME, f), path.join(STORE, f));
  const r = await run('npm', ['ci', '--ignore-scripts', '--omit=dev', '--no-audit', '--no-fund'], { loud, cwd: STORE, shell: process.platform === 'win32' });
  if (r.code) { fs.rmSync(to, { force: true }); throw new Problem(`npm could not fetch Playwright into ${STORE}:\n${r.text}`); } return true;
}
export async function installBrowser({ loud = false } = {}) { const r = await run(process.execPath, [path.join(playwright(), 'cli.js'), 'install', 'chromium'], { loud }); if (r.code) throw new Problem(`The browser did not install${loud ? ', see above' : `:\n${r.text}`}`); }

const ARGS = ['--hide-scrollbars', '--disable-background-networking', '--force-color-profile=srgb', '--font-render-hinting=none'];
export async function launch(extra = []) {
  const { chromium } = createRequire(import.meta.url)(playwright());
  const args = [...ARGS, ...extra, ...(process.env.FAUXCROWD_BROWSER_ARGS ?? '').split(/\s+/).filter(Boolean)], tried = [];
  const own = process.env.FAUXCROWD_BROWSER;
  const ways = own ? [{ executablePath: own }] : [...(fs.existsSync(chromium.executablePath()) ? [{}] : []), { channel: 'chrome' }, { channel: 'msedge' }];
  for (const way of ways) { try { return await chromium.launch({ headless: true, args, ...way }); } catch (e) { tried.push(e.message.split('\n')[0]); } }
  throw new Problem(`No browser to run the visits in. doctor installs one when asked to: --install on the command line, install: true for the tool.\n${tried.join('\n')}`);
}
