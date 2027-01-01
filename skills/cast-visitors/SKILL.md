---
name: cast-visitors
description: Invent the visitors for a website test - who they are, how they came, what they can spend and what worries them. Use when visitors.json has to be written or extended, when a run says that there are too few visitors, or when everybody in a test says yes.
---

# Cast the visitors

The result depends on whom you invite. Write the cast before you look at how the variants differ, and do not change it between variants.

## Where people come from

Take them from facts, in this order: what the person knows about their customers, reviews and questions from real users, what the site says about who it is for and who it is not for. Invent the rest. Never put a real person in, and no names or details from a customer base.

## How many

- At least 8 for two variants. The tool needs 6 visitors who switch the same way before it calls a difference more than chance, so 12 to 16 is a comfortable number.
- Give 3 or 4 of them `"repeats": 2`, above all those who might go either way. Without repeats nobody can tell what is chance.
- One or two with `"fit": false`: people the offer is honestly wrong for. They are the alarm. If they say yes as well, the crowd is too agreeable and the run means little.

## What makes a visitor useful

`who` needs:
- age, place, work, in a few words
- what they have already and what they tried before, good or bad
- money: what they could spend on this, as a number
- one worry that would really stop them
- how they read: everything, or headings and prices

`how` needs:
- where the link came from and what they were told, because it sets what they expect
- where they are and what they look at: a phone on a bus is not a desk

Also set `device`, `path` (the page they land on) and `minutes` (how long they give it, 2 to 9).

## Spread

Make them differ in ways that matter for the decision: money, trust, knowledge, hurry. Someone who came to buy, someone who compares three offers, someone who was cheated before, someone who decides in a minute, someone who checks everything. Mix phones and computers the way the real visitors do.

## What to avoid

- Hints about the variants. "Likes short pages" is a trait. "Will like the new short page" is a fixed match.
- Words from the site itself. The visitor should not know the product's own slogans.
- Characters who exist only to agree or to refuse. Each needs a reason for both.
- Types instead of people, like "Millennial, tech-savvy". The agent will play a cliche.

Write the visitors in the language of the site and set `"lang"` in test.json to match.
