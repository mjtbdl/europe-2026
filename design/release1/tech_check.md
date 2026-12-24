# Release 1: technical check (Technical Lead, 24 Dec 2026)

Read: BRIEF.md, lead_designer.md (LD), ui_ux.md (UI), economy.md (ECO), politics_war.md (WAR), the code, tests/ and tools/.
I changed nothing in the game, the website, the documents or the lab copies. Test runs put the two lab copies together in memory only.

## 0. The short answer
- The rules can be built on today's code. Old saves can go on. A few rules must change first (part 1).
- The code changes of ECO and WAR fit together: 66 of 66 text changes of ECO also fit into the copy of WAR, no conflict. 0 errors, no broken numbers in 3-year runs.
- **The balance does not fit together yet.** Nobody had tested all rules at once in the full game. A Türkiye that does nothing falls to 23 stability in year 2 (today 36). I found a small correction that repairs this (1.2).
- A game day costs 15 to 19% more processor work with both sets of rules. BUG-4 asks for less, not more.
- Release 1 is large. Nine parts should be smaller or move (part 2.3).

---

# 1. Can each rule be built?

## 1.1 What I measured: all rules together, full game
Türkiye, no actions, cards answered with the last choice. "Now" = today's game. Numbers at the end of years 1, 2 and 3.

| Run | Growth shown | Stability | Unrest | Work per day |
| --- | --- | --- | --- | --- |
| Seed 7, now | 2.4 / 2.9 / 3.3 | 37 / 36 / 42 | 15 / 15 / 15 | 22.3 ms |
| Seed 7, all new rules | -3.5 / -5.0 / 6.6 | 26 / 23 / 38 | 22 / 20 / 13 | 25.6 ms |
| Seed 7, all new rules with my correction | -0.7 / 1.4 / 6.8 | 36 / 33 / 46 | 19 / 17 / 11 | not measured |
| Seed 991, now | 2.5 / 3.0 / 3.2 | 40 / 41 / 41 | 15 / 15 / 15 | 20.8 ms |
| Seed 991, all new rules | -1.7 / 3.1 / 1.5 | 34 / 34 / 38 | 18 / 16 / 14 | 24.8 ms |
| Seed 991, with my correction | -1.2 / 4.6 / 3.4 | 37 / 41 / 41 | 17 / 14 / 12 | not measured |

