# Release 1, rules by the Lead Game Designer (24 Dec 2026)

Covers UI-9 (content), BUG-57, MAP-12 (content), BUG-18, BUG-47, BUG-49, BUG-20, BUG-23, BUG-24.
The look (place, colour, size, icons, movement) is in ui_ux.md. If the two differ: this file decides WHICH words and numbers, ui_ux.md decides HOW they look.
Numbers marked (measured) come from my test runs: Türkiye, Normal, seed 7, day 73 (3 March 2027). Scripts: /home/claude/team/release1/lab_lead/ (a.js map counts, b.js news, c.js sliders and actions, d.js ambitions).

---

# 1. UI-9: every action shows its result

## 1.1 General rules

**Fit with the look.** The UI/UX Designer draws the result as a small card with a title and one number per row (pictures/result_slow.png, tax_forecast.png). "Line" in this file means that card: the title says what you did, each number is one row, the date stands above the later numbers. The UI/UX Designer may write "to" instead of the arrow. In rows the groups use short names: Army, Business, Workers, Farmers, Religious, Nationalists, Urban, Minorities.

**U1. Every action gives one result line.** It has up to three parts: what you did, what changed at once (from → to), what comes later (about how much, and on which date). An action without any of the three does not exist: if nothing changed, the line says so (U8).

**U2. The numbers that count.** Only these are ever shown. A change is shown when the displayed number is different AND the real change is at least half of the smallest step.

| Order | Number | Shown as | Smallest step |
| --- | --- | --- | --- |
| 1 | Main number of the action (table 1.3) | from → to | always shown, also when it did not move |
| 2 | Money: one payment | "Cost $0.65 bn" | always, if the action costs money |
| 2 | Money: a year | budget −$41.6 bn → −$48.1 bn a year | 0.1% of GDP |
| 2 | Men in reserve | 1.70M → 1.68M | 1,000 men |
| 3 | Stability, legitimacy, war support | 50 → 45 | 1 |
| 4 | The eight groups | 10 → 14 | 1 |
| 4 | Party support | 29.3% → 31.2% | 0.5 points |
| 5 | Relations with a named country, world tension, public opinion | +12 → +22 | 1 |
| 6 | Output (GDP or of a place) | $108 bn → $129 bn | 0.1% of GDP, or 1% of the place |
| 6 | Growth, inflation, unemployment | 1.9% → 1.0% | 0.1 points |
| 6 | Debt | 24% → 21% of GDP | 1 point |
| 7 | Place: unrest (average), integration, share of a culture | 39 → 31 | 1 |
| 8 | Army: brigades, equipment, organisation | 102% → 105% | 1 brigade, 1 point |
| 8 | Spies: agents, network | 60 → 42 | 1 |
| 8 | Research points a month | 35 → 45 | 1 |

**U3. How many.** At most 3 numbers in the result line, at most 6 in the Journal. A decision card shows 3 as well (today 4). If there are more, the line ends with "and 2 more". A tap on the line opens the full result in the Journal.

**U4. Order and honesty.** First the main number. Then the others, biggest first (size = change divided by its smallest step). If something got worse, the worst of these must be among the 3. The price of an action is never hidden behind "and 2 more".

**U5. At once.** The game takes the numbers directly before and directly after the action, in the same moment, while no game time passes. So the whole difference belongs to the action. Nothing else can be mixed in.

**U6. Later.** A slow action also says what to expect: "about 21 by 3 Sep 2027". Always the word "about", always a date. It means: if nothing else changes. The forecast must call the same rule that the monthly step uses, never a second copy of the numbers. So a fix of a rule corrects the forecast too.

**U7. At the end.** When a slow action finishes, it reports again.
- If the effect comes in one moment (a fort, a spy action, a vote): numbers directly before and after that moment, as in U5.
- If the effect came month by month (diplomats, a programme, a campaign, sanctions): the action keeps its own counter of what it gave. The report shows the full change and our part: "Relations with Greece −28 → −19. Our diplomats brought +12, other things −3."
- The report ends with "As expected." or "Expected 21, became 19."
- If the expected value was missed by more than a third, the report adds the biggest reason if the game knows it ("other things: sanctions −10").

**U8. No change.** "Nothing changed: {reason}." or "Nothing changes yet. First effect on 1 Apr 2027." Never the word "done" alone.

**U9. Stopped.** If you stop an action, or the world stops it (war, land lost, a state ends), the line has three parts: what stays, what you get back, what is lost. "Work on the port at Rize stopped: we lost the land. $0.98 bn is lost."

**U10. Failed.** The line names the failure, the reason when we could know it, what it cost, and when you can try again. If a chance was shown before, it is repeated: "Sabotage in Thessalia failed (the chance was 66%)."

**U11. Fast repeats.** The same action again within 3 seconds of real time gives one line, not several. The "from" stays the first one: "4 infantry brigades ordered. Reserves 1.70M → 1.68M."

**U12. Look it up later.** The Journal gets a section "Results", above "News". First the actions that still run (what is expected, and when), then the finished ones. Each row: date, action, up to 6 numbers from → to, and "expected about 21, became 19". A tap shows the place or the country. It keeps the last 40 finished results, at most 2 years old.

