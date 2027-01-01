# The two files of a test

A test is a folder with `test.json` and `visitors.json`. The tool `init` of the plugin makes both, and so does `fauxcrowd init <folder>` in a terminal.

## test.json

| Field | Needed | What it is |
| --- | --- | --- |
| `title` | yes | The question of the test, in words |
| `lang` | | `en` (default) or `ru`: the language of the visitors' brief and of the report |
| `address` | yes | The address that visitors see in every variant, like `https://shop.example`. No path |
| `goal.id` | yes | One word for the target action, like `subscribe` |
| `goal.action` | yes | The same as a sentence of the visitor, with the cost in it |
| `goal.want` | | The end of "how likely is it that you will ...". Default: `goal.action` |
| `goal.decisions` | | More decisions, `{ "other-plan": "I choose another service of this site" }`. `ask`, `later` and `leave` are always there, and can be reworded here |
| `goal.success` | | Which decisions count as the target action. Default: `goal.id` |
| `goal.reached` | | What shows that the visitor got through: `{ "submit": "/api/subscribe" }`, `{ "path": "/welcome" }` or `{ "outside": "pay.example" }` |
| `variants` | yes | `{ "id": { "name": "...", "dir": "..." } }` or `"url"` in place of `dir` |
| `baseline` | | The variant that the others are compared with. Default: the first |
| `replies` | | Made-up answers to what pages send: `{ "method": "POST", "path": "/api/x", "status": 200, "json": {} }`. `body` and `type` for anything that is not JSON |
| `outside` | | What to tell a visitor who follows a link to another site: `{ "match": "chat.example", "say": "A chat with the manager opened." }` |
| `allow` | | Hosts from which pages may load scripts, pictures and fonts. `*.cdn.example` works. Google Fonts are always allowed |
| `allowTyped` | | Paths of a live site that may receive typed text with GET, like `/search`. Otherwise such a request is taken for a form and stopped |
| `repeats` | | How many times each visitor comes to each variant. Default 1. A visitor can have a number of their own |
| `parallel` | | How many visitors at once. Default 3 |
| `motion` | | `live` (default) or `stepped`: animation frames are handed out only when a visitor looks. For heavy 3D on a machine without a graphics card |
| `ready` | | A JavaScript condition that is true when a page can be looked at |
| `locale`, `timezone` | | For the browser. Default `en-US` or `ru-RU`, and `UTC` |
| `reading` | | The numbers of the time model, see [method.md](method.md). `{ "wpm": 184 }` |
| `devices` | | More devices, or your own `phone` and `desktop`, as Playwright describes them |
| `maxSteps` | | After this many screens a visitor can only decide and finish. Default 60 |
| `agent` | | Another agent for `fauxcrowd send` in a terminal: a list with the program and its arguments. It gets the brief on standard input and must be able to run `visit` and to look at a picture. `{pictures}` and `{model}` are filled in |
| `browserArgs` | | More arguments for Chromium |

### A variant

- `dir`: a folder with the built site, relative to the test. `/about` finds `about`, `about.html` or `about/index.html`.
- `url`: a preview or a live site. Visitors only read from it.
- `headers`: headers for a closed preview. A value like `"$PREVIEW_KEY"` is taken from the environment, so that the key is not in the file.
- `load`: loading time in seconds, if you want to set it yourself. For a `url` it is measured by `check`.

## visitors.json

A list. Each visitor:

| Field | Needed | What it is |
| --- | --- | --- |
| `id` | yes | A short id, only for you |
| `name` | | For the report. Default: the id |
| `who` | yes | Who this is: life, experience, money, the worry that could stop them |
| `how` | yes | How they got to the site, what they were told, where they are now |
| `fit` | | `false` for someone the offer is not for. Default `true` |
| `device` | | `phone` (default) or `desktop` |
| `path` | | The page they land on. Default `/` |
| `minutes` | | How long they give the site. Default 4 |
| `repeats` | | How many times this visitor comes to each variant |

## Environment

| Variable | What it does |
| --- | --- |
| `FAUXCROWD_BROWSER` | Path of the Chromium or Chrome to use |
| `FAUXCROWD_BROWSER_ARGS` | More arguments for it, like `--no-sandbox` in a container |
| `VISIT_HOME` | Where pictures and open tabs are kept. Default `~/.cache/visit` |

## What a run leaves behind

`<test>/runs/01/` holds `plan.json` (who saw what, the seed, a copy of the test), `logs/` (every step of every visitor), `answers/`, `discarded/`, `report.md` and `results.json`. Screenshots stay in `~/.cache/visit/pictures`; delete them when you no longer need them.
