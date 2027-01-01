---
name: run-test
description: Run an A/B test of a website with a crowd of AI visitors from start to finish. Use when someone wants to know which version of a site, landing page, pricing page or checkout makes more visitors subscribe, buy, sign up or book, wants to test variants before real traffic, or asks to "send agents" to a site. Also use it to repeat an earlier run or to test one site against its goal.
---

# Run a test from start to finish

Each visitor is a separate agent that plays one invented person, sees one variant in a real browser, and decides whether to take the target action. The tool counts. You prepare, send the visitors in and explain the result.

## 0. Is the tool there

Run `fauxcrowd doctor`. If the command is missing, tell the person what you would install and wait for their yes:

```bash
npm install -g github:suenot/fauxcrowd
```

If the doctor finds no browser, `fauxcrowd doctor --install` downloads Chromium. Ask before that too.

## 1. Agree on the question

You need three things. Look for them in the conversation and the project first, and ask only for what is missing:

- **The variants.** Folders with built sites, or addresses of previews. Two is best. Each added variant needs more visitors.
- **The target action.** One step that costs the visitor something: pay, subscribe, leave a request, book. "Like the page" is not an action.
- **Who comes to the site.** Real customers, what the site itself says about who it is for, where visitors come from.

Then follow the skill `set-up-test` for the files and `cast-visitors` for the people.

## 2. Check before anyone comes in

```bash
fauxcrowd check <test>
```

Open the pictures in `<test>/check` and read the texts there side by side. Stop and fix when a variant is broken, when something important is cut off, or when the variants promise different things and that is not what you test. A different price, discount or guarantee on one side decides the result by itself.

## 3. Plan

```bash
fauxcrowd plan <test>
```

It prints how many visitors must switch before the tool calls a difference more than chance. If that number is close to the whole crowd, say so to the person now, not after the run. Tell them how many visits there will be and that each one is an agent looking at 10 to 20 pictures, so that they can say stop.

## 4. Send one visitor first

Send a single visitor in and read its journal in `<run>/logs`. Did the pictures open, could it scroll and tap, did the form work? One broken visit is cheap. Thirty are not.

## 5. Send the rest

**With Claude Code processes.** This is the cleaner way: every visitor starts in an empty folder, without your project, your memory or your settings, and can do nothing but run `visit` and look at its pictures.

```bash
fauxcrowd send <run> --parallel 3
```

**With your own subagents.** Use it when `send` cannot start a process.

```bash
fauxcrowd open <run>
fauxcrowd next <run> 3
```

`next` prints one line for each free visitor. Give a subagent that line and nothing else: not the name of the variant, not what you hope to see, not that other visitors exist. The plugin has an agent `visitor` for this, with only the two tools it needs. When the three are back, ask for the next three.

Keep to three or four at a time on a laptop. Watch with `fauxcrowd status <run>`.

If an agent died in the middle, throw the visit away and let another agent take the tab:

```bash
fauxcrowd discard <run> <tab> the agent died after four screens
```

Discard a visit because it broke. Never because of what the visitor decided. The report says how many were discarded.

Do not stop early because the numbers already look good, and do not add visitors until they do. Both turn chance into a result.

## 6. Count and explain

```bash
fauxcrowd close <run>
fauxcrowd report <run>
```

Then follow the skill `read-results`. Give the person the answer first, then what it rests on, then what it does not show.