**U13. Secrets.** Never shown, not even in the Journal:
- if our agents will be caught, before the action ends (chance and risk stay visible as today);
- any number of a foreign country that we could not see before the action. Public and always allowed: relations, party support in polls, GDP, unrest stage. Only with intelligence on that country: stability, group opinions, army strength, war plans, network of their spies;
- who is guilty of the 2025 sabotage, also not by a hint in a result. "Fabricate evidence" never says if the accused is in truth guilty;
- who armed our rebels or attacked us in secret, unless they were exposed;
- the exact chance that rigged votes come out. The line says only "It can come out.";
- what a computer country plans or would accept, beyond "They would likely accept" and the reasons shown today.

**U14. Text and result agree.** Every number that a button or card promises must be in the result (line or Journal). If a promised number does not move, that is a fault of the rule, not of the display.

**What the player's old save does.** New list `G.res` starts empty. Actions that already run have no stored start values: they skip "expected" and report only the from → to of the last moment (U5). Nothing else changes.

**Balance.** UI-9 changes no number of the game. But it makes weak actions visible, see 1.5 and decision 2.

**Where in the code.** One new small module `Res` with `snap(scope)`, `line(before, after, main)`, `open(op)`, `close(op)`. Call it at: ui.js:110 (all panel buttons), ui2.js:291-356 (country page), local.js:131-137 (local measures), ui.js:74-78 (cards; `mood`/`moodChange` ui.js:249-253 are replaced by it), ops.js:45 and ops.js:84 (start and end of slow work), sliders ui2.js:426 and ui3.js "change". Month-by-month work without Ops needs its own counter: improve (politics.js monthly), programmes (econ.js applyProg), plans, campaign, backing, claims, local measures with days.

## 1.2 Sliders: the forecast

**S1. While your finger moves the slider** the forecast changes live: the budget first, then at most 3 other numbers.
**S2. Two times, never mixed.** "At once" = the next monthly bill. "In a year" = after 12 monthly steps, if nothing else changes. "To" is today's value plus the effect of the slider only.
**S3. The budget line in Overview uses the same live number.** It must not wait for the month. Small text: "counts from 1 Apr 2027".
**S4. After release** the change is set, as today. The line stays until the page closes: "Taxes 30% → 36%". No message. One Journal row per slider and month (the first "from", the last "to"). There is no end report. The row shows "expected in a year" next to today's value.
**S5. The old position** of the slider stays marked until the page closes, so that you can go back.

Formulas (all exist in the monthly step, econ.js:98-185, economy2.js, society.js monthly). Y = GDP. Growth effect dg:

| Slider | At once (budget a year) | In a year |
| --- | --- | --- |
| Taxes | +Y × points / 100 × (1 + tax technology) | growth −0.15 per point above the start value (+0.08 per point below); business −3 per point and +4 × dg; stability |
| Military | −Y × points / 100 | equipment level (moves 10% of the gap a month); armed forces +8 per point. If the budget does not cover the upkeep, always add: "Upkeep needs $18.9 bn, this pays $15.0 bn" |
| Welfare | −Y × points / 100 | workers +4 per point; stability |
| Education | −Y × points / 100 | research points a month (at once); urban professionals +5 per point; growth +0.1 per point |
| Infrastructure | −Y × points / 100 | growth +0.2 per point |
| Intelligence | −Y × points / 100 | agents (at once) |
| Production, 3 sliders | none | military: equipment ceiling, growth −1.5 × share; consumer: workers and urban professionals a month, inflation; export: growth +4 × share × supply of inputs. Always show all three shares, because one slider moves the others |

Groups reach 1 − 0.88^12 = 78% of their full change in a year. Stability moves 10% of its gap a month, and follows group average × 0.35 + growth × 2 (society.js).
Check of these formulas against real runs with the same seed (measured, effect after 12 months):

| Test | Budget next month | Growth | Groups | Stability |
| --- | --- | --- | --- | --- |
| Taxes 30 → 36 | −41.9 → +55.9 bn | −0.90 | business −16.9, urban −1.4 | −1.7 |
| Military +1 point | −41.9 → −58.2 bn | 0 | armed forces +6.3 | 0 (equipment +3 points) |
| Infrastructure +1 point | −41.9 → −58.2 bn | +0.20 | under 1 | +0.3 |
| Exports 30% → 50% | 0 | +0.55 | workers −3.3, business +1.7 | +0.7 |

The formula for taxes gives business −16.9 and growth −0.90, the same as the run.

**Test for sliders:** same seed, one run with and one without the change. Budget in the next month within $0.5 bn, growth within 0.05, groups within 2, stability within 1.5 after 12 months.

## 1.3 The table: every action

"—" means nothing. Names in {} are filled in. The main number is in bold.

### A. Army and orders

