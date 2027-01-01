---
name: run-test
description: Run an A/B test of a website with a crowd of AI visitors from start to finish. Use when someone wants to know which version of a site, landing page, pricing page or checkout makes more visitors subscribe, buy, sign up or book, wants to test variants before real traffic, or asks to "send agents" to a site. Also use it to repeat an earlier run or to test one site against its goal.
allowed-tools: mcp__plugin_fauxcrowd_site__check, mcp__plugin_fauxcrowd_site__plan, mcp__plugin_fauxcrowd_site__open, mcp__plugin_fauxcrowd_site__next, mcp__plugin_fauxcrowd_site__visit, mcp__plugin_fauxcrowd_site__status, mcp__plugin_fauxcrowd_site__discard, mcp__plugin_fauxcrowd_site__close, mcp__plugin_fauxcrowd_site__report, mcp__plugin_fauxcrowd_site__init
---

# Run a test from start to finish

Each visitor is a separate agent that plays one invented person, sees one variant in a real browser, and decides whether to take the target action. The tools count. You prepare, send the visitors in and explain the result.

The tools come with this plugin, on its server `site`: `doctor`, `init`, `check`, `plan`, `open`, `next`, `status`, `discard`, `close`, `report`. Give them full paths. If one answers "Still going", call it again with the same arguments. The tool `visit` is for the visitors, not for you.

## 0. Is there a browser

Call `doctor`. If it finds no browser, ask the person whether it may download Chromium, about 150 MB. After a yes, call it with `install: true`.

If the tools themselves are missing, the plugin's server did not start. It needs Node.js 20 or newer as `node`.

## 1. Agree on the question

You need three things. Look for them in the conversation and the project first, and ask only for what is missing:

- **The variants.** Folders with built sites, or addresses of previews. Two is best. Each added variant needs more visitors.
- **The target action.** One step that costs the visitor something: pay, subscribe, leave a request, book. "Like the page" is not an action.
- **Who comes to the site.** Real customers, what the site itself says about who it is for, where visitors come from.

Then follow the skill `set-up-test` for the files and `cast-visitors` for the people.

## 2. Check before anyone comes in

Call `check` with the test. Open the pictures in its folder `check` and read the texts there side by side. Stop and fix when a variant is broken, when something important is cut off, or when the variants promise different things and that is not what you test. A different price, discount or guarantee on one side decides the result by itself.

## 3. Plan

Call `plan`. It says how many visitors must switch before a difference counts as more than chance. If that number is close to the whole crowd, say so to the person now, not after the run. Tell them how many visits there will be and that each one is an agent looking at 10 to 20 pictures, paid from their own plan, so that they can say stop.

## 4. Send the visitors in

Every visitor is one fresh subagent of yours. Asking for a test with this plugin is asking for these subagents.

1. `open` the run.
2. `next` gives one line for each free tab.
3. Start one subagent for each line. Its whole task is that line, word for word. Not the name of the variant, not what you hope to see, not that other visitors exist. All visitors run on one model: if you name it, name the same for everyone.
   - **Claude Code:** the agent `fauxcrowd:visitor`. It can do nothing but `visit`.
   - **Codex:** a new subagent without the history of this conversation.
4. When they are back, ask `next` for more.

**Send a single visitor first** and read its journal in `logs` of the run. Did the pictures open, could it scroll and tap, did the form work? One broken visit is cheap. Thirty are not.

Then keep to three or four at a time on a laptop. `status` shows who is inside. If an agent died in the middle, `discard` its tab with the reason, and `next` will give the tab out again.

Discard a visit because it broke. Never because of what the visitor decided. The report says how many were discarded.

Do not stop early because the numbers already look good, and do not add visitors until they do. Both turn chance into a result.

### When the isolation must be stricter

Claude Code can also play each visitor as a process of its own in an empty folder, without the project, its instructions or any other tool. It runs on the same subscription. From the folder of this plugin:

```bash
node cli/fauxcrowd send <run> --parallel 3
```

## 5. Count and explain

`close` the run, then `report`. Follow the skill `read-results`. Give the person the answer first, then what it rests on, then what it does not show.
