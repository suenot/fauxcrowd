import path from 'node:path';
import { Problem } from './config.mjs';
import { VERSION, commandsFor } from './commands.mjs';

const HELP = `fauxcrowd ${VERSION}: A/B test websites with a crowd of AI visitors

  fauxcrowd doctor [--install]       is there a browser to run the visits in; --install downloads one
  fauxcrowd init <folder>            a new test: test.json and visitors.json to fill in
  fauxcrowd check <test>             open every variant once: what breaks, what is cut off, how fast it loads
  fauxcrowd plan <test>              make a run: who sees which variant, in random order
        --repeats N   --only id,id   --seed N
  fauxcrowd open <run>               start the browser for the visitors, in the background
  fauxcrowd send <run>               send the visitors in: one Claude Code process for each
        --model M   --parallel N   --limit N   --minutes N
  fauxcrowd next <run> [N]           or send them yourself: the next N tabs, one line of brief for each
  fauxcrowd status <run>             who is in, who is done, who went silent
  fauxcrowd discard <run> <tab> why  throw a broken visit away; the tab can then be used again
  fauxcrowd close <run>              close the browser
  fauxcrowd report <run>             count everything: report.md and results.json

<test> is a folder with test.json. <run> is a folder in <test>/runs; the last one if you give the test folder.
Method and limits: docs/method.md`;

function options(argv) { const a = { _: [] }; for (let i = 0; i < argv.length; i++) { const m = /^--([a-z]+)(?:=(.*))?$/.exec(argv[i]); if (!m) a._.push(argv[i]); else a[m[1]] = m[2] ?? (argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]); } return a; }
const say = console.log, commands = commandsFor({
  say, cli: true, loud: true, how: (cmd, args) => `fauxcrowd ${cmd} ${args}`, shown: p => path.relative('.', p),
  brief: id => `Run \`visit ${id} hello\` in Bash. It prints who you are and what to do: that is your whole task, follow it to the end.`,
});

export async function main(argv) {
  const [cmd, ...rest] = argv; if (!cmd || ['help', '--help', '-h'].includes(cmd)) return say(HELP); if (['--version', '-v'].includes(cmd)) return say(VERSION);
  try { if (!commands[cmd]) throw new Problem(`No command "${cmd}". See: fauxcrowd help`); await commands[cmd](options(rest)); } catch (e) { if (!(e instanceof Problem)) throw e; console.error(e.message); process.exitCode = 1; }
}