| Action | At once | Expected, when | Reported at the end | Never shown |
| --- | --- | --- | --- | --- |
| Train | **reserves** from → to, cost, slots busy 0 → 1 of 6 | ready on {date} in {place} | brigades 43 → 44, place | — |
| Cancel training | **reserves** from → to, money back (only if training had not begun) | — | — | — |
| Train here / Capital | **training place** {old} → {new} | — | — | — |
| New army | **armies** 1 → 2, brigades in it, general and trait | — | — | — |
| Hold front, Draw front | **hexes of front held**, brigades per hex | brigades in place by {date} | "2nd Army stands on the front" | — |
| Offensive | **goal**, distance in km | none in release 1 (WAR-20 comes later) | weekly line, see N6 | — |
| No orders, Disband | "12 brigades of 2nd Army stay where they are, without orders" | — | — | — |
| Move | **days** to the goal, brigades. New: brigades that find no way: "2 of 5 have no way there" | arrival date | arrival only if the march took 5 days or more, or if it was stopped | — |
| Attack | **odds** and who they favour, brigades that take part | — | won or failed, days, men lost on both sides (casA, casD), hex taken, rest until {date} | enemy organisation in numbers |
| Attack broken off | "Attack on {place} broken off after 3 days, 900 men lost" | — | — | — |
| Sail | **days** at sea, brigades, cost (BUG-16) | landing date, weaker for 3 days | landed at {place}; with or without supply (BUG-30) | enemy brigades that we cannot see |
| Hold, Fire support | "3 brigades hold {place}. Dug in 12%, 1% more each day" | full after {days} days | — | — |
| Mercenaries | **cost**, this year 1 → 2 of 3 | 1 brigade on {date}, then ${} a year | brigades 43 → 44, relations with democracies −2 | — |
| Conscription law | — | **reserves** from → about to, stability, workers, output, vote on {date} | the same numbers from → to, or "rejected: {reason}", stability 48 → 46 | — |
| Mobilise reserves | **stability** 48 → 45, output −3% | {n} brigades by {date} | brigades from → to | — |
| Total war on / off | **reserves** and equipment a month, stability a month | growth and stability in a year | — | — |

### B. Economy

| Action | At once | Expected, when | Reported at the end | Never shown |
| --- | --- | --- | --- | --- |
| Sliders | see 1.2 | see 1.2 | — | — |
| Print money | **budget** a year from → to | inflation from → about to in 6 months | — | — |
| Add a plan | groups from → to (30% of the full opinion counts at once), budget a year | **the promised effect** at 100% on {date in two years} | at 100%: main number from → to | — |
| Drop a plan | **stability** from → to and groups, if under 5 years; bonus lost | — | — | — |
| Programme | cost a year and in total | **output of the area** from → about to, on {date} | output of the area from → to, integration | — |
| Fort, port, mine, university | cost | **the value**: defence there ×1.0 → ×1.4; "brigades can sail from here"; output of the hex from → to; research points from → to. On {date} | the same, from → to | — |
| Choose research | points kept or halved: **points** 210 → 105 | {technology} on {date} | what it changes: "artillery attack +15% → +30%" | — |
| Auto-research | "On: the game chooses the next technology" | — | — | — |
| Investment abroad | cost | **influence** from → about to on {date} | influence and relations from → to | — |

### C. Politics

| Action | At once | Expected, when | Reported at the end | Never shown |
| --- | --- | --- | --- | --- |
| Government action, regime action (all 18) | **first number of its text** from → to, the others | if it lasts: end date. If unrest: "half of it fades in two months" (after BUG-7) | — | — |
| Campaign | cost | **party** 29.3% → about 35% in six months | party from → to, our part +6 | — |
| Pressure on the media | **government parties** 37.5% → 41.0%, legitimacy, urban professionals | again possible on {date} | — | — |
| Rig the vote | "Officials will rig the vote of {date}. It can come out." | — | with the election result. If it comes out: legitimacy −30, stability −20, relations | the chance |
| State of emergency | **legitimacy** 50 → 45 | average unrest from → about to in six months, output −3%, ends on {date} | at the end: unrest, legitimacy, relations with democracies: total from → to | — |
| Constitutional change | — | chance, answer on {date} | new regime, or stability −8 and legitimacy −10, from → to | — |
| Choose an aim | **aim** old → new, where it stands now: "25% of land, now 7%" | — | victory card | — |
| Difficulty | "Hard from today: brigades think every day, attacks from odds of 1.2" | — | — | — |

### D. Diplomacy

