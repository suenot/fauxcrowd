<p align="center"><img src="assets/crowd.svg" width="560" alt="A crowd of five foxes, each in a different disguise"></p>

# Fauxcrowd

**A/B test your website on a crowd of AI visitors, before you have real traffic.**

Give it two or more versions of a site and one action that matters: subscribe, buy, book, leave a request. Every visitor is a separate AI agent that plays one invented person. It sees one version in a real browser, scrolls, taps, gets bored, and decides. Then the tool counts who would act, where people got lost, what they lacked to say yes, and whether the difference is more than chance.

It is a hint about your pages, **not a conversion rate**. Every report says so, and says why.

## What comes out

From the [example](examples/windowsill-post), an invented shop that posts seeds by letter. Nine visitors, 24 visits. One version opens with the family story, the other with what you get and what it costs.

| | Story first | Answers first |
| --- | --- | --- |
| Would subscribe | 3 of 12 | 4 of 12 |
| Had to go looking for what it is or what it costs | 12 of 12 | 0 of 12 |
| Time to say yes, median | 2:08 | 1:14 |

> **No difference beyond chance** in who subscribes. All nine visitors made up their minds sooner on "Answers first". And on both versions the same thing stopped people: £11 felt like a lot for two packets, and nobody said whether pots and soil are included.

So moving blocks around would not have sold more. Answering two questions might. The [full report](examples/windowsill-post/result/report.md) has every visitor, every section of the page and every answer.

## Start

You need Node.js 20 or newer, and Chrome, Edge or Chromium. Checked on Linux so far; macOS should work the same, on Windows use WSL.

```bash
npm install -g github:suenot/fauxcrowd
fauxcrowd doctor            # finds the browser; with --install it downloads Chromium
```

### With Claude Code

```
/plugin marketplace add suenot/fauxcrowd
/plugin install fauxcrowd@fauxcrowd
```

Then say what you want to know:

> Test ./site-old against ./site-new: where do more people leave a request?

| Skill | What it does |
| --- | --- |
| `run-test` | The whole way: question, check, plan, visitors, report |
| `set-up-test` | Variants, target action, what happens to forms, what may load |
| `cast-visitors` | Invents the visitors, including some whom the offer does not suit |
| `read-results` | Says what the numbers show and what they do not |

### By hand

```bash
fauxcrowd init my-test       # fill in test.json and visitors.json
fauxcrowd check my-test      # does every variant open, what is cut off
fauxcrowd plan my-test       # who sees what, and how big a difference this crowd can notice
fauxcrowd send my-test       # one Claude Code process for each visitor
fauxcrowd report my-test
```

Any other agent that can run a command and look at a picture can play the visitors too: `fauxcrowd open`, then hand out the lines that `fauxcrowd next` prints. Or name its program in [`agent`](docs/config.md).

Try the example first:

```bash
git clone https://github.com/suenot/fauxcrowd && cd fauxcrowd
npm install
npm test
node cli/fauxcrowd check examples/windowsill-post
node cli/fauxcrowd plan examples/windowsill-post
node cli/fauxcrowd send examples/windowsill-post --limit 2
```

## Why you can trust the comparison, up to a point

- **Blind.** A visitor sees one version, under the same neutral address. Nothing tells it that there is a test, another version or other visitors.
- **The same people on both sides.** Every visitor comes to every version, each time with no memory of the last visit.
- **Chance is measured.** Some visitors come twice, and the report says how often they changed their mind. A difference counts only if it passes an exact test by visitor. With two versions at least 6 visitors must switch the same way.
- **An alarm in the crowd.** Visitors for whom the offer is wrong. If they say yes too, the crowd is too agreeable.
- **Nothing gets out.** Forms, messages and analytics hits stop inside the browser. No false leads, no spoiled statistics.
- **The tool counts, not the model.** Agents decide and talk. Scripts do the arithmetic.

And where trust ends: agents are not buyers, they all think with one model, and you invented them. Fauxcrowd has not been checked against real A/B tests yet. [Method and limits](docs/method.md).

## Cost

A visit is one agent looking at 5 to 20 screenshots. In the example a visit took from 15 to 80 seconds. `fauxcrowd send` prints the tokens when it is done. Start with `--limit 1`, and keep to three visitors at once on a laptop.

## Others in this field

- [PersonaLab](https://github.com/Maryland-State-Innovation-Team/persona-lab) is the closest: A/B tests of prototypes with personas built from your data, with careful statistics. It is made for research and public services, measures whether people finish a task and how they feel, and needs an API key of a model provider. Take it if you have data about your users and want a study.
- [TireKicker](https://github.com/greentechgear/tirekicker), [Croud](https://github.com/jontkaufman/croud), [GhostUser](https://github.com/savkevip/ghostuser) and [Audience](https://github.com/ddvika/audience-testing-skill) send personas to one site and list what is broken or unclear.
- Research: [AgentA/B](https://arxiv.org/abs/2504.09723), [SimAB](https://arxiv.org/abs/2603.01024), [SimGym](https://arxiv.org/abs/2602.01443).

Fauxcrowd is for a narrower question: **which version makes people pay, subscribe or write, and is the difference real?** It runs on the coding agent you already have, with no API key, and it is safe to point at a live site, because visitors only read from it: nothing they send gets out.

## Files

[Every field of a test](docs/config.md) · [Method and limits](docs/method.md) · [Changelog](CHANGELOG.md)

Bugs and results are welcome in the issues, above all runs of past A/B tests with a known outcome.

## Licence

[MIT](LICENSE), the fox included.
