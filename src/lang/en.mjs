const mm = t => { t = Math.round(t); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const num = (x, d = 1) => Number.isFinite(x) ? x.toFixed(d) : '-';
export default {
  mm, num,
  // What a visitor sees after each command. Nothing here may hint at a test, a variant or other visitors.
  visit: {
    picture: f => `Picture: ${f}`, address: a => `Address: ${a}`, scrolled: p => `Scrolled: ${p}% of the page`,
    clock: (t, max) => `You have been here ${mm(t)} of about ${max} min`,
    late: 'Your time is up. Decide and finish.',
    opened: s => s ? `The page opened in ${num(s)} s.` : 'The page opened.',
    newPage: s => s ? `A new page opened in ${num(s)} s.` : 'A new page opened.',
    noScroll: 'The page does not scroll any further.',
    tapped: w => `Tapped: ${w || 'an empty spot'}`,
    options: o => `The list offers: ${o.join(' | ')}. To choose: pick, with the name of the option`,
    outside: u => `Another site opened in a new tab: ${u}. You glanced at it and came back.`,
    mail: u => `Your mail or phone app opened for ${u}. Nothing was sent.`,
    noBack: 'There is nowhere to go back to.',
    noted: (t, d) => `Noted at ${mm(t)}: ${d}. Now do what you would really do next, then finish.`,
    done: 'The tab is closed. Nothing more to do: answer with the one word "done".',
    sent: 'Sent', sentPage: 'The form was accepted.',
    bad: m => `Did not work: ${m}`,
    needRead: 'add read (full, skim or glance): how you read the screen you were just looking at',
    needNumber: (k, max) => `add ${k}, a number from 0 to ${max}`,
    nothingThere: t => `cannot see "${t}" on this screen. Scroll to it, or give a point in picture pixels`,
    offPicture: 'this point is outside the picture', noList: 'there is no list on this screen with this option',
    decisionIs: l => `the decision can be: ${l.join(', ')}`, why: 'after the decision say why in one phrase',
    decideFirst: 'record a decision first, with decide', badAnswers: m => `the answers are not valid JSON (${m}). Send them again`,
    missing: l => `the answers lack: ${l.join(', ')}. Send them again, all fields`,
    commands: l => `the commands are: ${l.join(', ')}`, notOpen: 'the tab is not open yet: start comes first', isOpen: 'the tab is already open: use look to see it',
    closed: 'this tab is already closed', unknown: 'there is no such tab', busy: 'the last action is still going, one at a time', steps: 'that was a lot of steps. Decide and finish',
  },
  brief: ({ id, v, goal, decisions, phone, tool }) => `You play one living person who has opened a website. Not an expert, not a designer, not a reviewer. Think and act the way this person would with their own money and time.

WHO YOU ARE. ${v.who}

HOW YOU GOT HERE. ${v.how} You are ready to spend about ${v.minutes} min. If nothing catches you, you leave sooner.

HOW TO LOOK. The site is open ${phone ? 'on a phone' : 'in a desktop browser'}. ${tool ? `You drive it with the tool visit. The number of your tab is ${id}: give it as "tab" in every call. Each answer carries a picture of the screen, that is the only way you see the site. Begin with do: "start"
Then one action at a time. In "do" comes its name, next to it what it needs:
scroll     "screens": down, 0.5, 1, 3 (flick through fast), -1 is up
tap        "text": something you can see; or "x" and "y" in picture pixels
type       "text": what to type, "into": the field (without it: into the field you tapped)
pick       "text": the option to choose from a drop-down list
key        "text": the key to press, like Enter
back       go back
decide     "decision": like ${Object.keys(decisions)[0]}, "why": one phrase. Record the decision at the moment you make it
look       take the picture again
With every action but start and look always say how it was with the screen you were just looking at:
"read"     full, skim or glance: you read all of it, ran your eyes over it, or only glanced. Be honest: people rarely read everything
"stay"     0-10, how much you want to stay on this site
"want"     0-100, how likely it is that you will do this: ${goal.want} (0 if you have not seen that it exists)
"note"     the thought in your head, up to 15 words
Example: {"tab":"${id}","do":"scroll","screens":1,"read":"skim","stay":6,"want":10,"note":"nice, but what do they sell?"}` : `You drive it with the command visit in Bash, and the number of your tab is ${id}. Each command prints the path of a picture of the screen: open it with Read, that is the only way you see the site. Begin with: visit ${id} start
Then one action at a time:
visit ${id} scroll 1 ...               down, the number is screens: 0.5, 1, 3 (flick through fast), -1 is up
visit ${id} tap "Text" ...             tap something you can see; or tap X Y in picture pixels
visit ${id} type "text" --into "Email" ...   type into a field (without --into: into the field you tapped)
visit ${id} pick "Option" ...          choose from a drop-down list
visit ${id} key Enter ...              press a key
visit ${id} back ...                   go back
visit ${id} decide ${Object.keys(decisions)[0]} "why" ...   record the decision at the moment you make it
visit ${id} look                       take the picture again
In place of the dots always say how it was with the screen you were just looking at:
--read full|skim|glance   you read all of it, ran your eyes over it, or only glanced. Be honest: people rarely read everything
--stay 0-10               how much you want to stay on this site
--want 0-100              how likely it is that you will do this: ${goal.want} (0 if you have not seen that it exists)
--note "..."              the thought in your head, up to 15 words
Example: visit ${id} scroll 1 --read skim --stay 6 --want 10 --note "nice, but what do they sell?"`}
The answer shows how long you have been here. When your time is up, decide and finish.

DECISIONS
${Object.entries(decisions).map(([k, t]) => `${k.padEnd(10)} ${t}`).join('\n')}
Each of them is fine, and closing the tab after two screens is fine too: most people do exactly that. Nobody expects you to be polite. Do not praise or scold the site for effect. Liking how it looks and being ready to act are different things. Decide when you have really decided, not at the end; if you change your mind later, record decide again.
After "${Object.keys(decisions)[0]}" do what this person would do next: find where to tap, fill the fields with made-up details. Nothing you send leaves this tab. If you are tired of looking for it, give up.

${tool ? `Use only the tool visit. Do not open files, other tools or sites, and do not look anything up about this site.` : `Use only the command visit, and Read for its pictures. Do not open other files, tools or sites, and do not look anything up about this site.`}

${tool ? `AT THE END close the tab with your answers, short and in your own words. It is do: "finish" with "answers":
` : `AT THE END close the tab with your answers, short and in your own words, as JSON:
visit ${id} finish <<'END'
`}{"offer":"what this site gives you, as you understood it, in one phrase","price":"the price you remember, or null","decided_where":"what was on the screen when you decided","tipped":"what settled it","lost":"where it got boring, unclear, or you wanted to leave, or null","missing":"what you lacked to say yes, or null","annoyed":"what annoyed you, or null","liked":"what you liked, or null"}${tool ? '' : '\nEND'}`,
  report: {
    head: (n, people) => `${n} visits by ${people} simulated visitors. Each visit was a separate AI agent that saw one variant only and was not told about the others. This is a hint about the variants, not a conversion rate.`,
    same: (b, v) => `**${v} against ${b}: no difference beyond chance.**`,
    more: (b, v) => `**${v} got the target action more often than ${b}, beyond what chance explains among these visitors.**`,
    fewer: (b, v) => `**${v} got the target action less often than ${b}, beyond what chance explains among these visitors.**`,
    blind: (n, k) => `**This run could not have shown a difference: it has ${n} visitors, and at least ${k} must switch the same way.** Add visitors before you draw anything from it.`,
    one: '**Only one variant: nothing to compare.**',
    what: 'What they decided', variant: 'Variant', baseline: 'baseline', visits: 'Visits', through: 'Of them got through', time: 'Time to that decision, median', range: 'range', want: 'Readiness at the end, mean of 0-100',
    real: 'Is the difference real',
    pair: r => `${r.name}: ${r.up} of ${r.people} visitors leaned towards it, ${r.down} away from it, the rest decided the same. Chance alone gives a gap this big with probability ${num(r.pAdjusted, 3)}.`,
    wantPair: r => `Readiness, a second and softer measure: ${r.wantDiff >= 0 ? '+' : ''}${num(r.wantDiff)} points against the baseline, probability by chance ${num(r.wantP, 3)}.`,
    timePair: r => `Time to any decision, yes or no: on ${r.name} ${r.sooner} visitors decided sooner and ${r.later} later than on the baseline, median difference ${r.timeDiff < 0 ? '-' : '+'}${mm(Math.abs(r.timeDiff))}, probability by chance ${num(r.timeP, 3)}.`,
    steady: s => s.pairs ? `When the same visitor came to the same variant again, the decision was the same in ${s.same} of ${s.pairs} pairs. What changes between repeats is pure chance.` : 'There were no repeats, so this run does not show how much of the result is chance. Repeat at least some of the visitors.',
    needs: (k, n) => `With this set-up at least ${k} of ${n} visitors must switch the same way, and none the other way, before the tool calls it more than chance. Smaller effects stay invisible.`,
    fit: (x, n) => `Visitors the offer is not for took the target action in ${x} of ${n} visits.${n && x / n > 0.34 ? ' That is a lot: the visitors may be too agreeable, treat every "yes" here with care.' : ''}`,
    people: 'By visitor', visitor: 'Visitor', notFor: 'not for them',
    page: 'Where on the page', pageNote: 'Sections are named by their headings. Seen: how many visits had it on the screen. Time and shift go to the section that took up most of the screen: how long it was read, and how readiness to act moved after it, on average.', section: 'Section', seen: 'Seen', after: 'After', shift: 'Shift', spent: 'Time on it',
    words: 'In their own words', fields: { offer: 'What they think the site gives', price: 'Price they remember', tipped: 'What settled it', lost: 'Where they got lost', missing: 'What they lacked to say yes', annoyed: 'What annoyed them', liked: 'What they liked' },
    themes: 'Themes', theme: 'Theme', persons: 'Different visitors',
    limits: 'What this does not show',
    limit: [
      'These are agents, not buyers. They pay nothing, and real people usually say yes less often. Never quote these shares as a conversion rate.',
      'All visitors run on the same model and reason alike, so the visits are not independent people.',
      'The visitors are invented. The share of "yes" depends on whom you invite; only the comparison between variants means something.',
      'Agents read more carefully than people and do not tire of animation or waiting, so harm from those is more likely understated.',
      'Use the result to choose what to put in front of real people, not instead of them.',
    ],
    how: 'How it was measured',
    howText: (r, load) => `Time is calculated, because an agent does not feel seconds: new words on each screen times the share the visitor read (all, ${Math.round(r.skim * 100)}% for a skim, ${Math.round(r.glance * 100)}% for a glance) at ${r.wpm} words a minute, plus ${r.screen} s for each screen, ${r.swipe} s for a swipe and ${r.tap} s for a tap. ${load ? 'Loading time was measured on the machine that ran the check.' : 'Loading time is not included.'} Compare variants with it, do not read it as seconds of real people.`,
    gaps: (d, o) => `Left out: ${d} broken visits were discarded, ${o} never finished.`, made: 'Run', seed: 'seed', changed: 'The files of a variant changed after the run was planned, so some visits may have seen another version.',
    none: '-',
  },
};