| Action | At once | Expected, when | Reported at the end | Never shown |
| --- | --- | --- | --- | --- |
| Improve relations | — | **relations** −28 → about −16 by {date} | relations from → to, our part and the rest | — |
| Envoy: trade, pact, alliance, passage, invitation | envoy leaves | answer on {date}, likely yes or no | yes: what it gives (growth, raw materials, relations). No: the reason and the number still missing: "wants relations of 15, now 8" | — |
| Join or leave a bloc, found one | leave: **relations** with each member | answer on {date} | members 5 → 6, output bonus 0% → 1.4% | — |
| Guarantee, recognise, insult, straits, close our land | **relations** from → to, tension, second country hit | their answer within {n} days | their answer: relations from → to, new sanctions | — |
| Aid on / off | **relations**, cost a year | — | — | — |
| Impose sanctions | **relations** from → to | in force on {date}: their trade −{x}%, growth −{y} points | in force: relations, their growth from → to, their answer | — |
| Lift sanctions | **relations**, our trade | — | — | — |
| Start a claim | relations, tension | **step** 1 → 2 on {date}, last step on {date} | each step: relations, tension, unrest there, from → to. Last: "reason for war" | — |
| Rush, drop, next step, grant rights | speed ×1 → ×2; relations a month; or claim step from → to | new date of the last step | as the step | — |
| Referendum, breakaway, union vote | — | support today {x}%, needs 50%, on {date} | vote in %, hexes from → to, relations, tension | chance of refusal |
| Fund a party openly | cost, relations | **party** 12.0% → about 18% by {date} | party from → to, our part; in government or not | — |
| Volunteers | **reserves**, cost, relations | arrive on {date} | arrived at {place}; men lost when they come home | — |
| Declare war | **relations** with all (average), legitimacy, war support, tension, who sanctions us | who may join them (as today) | peace report | their war plans |
| Offer peace | — | answer on {date} | yes: hexes from → to, people, output, money a year, who left the war. No: "we asked 45, they would give 30" (as today) | — |

### E. Spies

| Action | At once | Expected, when | Reported at the end | Never shown |
| --- | --- | --- | --- | --- |
| Agents +1, +5, − | **agents there** 2 → 3, free 9 → 8 | network 14 → about 26 in six months | — | — |
| Any spy action | **network** 60 → 42, cost | result about {date}, chance, risk | success: the public effect from → to. Failure: U10. Caught: network → 0, relations, tension | that they will be caught; hidden numbers of the target (U13) |
| Gather intelligence | as above | as above | "We see their army and plans until {date}" | — |
| Investigate 2025 | cost | **investigation** 28% → about 42% on {date} | from → to, or "found nothing new" | the guilty country |

### F. Local measures

| Action | At once | Expected, when | Reported at the end | Never shown |
| --- | --- | --- | --- | --- |
| Police, curfew | groups, legitimacy, output of the district | **unrest there** 39 → about 28 by {date} | unrest from → to; "it will rise again" | — |
| Talks, arrests | — | **unrest there**, on {date}. Arrests: "one time in three it backfires" | unrest, groups, legitimacy from → to; backfired or not | — |
| Schools, bilingual, resettlement, assimilation | groups, relations with democracies | **our culture** 46% → about 60% and integration, unrest, by {date} | from → to, our part | — |
| Autonomy, revoke | **groups** from → to | unrest there from → about to in six months | one Journal row after six months | — |

### G. Cards and goals

| Action | At once | Expected, when | Reported at the end | Never shown |
| --- | --- | --- | --- | --- |
| Choice on a card | up to 3 numbers from → to (today: "+3 (now 48)") | if the text names a time: the date | if it has a later effect | a surprise that comes later: "This may have consequences" only if the card text says so |
| Goal reached | reward as real numbers, with the bonus of the group, which no text mentions today | — | — | — |
| Goal missed | what you lost: "Legitimacy 54 → 53, Workers 12 → 6" | party goal: "costs votes at the next election" | — | — |

## 1.4 Examples in the exact words

The numbers in 1 to 3 are measured. In 4 and 5 they come from the formulas. In 6 and 7 they only show the form.

