# Method and limits

## The idea

An A/B test shows two versions to different people and counts who acts. Fauxcrowd does it with AI agents before there is any traffic. Each agent plays one invented person, looks at screenshots of one variant in a real browser, scrolls, taps, and decides whether to take one target action.

It answers a narrow question: **would these invented visitors act differently on B than on A, by more than chance?** It does not say how many real people will act.

## What keeps the comparison fair

- **Blind.** A visitor sees one variant, under the same address as all the others. The brief, the tool, the number of the tab and the pictures do not mention a test, a variant or other visitors. How strictly a visitor is kept apart depends on who plays it:
  - **The agent `visitor` in Claude Code** starts with a clean context, without the instructions of the project, and has the one tool `visit`. It can read the name of the plugin in the full name of that tool.
  - **A subagent in Codex** starts fresh as well, but it has the same tools and skills as the main agent, and their descriptions speak of tests. It is told not to look around, not prevented from it. This is what the Codex documentation says; no run has shown it yet.
  - **`fauxcrowd send`** makes each visitor a process of its own in an empty folder, without the owner's instructions, memory or settings. This is the strictest way.
- **The same people on both sides.** Every visitor comes to every variant, each time as a new agent with no memory of the other visit. So variants are compared within one person, and a cast that is a little too kind is too kind to both.
- **Random order.** Each round of visits is shuffled. The seed is in the plan.
- **One version.** If the files of a variant change after planning, the browser refuses to open the run.
- **Leaving is normal.** The brief says that closing the tab is fine and that nobody waits for politeness. Agents like to please, and this only softens it.
- **People the offer is not for.** One or two in the cast. If they say yes too, the crowd is too agreeable, and the report says so.

## Nothing gets out

Forms, messages, sockets and analytics hits stop inside the browser and get a made-up answer. From a live variant the browser only reads. Text that a visitor typed cannot leave in a link either. Hosts that the test does not allow cannot even be found. So a test sends no real leads and leaves no traces in your statistics, apart from the page requests themselves in the log of a live server.

## The statistics

The unit is the visitor, not the visit. For every visitor the share of "yes" on the baseline is taken from the share on the variant. Then a **sign-flip test**: if the variants were the same, each of these differences could just as well have had the other sign. The probability is the share of all sign combinations that give a gap at least as big. With several variants it is corrected by Holm's method. Below 0.05 the report says "beyond chance".

This is strict on small crowds, on purpose. With two variants at least **6 visitors** must switch the same way and none the other way (2 out of 64 combinations, 0.031). Five are not enough (0.063). The plan gives the number before you spend anything.

**Repeats** show the noise. The same visitor comes to the same variant again, and the report says how often the decision came out the same. Repeats do not make the crowd bigger: ten visits of one visitor are still one visitor.

**Readiness**, from 0 to 100, is asked after every screen. It is softer than the decision and moves with the mood of the model. The report shows it beside the verdict, not as the verdict.

## Time

An agent does not feel seconds, so time is calculated:

- new words on the screen, times the share that the visitor says they read: all, 30% for a skim, 5% for a glance
- at 184 words a minute. This is the mean of 17 languages in the IReST study, with a standard deviation of 29 ([Trauzettel-Klosinski and Dietz, 2012](https://iovs.arvojournals.org/article.aspx?articleid=2166061))
- plus 1 s for each screen, 0.7 s for a swipe, 1.5 s for a tap, 0.28 s for a typed character, and the measured loading time of a live variant

Words count only if they can be seen: not hidden, not transparent, not under something else, and not read before. The shares and the seconds for swipes are assumptions of ours. All are in `reading` and can be changed. Use the time to compare variants, not as real seconds.

## What it does not show

- **Agents are not buyers.** They pay nothing. Real people usually say yes less often.
- **They are not independent.** All of them run on one model and reason alike.
- **The cast is invented.** The share of "yes" depends on whom you invite.
- **Some harm is understated.** Agents read more patiently than people and do not tire of animation or waiting.
- **Chance is not the only risk.** A result can be beyond chance for this model and still be wrong for people.

What others found is mixed. In [AgentA/B](https://arxiv.org/abs/2504.09723) 1,000 agents on a shop leaned the same way as people, with far fewer actions per visit. [SimAB](https://arxiv.org/abs/2603.01024) got 67% of 47 past A/B tests right. In an [evaluation on one retailer's tests](https://github.com/egorkogor/synthetic-shoppers-ab-testing) simulated shoppers were right in 10 of 25 held-out comparisons, and always guessing "no effect" was right in 12. So treat a result as a reason to test something on people, not as a replacement for it.

Fauxcrowd itself has not been checked against real A/B tests. If you have a past test with a known outcome, run it through and open an issue with what came out, whichever way it went.
