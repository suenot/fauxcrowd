# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow [SemVer](https://semver.org/).

## [Unreleased]

## [0.2.0] - 2027-01-01

### Added
- Fauxcrowd runs inside Claude Code and Codex. Install the plugin, ask for a test in words, and the program's own agents play the visitors on your subscription. Nothing has to be installed as a separate command.
- The server `site` with the tools `doctor`, `init`, `check`, `plan`, `open`, `next`, `visit`, `status`, `discard`, `close` and `report`. Visitors get their screenshots as pictures in the answer of `visit`. `report` takes the themes you found in the answers and counts them. A browser opened by the server closes with it.
- A Codex plugin: `plugin.json`, `mcp.json` and a marketplace file. The files match the published schemas; a whole test in Codex has not been run yet (#4).
- Playwright is fetched into `~/.cache/fauxcrowd` when the program does not install it with the plugin.

### Changed
- The skills use the tools of the plugin. Before, they asked you to install `fauxcrowd` globally first.
- The agent `visitor` has one tool, `visit`, and does not get the instructions of your project. Before, it had a shell and could read files.
- The commands in a terminal work as before. They are now the second way, for scripts and for other agents.

## [0.1.0] - 2027-01-01

### Added
- `fauxcrowd`: check, plan, open, send, next, status, discard, close and report for a test of several variants of a site against one target action.
- `visit`: the command with which an agent looks at a site, scrolls, taps, types and decides. Nothing it sends leaves the browser.
- Comparison by visitor with a sign-flip test, Holm's correction, repeats as a measure of noise, and the limits of the method in every report.
- Four skills (`run-test`, `set-up-test`, `cast-visitors`, `read-results`) and the agent `visitor`, as a Claude Code plugin.
- Visitors and reports in English and Russian.
- Example: Windowsill Post, an invented seed subscription in two variants.