1. Taxes (measured): **Budget −$41.6 bn → +$56.0 bn a year.** In a year: growth 1.9% → 1.0%, business 0 → −17, stability 41 → 40.
2. Law and order (measured, region from the player's review): **Law and order: unrest 15 → 7 on average. Religious conservatives 10 → 14, urban professionals −17 → −19.** Half of it fades in two months.
3. Industry programme in the district Ankara, start (measured): **Work starts in Ankara district: $21.5 bn a year for 18 months.** Output there $108 bn → about $129 bn a year by 1 Sep 2028. End: **Industry programme in Ankara district is finished. Output there $108 bn → $129 bn a year.**
4. Fort: **Fortified line at Edirne: cost $0.65 bn, ready on 1 Jun 2027.** End: **Fort at Edirne is ready. Defence there ×1.0 → ×1.4.**
5. Sabotage: **Agents prepare sabotage in Thessalia. Network 60 → 42, cost $0.33 bn.** Result about 17 Apr 2027, chance 66%, risk 27%. End, failed: **Sabotage in Thessalia failed (the chance was 66%). Nobody was caught. You can try again when the network is at 30.**
6. Failed attack: **Attack on Yerevan failed after 9 days. We lost 2,100 men, they lost 1,400. 3 brigades rest until about 28 Mar.**
7. Diplomats: **Relations with Greece −28 → −19 in six months. Our diplomats brought +12, other things −3.**

## 1.5 What UI-9 will make visible

Some actions hardly do anything (measured). Welfare +3 points costs $49 bn a year. After a year workers are 9 points happier, and stability rises by about 0.3 of a point. Infrastructure +1 point costs $16 bn a year and brings 0.2 points of growth. UI-9 will show that honestly. See decision 2.

A second point: the fix of BUG-7 changes a rule that nobody planned. Today a drop of unrest by 8 or less never comes back, because of the rounding. So "Law and order" (−8) lasts forever. After the fix it fades, half in two months. The text must say so.

## 1.6 Tests for UI-9

- T1: a script presses all 47 kinds, all sliders, 10 cards, a move, an attack, a peace offer. Each gives one line, with at least one number or the words "Nothing changed" or a date. Target 47 of 47, today 5.
- T2: for each: "from" and "to" are equal to the state before and after, rounded.
- T3: for each button text with a number: the number is in the result (U14).
- T4: improve relations, programme, campaign: our part + the rest = the full change.
- T5: an old save with a running envoy, fort and spy action: all three end without an error and with a line.
- T6: the word search "guilty", caught, or a hidden number in lines of running spy actions: none.
- T7: Journal "Results" never has more than 40 finished rows. Save file grows by less than 15 KB.

---

# 2. BUG-57: big news

**Rules**
- **N1. Three kinds.** A card stops the clock. A message is one line for some seconds, without a stop. The rest is one line in the Journal.
- **N2. Ours, near, far.** Ours: we are part of it. Near: a neighbour, an ally or partner, a country we guarantee, press, fight or befriend, or a target of our ambition. Far: all others. A great power (rank 1 to 4) counts as near.
- **N3. Every piece of news says what changed for us or for the map,** in the words of UI-9, and has "Show".
- **N4. Limits in any 30 days.** Cards about others: 1. Messages about others: 4. What is over the limit goes to the Journal, and the Journal tab shows how many lines are new. News about us has no limit, but N6 bundles it. A card about others never comes within 10 days after another card, then it becomes a message.
- **N5. Clean Journal.** Lines about single brigades appear only for our own brigades and for those of allies in our war. In my test 197 of 355 lines in two quiet years were foreign brigades (measured).
- **N6. Bundles.** The same kind of news about us within 7 days becomes one line. Armies that the AI moves for you report once a week: "1st Army this week: 4 attacks won, 1 failed, 6 hexes taken, 1,900 men lost." Attacks that you ordered by hand report one by one.

| Event | Ours | Near | Far |
| --- | --- | --- | --- |
| War declared | card (today) | message | message |
| A country joins a war | message | message | Journal |
| A capital falls | card, also when we take one | card | message |
| Peace or ceasefire | card with land from → to | message with land | Journal; message from 50 hexes |
| A country gives up, ends or is born | card (today) | message | message |
| Coup, revolution, civil war | card (today) | message | Journal |
| Uprising | card (today) | message | Journal |
| Sanctions on us, or lifted | message: "Germany puts sanctions on us. Our growth 1.9% → 1.6%" | Journal | Journal |
| Someone ends a treaty, aid or trade with us | message with what is lost | Journal | — |
| An attack ends, won or failed (we attack or defend) | message | Journal (ally in our war) | — |
| City over 100,000 changes hands | message (today) | Journal, message from 1 million | Journal, message from 1 million |
| Land without a city lost | bundle (N6) | — | — |
| Vote, breakaway, annexation | card (today) | message | Journal |
| Election | card (today) | message only if another party leads the new government | Journal |
| Bankruptcy | card (today a message) | message | Journal |
| Troops gather | at our border: message (today) | message | Journal |
| New alliance or pact | message | message if it is with our enemy or next to us | Journal |
| Our rank changes | new tier: card (today). Inside a tier: Journal "rank 7 → 6" | — | — |
| Investigation of 2025 | see BUG-23 | message | message |

**Exact words.** Capital, near: title "Yerevan has fallen", text "Azerbaijan holds the capital of Armenia. The government moves to Gyumri. Armenia has lost 34% of its land.", buttons "Show on the map" and "Continue". Peace, near: "Azerbaijan and Armenia make peace. Armenia loses 14 hexes, 18% of its land."

**How often.** In three quiet runs of 24 to 30 months this kind of big news came in 5 or 6 months, at most 3 in one month (measured). So the limits only matter in years with many wars.

**Code.** One function `News.tell(kind, countries, text, hex)` decides the kind. Call it from flipHex (sim.js:298, peace.js:45), makePeace (sim.js:590), battles that end (sim.js:330-404: a battle in the old list, not in the new one, and not won = failed), Pol.declare (politics.js:136, 166), every push to `G.dip.sanc`, coup and civilWar (society.js), Econ.default, breakaway and votes (claims.js), capitulations (military2.js). `autoPause('capital')` is replaced by the card.
**Old save.** Counters `G.news` start at 0. The present Journal lines stay.
**Balance.** None.
**Test.** Set each event by script, once ours, once near, once far: the right kind appears. Six capitals fall in one month: 1 card, 4 messages, 1 Journal line. A 9-day attack that fails gives exactly one line with the losses of battle.casA and casD.

This is not the Gazette (EVT-5): no front page, no new choices.

---

# 3. MAP-12: signs on the map, content

## 3.1 Rules

- **M1.** A sign shows something that has an effect in the rules today. No sign for decoration.
- **M2.** All signs of all countries are visible, except: training place and building sites (own only). Fog hides brigades, not buildings.
- **M3.** A sign appears, changes and disappears on the same day as the thing itself. It is worked out from the save, never stored, so old saves show all signs at once.
- **M4.** Every sign is explained in the hex card with words and a number. One list "What do the signs mean?" is next to the map modes.
- **M5. Zoom** (width of a hex on screen, the steps the game uses already): Far under 11 px, Middle 11 to 22, Near 22 to 44, Close from 44.
- **M6. Space.** Far: only capitals. Middle: at most 1 sign per hex. Near: at most 2. Close: at most 4. Order when there is no space: capital, fort, building site, being taken, war damage, unrest, port, factory, mine, university, training place. The city sign is the ground on which the others stand and does not count.
- **M7. Contested places come first.** Brigades and battles always stay readable above signs.
- **M8.** The signs are on in the modes Political, Unrest (only cities and unrest), Resources (only cities, mines, factories, ports) and Supply (only cities, ports, capitals). Off in the others. One switch "Signs" turns them off everywhere.

## 3.2 The signs

| Sign | Exact meaning | Zoom | Appears, changes, disappears | What you learn | Words in the hex card |
| --- | --- | --- | --- | --- | --- |
| **City, 3 sizes** | Hex with terrain City (484 on the map, 45 in Türkiye). Size by people living in the hex now (G.pop): small under 500,000 (299 hexes), large 500,000 to 2 million (155), very large from 2 million (30) | large ones from Middle, all from Near | Always there. The size changes when people flee or arrive (change only at 5% beyond the border, against flicker) | Hard to take: defence ×1.8, tanks 60%. Gives supply. Counts more in the war score | "Large city, 1.2M people. Defence ×1.8. Takes 12 days to occupy." |
| **Town** (plain dot) | Place with a name that is not terrain City | Near | Fixed | Only a name, no effect | — |
| **Capital** | Seat of the government now (countries[c].cap) | all | Moves on the day the government moves. If the home capital is lost, the lost one shows a broken sign until it is retaken or peace comes | Its fall brings the enemy closer to giving up (+40 in peace talks) | "Capital of Armenia" / "Old capital, lost on 3 Mar" |
| **Fort** | G.fort = 1 | Middle | On the day the work ends. Stays when the hex changes hands: then it helps the new holder. Never disappears in release 1 | Defence here ×1.4. Go around it or bring more | "Fort: defence ×1.4 for {holder}" |
| **Port** | M.flags & 2 (273 on the map, 22 in Türkiye) | Near; also Middle while you choose a place to sail | On the day the work ends. Stays when captured. A captured port shows "no supply" until it gives supply (BUG-30) | Brigades can sail from here | "Port: brigades can sail from here" |
| **Mine, 2 kinds** | Deposit: the hex has coal, iron, metals, oil, gas, nuclear or rare earths (1,579 on the map, 73 in Türkiye). Mine: a finished mine project (G.projects) | mine from Near, deposit only Close | Mine on the day the work ends | Where a mine can be built (BUG-11: only on a deposit). A mine: output here +50% | "Iron deposit: a mine can be built here" / "Iron mine: output +50%" |
| **Factory, 2 sizes** | Terrain City and the hex makes at least 2% of the output of its country and $1 bn a year (184 on the map in 43 countries, 7 in Türkiye: Istanbul 3, Ankara 2, İzmir, Bursa). Bigger sign: investment has raised its output by 10% or more (G.hm ≥ 1.10) | Near | Checked on the first day of a month. Goes when it falls under 1.8% | These few places carry the economy: protect yours, strike theirs. The bigger sign is the visible result of your programme | "Industrial centre: 2.8% of our output. Investment +19%" |
| **University** | A finished university project | Close | On the day the work ends. Goes to the new holder on the map, but the bonus stays with the builder: today's rule, unchanged | Research +2% | "University: research +2%" |
| **Building site** | Own running project (Ops "proj") | Middle | On the tap "Build". Replaced by the finished sign, or gone if the land is lost | Your order works, and how long it takes | "Port: 112 days left" |
| **Unrest, 4 stages** | Protests from 40, strikes 60, riots 75, armed insurgency 90. One sign per district at Near and Close, one per region at Middle. The sign stands on the most restless hex. The area shows a stage when at least 3 hexes, or a quarter of its hexes, have reached it | Middle | Checked every 5 days. A stage goes down only when unrest is 5 points under its border, against flicker | Where trouble is, how bad, and if your measure works. Output lost at the border of each stage: 18%, 33%, 44%, 50%. Two months of riots over a whole region bring an uprising | "Strikes in Şırnak: unrest 63, output −34%" |
| **War damage, 3 levels** | Output lost by damage: light 5 to 14%, heavy 15 to 29%, destroyed from 30% | Near; heavy and destroyed from Middle | Appears after sabotage, riots, a disaster or fighting, on the day it reaches 5%. Goes away under 5% | What the war cost this place, and that it recovers | "Damage: output −22%, falls by 2 points a month" |
| **Training place** | The hex you chose (G.rally), or the capital. Own only | Near | On the tap "Train here". Back to the capital if the hex is lost or cut off, with a message | Where new brigades appear | "Training place: 2 brigades, the next on 14 Apr" |
| **Being taken** | A running occupation (G.occ), ours or on our land | Near | From the first day to the last | How many days are left, and if it is slowed or stopped | exists today: "Taking it: 3 days left" |

**War damage: where the number comes from.** Today it is spread over G.hm (which programmes also raise) and G.pop, and most of it never heals. BUG-10 and BUG-53 need losses that end. So there should be ONE store for losses that heal: `G.dmg`, whole percent per hex, 0 to 60. Output of a hex × (1 − dmg / 100). It heals by 2 points a month when there is no battle and no riot in the hex. Sabotage, curfew, strikes, riots and disasters write into it instead of G.hm. The sizes and healing times of sabotage, strikes and curfews belong to the Economy Designer. If those rules use other values, the sign only reads the number.
Old save: `G.dmg` missing = 0 everywhere. Old permanent losses in G.hm stay as they are: hexes with G.hm under 0.95 show the sign with "old damage, a programme repairs it".
Whether battles write into it is decision 1.

**Balance.** MAP-12 itself: none. G.dmg: see BUG-10, BUG-53 and decision 1.
**Code.** render.js drawOverlay reads none of these values today (map_art.md). hexPx is there. Data: ui.js showHex for the words.
**Test.** Repeat the pixel test of the Map Artist (review/map_art/shots2.py): fort, port, mine, university, training place, unrest 90, damage 40%, alliance. Today 0 pixels for all. After: more than 0 for all but the alliance. At every zoom no brigade number is covered. An old save shows its finished forts and ports on the first picture.

---

# 4. Goals and aims

**BUG-18, "Win the election" is judged before the vote.** Two rules.
(a) The vote is held on the date the game names. Move the check from the monthly step (politics.js:361) to the daily step for every country: if today ≥ p.next and there are elections, hold it.
(b) The goal is judged by the vote, not by the calendar: when `p.last.d` is later than the start of the goal, it is won if the named party leads the government, else missed. ops.js:216-218. If there is no election any more (coup, new regime, elections suspended), the goal is withdrawn: no reward, no penalty.
- Player sees: "Goal reached: AK Party stays in government with 31.4%. Legitimacy 50 → 56." Or: "The goal ‘Win the election’ is gone: there is no election any more."
- Old save: works at once. If the date has passed and no vote was held, it is held on the next day.
- Test: Türkiye, set p.next to the 15th of a month. The vote is on the 15th. Force a defeat: goal missed. Force a win: goal won on the same day, never before.
- Balance: none. The random numbers fall in another order, so a run with a fixed seed differs from before.

**BUG-47, goals with a slider are won in a few days.** Three goals ("Cut taxes", "Raise welfare", "Spend more on defence") and "Fix the budget" count only when you hold the target for 6 months without a break (180 days). The bar shows the days held. If you move back, the count starts again. The reward comes at the end.
- politics2.js:234-236, ops.js "budget". New field `d.since`: the day on which the target was reached, empty when it is not. Won when today − since ≥ 180. Deadline 365 days (today 300).
- These goals are not offered when they work against you: "Cut taxes", "Raise welfare" and "Spend more on defence" not while the deficit is over 3% of GDP.
- Player sees: "Target reached: welfare 22.1% → 23.1%. Hold it until 4 Sep 2027." If broken: "‘Raise welfare’ starts again: welfare is back at 22.1%."
- "Invest at home" stays: a programme cannot be cancelled, so it is a real commitment.
- Old save: running goals get since = today if the target is met now. If fewer than 200 days are left, the deadline moves to today + 200.
- Test: welfare +1, back after 6 days: not won. Held for 180 days: won on day 180 to 183.
- Balance: about 1 or 2 fewer quick rewards a year for a player who follows goals (measured by the Lead Designer review: welfare in 1 to 2 days, tax cut in 1 day).

**BUG-49, aims that are won without playing.** An aim always asks for more than you have on the first day.
- **Conquer:** hold a quarter of all land on the map. If your country began with more than 15%, the target is its first share plus 10 points. Only Russia is above that: 36.9% (measured), target 47%. All others stay at 25%.
- **Top economy:** the largest economy for two years. If your country began as the largest, it must be 1.5 times as large as the second. Only Germany: $5,453 bn against $4,265 bn = 1.28 times (measured).
- **National ambition of five countries is won by waiting:** Finland, Spain, Belarus, Kosovo and Northern Cyprus only have to keep their land for five years. Finland was at 49% after 900 days without one action (measured). New: only days count on which you hold 98% of your land AND stability is 60 or more. Finland's stability fell from 59 to 50 in that run, so waiting alone does not win. The days add up and do not need to be in a row. The texts add "with stability of 60 or more".
- The first share and the first economy come from the map data (controller0, w.gdp), so old saves know them.
- An aim that is already met cannot be chosen: the button says "Already true".
- The aim card shows for every aim where you stand: "Conquer: hold 47% of all land. Now 37%."
- Code: world2.js:64-70 (AIMS), 280 (topDays), 324 (case hold), aimCard.
- Old save: an aim or ambition already won stays won. For the five countries the old days count for as many as the present bar shows.
- Test: Russia and Germany, 3 years without an action: no victory card. Finland, 3 years: ambition under 20%.
- This is not the later path of steps (POL-11, POL-12).

---

# 5. New game and the mystery of 2025

**BUG-20, every new game starts the same.** Each new game draws a new random start number (seed). `newGame(country, difficulty, seed)`, core.js:144: if no seed is given, a random 32-bit number. The guilty country is drawn with the same number (today Math.random, politics.js:49 region), so one number means one game. The Game page shows "Game number 2483915027", for fault reports.
- Old save: keeps its present number, the line shows nothing.
- Test: two new games as Türkiye without actions: different first goals or first cards by day 60 in at least 9 of 10 pairs. (I tried 5 different numbers: 5 different openings.) Two games with the same number and no actions: same Journal after 200 days. All old tests must pass seed 2026.
- Balance: none on average.

**BUG-23, no race for the truth.** Computer countries investigate with the same action as you. Each month, each of the 8 investigating countries has a 10% chance to finish one investigation. It brings 8 + 0.15 × √GDP points, like yours (politics.js "probe"). This replaces 0.12 to 0.27 points a month (politics.js:418-421).
- Result (4,000 simulated races): the first computer country has the truth after 3.3 years in the middle case, after 2.1 years in one of ten, after 4.5 years in nine of ten. You need about 8 investigations, that is 8 months if you never stop (Türkiye). So you can win, but not if you forget it.
- The guilty country also pretends to investigate if it is one of the eight (Germany, the United Kingdom, France or Poland can be guilty). It stops at 60 and can never publish. Today it could accuse itself.
- Player sees in Diplomacy: "Others: Germany leads with about 40%" (rounded to 10). Messages when the first foreign country passes 50 and 80: "Germany is close to the truth about 2025: about 80%. We are at 42%." If the guilty one leads, the next one is named above 60.
- Old save: their points stay and grow at the new speed.
- Test: 20 runs of the formula: middle between 2.5 and 4.5 years. No run in which a country proves its own guilt.
- Balance: relations with the guilty country fall for all of Europe much earlier, in most games in years 2 to 5. Before, this happened only when the player did it.

**BUG-24, your own country can be guilty.** The player's country is never drawn (politics.js:22 and init). The text of the design document "the guilty country is random" stays true for all others. The sentence "Europe now knows it was us" is removed.
- Why: the game has no rules for hiding guilt. The card "Two suspects" offers to accuse yourself, which makes no sense. A story in which you hide it would be a new system.
- Old save: if the truth is not out and the guilty country is the player's, draw a new one when loading. The same when you take over another country (nation.js:lead).
- Test: 2,000 new games as Türkiye, Poland, Germany: never the player. "Accuse" never names the player.
- Balance: none.

---

# 6. Decisions for the CEO

1. **Should battles damage the place where they are fought?** Today a battle leaves almost nothing behind, so a sign for war damage would mostly show sabotage and riots.
   - A: Yes. Each day of battle costs the place 3% of its output, up to 30%. It heals by 2 points a month.
   - B: No. The sign shows only damage that exists today.
   - My recommendation: A, because then you see where the war was, and land you fight for is worth less when you get it. Balance (measured outside the game rules, 700 days, two wars running): a normal battle lasts 4 days, so the place loses 12% for 6 months. For a whole country at war the loss stays at or under 0.5% of its output. Between 34 and 72 hexes on the map would show the sign. With 1% a day it would be only 7 to 17, too few to see.

2. **UI-9 will show that some actions do almost nothing. What do we do with them?** Example: welfare +3 points costs $49 bn a year and moves stability by less than 1 point.
   - A: Show it honestly now, and make the weak actions stronger in a later release.
   - B: Show it, and in release 1 already make the weakest ones strong enough that a full point on every slider moves at least one important number by 1 or more within a year.
   - My recommendation: B, because "Stability 41 → 41" is exactly the moment in which you lose interest. The Economy Designer would set the numbers.

Everything else in this file I decided myself.

# 7. Not sure

- War damage of 3% a day and healing of 2 points a month were counted beside a run, not inside it. The loss did not act back on the war.
- One shared store for damage (G.dmg) touches BUG-10 and BUG-53. The Economy Designer must agree.
- I saw the pictures of the UI/UX Designer, but ui_ux.md was not there yet when I finished. The signs in the picture match my list. Three things are not in the picture: "being taken", "deposit" and the bigger factory. If they make the map too full, drop "deposit" first: the hex card already names the resource.
- I did not test wars with many battles, so the weekly bundle (N6) is judged by reading only.
- My runs are 1 to 3 seeds each, up to 2.5 years.
