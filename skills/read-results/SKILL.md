---
name: read-results
description: Read the report of a website test with AI visitors and say honestly what it shows - whether the difference is real, where visitors were lost, what they lacked, what to change next. Use after a run, when someone asks what the numbers mean, which variant won, or wants to quote the result.
---

# Read the results

The tool `report` of this plugin writes `report.md` and `results.json` into the run. Its numbers are counted by a script. Do not count anything by hand or from memory: if you need a number that is not there, take it from `results.json` with a script.

## 1. Start with the verdict, whatever it is

- **"No difference beyond chance"** is a result. Say it in the first sentence. Do not present "7 against 6" as a lead.
- **"Could not have shown a difference"** means that there were too few visitors. Say what would be needed.
- **More or less often, beyond chance** holds for these invented visitors. It is a reason to try the variant on real people, not a forecast.

Then look at three things that can take the verdict away: how often repeats agreed, whether the visitors the offer is not for said yes, and how many visits were discarded.

## 2. Find out why

Where variants do not differ, the reasons are often the most useful part, because they are the same on both.

- **Where on the page**: sections that few visitors reached, and sections after which readiness fell.
- **Said yes and did not get through**: the form or the checkout stands in the way.
- **Price they remember** and **what they think the site gives**: if these are wrong, the page does not explain itself.
- **Journals** in `logs`: read the whole path of at least the visitors who changed their mind and those who decided differently on two variants.

## 3. Group what they said, and let the tool count

Read all the answers. Call `report` again with `themes`: the themes you see and the tabs that belong to each.

```json
{ "No word on refunds": ["k101", "b455"], "Price only at the end": ["w365"] }
```

Use a tab only if the visitor really said it. The report then shows how many visits and how many different visitors stand behind every theme. Eight remarks by one visitor with repeats are one person. (In a terminal, write the same into `<run>/themes.json`.)

## 4. Say it

Write for someone who will read one screen:

1. The verdict, in one sentence.
2. What stopped people, with numbers: three to five points, the biggest first.
3. What the next version should do. Say which points rest on many visitors and which are your advice.
4. What this does not show.

The last part is not decoration. Always say that these are agents and not buyers, that they all run on one model, and that the visitors were invented. Never call the share of "yes" a conversion rate, and do not turn it into money.

If someone wants to publish the numbers, they should go out with that last part attached.
