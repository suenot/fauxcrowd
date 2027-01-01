// Finds a Chromium: FAUXCROWD_BROWSER, Playwright's own, or Chrome or Edge that is already installed.
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { Problem } from './config.mjs';

const ARGS = ['--hide-scrollbars', '--disable-background-networking', '--force-color-profile=srgb', '--font-render-hinting=none'];
export async function launch(extra = []) {
  const args = [...ARGS, ...extra, ...(process.env.FAUXCROWD_BROWSER_ARGS ?? '').split(/\s+/).filter(Boolean)], tried = [];
  const own = process.env.FAUXCROWD_BROWSER;
  const ways = own ? [{ executablePath: own }] : [...(fs.existsSync(chromium.executablePath()) ? [{}] : []), { channel: 'chrome' }, { channel: 'msedge' }];
  for (const way of ways) { try { return await chromium.launch({ headless: true, args, ...way }); } catch (e) { tried.push(e.message.split('\n')[0]); } }
  throw new Problem(`No browser to run the visits in. Install one with: fauxcrowd doctor --install\n${tried.join('\n')}`);
}