- Economy rules alone, seed 7: growth -5.1 / -3.8 / 5.7, stability 35 / 19 / 28. So the cause is in the economy rules, not in the war rules.
- With the first choice on cards, the new rules give Türkiye stability 46 / 37 / 41 and 49 / 48 / 47. Today: 46 / 50 / 55 and 43 / 44 / 45.
- Hexes with protests in the world after 3 years: 588 and 321 today, 795 and 899 with all rules (first choice). ECO expected 400 to 750.
- ECO tested in "light mode" (no marching, no cards, no computer decisions). There the result was calmer than today. In the full game it is not.
- An old save (Türkiye, day 200, made with today's code) loads in the joined rules and runs 120 days: 0 errors, GDP, growth, stability the same on the day of loading.
- The 76 existing rule checks (peace 23, review 17, pass 23, five 13) pass on WAR's copy. 53 of them (all but pass_t) I also ran on ECO's copy, all pass. **So these checks do not notice a balance problem.** We need new ones (part 4).

## 1.2 Rules that cannot stay as written

| Rule | Problem | What I settled |
| --- | --- | --- |
| **BUG-50** growth | Real output jumps by 5 to 8% for many small reasons. Mood reacts to it, mood moves stability, stability moves output. | The screen shows the real growth and the trend, as ECO wrote. The mood (`felt`) uses real growth, but **never more than 2 points above or below the trend**, and still inside -8 to +8. One line in society.js. Measured above. ECO must agree. |
| **BUG-44 + BUG-50** sanctions | 16 countries against Türkiye, stability in 16 months: today 40 to 33, WAR alone 44 to 33, both together 44 to 21. The shock is counted twice: as sanctions and as bad growth. | With the 2-point limit: 44 to 26. Still hard. Owner's decision, see part 6. |
| **BUG-61** open card | 43 cards are made directly in the code, 30 of them with a real choice. Their buttons are small functions. A save cannot hold functions. Making all of them again from a "source" is the largest single job here. | Small version: (a) cards from the event list (65) are made again from their number, country and random number. The random number must be the one from just before the card was made. (b) Cards with one button that does nothing are saved as plain text. (c) For all others, UI's own second rule: while the card is open or waiting, the last save is not written over. After Continue you play the days since that save again. The card can then come again or not. No decision is skipped in silence. |
| **MAP-12, M3** signs are "never stored" | The rules against flicker ("5 points under its border", "1.8%") need a memory. | The memory lives only while the game is open. It is not saved. After loading, a sign exactly on a border may change once. |
| **BUG-32** seven brigades | WAR did not find the last source. | Build the rule. Add a check that names the brigade and the reason. "Done" is at most 1 overfull hex per check, all from retreats. |
| **BUG-4** speed | No designer wrote a rule. | My rule: a game day must cost no more than today, measured in turns on the same machine. So we must save 15 to 20%. Where: findPath (10%), the monthly society part (10%), hex lists (6%), front lists (4%). |
| **BUG-5, BUG-22** names and facts | Not in any of the four files. | Data work for the Researcher. 104 leaders and 7 countries. New games get them. An old save keeps its names, because it cannot know which were invented. |
| **BUG-20** random start | 31 places in the tests start a game. Without a fixed number they become unstable. | `newGame(country, difficulty, seed)`. All tests pass 2026. The one `Math.random` in the rules (politics.js:36) uses the same number. |
| **UI-9, point U5** | LD wants a call at five places. Many actions happen in a second window (yes / no), so those places miss them. | One listener for all taps in windows and panels: numbers before the tap's action, numbers after. Everything in it happens in the same moment, so U5 holds. Table 1.3 gives title and main number per action name. |

## 1.3 Contradictions between the files, settled

| Topic | Who says what | Settled |
| --- | --- | --- |
| Zoom of ports, mines, factories | LD 22 px, UI 16 px | **16 px**, one sign per hex, order of LD. It is a question of look, and UI drew it. Unrest per district also from 16 px. |
| Place of the forecast | LD under the slider, UI in the slip | **In the slip** at the top left. The slider row only shows "30% to 36%" and the white line. LD's numbers stay. |
| Arrow or "to" | LD arrow, UI "to" | **"to"**. LD already allows it. |
| Numbers of the forecast | LD table 1.2 (old rules), ECO part 4 (new rules) | **ECO**. LD's check table and the -1.7 in the tax picture are old. The forecast calls the rule itself (`Econ.trend`, `Soc.groupTarget`, `Soc.stabTarget`), so no number is written twice. |
| Losses that end | LD `G.dmg`, ECO `e.tmp`, WAR `G.timed` | **Two lists**, see 1.4. `e.tmp` is not built. |
| Curfew price | text today 3%, ECO 10% | **10%** while it lasts. |
| Sea lift (BUG-1) | WAR half price, ECO 30% cheaper and faster | **ECO**: price x 0.7, 520 km a day. Days = route / 400 (or 520), rounded up, plus 1. |
| Captured port | LD sign "no supply", WAR gives supply if we also hold an own port | The light bar shows only when we hold no own port. |
| "Quiet war ends" | WAR Journal line, LD message or Journal by distance | **LD's table** (ours, near, far). |
| Sanctions on us | WAR one message a day, LD bundles 7 days | First day one message with the number of countries, then LD's 7-day bundle. |
| Growth of a foreign country | LD hides it (U13), LD shows it in the sanctions row | Growth is public, like GDP. |
| Being taken | LD from 22 px, not in UI's table | From 22 px. |
| Deposit sign | LD "drop first", UI only from 44 px | Only in the map mode Resources, from 44 px. 1,579 hexes have one. |
| Bigger factory | not in the picture | UI's second chimney (path exists). |
| "Law and order" | LD: fades by half in two months. ECO holds only talks, arrests, curfew, autonomy | Correct as it is. 6% every five days gives half in about 55 days. The text says so. |
| Marks "done once on loading" | WAR `G.r1`, others nothing | One number `G.rv = 1` and one function that does all changes on loading once (1.5). |
| Intelligence of computer countries (BUG-14) | field missing in WAR's list | New field `G.dip.intel`, old save: empty. |

## 1.4 One place for losses that heal
Two kinds of loss are different, so two lists:

**`G.timed`: a loss with an end date.** Entry: what, country, region or district or whole country, size, last day.
- Sabotage -15% in the region, 182 days (BUG-10). Reservists -3%, 365 days (BUG-36). General strike -6%, one month. Curfew -10% in the district, 30 days. Blackouts -2%, one month. Closed schools -1%, three months.
- The same loss again in the same place starts the time again, it does not add up.
- Output is only worked out on the 1st of a month. So an entry is deleted when its date is over **and** it has counted at least once. Without this a 30-day loss can miss every 1st.

**`G.dmg`: real damage on a hex,** 0 to 60%, heals 2 points a month without battle or riot.
- Disasters, riots, front fighting (society2.js:40, 49) and, if the owner says yes, battles.
- Not sabotage: with 2 points a month, 15% would need 7.5 months, but the text promises six.

**The sign "war damage"** shows both together for that hex. Hex card: "Damage: output -22%, heals 2 points a month" or "Sabotage: output -15% until 24 June 2027". Losses of a whole country have no sign.
Neither list touches `G.hm` or `prod`. Growth memory (`hist`) leaves both out.

## 1.5 Old saves
1. Before the first change, the game keeps a copy of the old save under a second name. So we can go back.
2. One function, once per save (`G.rv`): ties taken off the old relations (BUG-42), output correction for sanctions (BUG-44), growth memory (BUG-50), dates of taken hexes (BUG-25), pairs of blocs (BUG-43), reservists (BUG-36), new guilty country if it is the player (BUG-24), goals and aims (BUG-47, 49).
3. On the day of loading nothing on the screen may jump: GDP within 1%, stability within 1, relations equal.
4. The new rules then work. In my test Türkiye was at 35 stability after 120 days, with today's rules 32.
5. Save size: 3% more characters after three years. No problem.

## 1.6 Unclear, but small
- **Phone upright.** UI wrote only for landscape. Settled: slip at the top left under the top bar, windows stay as they are today. UI must look at two pictures.
- **BUG-57, end of a battle.** "In the old list, not in the new one" is not enough: a battle can also end because the war ended. Settled: resolveBattles reports the reason itself.
- **BUG-30, question before sailing.** Needs the sea route (BUG-29) first.
- **BUG-63 colours.** The colour stands in map.json and in tools/build_map.py. Change both.
- **BUG-21.** Below zero, "debt / GDP" is used in event conditions. They only ask "more than", so they stay right.

---

# 2. Size and risk

## 2.1 Size per group

| Group | Size | Why |
| --- | --- | --- |
| UI-9 results | **Large** | 47 kinds of action, forecasts, Journal, counters |
| MAP-12 signs | Medium | New drawing step, 12 signs, key, light |
| BUG-57 news | Medium | One function, about 15 places that call it |
| Economy rules | Medium | Exist in a copy (about 70 changed places). Buttons and texts are missing |
| Supply and long wars (25 to 31, 39, 40) | Medium | Most exist in a copy. Texts are missing |
| Computer countries (45, 14) | Medium | New behaviour, needs many test runs |
| Diplomacy and tricks (19, 37, 41 to 44, 46) | Medium | Half of it was never run |
| Sea (16, 29, 30) | Small to medium | Route search exists as a script |
| Screen faults (12, 58, 59, 60, 62, 63) | Medium | Six separate small jobs |
| Open card (61), small version | Medium | 65 event cards, 13 text cards, 30 without overwriting |
| Goals, aims, 2025 (18, 47, 49, 20, 23, 24) | Small | Clear rules |
| Texts, small ones (9, 48, 54, 56, 15, 34) | Small | |
| Names and facts (5, 22) | Medium | Reading, not code |
| Test version, checks, speed (SYS-5, 4) | Medium | |

## 2.2 The five riskiest items
1. **Growth, unrest and sanctions together (BUG-50, 7, 44).** They push each other. Proof above.
2. **Computer countries and long wars (BUG-45, 25, 27, 39).** They change who wins. Two seeds are not enough, we need five.
3. **UI-9 forecasts.** They only stay true if the monthly step and the forecast use the same functions. This means taking apart the two most important functions of the economy and society.
4. **Changes on loading an old save.** It is the owner's running game and it happens only once.
5. **The test version next to the real game.** Both share the same address, so also the same storage. If we are careless, the test deletes the real game's offline copy or writes over its save (see 3.4).

## 2.3 Smaller now, or a later release

| Part | Proposal | Why |
| --- | --- | --- |
| UI-9 "expected" and "our part" | Release 1: every action shows "at once". Forecasts for sliders, programmes, projects, local measures and diplomats. "Our part" for relations, programmes, campaign and party money. All others: the date, and from-to at the end | This is where most of the 47 kinds cost time and nobody has tested the numbers |
| BUG-61 for all cards | Small version (1.2). Full version later | Most work, little more gain |
| BUG-45 point 9 (computer countries replace brigades in peace) | Later | Not in the copy, slowly fills the map with brigades, costs speed |
| BUG-63: boxes of different countries move apart | Later | UI says it was not drawn and they still overlap |
| MAP-12: light that waits up to 30 days for you | Later. Release 1: light only if you see the place, the slip tells the rest | Small gain |
| Deposit sign on the normal map | Only in Resources | Too full |
| LD decision 2, option B (make weak actions stronger) | Later | Every new number starts the balance work again. Show it honestly first |
| BUG-38 (computer countries use ships) | Later, as WAR says | A new system |
| BUG-5, the hard names | Leaders with a source go in now, the rest when found | Must not stop the release |

With these cuts release 1 fits in one release.

---

# 3. Building order

## 3.1 Who owns which files
A file has one owner in each package. If someone needs a line in a foreign file, he gives the owner the old and the new line in writing.

| Owner | Files |
| --- | --- |
| Tech Lead | core.js (package 0 only), index.html (package 0 only), tests/, tools/, sw.js |
| Programmer Country | econ, economy2, society, society2, local, events, events2, politics2, regimes, ops; new: timed.js |
| Programmer War | core (from package 1), sim, ai, military2, peace, passage, nation, politics, world2, claims, names; new: sea.js, news.js |
| UI Programmer | index.html (from package 1), ui, ui2, ui3, ui4, guide, render; new: res.js, signs.js |
| Researcher | only lists in a text file, the owner of names.js and world.json puts them in |
| Rules Tester | only tests/ (new files), from package 1 |

Foreign lines I know of. For Country: sim.js 3 lines, core.js `part()`, peace.js 1, nation.js 1, politics.js 1, ui3.js 1. For War: econ.js 1 (sanctions), society.js (none after 1a, see below), ops.js 2 (blocs, sanctions).
BUG-9, 36, 37 and the society part of 48 are written by WAR's designer, but Programmer Country builds them, because he owns society.js.

## 3.2 The packages

**Package 0: safe ground.** Tech Lead alone. Nobody else starts before it is done.
- Git mark "release-0", so that we can always go back.
- Three saves from today's game kept in tests/saves/: peace with running works, a war in year 2, a small country in year 3.
- Test version (3.4). One command for all checks, with a real fail code. The list of game files is read from index.html, not written by hand in 17 tests.
- Empty new files (`timed.js`, `news.js`, `res.js`, `signs.js`, `sea.js`), so that everybody can already call them. `part()`, `G.rv`, seed (BUG-20).
- Speed: 15 to 20% less work (BUG-4), so that there is room for the new rules.
- Done when: same seed gives the same Journal and the same numbers after 200 days as the game of today.

**Package 1: three people at the same time, no shared files.**
- 1a Country: BUG-6, 8, 7 with the holds, 53, 36, 50 with my limit, 51, 52, 11, 55, welfare, 21, 2, 13, 17, 54, 56, 1, 9, 37, 48.
- 1b War: BUG-25 to 28, 30 to 34, 39, 40, 15, 29 (route), 35 (text).
- 1c Screen: BUG-12, 58, 59, 60, 62, 63.
- Then one long run of everything together: balance check (part 4). **Package 2 starts only when Türkiye, Germany, Greece and Estonia pass.** This is the most important stop.

**Package 2: politics, goals, sea.** Three people.
- War: BUG-41 to 44, 46, 14, 45, 23, 24, 49, 10 (writes to Timed).
- Country: BUG-18, 47, 19, the bloc and sanction lines in ops.js.
- Screen: the question before sailing (BUG-16, 30), reasons on blocked buttons, BUG-61 small version.

**Package 3: signs and news.**
- Screen: MAP-12. War: BUG-57, all calls to News in all rule files (Country has a break from rule files in this package). Country: `G.dmg`, names and facts with the Researcher.

**Package 4: results, part 1.**
- Screen: the slip, all actions "at once", Journal section, second tap rules. Country: takes the monthly step apart, slider forecasts.

**Package 5: results, part 2.**
- Country: reports at the end of slow work, counters for "our part". Screen: their look. War: army lines, weekly summary (N6).

**Package 6: whole game.** Tester, designers and Tech Lead. All checks, five seeds, texts against results, old saves, UI looks at pictures. Then the owner plays the test version on his phone. Only his yes puts it live.

Why rules before results: the forecasts call the rules. If the rules change later, all forecasts are checked twice.
After each package the owner can see something new in the test version. After package 1 that is: the budget number, colours, brigade numbers, no wrong taps.

## 3.3 What stops a package
A red check. More than 2 repairs of the same fault: then the rule goes back to its designer.

## 3.4 The test version (SYS-5)
- **Where:** folder `test/` in the same project. Address: https://mjtbdl.github.io/europe-2026/test/ (the usual form for this project, to be checked after the first upload). It is as public as the real game.
- **How the owner opens it:** open the address once in Safari, Share, Add to Home Screen. A second icon "Europe TEST" with an orange edge. Inside, "TEST" stands in the top bar, so the two are never mixed up.
- **Own save:** real game and test have the same address root, so they share one storage. The test must use other names for all of it: save (`eu2026-save-v1`), sound (`eu2026-sound`), guide (`eu2026.guide`). build_site.py changes one name prefix.
- **Danger found:** today sw.js deletes every stored copy that is not its own (line "activate"). A test version with the same line would delete the real game's offline copy, and the other way round. So: the test only deletes copies whose name begins with `eu2026-test-`, and the next live version leaves those alone. Until then a live update may delete the test's copy. That is harmless.
- The live game does not change when the test folder changes: its own files and its mark in sw.js stay the same.
- **Not possible at first:** opening the owner's running game in the test version. As far as I know, apps on the iPhone Home Screen keep their storage apart from Safari. A WebKit report has this in its title (https://bugs.webkit.org/show_bug.cgi?id=181849). I read only the title and did not test it. So old saves are tested by us with our three saves, and the owner starts a new game in the test.

---

# 4. Checks before a package counts as done

**Quick set, after every change (target under 4 minutes)**
1. The game loads, 0 errors, no broken numbers.
2. The 76 rule checks, now with a real fail code.
3. The three old saves load and run 60 days. On the day of loading: GDP within 1%, stability within 1, relations equal.
4. The designer's own check for each finished rule, with his numbers. Each rule gets one script line "expected, measured, PASS or FAIL".

**Full set, at the end of a package (about 20 to 30 minutes)**
5. Five seeds, three years: Türkiye. Two seeds: Germany, Greece, Estonia. All cards once with the first, once with the last choice.
   - Quiet Türkiye: stability at the end of each year at most 8 under today's game with the same seed, and never under 25. (The rules as written fail this today. With my correction the two seeds I ran pass.)
   - Average stability of all countries within 3 of today.
   - Hexes with protests at most 800.
   - Wars started by computer countries: 1 to 6 in three years. No country in more than 3 at once.
   - 0 brigades lost to hunger in an army under orders. At most 1 overfull hex per check.
6. Speed, alone on the machine, today and new in turns: the average day costs no more than today. One picture with 60 signs at most 1 ms more.
7. Screen: flow (17), guide (14), port (6), passage (6), ui5 (6, upright 7). From package 1: six double taps give one action each, 8 dragged brigades arrive, storage full gives a warning.
8. From package 4: every action gives a slip. Every number in a button text is in the result. "From" and "to" equal the real state. No secret words (LD T6).
9. Save size at most 15 KB more after packing. Closing the game at an open card loses no decision.
10. Test version: script opens the real game, saves, opens /test/, plays, saves, updates both, opens the real game without internet. The real save is the same, byte for byte.
11. UI Designer has looked at the pictures. Somebody who did not write the code has read the change.

---

# 5. How long, and how many agents

**One agent.** I write about 1,000 tokens in 7 seconds. I expect about 3,000 changed or new lines, tests included. With thinking and repairs that is about 1 hour of pure writing for all packages together. The test runs take longer than the writing.

| Package | Agents | Time |
| --- | --- | --- |
| 0 | 1 | 45 min |
| 1 | 3 | 60 to 75 min, then 30 min balance |
| 2 | 3 | 45 to 60 min |
| 3 | 3 | 45 min |
| 4 | 2 | 45 to 60 min |
| 5 | 3 | 45 min |
| 6 | 2 | 45 to 60 min |

**Together about 6 to 8 hours of work of the machine,** if the balance needs one repair round. With two bad rounds, up to 10. Not counted: waiting for the owner, his phone test, and limits of the plan. This is an estimate. The base: the two system designers needed about 30 minutes each for about half of the rules in a copy, with fewer checks.

**At the same time: three agents that write, but only two heavy test runs.** One 3-year run uses one core for about 25 seconds. When several reviewers shared this machine, my times for the same game swung between 21 and 28 ms a day. So:
- A lock with two places for heavy runs. Speed checks take both places.
- A fourth agent only if he reads and writes text (Researcher).

---

# 6. Questions for the owner

From the designers, with my technical view:
1. Result at the top left or bottom right? Both can be built. Top left has room for the forecast.
2. Should battles damage the place? Yes is cheap to build, because the list is needed anyway.
3. Make weak actions stronger already now? I advise: not yet, show them honestly first.
4. Should cutting welfare hurt (1 stability per point)? Can be built. It was part of all my runs.
5. Three programmes at a time? Can be built.
6. How often is a beaten brigade destroyed? As today, only the text changes. No work.
7. How hard should sanctions hit? Together with the other rules, a war without a reason takes Türkiye from 44 to about 26 stability in 16 months (today 40 to 33). I advise "hard" only with my limit in 1.2. Without it choose "half".
8. Computer countries use ships later? Yes, it is a new system.

New:
9. Is he fine with the smaller parts and later parts in 2.3?
10. May each finished package go to the test address without a new question? The real game changes only after his yes.

# 7. Not sure
- My balance runs are two seeds for Türkiye and one for Germany. The correction for BUG-50 was run with two seeds and the last choice on cards only.
- The runs do not contain what the lab copies do not contain: sanctions through the real buttons, sea prices, goals, conscription, reservists, and all rules marked "not tested".
- Nothing here was tested on an iPhone.
- The three programmers' split was checked by reading which files each rule touches, not by building.
